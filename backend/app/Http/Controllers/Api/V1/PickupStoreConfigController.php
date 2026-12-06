<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\PickupStore;
use Illuminate\Http\JsonResponse;

class PickupStoreConfigController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $appId = filter_var(config('tappay.app_id'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $appKey = config('tappay.app_key');
        $enabled = config('tappay.pickup_enabled')
            && config('tappay.environment') === 'sandbox'
            && $appId !== false
            && is_string($appKey)
            && trim($appKey) !== '';

        // Guests need these public Web SDK settings to select a store during signup.
        return response()->json(['data' => [
            'enabled' => $enabled,
            'environment' => 'sandbox',
            'app_id' => $enabled ? $appId : null,
            'app_key' => $enabled ? $appKey : null,
            'ship_types' => $enabled ? PickupStore::SHIP_TYPES : [],
        ]])->header('Cache-Control', 'no-store');
    }
}
