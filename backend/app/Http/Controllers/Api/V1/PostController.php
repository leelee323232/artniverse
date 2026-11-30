<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PostPublisher;
use App\Services\PublicCreatorQuery;
use App\Services\PublicPostQuery;
use App\Services\PublicPostData;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PostController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $official = DB::table('posts')->select('posts.*')->whereNull('posts.deleted_at')
            ->where('posts.author_type', 'official')->whereNull('posts.creator_id');

        return $this->page($request, $official);
    }

    public function byCreator(Request $request, string $creator): JsonResponse
    {
        $visible = PublicCreatorQuery::query()->where('creators.id', $creator);
        abort_unless($visible->exists(), 404, '找不到公開創作者。');
        $posts = $this->creatorPosts($creator)->whereIn('posts.creator_id', $visible->select('creators.id'));

        return $this->page($request, $posts);
    }

    public function mine(Request $request): JsonResponse
    {
        $creator = $this->owner($request);

        return $this->page($request, $this->creatorPosts((string) $creator->id));
    }

    public function upload(Request $request, ImageUploadController $uploader): JsonResponse
    {
        $this->publishingCreator($request);

        return $uploader($request)->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request, PostPublisher $publisher): JsonResponse
    {
        $creator = $this->publishingCreator($request);
        [$post, $created] = $publisher->publish($request, (int) $creator->id);
        $post->creator_name = $creator->name;
        $post->creator_avatar = $creator->avatar_url;

        return response()->json(['data' => PublicPostData::serialize($post)], $created ? 201 : 200)
            ->header('Cache-Control', 'private, no-store');
    }

    private function owner(Request $request): object
    {
        abort_unless($request->user()->is_creator, 403, '僅創作者可使用貼文後台。');
        $creator = DB::table('creators')->where('user_id', $request->user()->getAuthIdentifier())
            ->first(['id', 'name', 'avatar_url', 'is_active']);
        abort_unless($creator, 403, '此帳號尚未綁定創作者資料。');

        return $creator;
    }

    private function publishingCreator(Request $request): object
    {
        $creator = $this->owner($request);
        abort_unless($creator->is_active, 403, '創作者尚未開放發文。');

        return $creator;
    }

    private function creatorPosts(string $creator): Builder
    {
        return DB::table('posts')->join('creators', 'creators.id', '=', 'posts.creator_id')
            ->whereNull('posts.deleted_at')->where('posts.author_type', 'creator')
            ->where('posts.creator_id', $creator)
            ->select(['posts.*', 'creators.name as creator_name', 'creators.avatar_url as creator_avatar']);
    }

    private function page(Request $request, Builder $query): JsonResponse
    {
        $input = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $page = PublicPostQuery::withLikes($query)->orderByDesc('posts.created_at')->orderByDesc('posts.id')
            ->paginate($input['per_page'] ?? 20);
        return response()->json([
            'data' => $page->getCollection()->map(fn ($post) => PublicPostData::serialize($post))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(), 'total' => $page->total()],
        ])->header('Cache-Control', 'private, no-store');
    }
}
