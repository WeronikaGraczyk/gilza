<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('refund_allocations', function (Blueprint $table) {
            $table->unique(
                'payment_allocation_id',
                'refund_allocations_payment_allocation_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::table('refund_allocations', function (Blueprint $table) {
            $table->dropUnique(
                'refund_allocations_payment_allocation_unique'
            );
        });
    }
};