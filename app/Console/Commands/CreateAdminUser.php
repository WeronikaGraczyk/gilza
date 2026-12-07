<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;

class CreateAdminUser extends Command
{
    protected $signature = 'gilza:create-admin';

    protected $description = 'Tworzy konto administratora systemu Gilza';

    public function handle(): int
    {
        $name = trim($this->ask('Imie i nazwisko administratora'));
        $email = strtolower(trim($this->ask('Adres e-mail')));

        if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('Podano nieprawidlowe dane.');
            return self::FAILURE;
        }

        if (User::where('email', $email)->exists()) {
            $this->error('Uzytkownik z tym adresem e-mail juz istnieje.');
            return self::FAILURE;
        }

        do {
            $password = $this->secret('Haslo (minimum 12 znakow)');
            $confirmation = $this->secret('Powtorz haslo');

            if (strlen($password) < 12) {
                $this->error('Haslo musi miec minimum 12 znakow.');
                continue;
            }

            if ($password !== $confirmation) {
                $this->error('Hasla nie sa identyczne.');
                continue;
            }

            break;
        } while (true);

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