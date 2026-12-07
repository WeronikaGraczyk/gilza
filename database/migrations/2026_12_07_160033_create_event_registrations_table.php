<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('event_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->restrictOnDelete();
            $table->foreignId('athlete_id')->constrained()->restrictOnDelete();

            $table->string('first_name_snapshot', 100);
            $table->string('last_name_snapshot', 100);
            $table->string('license_number_snapshot', 80);
            $table->string('numeric_license_number_snapshot', 80)->nullable();
            $table->string('club_name_snapshot', 180);
            $table->string('club_short_name_snapshot', 80)->nullable();
            $table->unsignedBigInteger('club_id_snapshot')->nullable();

            $table->boolean('is_referee')->default(false);
            $table->string('status', 20)->default('registered');
            $table->foreignId('registered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['event_id', 'athlete_id']);
            $table->index(['event_id', 'status']);
            $table->index('athlete_id');
        });
    }

    public function down(): void {
        Schema::dropIfExists('event_registrations');
    }
};