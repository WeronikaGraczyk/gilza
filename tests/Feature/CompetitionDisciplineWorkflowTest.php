<?php

namespace Tests\Feature;

use App\Models\Competition;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class CompetitionDisciplineWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    protected function refreshDatabase(): void
    {
        if (config('database.default') !== 'pgsql') {
            throw new RuntimeException('Testy Gilzy wymagają PostgreSQL.');
        }

        $database = DB::connection()->getDatabaseName();

        if ($database !== 'gilza_test') {
            throw new RuntimeException(
                'STOP: testy mogą działać wyłącznie na gilza_test. Aktualna baza: ' . $database
            );
        }

        $this->refreshDatabaseWithLaravel();
    }

    private function makeUser(string $role): User
    {
        return User::create([
            'name' => 'Użytkownik testowy',
            'email' => $role . '-discipline@example.test',
            'password' => 'test-password-123',
            'role' => $role,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    private function validPayload(string $code = 'TEST-DISC'): array
    {
        return [
            'code' => $code,
            'name' => 'Konkurencja testowa',
            'type' => 'standard',
            'discipline' => 'rifle',
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'time_limit_seconds' => null,
            'price_cents' => 4000,
        ];
    }

    public function test_admin_can_create_competitions_in_all_three_disciplines(): void
    {
        Sanctum::actingAs($this->makeUser('admin'));

        foreach (['rifle', 'pistol', 'shotgun'] as $discipline) {
            $payload = $this->validPayload('TEST-' . strtoupper($discipline));
            $payload['discipline'] = $discipline;

            $this->postJson('/api/competitions', $payload)
                ->assertCreated()
                ->assertJsonPath('data.discipline', $discipline);

            $this->assertDatabaseHas('competitions', [
                'code' => $payload['code'],
                'discipline' => $discipline,
            ]);
        }
    }

    public function test_invalid_discipline_is_rejected(): void
    {
        Sanctum::actingAs($this->makeUser('admin'));

        $payload = $this->validPayload();
        $payload['discipline'] = 'archery';

        $this->postJson('/api/competitions', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['discipline']);

        $this->assertDatabaseMissing('competitions', [
            'code' => 'TEST-DISC',
        ]);
    }

    public function test_admin_can_change_competition_discipline(): void
    {
        Sanctum::actingAs($this->makeUser('admin'));

        $competition = Competition::create($this->validPayload('TEST-UPDATE'));

        $payload = $this->validPayload('TEST-UPDATE');
        $payload['discipline'] = 'shotgun';

        $this->putJson('/api/competitions/' . $competition->id, $payload)
            ->assertOk()
            ->assertJsonPath('data.discipline', 'shotgun');

        $this->assertDatabaseHas('competitions', [
            'id' => $competition->id,
            'discipline' => 'shotgun',
        ]);
    }

    public function test_operator_cannot_create_competitions(): void
    {
        Sanctum::actingAs($this->makeUser('operator'));

        $this->postJson('/api/competitions', $this->validPayload())
            ->assertForbidden();

        $this->assertDatabaseMissing('competitions', [
            'code' => 'TEST-DISC',
        ]);
    }
}