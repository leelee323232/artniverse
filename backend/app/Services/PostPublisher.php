<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class PostPublisher
{
    /** The calling controller supplies the authorized creator ID, or null for an admin's official post. */
    public function publish(Request $request, ?int $creatorId): array
    {
        $input = $request->validate([
            'requestKey' => ['required', 'uuid'],
            'authorType' => ['prohibited'], 'creatorId' => ['prohibited'], 'authorId' => ['prohibited'],
            'content' => ['required', 'string', 'max:500'],
            'imagePaths' => ['sometimes', 'array', 'list', 'max:10'],
            'imagePaths.*' => ['required', 'string', 'max:1024', 'distinct'],
        ]);
        $content = trim($input['content']);
        abort_if($content === '', 422, '請輸入貼文內容。');
        $paths = $input['imagePaths'] ?? [];
        $userId = $request->user()->getAuthIdentifier();
        // Keep existing official request keys valid for retries across deployments.
        $scope = $creatorId === null ? 'official' : 'creator:'.$creatorId;
        $key = hash('sha256', $scope.':'.$userId.':'.strtolower($input['requestKey']));
        $hash = hash('sha256', json_encode([$content, $paths], JSON_THROW_ON_ERROR));

        if ($existing = $this->replay($key, $hash)) {
            return [$existing, false];
        }
        $images = $this->images($paths, (string) $userId);

        return DB::transaction(function () use ($userId, $creatorId, $key, $hash, $content, $images): array {
            $user = DB::table('users')->where('id', $userId)->lockForUpdate()->first();
            if ($creatorId === null) {
                abort_unless($user && $user->is_admin, 403, '僅管理員可管理官方貼文。');
            } else {
                abort_unless($user && $user->is_creator, 403, '僅創作者可發佈貼文。');
                $creator = DB::table('creators')->where('user_id', $userId)->where('id', $creatorId)
                    ->lockForUpdate()->first(['is_active']);
                abort_unless($creator && $creator->is_active, 403, '創作者尚未開放發文。');
            }
            if ($existing = $this->replay($key, $hash)) {
                return [$existing, false];
            }

            $now = now();
            $id = DB::table('posts')->insertGetId([
                'author_type' => $creatorId === null ? 'official' : 'creator', 'creator_id' => $creatorId,
                'created_by' => $userId, 'content' => $content,
                'images' => json_encode($images, JSON_THROW_ON_ERROR),
                'request_key' => $key, 'request_hash' => $hash, 'version' => 1,
                'created_at' => $now, 'updated_at' => $now,
            ]);
            return [DB::table('posts')->where('id', $id)->first(), true];
        }, 3);
    }

    private function replay(string $key, string $hash): ?object
    {
        $row = DB::table('posts')->where('request_key', $key)->first();
        if ($row) {
            abort_unless(hash_equals($row->request_hash, $hash), 409, '同一發佈識別碼不可用於不同內容。');
            abort_if($row->deleted_at !== null, 409, '此識別碼對應的貼文已刪除，請重新建立貼文。');
        }

        return $row;
    }

    private function images(array $paths, string $userId): array
    {
        if ($paths === []) return [];
        foreach ($paths as $path) {
            abort_unless(str_starts_with($path, 'images/'.$userId.'/') && preg_match(
                '~^images/[0-9]+/[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$~D', $path
            ), 422, '請使用目前帳號上傳的貼文圖片。');
        }
        abort_unless(config('filesystems.disks.r2.url'), 503, 'R2 公開網址尚未設定。');
        $images = [];
        foreach ($paths as $path) {
            try {
                $disk = Storage::disk('r2');
                $exists = $disk->exists($path);
                $url = $disk->url($path);
            } catch (Throwable $exception) {
                report($exception);
                abort(503, '暫時無法讀取 R2 圖片，請稍後重試。');
            }
            abort_unless($exists, 422, '圖片不存在，請重新上傳。');
            $images[] = ['path' => $path, 'url' => $url];
        }
        return $images;
    }
}
