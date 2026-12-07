<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class CreateFirstAdmin extends Command
{
    protected $signature = 'gilza:create-admin';

    protected $description = 'Tworzy pierwsze konto administratora';

    public function handle(): int
    {
        if (User::where('role', 'admin')->exists()) {
            $this->error('Administrator juz istnieje. Nie mozna utworzyc kolejnego pierwszego administratora ta komenda.');
            return self::FAILURE;
        }

        $name = trim($this->ask('Imie i nazwisko administratora'));
        $email = strtolower(trim($this->ask('Adres e-mail')));

        if ($name === '' || strlen($name) > 255) {
            $this->error('Nieprawidlowe imie i nazwisko.');
            return self::FAILURE;
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || User::where('email', $email)->exists()) {
            $this->error('Nieprawidlowy lub zajety adres e-mail.');
            return self::FAILURE;
        }

        $password = $this->secret('Haslo (minimum 12 znakow)');
        $confirmation = $this->secret('Powtorz haslo');

        if (strlen($password) < 12 || $password !== $confirmation) {
            $this->error('Hasla musza byc identyczne i miec minimum 12 znakow.');
            return self::FAILURE;
        }

        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => Hash::make($password),
            'role' => 'admin',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->newLine();
        $this->info('Konto administratora zostalo utworzone.');
        $this->line('ID: ' . $user->id);
        $this->line('E-mail: ' . $user->email);
        $this->line('Rola: administrator');

        return self::SUCCESS;
    }
}