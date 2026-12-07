<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('event_referee_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->restrictOnDelete();
            $table->foreignId('referee_id')->constrained()->restrictOnDelete();
            $table->foreignId('referee_function_id')->constrained()->restrictOnDelete();
            $table->boolean('show_on_first_page')->default(false);
            $table->timestamps();
            $table->unique(['event_id', 'referee_id']);
            $table->index(['event_id', 'referee_function_id']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('event_referee_assignments');
    }
};