<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('club_membership_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('club_membership_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('amount_cents');
            $table->date('paid_at');
            $table->string('description', 255)->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['club_membership_id', 'paid_at']);
        });
    }

    public function down(): void {
        Schema::dropIfExists('club_membership_payments');
    }
};