<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('scorecard_prints', function (Blueprint $table) {
            $table->id();
            $table->foreignId('scorecard_id')->constrained()->restrictOnDelete();
            $table->foreignId('printed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('is_duplicate')->default(false);
            $table->timestamp('printed_at');
            $table->timestamps();

            $table->index(['scorecard_id', 'printed_at']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('scorecard_prints');
    }
};