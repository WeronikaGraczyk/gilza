<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('event_license_confirmations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->restrictOnDelete();
            $table->foreignId('athlete_id')->constrained()->restrictOnDelete();
            $table->string('status', 20);
            $table->string('method', 20);
            $table->string('pzss_status_id', 20)->nullable();
            $table->string('pzss_status_name', 100)->nullable();
            $table->timestamp('checked_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->foreignId('confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->jsonb('response_data')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'athlete_id']);
            $table->index(['event_id', 'status']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('event_license_confirmations');
    }
};