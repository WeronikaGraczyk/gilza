<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_start_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('points')->nullable();
            $table->unsignedInteger('x10')->nullable();
            $table->unsignedInteger('manual_order')->nullable();
            $table->foreignId('entered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('entered_at')->nullable();
            $table->timestamps();

            $table->unique('event_start_id');
            $table->index(['points', 'x10']);
            $table->index('manual_order');
        });
    }

    public function down(): void {
        Schema::dropIfExists('results');
    }
};