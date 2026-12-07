<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('event_starts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_registration_id')->constrained()->restrictOnDelete();
            $table->foreignId('event_competition_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('price_cents')->default(0);
            $table->boolean('is_free')->default(false);
            $table->string('free_reason', 100)->nullable();
            $table->string('status', 20)->default('active');
            $table->timestamp('withdrawn_at')->nullable();
            $table->timestamps();

            $table->unique(['event_registration_id', 'event_competition_id']);
            $table->index(['event_competition_id', 'status']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('event_starts');
    }
};