<?php

return [
    'enabled' => env('TAPPAY_ENABLED', false),
    // Deliberately sandbox-only until the production rollout is separately approved.
    'environment' => env('TAPPAY_ENV', 'sandbox'),
    'app_id' => env('TAPPAY_APP_ID'),
    'app_key' => env('TAPPAY_APP_KEY'),
    'pickup_enabled' => env('TAPPAY_PICKUP_ENABLED', false),
    'partner_key' => env('TAPPAY_PARTNER_KEY'),
    'merchant_id' => env('TAPPAY_MERCHANT_ID'),
    'line_pay_enabled' => env('TAPPAY_LINE_PAY_ENABLED', false),
    'line_pay_merchant_id' => env('TAPPAY_LINE_PAY_MERCHANT_ID'),
    'atm_enabled' => env('TAPPAY_ATM_ENABLED', false),
    'atm_merchant_id' => env('TAPPAY_ATM_MERCHANT_ID'),
    'atm_expire_in_days' => env('TAPPAY_ATM_EXPIRE_IN_DAYS', 1),
    'three_domain_secure' => env('TAPPAY_3D_SECURE', true),
    'return_url' => env('TAPPAY_RETURN_URL'),
    'notify_url' => env('TAPPAY_NOTIFY_URL'),
    // Pricing policy, not a logistics integration. Must be agreed before enabling checkout.
    'shipping_fee' => env('CHECKOUT_SHIPPING_FEE'),
    'free_shipping_threshold' => env('CHECKOUT_FREE_SHIPPING_THRESHOLD'),
];
