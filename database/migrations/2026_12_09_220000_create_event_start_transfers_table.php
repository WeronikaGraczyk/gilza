<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_start_transfers', function (Blueprint $table) {
            $table->id();

            $table->foreignId('old_start_id')
                ->unique()
                ->constrained('event_starts')
                ->restrictOnDelete();

            $table->foreignId('new_start_id')
                ->constrained('event_starts')
                ->restrictOnDelete();

            $table->foreignId('from_registration_id')
                ->constrained('event_registrations')
                ->restrictOnDelete();

            $table->foreignId('to_registration_id')
                ->constrained('event_registrations')
                ->restrictOnDelete();

            $table->foreignId('from_event_competition_id')
                ->constrained('event_competitions')
                ->restrictOnDelete();

            $table->foreignId('to_event_competition_id')
                ->constrained('event_competitions')
                ->restrictOnDelete();

            $table->string('from_scorecard_code', 100)->nullable();
            $table->string('to_scorecard_code', 100)->nullable();

            $table->foreignId('transferred_by')
                ->constrained('users')
                ->restrictOnDelete();

            $table->timestamp('transferred_at');
            $table->string('reason', 1000)->nullable();
            $table->timestamps();

            $table->index('new_start_id');
            $table->index('from_registration_id');
            $table->index('to_registration_id');
            $table->index('transferred_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_start_transfers');
    }
};