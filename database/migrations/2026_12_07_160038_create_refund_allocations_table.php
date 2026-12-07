<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('refund_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('refund_id')->constrained()->restrictOnDelete();
            $table->foreignId('payment_allocation_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('amount_cents');
            $table->timestamps();

            $table->index(['refund_id', 'payment_allocation_id']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('refund_allocations');
    }
};