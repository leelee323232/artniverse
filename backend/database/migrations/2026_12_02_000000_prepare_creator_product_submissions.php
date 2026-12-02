<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLE = 'creator_product_submissions';

    public function up(): void
    {
        if (! Schema::hasTable(self::TABLE)) {
            Schema::create(self::TABLE, function (Blueprint $table): void {
                $table->id();
                $table->foreignId('creator_id')->constrained('creators')->restrictOnDelete();
                // Formal templates will be linked when their backend is available.
                $table->string('category_spec_id')->nullable();
                $table->string('design_source', 24);
                $table->text('template_file')->nullable();
                $table->string('product_type', 16)->default('general');
                $table->text('custom_product_request')->nullable();
                $table->string('name');
                $table->text('description')->nullable();
                $table->text('note')->nullable();
                $table->decimal('selling_price', 10, 2);
                $table->boolean('want_pre_order')->default(false);
                $table->unsignedInteger('pre_order_quantity')->default(0);
                $table->string('status', 20)->default('pending');
                $table->timestamps();
                $table->index(['creator_id', 'created_at']);
            });
        }

        $columns = array_column(Schema::getColumns(self::TABLE), null, 'name');
        foreach (['id', 'creator_id', 'category_spec_id', 'design_source', 'template_file',
            'product_type', 'custom_product_request', 'name', 'description', 'note',
            'selling_price', 'want_pre_order', 'pre_order_quantity', 'status', 'created_at', 'updated_at'] as $column) {
            if (! isset($columns[$column])) {
                throw new RuntimeException(self::TABLE.".$column is missing; reconcile the existing ER before retrying.");
            }
        }

        $category = $columns['category_spec_id'];
        if (! $category['nullable']) {
            // Preserve the existing length and collation, including on installations with a template FK.
            if (! preg_match('/^varchar\((\d+)\)$/i', $category['type'], $matches)) {
                throw new RuntimeException(self::TABLE.'.category_spec_id must be a nullable varchar for provisional submissions.');
            }
            Schema::table(self::TABLE, function (Blueprint $table) use ($category, $matches): void {
                $column = $table->string('category_spec_id', (int) $matches[1])->nullable()->change();
                if (! empty($category['collation'])) {
                    $column->collation($category['collation']);
                }
                if (! empty($category['comment'])) {
                    $column->comment($category['comment']);
                }
            });
        }

        foreach (['requested_template', 'template_file_name', 'template_file_size', 'request_key', 'request_hash'] as $column) {
            if (isset($columns[$column])) {
                continue;
            }
            Schema::table(self::TABLE, function (Blueprint $table) use ($column): void {
                match ($column) {
                    'requested_template' => $table->json($column)->nullable(),
                    'template_file_name' => $table->string($column)->nullable(),
                    'template_file_size' => $table->unsignedInteger($column)->nullable(),
                    'request_key', 'request_hash' => $table->char($column, 64)->nullable(),
                };
            });
        }
        if (! Schema::hasIndex(self::TABLE, ['request_key'], 'unique')) {
            Schema::table(self::TABLE, fn (Blueprint $table) => $table->unique('request_key', 'creator_product_submission_request_unique'));
        }
    }

    public function down(): void
    {
        throw new RuntimeException('DBA review required: preserve product submissions and their original design files.');
    }
};
