<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower($credentials['email']))->first();
        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Nieprawidlowy adres e-mail lub haslo.'],
            ]);
        }

        if (! $user->is_active) {

            return response()->json([
                'message' => 'Konto jest nieaktywne.',
            ], 403);
        }

        $user->forceFill([
            'last_activity_at' => now(),
        ])->save();

        $token = $user->createToken('gilza-panel')->plainTextToken;

        return response()->json([
            'message' => 'Zalogowano pomyslnie.',
            'token' => $token,
            'user' => $user,
            'must_change_password' => $user->must_change_password,
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Wylogowano pomyslnie.',
        ]);
    }

    public function me(Request $request)
    {
        $user = $request->user();

        $user->forceFill([
            'last_activity_at' => now(),
        ])->save();

        return response()->json([
            'user' => $user,
            'must_change_password' => $user->must_change_password,
        ]);
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Aktualne haslo jest nieprawidlowe.'],
            ]);
        }

        $user->forceFill([
            'password' => $data['password'],
            'must_change_password' => false,
        ])->save();

        $currentToken = $user->currentAccessToken();

        if ($currentToken instanceof PersonalAccessToken) {
            $user->tokens()
                ->where('id', '!=', $currentToken->getKey())
                ->delete();
        } else {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => 'Haslo zostalo zmienione.',
        ]);
    }
}
