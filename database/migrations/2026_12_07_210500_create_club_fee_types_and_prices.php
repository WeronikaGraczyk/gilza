<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('club_fee_types', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120)->unique();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('club_fee_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('club_fee_type_id')
                ->constrained('club_fee_types')
                ->restrictOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedInteger('amount_cents');
            $table->timestamps();

            $table->unique(['club_fee_type_id', 'year']);
        });

        Schema::table('club_membership_payments', function (Blueprint $table) {
            $table->foreignId('club_fee_type_id')
                ->nullable()
                ->constrained('club_fee_types')
                ->restrictOnDelete();

            $table->string('fee_type_name', 120)->nullable();
        });

        $membershipId = DB::table('club_fee_types')->insertGetId([
            'name' => 'Składka członkowska',
            'is_active' => true,
            'sort_order' => 10,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $licenseId = DB::table('club_fee_types')->insertGetId([
            'name' => 'Licencja zawodnicza',
            'is_active' => true,
            'sort_order' => 20,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $years = DB::table('club_membership_payments')
            ->distinct()
            ->pluck('fee_year')
            ->map(fn ($year) => (int) $year)
            ->push((int) date('Y'))
            ->unique();

        foreach ($years as $year) {
            DB::table('club_fee_prices')->insert([
                [
                    'club_fee_type_id' => $membershipId,
                    'year' => $year,
                    'amount_cents' => 50000,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'club_fee_type_id' => $licenseId,
                    'year' => $year,
                    'amount_cents' => 5000,
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }

        DB::table('club_membership_payments')
            ->where('fee_type', 'membership')
            ->update([
                'club_fee_type_id' => $membershipId,
                'fee_type_name' => 'Składka członkowska',
            ]);

        DB::table('club_membership_payments')
            ->where('fee_type', 'license')
            ->update([
                'club_fee_type_id' => $licenseId,
                'fee_type_name' => 'Licencja zawodnicza',
            ]);
    }

    public function down(): void
    {
        Schema::table('club_membership_payments', function (Blueprint $table) {
            $table->dropForeign(['club_fee_type_id']);
            $table->dropColumn(['club_fee_type_id', 'fee_type_name']);
        });

        Schema::dropIfExists('club_fee_prices');
        Schema::dropIfExists('club_fee_types');
    }
};