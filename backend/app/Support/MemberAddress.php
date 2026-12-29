<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

final class MemberAddress
{
    private const ADDRESS_PARTS = ['postal_code', 'state', 'city', 'address_line1', 'address_line2'];
    private const ADDRESS_FIELDS = ['country', ...self::ADDRESS_PARTS];
    public const FIELDS = ['first_name', 'last_name', ...self::ADDRESS_FIELDS];

    public static function rules(): array
    {
        return [
            'first_name' => ['required', 'string', 'max:40'],
            'last_name' => ['required', 'string', 'max:40'],
            'country' => ['required', 'string', 'regex:/^[A-Z]{2}$/D'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'state' => ['nullable', 'string', 'max:60'],
            'city' => ['nullable', 'string', 'max:60'],
            'address_line1' => ['required', 'string', 'max:200'],
            'address_line2' => ['nullable', 'string', 'max:100'],
            'phone' => ['required', 'string', 'regex:/^\+?[0-9]{8,15}$/'],
        ];
    }

    public static function messages(): array
    {
        return [
            'first_name.required' => '請填寫名字。',
            'last_name.required' => '請填寫姓氏。',
            'country.required' => '請選擇國家／地區。',
            'country.regex' => '國家／地區代碼格式不正確。',
            'address_line1.required' => '請填寫街道地址。',
            'phone.required' => '請填寫聯絡電話。',
            'phone.regex' => '請填寫有效聯絡電話（8～15 位數字，可含國碼 +）。',
        ];
    }

    public static function normalizePhone(mixed $phone): mixed
    {
        if (!is_string($phone)) {
            return $phone;
        }

        $digits = preg_replace('/[\s()\-]+/u', '', $phone);

        return $digits === '' ? null : $digits;
    }

    public static function attributes(array $data, ?User $user = null): array
    {
        $values = Arr::only($data, ['phone', ...self::FIELDS]);
        $values['name'] = self::fullName($values);
        // Optional parts omitted by PATCH retain their stored values.
        self::validatedAddress(array_replace($user?->only(self::ADDRESS_FIELDS) ?? [], $values));

        return $values;
    }

    public static function fullName(array $parts, string $errorField = 'first_name'): string
    {
        $first = $parts['first_name'];
        $last = $parts['last_name'];
        $name = preg_match('/[\x{3400}-\x{9fff}]/u', $first.$last) ? $last.$first : $first.' '.$last;
        if (mb_strlen($name) > 40) {
            throw ValidationException::withMessages([$errorField => '完整姓名不可超過 40 個字元。']);
        }

        return $name;
    }

    public static function formatAddress(array $parts): ?string
    {
        $lines = [];
        foreach (self::ADDRESS_PARTS as $field) {
            if (filled($parts[$field] ?? null)) {
                $lines[] = $parts[$field];
            }
        }
        if (!$lines) {
            return null;
        }

        $country = $parts['country'] ?? null;
        $label = $country === 'TW' ? '台灣' : $country;
        if ($label) {
            array_unshift($lines, $label);
        }
        return implode(' ', $lines);
    }

    public static function validatedAddress(array $parts, string $errorField = 'address'): ?string
    {
        $address = self::formatAddress($parts);
        if ($address !== null && mb_strlen($address) > 200) {
            throw ValidationException::withMessages([$errorField => '完整地址不可超過 200 個字元。']);
        }

        return $address;
    }
}
