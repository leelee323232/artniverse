<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLE = 'product_category_specs';

    public function up(): void
    {
        if (! Schema::hasTable(self::TABLE)) {
            Schema::create(self::TABLE, function (Blueprint $table): void {
                $table->string('id', 100)->primary();
                $table->string('name');
                $table->string('name_zh');
                $table->decimal('base_cost', 10, 2);
                $table->unsignedInteger('min_order')->default(1);
                $table->boolean('has_min_quantity')->default(false);
                $table->json('print_zones');
                $table->json('specs');
                $table->string('design_source', 24);
                $table->text('template_file')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        $columns = array_column(Schema::getColumns(self::TABLE), null, 'name');
        foreach (['id', 'name', 'name_zh', 'base_cost', 'min_order', 'has_min_quantity',
            'print_zones', 'specs', 'design_source', 'template_file', 'is_active', 'created_at', 'updated_at'] as $column) {
            if (! isset($columns[$column])) {
                throw new RuntimeException(self::TABLE.".$column is missing; reconcile the existing ER before retrying.");
            }
        }

        // Template grouping is a label. The shop's category is selected separately at approval.
        $legacyCategory = $columns['category_id'] ?? null;
        if ($legacyCategory && ! $legacyCategory['nullable'] && $legacyCategory['default'] === null) {
            throw new RuntimeException('Existing product_category_specs.category_id requires a DBA decision before enabling template writes.');
        }

        foreach (['category_label', 'option_groups', 'stock_discount_tiers', 'sort_order', 'template_file_name', 'version', 'admin_request_hash'] as $column) {
            if (isset($columns[$column])) {
                continue;
            }
            Schema::table(self::TABLE, function (Blueprint $table) use ($column): void {
                match ($column) {
                    'category_label', 'template_file_name' => $table->string($column)->nullable(),
                    'option_groups', 'stock_discount_tiers' => $table->json($column)->nullable(),
                    'sort_order' => $table->unsignedInteger($column)->default(0),
                    'version' => $table->unsignedInteger($column)->default(1),
                    'admin_request_hash' => $table->char($column, 64)->nullable(),
                };
            });
        }
    }

    public function down(): void
    {
        throw new RuntimeException('DBA review required: preserve templates and their links to submitted products.');
    }
};
