<?php

namespace App\Support;

use Illuminate\Validation\Rule;

class PickupStore
{
    public const SHIP_TYPES = ['TW_UNIMART', 'TW_FAMI', 'TW_HILIFE', 'TW_OK'];

    public static function rules(): array
    {
        return [
            'pickup_store' => ['sometimes', 'nullable', 'array:ship_type,store_id,store_name', 'required_array_keys:ship_type,store_id,store_name'],
            'pickup_store.ship_type' => ['required_with:pickup_store', 'string', Rule::in(self::SHIP_TYPES)],
            'pickup_store.store_id' => ['required_with:pickup_store', 'string', 'max:32'],
            'pickup_store.store_name' => ['required_with:pickup_store', 'string', 'max:120'],
        ];
    }

    public static function messages(): array
    {
        return [
            'pickup_store.*' => '超商門市資料不完整或格式不正確，請重新選擇門市。',
        ];
    }
}
