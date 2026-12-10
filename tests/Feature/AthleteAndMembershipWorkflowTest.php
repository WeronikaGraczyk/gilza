<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class AthleteAndMembershipWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseTrait;
    }

    protected function refreshDatabase(): void
    {
        if (config('database.default') !== 'pgsql') {
            throw new RuntimeException('Testy wymagają PostgreSQL.');
        }

        if (DB::connection()->getDatabaseName() !== 'gilza_test') {
            throw new RuntimeException(
                'BEZPIECZNIK: testy mogą działać wyłącznie na gilza_test.'
            );
        }

        $this->refreshDatabaseTrait();
    }

    private function makeUser(string $role = 'operator'): User
    {
        return User::create([
            'name' => 'Tester ' . Str::random(5),
            'email' => Str::uuid() . '@gilza-test.local',
            'password' => Hash::make('TestPassword123!'),
            'role' => $role,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    private function makeClub(string $name = null, bool $active = true): int
    {
        $now = now();

        return DB::table('clubs')->insertGetId([
            'name' => $name ?? 'Klub ' . Str::random(10),
            'short_name' => 'TEST',
            'city' => 'Pleszew',
            'is_active' => $active,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    private function athletePayload(int $clubId, array $overrides = []): array
    {
        return array_merge([
            'club_id' => $clubId,
            'first_name' => 'Jan',
            'last_name' => 'Testowy',
            'license_number' => 'LIC' . Str::upper(Str::random(12)),
            'numeric_license_number' => null,
            'card_uid' => null,
            'phone' => null,
            'email' => null,
        ], $overrides);
    }

    private function createAthlete(int $clubId, array $overrides = []): int
    {
        $payload = $this->athletePayload($clubId, $overrides);
        $now = now();

        $athleteId = DB::table('athletes')->insertGetId([
            'club_id' => $payload['club_id'],
            'first_name' => $payload['first_name'],
            'last_name' => $payload['last_name'],
            'license_number' => $payload['license_number'],
            'numeric_license_number' => $payload['numeric_license_number'],
            'card_uid' => $payload['card_uid'],
            'phone' => $payload['phone'],
            'email' => $payload['email'],
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        DB::table('club_memberships')->insert([
            'club_id' => $clubId,
            'athlete_id' => $athleteId,
            'joined_at' => now()->toDateString(),
            'left_at' => null,
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return $athleteId;
    }

    public function test_creating_athlete_also_creates_active_membership(): void
    {
        $user = $this->makeUser();
        $clubId = $this->makeClub();

        $payload = $this->athletePayload($clubId);

        $response = $this->actingAs($user)
            ->postJson('/api/athletes', $payload)
            ->assertCreated()
            ->assertJsonPath('athlete.first_name', 'Jan')
            ->assertJsonPath('athlete.last_name', 'Testowy')
            ->assertJsonPath('athlete.club.id', $clubId);

        $athleteId = $response->json('athlete.id');

        $this->assertDatabaseHas('athletes', [
            'id' => $athleteId,
            'club_id' => $clubId,
            'license_number' => $payload['license_number'],
            'is_active' => true,
        ]);

        $this->assertDatabaseHas('club_memberships', [
            'athlete_id' => $athleteId,
            'club_id' => $clubId,
            'is_active' => true,
            'left_at' => null,
        ]);
    }

    public function test_changing_athlete_club_preserves_old_membership_history(): void
    {
        $user = $this->makeUser();
        $oldClub = $this->makeClub('Klub poprzedni');
        $newClub = $this->makeClub('Klub nowy');
        $athleteId = $this->createAthlete($oldClub);

        $payload = $this->athletePayload($newClub, [
            'first_name' => 'Jan',
            'last_name' => 'Po zmianie',
        ]);

        $this->actingAs($user)
            ->putJson('/api/athletes/' . $athleteId, $payload)
            ->assertOk()
            ->assertJsonPath('athlete.club.id', $newClub);

        $this->assertDatabaseHas('athletes', [
            'id' => $athleteId,
            'club_id' => $newClub,
            'last_name' => 'Po zmianie',
        ]);

        $this->assertDatabaseHas('club_memberships', [
            'athlete_id' => $athleteId,
            'club_id' => $oldClub,
            'is_active' => false,
        ]);

        $this->assertDatabaseHas('club_memberships', [
            'athlete_id' => $athleteId,
            'club_id' => $newClub,
            'is_active' => true,
            'left_at' => null,
        ]);

        $this->assertSame(
            2,
            DB::table('club_memberships')
                ->where('athlete_id', $athleteId)
                ->count()
        );
    }

    public function test_updating_athlete_without_changing_club_does_not_duplicate_membership(): void
    {
        $user = $this->makeUser();
        $clubId = $this->makeClub();
        $athleteId = $this->createAthlete($clubId);

        $payload = $this->athletePayload($clubId, [
            'first_name' => 'Janusz',
            'last_name' => 'Zmieniony',
        ]);

        $this->actingAs($user)
            ->putJson('/api/athletes/' . $athleteId, $payload)
            ->assertOk();

        $this->assertSame(
            1,
            DB::table('club_memberships')
                ->where('athlete_id', $athleteId)
                ->where('is_active', true)
                ->count()
        );

        $this->assertSame(
            1,
            DB::table('club_memberships')
                ->where('athlete_id', $athleteId)
                ->count()
        );
    }

    public function test_deactivating_athlete_closes_active_membership(): void
    {
        $user = $this->makeUser();
        $clubId = $this->makeClub();
        $athleteId = $this->createAthlete($clubId);

        $this->actingAs($user)
            ->patchJson('/api/athletes/' . $athleteId . '/active', [
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('athlete.is_active', false);

        $this->assertDatabaseHas('athletes', [
            'id' => $athleteId,
            'is_active' => false,
        ]);

        $membership = DB::table('club_memberships')
            ->where('athlete_id', $athleteId)
            ->first();

        $this->assertNotNull($membership);
        $this->assertFalse((bool) $membership->is_active);
        $this->assertNotNull($membership->left_at);
    }

    public function test_reactivating_athlete_creates_new_membership_period(): void
    {
        $user = $this->makeUser();
        $clubId = $this->makeClub();
        $athleteId = $this->createAthlete($clubId);

        $this->actingAs($user)
            ->patchJson('/api/athletes/' . $athleteId . '/active', [
                'is_active' => false,
            ])
            ->assertOk();

        $this->actingAs($user)
            ->patchJson('/api/athletes/' . $athleteId . '/active', [
                'is_active' => true,
            ])
            ->assertOk()
            ->assertJsonPath('athlete.is_active', true);

        $this->assertDatabaseHas('athletes', [
            'id' => $athleteId,
            'is_active' => true,
        ]);

        $this->assertSame(
            2,
            DB::table('club_memberships')
                ->where('athlete_id', $athleteId)
                ->count()
        );

        $this->assertSame(
            1,
            DB::table('club_memberships')
                ->where('athlete_id', $athleteId)
                ->where('is_active', true)
                ->whereNull('left_at')
                ->count()
        );
    }

    public function test_membership_history_endpoint_returns_both_clubs(): void
    {
        $user = $this->makeUser();
        $oldClub = $this->makeClub('Historia klub A');
        $newClub = $this->makeClub('Historia klub B');
        $athleteId = $this->createAthlete($oldClub);

        $this->actingAs($user)
            ->putJson('/api/athletes/' . $athleteId, $this->athletePayload($newClub))
            ->assertOk();

        $response = $this->actingAs($user)
            ->getJson('/api/athletes/' . $athleteId . '/memberships')
            ->assertOk()
            ->assertJsonPath('athlete.id', $athleteId)
            ->assertJsonCount(2, 'memberships');

        $clubNames = collect($response->json('memberships'))
            ->pluck('club.name')
            ->all();

        $this->assertContains('Historia klub A', $clubNames);
        $this->assertContains('Historia klub B', $clubNames);
    }

    public function test_inactive_club_cannot_be_assigned_to_new_athlete(): void
    {
        $user = $this->makeUser();
        $clubId = $this->makeClub(null, false);

        $this->actingAs($user)
            ->postJson('/api/athletes', $this->athletePayload($clubId))
            ->assertUnprocessable();

        $this->assertDatabaseMissing('athletes', [
            'license_number' => $this->athletePayload($clubId)['license_number'],
        ]);
    }

    public function test_inactive_club_cannot_be_selected_when_changing_athlete_club(): void
    {
        $user = $this->makeUser();
        $activeClub = $this->makeClub();
        $inactiveClub = $this->makeClub(null, false);
        $athleteId = $this->createAthlete($activeClub);

        $payload = $this->athletePayload($inactiveClub);

        $this->actingAs($user)
            ->putJson('/api/athletes/' . $athleteId, $payload)
            ->assertUnprocessable();

        $this->assertDatabaseHas('athletes', [
            'id' => $athleteId,
            'club_id' => $activeClub,
        ]);
    }

    public function test_duplicate_license_number_is_rejected(): void
    {
        $user = $this->makeUser();
        $clubId = $this->makeClub();
        $license = 'DUPLICATE' . Str::upper(Str::random(8));

        $this->createAthlete($clubId, [
            'license_number' => $license,
        ]);

        $payload = $this->athletePayload($clubId, [
            'license_number' => $license,
        ]);

        $this->actingAs($user)
            ->postJson('/api/athletes', $payload)
            ->assertUnprocessable();

        $this->assertSame(
            1,
            DB::table('athletes')->where('license_number', $license)->count()
        );
    }

    public function test_duplicate_name_returns_warning_without_blocking_creation(): void
    {
        $user = $this->makeUser();
        $clubId = $this->makeClub();

        $this->createAthlete($clubId, [
            'first_name' => 'Jan',
            'last_name' => 'Kowalski',
        ]);

        $payload = $this->athletePayload($clubId, [
            'first_name' => 'Jan',
            'last_name' => 'Kowalski',
        ]);

        $this->actingAs($user)
            ->postJson('/api/athletes', $payload)
            ->assertCreated()
            ->assertJsonCount(1, 'warnings');
    }

    public function test_event_registration_snapshot_is_not_changed_by_later_athlete_edits(): void
    {
        $user = $this->makeUser();
        $oldClub = $this->makeClub('Snapshot klub stary');
        $newClub = $this->makeClub('Snapshot klub nowy');

        $athleteId = $this->createAthlete($oldClub, [
            'first_name' => 'Jan',
            'last_name' => 'Przed zmianą',
            'license_number' => 'SNAPSHOT' . Str::upper(Str::random(8)),
        ]);

        $now = now();

        $eventId = DB::table('events')->insertGetId([
            'name' => 'Zawody snapshot test',
            'location' => 'Pleszew',
            'start_date' => now()->toDateString(),
            'status' => 'in_progress',
            'registration_status' => 'open',
            'is_active' => false,
            'created_by' => $user->id,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $competitionId = DB::table('competitions')->insertGetId([
            'code' => 'SNAP' . Str::upper(Str::random(8)),
            'name' => 'Konkurencja snapshot',
            'type' => 'standard',
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $eventCompetitionId = DB::table('event_competitions')->insertGetId([
            'event_id' => $eventId,
            'competition_id' => $competitionId,
            'series_count' => 1,
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'configuration_snapshot' => json_encode([
                'type' => 'standard',
                'name' => 'Konkurencja snapshot',
            ]),
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $registrationId = DB::table('event_registrations')->insertGetId([
            'event_id' => $eventId,
            'athlete_id' => $athleteId,
            'first_name_snapshot' => 'Jan',
            'last_name_snapshot' => 'Przed zmianą',
            'license_number_snapshot' => 'SNAPSHOT-LIC',
            'numeric_license_number_snapshot' => null,
            'club_name_snapshot' => 'Snapshot klub stary',
            'club_short_name_snapshot' => 'TEST',
            'club_id_snapshot' => $oldClub,
            'is_referee' => false,
            'status' => 'registered',
            'registered_by' => $user->id,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        DB::table('event_starts')->insert([
            'event_registration_id' => $registrationId,
            'event_competition_id' => $eventCompetitionId,
            'price_cents' => 1000,
            'is_free' => false,
            'status' => 'active',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $this->actingAs($user)
            ->putJson('/api/athletes/' . $athleteId, $this->athletePayload($newClub, [
                'first_name' => 'Janusz',
                'last_name' => 'Po zmianie',
                'license_number' => 'NEW' . Str::upper(Str::random(10)),
            ]))
            ->assertOk();

        $this->assertDatabaseHas('athletes', [
            'id' => $athleteId,
            'first_name' => 'Janusz',
            'last_name' => 'Po zmianie',
            'club_id' => $newClub,
        ]);

        $this->assertDatabaseHas('event_registrations', [
            'id' => $registrationId,
            'first_name_snapshot' => 'Jan',
            'last_name_snapshot' => 'Przed zmianą',
            'license_number_snapshot' => 'SNAPSHOT-LIC',
            'club_name_snapshot' => 'Snapshot klub stary',
            'club_id_snapshot' => $oldClub,
        ]);
    }

    public function test_admin_can_create_update_and_deactivate_club(): void
    {
        $admin = $this->makeUser('admin');

        $this->actingAs($admin)
            ->postJson('/api/clubs', [
                'name' => 'Nowy klub testowy',
                'short_name' => 'NKT',
                'city' => 'Pleszew',
            ])
            ->assertCreated()
            ->assertJsonPath('club.name', 'Nowy klub testowy');

        $clubId = DB::table('clubs')
            ->where('name', 'Nowy klub testowy')
            ->value('id');

        $this->actingAs($admin)
            ->putJson('/api/clubs/' . $clubId, [
                'name' => 'Klub po zmianie',
                'short_name' => 'KZM',
                'city' => 'Poznań',
            ])
            ->assertOk()
            ->assertJsonPath('club.name', 'Klub po zmianie');

        $this->actingAs($admin)
            ->patchJson('/api/clubs/' . $clubId . '/active', [
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('club.is_active', false);

        $this->assertDatabaseHas('clubs', [
            'id' => $clubId,
            'name' => 'Klub po zmianie',
            'is_active' => false,
        ]);
    }

    public function test_operator_can_read_clubs_but_cannot_manage_them(): void
    {
        $operator = $this->makeUser('operator');
        $clubId = $this->makeClub();

        $this->actingAs($operator)
            ->getJson('/api/clubs')
            ->assertOk();

        $this->actingAs($operator)
            ->postJson('/api/clubs', [
                'name' => 'Klub operatora',
            ])
            ->assertForbidden();

        $this->actingAs($operator)
            ->patchJson('/api/clubs/' . $clubId . '/active', [
                'is_active' => false,
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('clubs', [
            'id' => $clubId,
            'is_active' => true,
        ]);
    }

    public function test_athlete_search_can_filter_by_club_and_active_status(): void
    {
        $user = $this->makeUser();
        $clubA = $this->makeClub();
        $clubB = $this->makeClub();

        $athleteA = $this->createAthlete($clubA, [
            'first_name' => 'Filtr',
            'last_name' => 'Aktywny',
        ]);

        $athleteB = $this->createAthlete($clubB, [
            'first_name' => 'Filtr',
            'last_name' => 'Nieaktywny',
        ]);

        DB::table('athletes')->where('id', $athleteB)->update([
            'is_active' => false,
        ]);

        $this->actingAs($user)
            ->getJson('/api/athletes?q=Filtr&club_id=' . $clubA . '&active=true')
            ->assertOk()
            ->assertJsonPath('data.0.id', $athleteA)
            ->assertJsonCount(1, 'data');
    }
}
