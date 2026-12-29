<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::table('competitions')
            ->where('code', 'SLUG')
            ->update([
                'shots_count' => 5,
                'scored_shots' => 5,
                'max_points_per_series' => 50,
                'max_x10_per_series' => 5,
                'price_cents' => 4000,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        // Nie przywracamy poprzednich parametrów, ponieważ były nieprawidłowe.
    }
};
