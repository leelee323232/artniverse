<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PostPublisher;
use App\Services\PublicPostData;
use App\Services\PublicPostQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminPostController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->admin($request);
        $input = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $page = PublicPostQuery::withLikes(DB::table('posts')->select('posts.*'))
            ->where('author_type', 'official')->whereNull('deleted_at')
            ->orderByDesc('created_at')->orderByDesc('id')->paginate($input['per_page'] ?? 20);
        return $this->json(['data' => $page->getCollection()->map(fn ($post) => $this->resource($post))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(), 'total' => $page->total()]]);
    }

    public function show(Request $request, string $post): JsonResponse
    {
        $this->admin($request);
        $row = DB::table('posts')->where('id', $post)->where('author_type', 'official')->whereNull('deleted_at')->first();
        abort_unless($row, 404, '找不到貼文。');
        return $this->json(['data' => $this->resource($row)]);
    }

    public function upload(Request $request, ImageUploadController $uploader): JsonResponse
    {
        $this->admin($request);
        // Reuse the existing R2 switch, MIME/size checks and member-owned object path.
        return $uploader($request)->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request, PostPublisher $publisher): JsonResponse
    {
        $this->admin($request);
        [$row, $created] = $publisher->publish($request, null);

        return $this->json(['data' => $this->resource($row)], $created ? 201 : 200);
    }

    public function destroy(Request $request, string $post): JsonResponse
    {
        $this->admin($request);
        $input = $request->validate(['expectedVersion' => ['required', 'integer', 'min:1']]);
        DB::transaction(function () use ($request, $post, $input): void {
            $user = DB::table('users')->where('id', $request->user()->getAuthIdentifier())->lockForUpdate()->first();
            abort_unless($user && $user->is_admin, 403, '僅管理員可管理官方貼文。');
            $row = DB::table('posts')->where('id', $post)->where('author_type', 'official')->lockForUpdate()->first();
            abort_unless($row, 404, '找不到貼文。');
            if ($row->deleted_at !== null) return; // Safe retry after a lost response.
            abort_unless((int) $row->version === (int) $input['expectedVersion'], 409, '貼文已變更，請重新載入。');
            DB::table('posts')->where('id', $post)->update([
                'deleted_at' => now(), 'deleted_by' => $user->id,
                'updated_at' => now(), 'version' => (int) $row->version + 1,
            ]);
            // Keep R2 objects: they may be reused by another post or product.
        }, 3);
        return $this->json(['message' => '貼文已刪除。']);
    }

    private function resource(object $post): array
    {
        $images = json_decode($post->images, true, 512, JSON_THROW_ON_ERROR);
        return array_merge(PublicPostData::serialize($post), [
            'imagePaths' => array_column($images, 'path'), 'version' => (int) $post->version,
            'capabilities' => ['delete' => true, 'edit' => false, 'like' => false, 'comment' => false, 'save' => false],
        ]);
    }

    private function admin(Request $request): void
    {
        abort_unless($request->user()->is_admin, 403, '僅管理員可管理官方貼文。');
    }

    private function json(array $data, int $status = 200): JsonResponse
    {
        return response()->json($data, $status)->header('Cache-Control', 'private, no-store');
    }
}
