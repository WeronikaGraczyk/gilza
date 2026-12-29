<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('competitions', function (Blueprint $table) {
            $table->string('discipline', 20)->nullable()->index();
        });

        DB::table('competitions')
            ->whereIn('code', [
                'DEMO-K10', 'KCZ100', 'KCZ100S', 'KCZ200OP',
                'KCZ200', 'KCZ300', 'KSP-M', 'KSP',
            ])
            ->update(['discipline' => 'rifle']);

        DB::table('competitions')
            ->whereIn('code', ['DEMO-P10', 'PCZ', 'PM', 'PSP'])
            ->update(['discipline' => 'pistol']);

        DB::table('competitions')
            ->whereIn('code', ['DEMO-POPER', 'POP10', 'SLUG'])
            ->update(['discipline' => 'shotgun']);

        $now = now();

        DB::table('competitions')->updateOrInsert(
            ['code' => 'TRAP'],
            [
                'name' => 'TRAP - Strzelba',
                'type' => 'standard',
                'discipline' => 'shotgun',
                'shots_count' => 20,
                'scored_shots' => 20,
                'max_points_per_series' => 20,
                'max_x10_per_series' => 0,
                'time_limit_seconds' => null,
                'price_cents' => 4000,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ]
        );
    }

    public function down(): void
    {
        Schema::table('competitions', function (Blueprint $table) {
            $table->dropIndex(['discipline']);
            $table->dropColumn('discipline');
        });
    }
};