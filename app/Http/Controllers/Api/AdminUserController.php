<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AdminUserController extends Controller
{
    public function index()
    {
        return response()->json([
            'users' => User::query()
                ->select('id', 'name', 'email', 'role', 'is_active', 'must_change_password', 'last_activity_at', 'created_at')
                ->orderBy('name')
                ->get()
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:10'],
            'role' => ['required', Rule::in(['admin', 'operator'])],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => $data['role'],
            'is_active' => true,
            'must_change_password' => true,
        ]);

        return response()->json([
            'message' => 'Konto zostalo utworzone.',
            'user' => $user->only(['id', 'name', 'email', 'role', 'is_active', 'must_change_password']),
        ], 201);
    }

    public function resetPassword(Request $request, User $user)
    {
        $data = $request->validate([
            'password' => ['required', 'string', 'min:10'],
        ]);

        $user->forceFill([
            'password' => $data['password'],
            'must_change_password' => true,
        ])->save();

        // Uniewaznienie wszystkich dotychczasowych tokenow uzytkownika.
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Haslo zostalo zresetowane. Uzytkownik musi je zmienic przy nastepnym logowaniu.'
        ]);
    }

    public function setActive(Request $request, User $user)
    {
        if ($request->user()->id === $user->id) {
            return response()->json([
                'message' => 'Nie mozesz zablokowac wlasnego konta.'
            ], 422);
        }

        $data = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $canUpdate = DB::transaction(function () use ($user, $data) {
            if ($user->role === 'admin' && $user->is_active && !$data['is_active']) {
                $activeAdmins = User::query()
                    ->where('role', 'admin')
                    ->where('is_active', true)
                    ->lockForUpdate()
                    ->get(['id']);

                if ($activeAdmins->count() <= 1) {
                    return false;
                }
            }

            $user->forceFill([
                'is_active' => $data['is_active'],
            ])->save();

            return true;
        });

        if (!$canUpdate) {
            return response()->json([
                'message' => 'Nie można zablokować ostatniego aktywnego administratora.'
            ], 422);
        }

        if (!$user->is_active) {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => $user->is_active
                ? 'Konto zostalo aktywowane.'
                : 'Konto zostalo zablokowane.'
        ]);
    }
}