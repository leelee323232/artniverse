<?php

namespace App\Services;

use App\Models\CheckoutOrder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class CreatorEarningsService
{
    // Called inside checkout with locked products. Never expose costs in the buyer's items.
    public function snapshotProducts(CheckoutOrder $order, Collection $products): void
    {
        $stocked = DB::table('creator_product_submissions')
            ->whereIn('id', $products->pluck('submission_id')->filter())
            ->where('want_pre_order', true)->pluck('id')->flip();

        $rows = [];
        $now = now();
        foreach ($order->items as $item) {
            $product = $products->get($item['product_id']);
            if ($product->submission_id !== null && $stocked->has($product->submission_id)) {
                continue; // Buyout settlement is a separate rule.
            }
            abort_if($product->cost === null, 422, '商品尚未設定成本，請聯繫平台。');
            $cost = (int) $product->cost;
            $profit = max(0, $item['unit_price'] - $cost) * $item['quantity'];
            $rows[] = [
                'creator_id' => $item['creator_id'],
                'environment' => $order->environment,
                'source' => 'product',
                'source_id' => $order->id,
                'line_id' => $item['product_id'],
                'title' => $item['name'],
                'rule' => 'A',
                'creator_percent' => 20,
                'unit_price' => $item['unit_price'],
                'unit_cost' => $cost,
                'quantity' => $item['quantity'],
                'amount' => intdiv($profit * 20 + 50, 100),
                'status' => 'pending',
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }
        if ($rows) {
            DB::table('creator_earnings')->insert($rows);
        }
    }

    // The verified payment and these changes share the order lock and transaction.
    public function reconcileOrder(CheckoutOrder $order): void
    {
        $entries = DB::table('creator_earnings')
            ->where('environment', $order->environment)
            ->where('source', 'product')->where('source_id', $order->id);
        $now = now();

        switch ($order->payment_status) {
            case 'paid':
                $entries->where('status', 'pending')->update([
                    'status' => 'credited', 'credited_at' => $now, 'updated_at' => $now,
                ]);
                break;
            case 'partially_refunded':
                // The gateway status alone cannot allocate a refund to individual items.
                $entries->whereIn('status', ['pending', 'credited'])
                    ->update(['status' => 'held', 'updated_at' => $now]);
                break;
            case 'refunded':
                $entries->where('status', '!=', 'refunded')
                    ->update(['status' => 'refunded', 'updated_at' => $now]);
                break;
        }
    }

    // Internal only. Use the confirmed TWD charge for this billing cycle, never the current plan price.
    public function creditPaidSubscription(int $creatorId, string $environment, string $paymentId, int $amount): void
    {
        if (! in_array($environment, ['sandbox', 'production'], true) || trim($paymentId) === ''
            || strlen($paymentId) > 100 || $amount < 1 || $amount > 9999) {
            throw new InvalidArgumentException('訂閱付款資料不完整。');
        }

        $key = ['environment' => $environment, 'source' => 'super_subscription',
            'source_id' => $paymentId, 'line_id' => 0];
        $now = now();
        // Match the portal preview: round the 10% platform fee first.
        $share = $amount - intdiv($amount + 5, 10);
        DB::table('creator_earnings')->upsert([[
            ...$key, 'creator_id' => $creatorId, 'title' => '超級訂閱',
            'rule' => 'subscription_90', 'creator_percent' => 90,
            'unit_price' => $amount, 'unit_cost' => null, 'quantity' => 1, 'amount' => $share,
            'status' => 'credited', 'credited_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ]], array_keys($key), ['source_id']);

        $entry = DB::table('creator_earnings')->useWritePdo()->where($key)->first();
        if ((int) $entry->creator_id !== $creatorId || (int) $entry->unit_price !== $amount) {
            throw new InvalidArgumentException('同一訂閱付款識別碼對應的創作者或金額不一致。');
        }
    }
}
