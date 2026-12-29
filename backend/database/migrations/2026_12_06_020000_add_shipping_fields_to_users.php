<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The SiteGround SQL may already have installed some or all of these fields.
        if (Schema::hasColumn('users', 'address')) {
            if (Schema::hasColumn('users', 'address_line1')) {
                DB::table('users')
                    ->whereNotNull('address')
                    ->where(fn ($query) => $query->whereNull('address_line1')->orWhereRaw("TRIM(address_line1) = ''"))
                    ->update(['address_line1' => DB::raw('address')]);
                Schema::table('users', fn (Blueprint $table) => $table->dropColumn('address'));
            } else {
                Schema::table('users', fn (Blueprint $table) => $table->renameColumn('address', 'address_line1'));
            }
        }

        $lengths = [
            'first_name' => 40, 'last_name' => 40, 'country' => 2, 'postal_code' => 20,
            'state' => 60, 'city' => 60, 'address_line1' => 200, 'address_line2' => 100,
        ];
        $missing = array_diff_key($lengths, array_flip(Schema::getColumnListing('users')));
        if ($missing) {
            Schema::table('users', function (Blueprint $table) use ($missing): void {
                foreach ($missing as $column => $length) {
                    $table->string($column, $length)->nullable();
                }
            });
        }

        DB::table('users')
            ->where(fn ($query) => $query->whereNull('country')->orWhere('country', 'TW'))
            ->where(fn ($query) => $query->where('address_line1', 'like', '台灣 %')->orWhere('address_line1', 'like', '臺灣 %'))
            ->whereRaw("TRIM(SUBSTR(address_line1, 4)) <> ''")
            ->update(['country' => 'TW', 'address_line1' => DB::raw('TRIM(SUBSTR(address_line1, 4))')]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->renameColumn('address_line1', 'address');
            $table->dropColumn(['first_name', 'last_name', 'country', 'postal_code', 'state', 'city', 'address_line2']);
        });
    }
};
