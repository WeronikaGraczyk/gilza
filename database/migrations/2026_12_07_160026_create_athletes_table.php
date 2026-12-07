<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('athletes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('club_id')->constrained()->restrictOnDelete();

            $table->string('first_name', 100);
            $table->string('last_name', 100);

            $table->string('license_number', 80)->unique();
            $table->string('numeric_license_number', 30)->nullable()->unique();
            $table->string('card_uid', 100)->nullable()->unique();

            $table->string('phone', 30)->nullable();
            $table->string('email', 190)->nullable();

            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['last_name', 'first_name']);
            $table->index(['club_id', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('athletes');
    }
};
