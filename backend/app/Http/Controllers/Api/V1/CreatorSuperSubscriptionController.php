<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Creator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CreatorSuperSubscriptionController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $creator = $this->creator($request);

        return $this->settingsResponse($this->settings($creator));
    }

    public function update(Request $request): JsonResponse
    {
        abort_unless($request->user()->is_creator, 403, '僅創作者可修改超級訂閱設定。');

        $input = $request->validate([
            'enabled' => ['required', 'boolean:strict'],
            'price' => ['bail', 'required_if:enabled,true', 'integer:strict', 'between:30,9999'],
            'benefits' => ['bail', 'present_if:enabled,true', 'array', 'list', 'max:20'],
            'benefits.*' => ['bail', 'required', 'string', 'max:100', 'distinct:strict'],
        ], [
            'enabled.required' => '請指定是否啟用超級訂閱。',
            'enabled.boolean' => '超級訂閱開關格式不正確。',
            'price.*' => '月費請填寫 30 至 9,999 元的整數。',
            'benefits.present_if' => '請一併送出訂閱福利清單。',
            'benefits.array' => '訂閱福利須為清單。',
            'benefits.list' => '訂閱福利須為依序排列的清單。',
            'benefits.max' => '訂閱福利最多 20 項。',
            'benefits.*.required' => '請填寫福利內容。',
            'benefits.*.string' => '福利內容須為文字。',
            'benefits.*.max' => '每項福利最多 100 個字元。',
            'benefits.*.distinct' => '訂閱福利不可重複。',
        ]);

        $settings = DB::transaction(function () use ($request, $input): array {
            // Lock the member before the creator, matching the creator application workflow.
            $member = DB::table('users')->where('id', $request->user()->getAuthIdentifier())
                ->lockForUpdate()->first(['is_creator']);
            abort_unless($member && $member->is_creator, 403, '此帳號已無創作者權限。');
            $creator = $this->creator($request, lock: true);
            // Disabling with only enabled=false must keep the saved price and benefits.
            $settings = array_replace($this->settings($creator), $input);
            $creator->super_subscription = $settings;
            $creator->save();

            return $settings;
        }, 3);

        return $this->settingsResponse($settings);
    }

    private function creator(Request $request, bool $lock = false): Creator
    {
        abort_unless($request->user()->is_creator, 403, '僅創作者可管理超級訂閱設定。');
        $query = Creator::query()->where('user_id', $request->user()->getAuthIdentifier())
            ->where('is_active', true);
        if ($lock) {
            $query->lockForUpdate();
        }
        $creator = $query->first(['id', 'super_subscription']);
        abort_unless($creator, 403, '此帳號尚未綁定啟用中的創作者。');

        return $creator;
    }

    private function settings(Creator $creator): array
    {
        $settings = $creator->super_subscription;

        return [
            'enabled' => $settings['enabled'] ?? false,
            'price' => $settings['price'] ?? 99,
            'benefits' => $settings['benefits'] ?? [],
        ];
    }

    private function settingsResponse(array $settings): JsonResponse
    {
        return response()->json(['data' => $settings])->header('Cache-Control', 'private, no-store');
    }
}
