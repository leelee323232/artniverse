<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Existing products and inactive review drafts have no confirmed cost. Zero is explicit.
        if (! Schema::hasColumn('products', 'cost')) {
            Schema::table('products', function (Blueprint $table) {
                $table->unsignedInteger('cost')->nullable()->comment('單件成本 TWD，0 為有效成本');
            });
        }

        Schema::create('creator_earnings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('creator_id')->constrained('creators')->restrictOnDelete();
            $table->string('environment', 16);
            $table->string('source', 24);
            $table->string('source_id', 100)->comment('商品訂單 UUID 或每期訂閱付款識別碼');
            $table->unsignedBigInteger('line_id')->comment('商品 ID，訂閱為 0');
            $table->string('title');
            $table->string('rule', 32);
            $table->unsignedSmallInteger('creator_percent');
            $table->unsignedInteger('unit_price');
            $table->unsignedInteger('unit_cost')->nullable();
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('amount')->comment('創作者分潤，新台幣整元');
            $table->string('status', 24);
            $table->dateTime('credited_at')->nullable();
            $table->timestamps();
            $table->unique(['environment', 'source', 'source_id', 'line_id'], 'creator_earning_source');
            $table->index(['creator_id', 'environment', 'status', 'credited_at'], 'creator_earning_balance');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('creator_earnings');
        Schema::table('products', fn (Blueprint $table) => $table->dropColumn('cost'));
    }
};
