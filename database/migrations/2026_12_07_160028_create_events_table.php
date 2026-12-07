<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();

            $table->string('name', 200);
            $table->string('location', 200);
            $table->date('start_date');
            $table->date('end_date')->nullable();

            $table->string('organizer_name', 200)->nullable();
            $table->string('organizer_address', 255)->nullable();

            $table->string('status', 30)->default('draft');
            $table->string('registration_status', 30)->default('closed');

            $table->boolean('is_active')->default(false);

            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->timestamps();

            $table->index(['start_date', 'status']);
            $table->index(['status', 'registration_status']);
        });

        DB::statement(
            'CREATE UNIQUE INDEX events_one_active_unique ON events (is_active) WHERE is_active = true'
        );
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS events_one_active_unique');
        Schema::dropIfExists('events');
    }
};
