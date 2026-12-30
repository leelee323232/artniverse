<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Creator;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CreatorWalletController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless($request->user()->is_creator, 403, '僅創作者可查看自己的錢包。');
        $creator = Creator::where('user_id', $request->user()->getAuthIdentifier())
            ->where('is_active', true)->first(['id']);
        abort_unless($creator, 403, '此帳號尚未綁定啟用中的創作者。');

        $input = $request->validate([
            'environment' => ['sometimes', 'required', 'in:production,sandbox'],
            'page' => ['sometimes', 'required', 'integer', 'min:1', 'max:1000000'],
            'per_page' => ['sometimes', 'required', 'integer', 'min:1', 'max:100'],
        ]);
        $environment = $input['environment'] ?? 'production';
        $month = CarbonImmutable::now('Asia/Taipei')->startOfMonth();
        $start = $month->utc();
        $end = $month->addMonth()->utc();
        $entries = DB::table('creator_earnings')->where('creator_id', $creator->id)
            ->where('environment', $environment)->whereIn('status', ['credited', 'held', 'refunded']);

        $sources = ['product' => 0, 'super_subscription' => 0];
        $balance = 0;
        $held = 0;
        $totals = (clone $entries)->whereIn('status', ['credited', 'held'])
            ->select('source', 'status')->selectRaw('SUM(amount) as total')
            ->selectRaw('SUM(CASE WHEN credited_at >= ? AND credited_at < ? THEN amount ELSE 0 END) as monthly', [$start, $end])
            ->groupBy('source', 'status')->get();
        foreach ($totals as $row) {
            if ($row->status === 'held') {
                $held += (int) $row->total;
                continue;
            }
            $balance += (int) $row->total;
            $sources[$row->source] = (int) $row->monthly;
        }

        $page = $entries->orderByDesc('credited_at')->orderByDesc('id')
            ->paginate($input['per_page'] ?? 20, ['*'], 'page', $input['page'] ?? 1);

        return response()->json([
            'data' => [
                'balance' => $balance,
                'heldAmount' => $held,
                'monthlyEarnings' => array_sum($sources),
                'totalEarnings' => $balance, // No withdrawals yet.
                'monthlySources' => $sources,
                'transactions' => $page->getCollection()->map(fn ($row) => [
                    'id' => (string) $row->id,
                    'source' => $row->source,
                    'orderId' => $row->source === 'product' ? $row->source_id : null,
                    'productId' => $row->source === 'product' ? (string) $row->line_id : null,
                    'title' => $row->title,
                    'rule' => $row->rule,
                    'creatorPercent' => (int) $row->creator_percent,
                    'unitPrice' => (int) $row->unit_price,
                    'unitCost' => $row->unit_cost === null ? null : (int) $row->unit_cost,
                    'quantity' => (int) $row->quantity,
                    'amount' => (int) $row->amount,
                    'status' => $row->status,
                    'creditedAt' => $row->credited_at ? CarbonImmutable::parse($row->credited_at, 'UTC')->toIso8601String() : null,
                    'updatedAt' => CarbonImmutable::parse($row->updated_at, 'UTC')->toIso8601String(),
                ]),
            ],
            'meta' => [
                'environment' => $environment,
                'currency' => 'TWD',
                'month' => $month->format('Y-m'),
                'timezone' => 'Asia/Taipei',
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }
}
