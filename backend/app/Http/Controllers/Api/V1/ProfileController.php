<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\MemberAddress;
use App\Support\PickupStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($request->has('phone')) {
            $request->merge(['phone' => MemberAddress::normalizePhone($request->input('phone'))]);
        }
        if ($request->hasAny(['first_name', 'last_name'])) {
            $request->mergeIfMissing($user->only(['first_name', 'last_name']));
        }

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:40'],
            'phone' => ['sometimes', 'nullable', 'string', 'regex:/^\+?[0-9]{8,15}$/'],
            'birthday' => ['sometimes', 'nullable', 'date_format:Y-m-d', 'before_or_equal:today'],
            'bio' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'email' => ['prohibited'],
            'avatar' => ['prohibited'],
            'is_admin' => ['prohibited'],
            'is_creator' => ['prohibited'],
            ...MemberAddress::rules(),
            ...PickupStore::rules(),
        ], PickupStore::messages());

        // Explicit allowlist only; never accept another member's ID or permissions.
        $user->forceFill([
            ...MemberAddress::attributes($data, $user),
            ...collect($data)->only(['birthday', 'bio', 'pickup_store'])->all(),
        ])->save();

        return response()->json(['data' => $user->fresh()])
            ->header('Cache-Control', 'private, no-store');
    }
}
