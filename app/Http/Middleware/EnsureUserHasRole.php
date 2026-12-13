<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (!$user) {
            abort(401, 'Wymagane jest zalogowanie.');
        }

        if (!in_array($user->role, $roles, true)) {
            abort(403, 'Nie masz uprawnien do wykonania tej operacji.');
        }

        if (!$user->is_active) {
            abort(403, 'Konto jest nieaktywne.');
        }

        if ($user->must_change_password) {
            return response()->json([
                'message' => 'Przed dalszym korzystaniem z aplikacji musisz zmienic haslo.',
                'code' => 'password_change_required',
                'must_change_password' => true,
            ], 403);
        }

        return $next($request);
    }
}