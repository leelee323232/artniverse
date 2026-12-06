<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ProductDesignFile;
use App\Services\PublicCreatorQuery;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use JsonException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ProductTemplateController extends Controller
{
    private const TABLE = 'product_category_specs';

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $input = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:1000000']]);
        $page = DB::table(self::TABLE)->orderBy('sort_order')->orderBy('id')->paginate(20, ['*'], 'page', $input['page'] ?? null);

        return $this->json([
            'data' => $page->getCollection()->map(fn (object $row) => $this->resource($row))->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function options(Request $request): JsonResponse
    {
        $this->assertCreator($request);
        $rows = DB::table(self::TABLE)->where('is_active', true)->orderBy('sort_order')->orderBy('id')->get();

        return $this->json(['data' => $rows->map(fn (object $row) => $this->resource($row))->values()]);
    }

    public function store(Request $request, ProductDesignFile $designFile): JsonResponse
    {
        return $this->save($request, $designFile, null);
    }

    public function update(Request $request, ProductDesignFile $designFile, string $template): JsonResponse
    {
        return $this->save($request, $designFile, $template);
    }

    public function status(Request $request, string $template): JsonResponse
    {
        $this->assertAdmin($request);
        $input = $request->validate([
            'isActive' => ['required', 'boolean'],
            'expectedVersion' => ['required', 'integer', 'min:1'],
        ]);

        $row = DB::transaction(function () use ($request, $template, $input): object {
            $this->lockAdmin($request);
            $row = $this->lockedTemplate($template, (int) $input['expectedVersion']);
            DB::table(self::TABLE)->where('id', $template)->update([
                'is_active' => (bool) $input['isActive'], 'version' => (int) $row->version + 1, 'updated_at' => now(),
            ]);

            return DB::table(self::TABLE)->where('id', $template)->first();
        });

        return $this->json(['data' => $this->resource($row)]);
    }

    public function adminFile(Request $request, string $template): StreamedResponse
    {
        $this->assertAdmin($request);

        return $this->download(DB::table(self::TABLE)->where('id', $template)->first());
    }

    public function creatorFile(Request $request, string $template): StreamedResponse
    {
        $this->assertCreator($request);

        return $this->download(DB::table(self::TABLE)->where('id', $template)->where('is_active', true)->first());
    }

    private function save(Request $request, ProductDesignFile $designFile, ?string $template): JsonResponse
    {
        $this->assertAdmin($request);
        $request->validate([
            'metadata' => ['required', 'string', 'max:100000'],
            'templateFile' => ['sometimes', 'required', ...ProductDesignFile::RULES],
        ]);
        $creating = $template === null;
        $input = $this->metadata($request->input('metadata'), $creating);
        $file = $request->file('templateFile');
        $clearFile = (bool) ($input['clearTemplateFile'] ?? false);
        abort_if($clearFile && $file, 422, '移除刀模檔與上傳新檔須擇一。');
        $extension = $file ? $designFile->validate($file) : null;
        $filename = $file ? Str::limit($file->getClientOriginalName(), 255, '') : null;
        $fileHash = $file ? hash_file('sha256', $file->getPathname()) : null;
        abort_if($fileHash === false, 422, '無法讀取上傳的刀模檔。');

        $values = [
            'name' => $input['name'], 'name_zh' => $input['nameZh'],
            'category_label' => $input['category'], 'base_cost' => $input['baseCost'],
            'min_order' => $input['minOrder'], 'has_min_quantity' => $input['hasMinQuantity'],
            'design_source' => $input['designSource'], 'is_active' => $input['isActive'],
            'sort_order' => $input['sortOrder'],
        ];
        foreach (['print_zones' => 'printZones', 'specs' => 'specs',
            'option_groups' => 'optionGroups', 'stock_discount_tiers' => 'stockDiscountTiers'] as $column => $key) {
            $values[$column] = json_encode($input[$key], JSON_THROW_ON_ERROR);
        }

        $id = $template ?? 'tpl-'.substr(hash('sha256', $request->user()->getAuthIdentifier().':'.strtolower($input['requestKey'])), 0, 32);
        $hash = hash('sha256', json_encode([$values, $filename, $fileHash], JSON_THROW_ON_ERROR));
        $newPath = $file ? 'product-templates/'.Str::uuid().'.'.$extension : null;
        $oldPath = null;
        try {
            [$row, $created] = DB::transaction(function () use (
                $request, $id, $creating, $input, $values, $hash, $newPath, $file, $filename, $clearFile, &$oldPath,
            ): array {
                $this->lockAdmin($request);
                if ($creating) {
                    $existing = DB::table(self::TABLE)->where('id', $id)->first();
                    if ($existing) {
                        abort_unless(hash_equals((string) $existing->admin_request_hash, $hash), 409, '同一新增識別碼不可用於不同模板。');

                        return [$existing, false];
                    }
                } else {
                    $existing = $this->lockedTemplate($id, (int) $input['expectedVersion']);
                    if ($newPath || $clearFile) {
                        $oldPath = $this->storedPath($existing->template_file);
                    }
                }
                if ($newPath) {
                    try {
                        $path = Storage::disk(ProductDesignFile::DISK)->putFileAs(dirname($newPath), $file, basename($newPath));
                    } catch (Throwable $error) {
                        report($error);
                        abort(503, '刀模基底檔暫時無法儲存。');
                    }
                    abort_unless($path === $newPath, 503, '刀模基底檔暫時無法儲存。');
                    $values['template_file'] = $path;
                    $values['template_file_name'] = $filename;
                } elseif ($clearFile) {
                    $values['template_file'] = null;
                    $values['template_file_name'] = null;
                }
                $values['updated_at'] = now();
                if ($creating) {
                    DB::table(self::TABLE)->insert($values + ['id' => $id, 'version' => 1,
                        'admin_request_hash' => $hash, 'created_at' => now()]);
                } else {
                    DB::table(self::TABLE)->where('id', $id)->update($values + ['version' => (int) $existing->version + 1]);
                }

                return [DB::table(self::TABLE)->where('id', $id)->first(), $creating];
            });
        } catch (Throwable $error) {
            $this->discardUnusedFile($newPath);
            throw $error;
        }
        $this->discardUnusedFile($oldPath);

        return $this->json(['data' => $this->resource($row)], $created ? 201 : 200);
    }

    private function metadata(string $json, bool $creating): array
    {
        try {
            $input = json_decode($json, true, 64, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw ValidationException::withMessages(['metadata' => '模板資料格式不正確。']);
        }
        if (! is_array($input)) {
            throw ValidationException::withMessages(['metadata' => '模板資料格式不正確。']);
        }
        foreach (['name', 'nameZh', 'category'] as $field) {
            if (is_string($input[$field] ?? null)) {
                $input[$field] = trim($input[$field]);
            }
        }
        $data = validator($input, [
            'requestKey' => [$creating ? 'required' : 'prohibited', 'uuid'],
            'expectedVersion' => [$creating ? 'prohibited' : 'required', 'integer', 'min:1'],
            'name' => ['required', 'string', 'max:255'],
            'nameZh' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:255'],
            'baseCost' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:99999999.99'],
            'minOrder' => ['required', 'integer', 'min:1', 'max:1000000'],
            'hasMinQuantity' => ['required', 'boolean'],
            'designSource' => ['required', 'in:image,templateFile'],
            'isActive' => ['required', 'boolean'],
            'sortOrder' => ['required', 'integer', 'min:0', 'max:2147483647'],
            'clearTemplateFile' => ['sometimes', 'boolean'],
            'specs' => ['present', 'array', 'list', 'max:50'],
            'specs.*' => ['required', 'string', 'max:500'],
            'printZones' => ['required', 'array', 'list', 'min:1', 'max:30'],
            'printZones.*' => ['required', 'array:id,name,width,height,position'],
            'printZones.*.id' => ['required', 'string', 'max:100', 'distinct:strict'],
            'printZones.*.name' => ['required', 'string', 'max:100'],
            'printZones.*.width' => ['required', 'numeric', 'gt:0', 'max:10000'],
            'printZones.*.height' => ['required', 'numeric', 'gt:0', 'max:10000'],
            'printZones.*.position' => ['required', 'array:x,y,w,h'],
            'printZones.*.position.x' => ['required', 'numeric', 'between:0,100'],
            'printZones.*.position.y' => ['required', 'numeric', 'between:0,100'],
            'printZones.*.position.w' => ['required', 'numeric', 'gt:0', 'max:100'],
            'printZones.*.position.h' => ['required', 'numeric', 'gt:0', 'max:100'],
            'optionGroups' => ['present', 'array', 'list', 'max:20'],
            'optionGroups.*' => ['array:id,name,type,options'],
            'optionGroups.*.id' => ['required', 'string', 'max:100', 'distinct:strict'],
            'optionGroups.*.name' => ['required', 'string', 'max:100'],
            'optionGroups.*.type' => ['required', 'in:select,color'],
            'optionGroups.*.options' => ['required', 'array', 'list', 'max:50'],
            'optionGroups.*.options.*' => ['array:id,label,colorHex,priceAdjustment'],
            'optionGroups.*.options.*.id' => ['required', 'string', 'max:100'],
            'optionGroups.*.options.*.label' => ['required', 'string', 'max:100'],
            'optionGroups.*.options.*.colorHex' => ['sometimes', 'regex:/^#[\da-fA-F]{6}$/D'],
            'optionGroups.*.options.*.priceAdjustment' => ['sometimes', 'numeric', 'between:-199999,199999'],
            'stockDiscountTiers' => ['present', 'array', 'list', 'max:30'],
            'stockDiscountTiers.*' => ['array:minQuantity,discountPercent'],
            'stockDiscountTiers.*.minQuantity' => ['required', 'integer', 'min:1', 'max:1000000', 'distinct'],
            'stockDiscountTiers.*.discountPercent' => ['required', 'numeric', 'between:0,100'],
        ])->validate();

        foreach ($data['printZones'] as $zone) {
            $position = $zone['position'];
            if ($position['x'] + $position['w'] > 100.00001 || $position['y'] + $position['h'] > 100.00001) {
                throw ValidationException::withMessages(['printZones' => '印刷區域不可超出效果圖範圍。']);
            }
        }
        foreach ($data['optionGroups'] as $group) {
            $ids = array_column($group['options'], 'id');
            if (count($ids) !== count(array_unique($ids))) {
                throw ValidationException::withMessages(['optionGroups' => '同組選項的 ID 不可重複。']);
            }
        }

        return $data;
    }

    private function resource(object $row): array
    {
        $file = $this->storedPath($row->template_file);

        return [
            'id' => (string) $row->id, 'name' => $row->name, 'nameZh' => $row->name_zh,
            'category' => $row->category_label ?? '', 'baseCost' => (float) $row->base_cost,
            'minOrder' => (int) $row->min_order, 'hasMinQuantity' => (bool) $row->has_min_quantity,
            'designSource' => $row->design_source, 'sortOrder' => (int) $row->sort_order,
            'isActive' => (bool) $row->is_active, 'version' => (int) $row->version,
            'printZones' => $this->jsonList($row->print_zones), 'specs' => $this->jsonList($row->specs),
            'optionGroups' => $this->jsonList($row->option_groups),
            'stockDiscountTiers' => $this->jsonList($row->stock_discount_tiers),
            'templateFile' => $file ? ['name' => $row->template_file_name ?: basename($file)] : null,
            'createdAt' => $row->created_at ? CarbonImmutable::parse($row->created_at)->toIso8601String() : null,
        ];
    }

    private function jsonList(?string $value): array
    {
        $array = $value === null ? [] : json_decode($value, true);

        return is_array($array) && array_is_list($array) ? $array : [];
    }

    private function lockedTemplate(string $id, int $version): object
    {
        $row = DB::table(self::TABLE)->where('id', $id)->lockForUpdate()->first();
        abort_unless($row, 404, '找不到商品模板。');
        abort_unless((int) $row->version === $version, 409, '模板已更新，請重新載入後再操作。');

        return $row;
    }

    private function storedPath(?string $path): ?string
    {
        return $path && preg_match('~^product-templates/[0-9a-f-]{36}\.(png|ai|psd|stl)$~D', $path) ? $path : null;
    }

    private function download(?object $row): StreamedResponse
    {
        $path = $row ? $this->storedPath($row->template_file) : null;
        $disk = Storage::disk(ProductDesignFile::DISK);
        abort_unless($path && $disk->exists($path), 404, '找不到可下載的模板刀模檔。');
        $name = preg_replace('/[\x00-\x1f\x7f\/\\\\]/', '_', (string) $row->template_file_name);

        return $disk->download($path, $name ?: basename($path), [
            'Content-Type' => 'application/octet-stream', 'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function discardUnusedFile(?string $path): void
    {
        if ($path === null) {
            return;
        }
        try {
            if (! DB::table(self::TABLE)->useWritePdo()->where('template_file', $path)->exists()) {
                Storage::disk(ProductDesignFile::DISK)->delete($path);
            }
        } catch (Throwable $error) {
            report($error);
        }
    }

    private function assertAdmin(Request $request): void
    {
        abort_unless($request->user()->is_admin, 403, '僅管理員可管理商品模板。');
    }

    private function lockAdmin(Request $request): void
    {
        $user = DB::table('users')->where('id', $request->user()->getAuthIdentifier())->lockForUpdate()->first(['is_admin']);
        abort_unless($user && $user->is_admin, 403, '僅管理員可管理商品模板。');
    }

    private function assertCreator(Request $request): void
    {
        abort_unless($request->user()->is_creator
            && PublicCreatorQuery::query()->where('creators.user_id', $request->user()->getAuthIdentifier())->exists(),
            403, '僅啟用中的創作者可查看商品模板。');
    }

    private function json(array $data, int $status = 200): JsonResponse
    {
        return response()->json($data, $status)->header('Cache-Control', 'private, no-store');
    }
}
