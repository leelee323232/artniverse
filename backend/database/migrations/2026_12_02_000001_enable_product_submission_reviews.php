<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['review_note', 'reviewed_by', 'reviewed_at', 'review_version'] as $column) {
            if (Schema::hasColumn('creator_product_submissions', $column)) {
                continue;
            }

            Schema::table('creator_product_submissions', function (Blueprint $table) use ($column): void {
                match ($column) {
                    'review_note' => $table->text($column)->nullable(),
                    'reviewed_by' => $table->foreignId($column)->nullable()->constrained('users')->nullOnDelete(),
                    'reviewed_at' => $table->timestamp($column)->nullable(),
                    'review_version' => $table->unsignedInteger($column)->default(1),
                };
            });
        }

        if (! Schema::hasColumn('products', 'submission_id')) {
            Schema::table('products', function (Blueprint $table): void {
                $table->foreignId('submission_id')->nullable()->constrained('creator_product_submissions')->nullOnDelete();
            });
        }
        if (! Schema::hasIndex('products', ['submission_id'], 'unique')) {
            Schema::table('products', fn (Blueprint $table) => $table->unique('submission_id'));
        }
    }

    public function down(): void
    {
        throw new RuntimeException('DBA review required: preserve product review and approval records.');
    }
};
