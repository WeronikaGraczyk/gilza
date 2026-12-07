<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('result_series', function (Blueprint $table) {
            $table->id();
            $table->foreignId('result_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('series_number');
            $table->unsignedInteger('points')->nullable();
            $table->unsignedInteger('x10')->nullable();
            $table->timestamps();

            $table->unique(['result_id', 'series_number']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('result_series');
    }
};