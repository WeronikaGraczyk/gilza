<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('poper_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_start_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('raw_time_ms')->nullable();
            $table->unsignedInteger('miss_count')->default(0);
            $table->unsignedInteger('procedure_count')->default(0);
            $table->unsignedInteger('no_shoot_count')->default(0);
            $table->unsignedInteger('bonus_count')->default(0);
            $table->boolean('semi_auto')->default(false);
            $table->unsignedInteger('semi_auto_penalty_ms')->default(3000);
            $table->unsignedInteger('final_time_ms')->nullable();
            $table->unsignedInteger('manual_order')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('entered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('entered_at')->nullable();
            $table->timestamps();

            $table->unique('event_start_id');
            $table->index('final_time_ms');
        });
    }

    public function down(): void {
        Schema::dropIfExists('poper_results');
    }
};