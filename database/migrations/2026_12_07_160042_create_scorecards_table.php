<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('scorecards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_start_id')->constrained()->restrictOnDelete();
            $table->uuid('code')->unique();
            $table->boolean('is_printed')->default(false);
            $table->timestamp('first_printed_at')->nullable();
            $table->timestamps();

            $table->unique('event_start_id');
        });
    }

    public function down(): void {
        Schema::dropIfExists('scorecards');
    }
};