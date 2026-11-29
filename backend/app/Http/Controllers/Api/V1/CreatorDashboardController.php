<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CheckoutOrder;
use App\Models\Creator;
use App\Models\Product;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CreatorDashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless($request->user()->is_creator, 403, '僅創作者可查看自己的後台統計。');
        // Never accept a creator ID from the client for private statistics.
        $creator = Creator::where('user_id', $request->user()->getAuthIdentifier())->first();
        abort_unless($creator, 403, '此帳號尚未綁定創作者資料。');

        $start = CarbonImmutable::now('Asia/Taipei')->startOfMonth();
        $end = $start->addMonth();
        $totals = [
            'production' => ['monthlySales' => 0, 'monthlyOrders' => 0],
            'sandbox' => ['monthlySales' => 0, 'monthlyOrders' => 0],
        ];

        // No paid_at exists yet. This is a creation-month cohort of currently
        // paid orders, NOT a payment-month ledger or a creator earnings balance.
        // Authorized, unpaid and refunded orders are not counted. Partial refunds
        // are excluded too: the current schema cannot allocate refunded line amounts.
        $orders = CheckoutOrder::query()
            ->select(['id', 'items', 'environment'])
            ->where('currency', 'TWD')
            ->where('payment_status', 'paid')
            ->whereIn('environment', ['production', 'sandbox'])
            ->where('created_at', '>=', $start->utc())
            ->where('created_at', '<', $end->utc())
            ->where(function ($query) use ($creator): void {
                // Checkout snapshots currently store creator_id as a string;
                // also support numeric IDs in historical/imported JSON snapshots.
                $query->whereJsonContains('items', ['creator_id' => (string) $creator->id])
                    ->orWhereJsonContains('items', ['creator_id' => (int) $creator->id]);
            });

        foreach ($orders->lazyById(200) as $order) {
            $sales = 0;
            $hasItems = false;
            foreach ($order->items ?? [] as $item) {
                if (! is_array($item) || (string) ($item['creator_id'] ?? '') !== (string) $creator->id) {
                    continue;
                }
                // Checkout accepts integer TWD only; never silently cast malformed
                // historical prices into a plausible financial statistic.
                $unit = filter_var($item['unit_price'] ?? null, FILTER_VALIDATE_INT);
                $quantity = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT);
                abort_if($unit === false || $unit < 1 || $quantity === false || $quantity < 1,
                    409, '訂單商品快照不完整，暫時無法計算銷售統計，請聯繫管理員。');
                $sales += $unit * $quantity;
                $hasItems = true;
            }
            if ($hasItems) {
                $totals[$order->environment]['monthlySales'] += $sales;
                // Count each order once, even when it contains several own products.
                $totals[$order->environment]['monthlyOrders']++;
            }
        }

        return response()->json([
            'data' => [
                ...$totals['production'],
                // Match the existing creator product list: active + inactive,
                // excluding archived products. Do not use the current page length.
                'productCount' => Product::where('creator_id', $creator->id)->whereNull('deleted_at')->count(),
                'followerCount' => DB::table('creator_follows')->where('creator_id', $creator->id)->count(),
                'pendingOrders' => null, // Fulfilment tracking is not implemented.
                'sandbox' => $totals['sandbox'],
            ],
            'meta' => [
                'currency' => 'TWD',
                'timezone' => 'Asia/Taipei',
                'month' => $start->format('Y-m'),
                'periodStart' => $start->toIso8601String(),
                'periodEndExclusive' => $end->toIso8601String(),
                'dateBasis' => 'order_created_at',
                'includedPaymentStatuses' => ['paid'],
                'salesBasis' => 'order_item_unit_price_times_quantity_excluding_shipping',
                'environment' => 'production',
                'sandboxIncluded' => false,
                'pendingOrdersSupported' => false,
                'earningsSupported' => false,
            ],
        ])->header('Cache-Control', 'private, no-store');
    }
}
