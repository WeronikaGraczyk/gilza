<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::table('competitions')
            ->where('code', 'SLUG')
            ->update([
                'max_points_per_series' => 50,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        // Nie przywracamy nieznanej wcześniejszej wartości.
    }
};
