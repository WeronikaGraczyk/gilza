<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('referees', function (Blueprint $table) {
            $table->id();
            $table->string('first_name', 100);
            $table->string('last_name', 100);
            $table->string('class', 20)->default('none');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index(['last_name', 'first_name']);
            $table->index('is_active');
        });
    }

    public function down(): void {
        Schema::dropIfExists('referees');
    }
};