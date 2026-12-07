<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('competitions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('name', 180);
            $table->string('type', 30)->default('standard');

            $table->unsignedSmallInteger('shots_count')->default(10);
            $table->unsignedSmallInteger('scored_shots')->default(10);
            $table->unsignedSmallInteger('max_points_per_series')->default(100);
            $table->unsignedSmallInteger('max_x10_per_series')->default(10);
            $table->unsignedInteger('time_limit_seconds')->nullable();

            $table->unsignedInteger('price_cents')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['type', 'is_active']);
            $table->index('name');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('competitions');
    }
};
