<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('club_membership_payments', function (Blueprint $table) {
            $table->string('fee_type', 30)->default('membership');
            $table->unsignedSmallInteger('fee_year')->default((int) date('Y'));
        });

        DB::table('club_membership_payments')
            ->whereRaw("LOWER(COALESCE(description, '')) LIKE ?", ['%licencja%'])
            ->update(['fee_type' => 'license']);

        DB::statement("
            UPDATE club_membership_payments
            SET fee_year = EXTRACT(YEAR FROM paid_at)::integer
        ");

        Schema::table('club_membership_payments', function (Blueprint $table) {
            $table->index(
                ['club_membership_id', 'fee_type', 'fee_year'],
                'club_membership_payments_fee_lookup'
            );
        });
    }

    public function down(): void
    {
        Schema::table('club_membership_payments', function (Blueprint $table) {
            $table->dropIndex('club_membership_payments_fee_lookup');
            $table->dropColumn(['fee_type', 'fee_year']);
        });
    }
};