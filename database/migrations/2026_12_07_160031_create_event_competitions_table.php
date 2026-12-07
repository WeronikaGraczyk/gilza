<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('event_competitions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->restrictOnDelete();
            $table->foreignId('competition_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('series_count')->default(1);
            $table->unsignedInteger('shots_count');
            $table->unsignedInteger('scored_shots');
            $table->unsignedInteger('max_points_per_series');
            $table->unsignedInteger('max_x10_per_series');
            $table->unsignedInteger('time_limit_seconds')->nullable();
            $table->unsignedInteger('price_cents')->default(0);
            $table->jsonb('configuration_snapshot')->nullable();
            $table->timestamps();
            $table->unique(['event_id', 'competition_id']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('event_competitions');
    }
};