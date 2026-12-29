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

    public static function rules(bool $checkout = false): array
    {
        $nameRules = $checkout ? ['required', 'string', 'max:40'] : ['nullable', 'string', 'max:40'];

        return [
            'first_name' => [...$nameRules, 'required_with:last_name'],
            'last_name' => [...$nameRules, 'required_with:first_name'],
            'country' => ['nullable', 'string', 'regex:/^[A-Z]{2}$/D'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'state' => ['nullable', 'string', 'max:60'],
            'city' => ['nullable', 'string', 'max:60'],
            'address_line1' => [$checkout ? 'required' : 'nullable', 'string', 'max:200'],
            'address_line2' => ['nullable', 'string', 'max:100'],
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
        $values = Arr::only($data, ['name', 'phone', ...self::FIELDS]);
        if (isset($values['name'])) {
            $values['name'] = trim($values['name']);
        }
        if (isset($values['first_name'], $values['last_name'])) {
            $values['name'] = self::fullName($values);
        } elseif ($user && isset($values['name']) && $values['name'] !== $user->name) {
            $values['first_name'] = $values['last_name'] = null;
        }

        $submitted = Arr::only($values, self::ADDRESS_FIELDS);
        if ($submitted) {
            // Validate the complete address even when a PATCH changes only one field.
            $parts = array_replace($user?->only(self::ADDRESS_FIELDS) ?? [], $submitted);
            self::validatedAddress($parts);
        }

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
