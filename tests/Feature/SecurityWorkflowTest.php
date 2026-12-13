<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureUserHasRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Http\Request;
use RuntimeException;
use Tests\TestCase;

class SecurityWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    protected function refreshDatabase(): void
    {
        if (config('database.default') !== 'pgsql') {
            throw new RuntimeException('Testy wymagaja PostgreSQL.');
        }

        $database = DB::connection()->getDatabaseName();

        if ($database !== 'gilza_test') {
            throw new RuntimeException(
                'STOP: testy moga dzialac wylacznie na gilza_test. Aktualna baza: ' . $database
            );
        }

        $this->refreshDatabaseWithLaravel();
    }

    private function makeUser(bool $mustChangePassword = false): User
    {
        return User::create([
            'name' => 'Test Security',
            'email' => 'security-' . Str::random(12) . '@example.test',
            'password' => 'Old-password-123',
            'role' => 'admin',
            'is_active' => true,
            'must_change_password' => $mustChangePassword,
        ]);
    }

    public function test_user_with_required_password_change_is_blocked_by_role_middleware(): void
    {
        $user = $this->makeUser(true);

        $request = Request::create('/api/events', 'GET');
        $request->setUserResolver(fn () => $user);

        $middleware = new EnsureUserHasRole();

        $response = $middleware->handle(
            $request,
            fn () => response()->json(['passed' => true]),
            'admin',
            'operator'
        );

        $this->assertSame(403, $response->getStatusCode());

        $payload = json_decode($response->getContent(), true);

        $this->assertSame('password_change_required', $payload['code'] ?? null);
        $this->assertTrue($payload['must_change_password'] ?? false);
    }

    public function test_password_change_preserves_current_token_and_revokes_other_tokens(): void
    {
        $user = $this->makeUser(true);

        $currentToken = $user->createToken('current-session');
        $otherToken = $user->createToken('other-session');

        $response = $this->withToken($currentToken->plainTextToken)
            ->putJson('/api/change-password', [
                'current_password' => 'Old-password-123',
                'password' => 'New-password-456',
                'password_confirmation' => 'New-password-456',
            ]);

        $response->assertOk();

        $user->refresh();

        $this->assertFalse($user->must_change_password);
        $this->assertTrue(Hash::check('New-password-456', $user->password));

        $this->assertDatabaseHas('personal_access_tokens', [
            'id' => $currentToken->accessToken->id,
            'tokenable_id' => $user->id,
        ]);

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $otherToken->accessToken->id,
        ]);
    }
}