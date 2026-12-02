<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminProductApplicationController extends Controller
{
    private const TABLE = 'creator_product_submissions';

    public function index(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $input = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'status' => ['sometimes', 'in:pending,approved,rejected'],
        ]);

        $query = $this->applications()->where('s.product_type', 'general');
        if (isset($input['status'])) {
            $query->where('s.status', $input['status']);
        }
        $page = $query->orderByDesc('s.created_at')->orderByDesc('s.id')->paginate($input['per_page'] ?? 20);

        return $this->json([
            'data' => $page->getCollection()->map(fn (object $row) => $this->resource($row))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(), 'total' => $page->total()],
        ]);
    }

    public function download(Request $request, string $application): StreamedResponse
    {
        $this->authorizeAdmin($request);
        $row = DB::table(self::TABLE)->where('id', $application)->first([
            'creator_id', 'template_file', 'template_file_name',
        ]);
        $path = $row ? $this->privateTemplatePath($row) : null;
        $disk = Storage::disk('creator_documents');
        abort_unless($path && $disk->exists($path), 404, '找不到可下載的刀模檔。');

        $fileName = preg_replace('/[\x00-\x1f\x7f\/\\\\]/', '_', (string) $row->template_file_name);
        // Stream the original as an attachment. Never fetch legacy URLs or render artwork inline.
        return $disk->download($path, $fileName ?: basename($path), [
            'Content-Type' => 'application/octet-stream',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function review(Request $request, string $application): JsonResponse
    {
        $this->authorizeAdmin($request);
        $input = $request->validate([
            'status' => ['required', 'in:pending,approved,rejected'],
            'expectedVersion' => ['required', 'integer', 'min:1'],
            'categoryId' => ['required_if:status,approved', 'nullable', 'string', 'max:255'],
            'reason' => ['required_if:status,rejected', 'nullable', 'string', 'max:1000'],
        ]);
        $reviewer = $request->user()->getAuthIdentifier();
        $target = $input['status'];

        DB::transaction(function () use ($application, $reviewer, $input, $target): void {
            $member = DB::table('users')->where('id', $reviewer)->lockForUpdate()->first(['is_admin']);
            abort_unless($member && $member->is_admin, 403, '僅管理員可審核商品申請。');
            $row = DB::table(self::TABLE)->where('id', $application)->where('product_type', 'general')
                ->lockForUpdate()->first();
            abort_unless($row, 404, '找不到一般商品申請。');

            if ($target === 'approved' && $row->status === 'approved'
                && DB::table('products')->where('submission_id', $row->id)->exists()) {
                return; // A retry cannot create a second product, even if the first was later archived.
            }
            abort_unless((int) $row->review_version === (int) $input['expectedVersion'], 409, '申請狀態已更新，請重新載入。');

            $allowed = ($row->status === 'pending' && in_array($target, ['approved', 'rejected'], true))
                || ($row->status === 'rejected' && $target === 'pending');
            abort_unless($allowed, 409, '此申請目前無法執行該操作。');

            if ($target === 'approved') {
                $this->createProduct($row, $input['categoryId']);
            }
            DB::table(self::TABLE)->where('id', $row->id)->update([
                'status' => $target,
                'review_note' => $target === 'rejected' ? $input['reason'] : null,
                'reviewed_by' => $reviewer,
                'reviewed_at' => now(),
                'updated_at' => now(),
                'review_version' => (int) $row->review_version + 1,
            ]);
        }, 3);

        $updated = $this->applications()->useWritePdo()->where('s.id', $application)->first();
        abort_unless($updated, 404, '找不到商品申請。');

        return $this->json(['data' => $this->resource($updated)]);
    }

    private function createProduct(object $submission, string $categoryId): void
    {
        $category = DB::table('product_categories')->where('id', $categoryId)->where('is_active', true)
            ->sharedLock()->first(['id', 'name']);
        abort_unless($category, 422, '請選擇已啟用的商品分類。');
        $creator = DB::table('creators')->where('id', $submission->creator_id)->first(['id', 'name']);
        abort_unless($creator, 422, '申請對應的創作者已不存在。');

        $price = (string) $submission->selling_price;
        abort_unless(preg_match('/^\d+(?:\.0+)?$/D', $price) && (int) $price >= 1 && (int) $price <= 199999,
            422, '申請售價須為 1 至 199,999 元的整數。');
        abort_if(DB::table('products')->where('submission_id', $submission->id)->exists(), 409, '此申請已有對應商品，請確認紀錄。');

        $now = now();
        DB::table('products')->insert([
            'submission_id' => $submission->id,
            'creator_id' => $creator->id,
            'creator_name' => $creator->name,
            'category_id' => $category->id,
            'category' => $category->name,
            'name' => $submission->name,
            'description' => $submission->description ?? '',
            'price' => (int) $price,
            'product_type' => 'general',
            'stock' => 0,
            'image' => '[]',
            'features' => '[]',
            'specifications' => '{}',
            'is_active' => false,
            'is_creator_product' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    private function applications(): Builder
    {
        return DB::table(self::TABLE.' as s')
            ->leftJoin('creators as c', 'c.id', '=', 's.creator_id')
            ->leftJoin('products as p', 'p.submission_id', '=', 's.id')
            ->select(['s.*', 'c.name as creator_name', 'p.id as linked_product_id', 'p.category as linked_product_category']);
    }

    private function resource(object $row): array
    {
        $template = is_string($row->requested_template) ? json_decode($row->requested_template, true) : null;
        $path = $this->privateTemplatePath($row);

        return [
            'id' => (string) $row->id,
            'creatorId' => (string) $row->creator_id,
            'creatorName' => $row->creator_name ?? '',
            'productId' => $row->linked_product_id === null ? null : (string) $row->linked_product_id,
            'productType' => $row->product_type,
            'productName' => $row->name,
            'description' => $row->description,
            'category' => $row->linked_product_category ?? $row->category_name ?? '',
            'selectedProductName' => $template['name'] ?? null,
            'customProductRequest' => $row->custom_product_request,
            'note' => $row->note,
            'sellingPrice' => $row->selling_price === null ? null : (float) $row->selling_price,
            'status' => $row->status,
            'reviewNote' => $row->review_note,
            'version' => (int) $row->review_version,
            'templateFile' => $path ? [
                'name' => $row->template_file_name ?: basename($path),
                'size' => (int) $row->template_file_size,
            ] : null,
            'createdAt' => $row->created_at ? CarbonImmutable::parse($row->created_at, config('app.timezone'))->toIso8601String() : null,
        ];
    }

    private function privateTemplatePath(object $row): ?string
    {
        $creator = preg_quote((string) $row->creator_id, '~');
        $path = $row->template_file;

        return is_string($path) && preg_match('~^product-submissions/'.$creator.'/[0-9a-f-]{36}\.(png|ai|psd|stl)$~D', $path) === 1
            ? $path
            : null;
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()->is_admin, 403, '僅管理員可查看或審核商品申請。');
    }

    private function json(array $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'private, no-store');
    }
}
