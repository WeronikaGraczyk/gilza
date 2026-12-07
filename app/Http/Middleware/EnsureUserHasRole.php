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

        return $next($request);
    }
}