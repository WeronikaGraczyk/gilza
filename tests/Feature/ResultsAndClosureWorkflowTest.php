<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class ResultsAndClosureWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseTrait;
    }

    /**
     * Bezwzględny bezpiecznik: testy mogą czyścić wyłącznie gilza_test.
     */
    protected function refreshDatabase(): void
    {
        if (config('database.default') !== 'pgsql') {
            throw new RuntimeException(
                'Testy wymagają PostgreSQL. Baza nie została wyczyszczona.'
            );
        }

        if (DB::connection()->getDatabaseName() !== 'gilza_test') {
            throw new RuntimeException(
                'BEZPIECZNIK: testy mogą działać wyłącznie na bazie gilza_test.'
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

    /**
     * Tworzy komplet danych potrzebnych do testowania karty startowej.
     */
    private function makeFixture(
        string $type = 'standard',
        int $seriesCount = 2,
        string $startStatus = 'active'
    ): array {
        $now = now();

        $user = $this->makeUser('operator');

        $clubId = DB::table('clubs')->insertGetId([
            'name' => 'Klub testowy ' . Str::random(6),
            'short_name' => 'TEST',
            'city' => 'Pleszew',
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $athleteId = DB::table('athletes')->insertGetId([
            'club_id' => $clubId,
            'first_name' => 'Jan',
            'last_name' => 'Testowy',
            'license_number' => 'TEST-' . Str::uuid(),
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $eventId = DB::table('events')->insertGetId([
            'name' => 'Zawody testowe ' . Str::random(6),
            'location' => 'Pleszew',
            'start_date' => now()->toDateString(),
            'end_date' => now()->toDateString(),
            'status' => 'in_progress',
            'registration_status' => 'open',
            'is_active' => false,
            'created_by' => $user->id,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $competitionId = DB::table('competitions')->insertGetId([
            'code' => strtoupper(Str::random(12)),
            'name' => $type === 'poper' ? 'POPER testowy' : 'Standard testowy',
            'type' => $type,
            'shots_count' => 20,
            'scored_shots' => 20,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $snapshot = [
            'type' => $type,
            'name' => $type === 'poper' ? 'POPER testowy' : 'Standard testowy',
            'series_count' => $seriesCount,
            'shots_count' => 20,
            'scored_shots' => 20,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
        ];

        $eventCompetitionId = DB::table('event_competitions')->insertGetId([
            'event_id' => $eventId,
            'competition_id' => $competitionId,
            'series_count' => $seriesCount,
            'shots_count' => 20,
            'scored_shots' => 20,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'configuration_snapshot' => json_encode($snapshot),
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $registrationId = DB::table('event_registrations')->insertGetId([
            'event_id' => $eventId,
            'athlete_id' => $athleteId,
            'first_name_snapshot' => 'Jan',
            'last_name_snapshot' => 'Testowy',
            'license_number_snapshot' => 'TEST-LIC',
            'club_name_snapshot' => 'Klub testowy',
            'club_short_name_snapshot' => 'TEST',
            'club_id_snapshot' => $clubId,
            'is_referee' => false,
            'status' => 'registered',
            'registered_by' => $user->id,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $startId = DB::table('event_starts')->insertGetId([
            'event_registration_id' => $registrationId,
            'event_competition_id' => $eventCompetitionId,
            'price_cents' => 1000,
            'is_free' => false,
            'status' => $startStatus,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $code = (string) Str::uuid();

        $scorecardId = DB::table('scorecards')->insertGetId([
            'event_start_id' => $startId,
            'code' => $code,
            'is_printed' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        if ($type === 'poper') {
            DB::table('poper_results')->insert([
                'event_start_id' => $startId,
                'miss_count' => 0,
                'procedure_count' => 0,
                'no_shoot_count' => 0,
                'bonus_count' => 0,
                'semi_auto' => false,
                'semi_auto_penalty_ms' => 3000,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        } else {
            DB::table('results')->insert([
                'event_start_id' => $startId,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        return [
            'user' => $user,
            'club_id' => $clubId,
            'event_id' => $eventId,
            'competition_id' => $competitionId,
            'event_competition_id' => $eventCompetitionId,
            'registration_id' => $registrationId,
            'athlete_id' => $athleteId,
            'start_id' => $startId,
            'scorecard_id' => $scorecardId,
            'code' => $code,
            'type' => $type,
        ];
    }

    private function addAnotherStart(array $fixture, string $status): int
    {
        $now = now();

        $athleteId = DB::table('athletes')->insertGetId([
            'club_id' => $fixture['club_id'],
            'first_name' => 'Anna',
            'last_name' => 'Testowa',
            'license_number' => 'TEST-' . Str::uuid(),
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $registrationId = DB::table('event_registrations')->insertGetId([
            'event_id' => $fixture['event_id'],
            'athlete_id' => $athleteId,
            'first_name_snapshot' => 'Anna',
            'last_name_snapshot' => 'Testowa',
            'license_number_snapshot' => 'TEST-LIC-2',
            'club_name_snapshot' => 'Klub testowy',
            'club_short_name_snapshot' => 'TEST',
            'club_id_snapshot' => $fixture['club_id'],
            'is_referee' => false,
            'status' => 'registered',
            'registered_by' => $fixture['user']->id,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return DB::table('event_starts')->insertGetId([
            'event_registration_id' => $registrationId,
            'event_competition_id' => $fixture['event_competition_id'],
            'price_cents' => 1000,
            'is_free' => false,
            'status' => $status,
            'withdrawn_at' => $status === 'withdrawn' ? $now : null,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function test_standard_result_sums_series_and_records_operator(): void
    {
        $f = $this->makeFixture('standard', 2);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/result', [
                'series' => [
                    ['points' => 80, 'x10' => 8],
                    ['points' => 90, 'x10' => 9],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.points', 170)
            ->assertJsonPath('data.x10', 17);

        $this->assertDatabaseHas('results', [
            'event_start_id' => $f['start_id'],
            'points' => 170,
            'x10' => 17,
            'entered_by' => $f['user']->id,
        ]);

        $this->assertDatabaseHas('result_series', [
            'series_number' => 1,
            'points' => 80,
            'x10' => 8,
        ]);
        $this->assertDatabaseHas('result_series', [
            'series_number' => 2,
            'points' => 90,
            'x10' => 9,
        ]);

        $this->assertNotNull(
            DB::table('results')->where('event_start_id', $f['start_id'])->value('entered_at')
        );
    }

    public function test_standard_partial_series_does_not_create_false_total(): void
    {
        $f = $this->makeFixture('standard', 2);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/result', [
                'series' => [
                    ['points' => 80, 'x10' => 8],
                    ['points' => null, 'x10' => 7],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.points', null)
            ->assertJsonPath('data.x10', 15);

        $this->assertDatabaseHas('results', [
            'event_start_id' => $f['start_id'],
            'points' => null,
            'x10' => 15,
        ]);
    }

    public function test_standard_rejects_wrong_number_of_series(): void
    {
        $f = $this->makeFixture('standard', 2);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/result', [
                'series' => [
                    ['points' => 80, 'x10' => 8],
                ],
            ])
            ->assertUnprocessable();
    }

    public function test_standard_result_rejects_negative_values(): void
    {
        $f = $this->makeFixture('standard', 1);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/result', [
                'points' => -1,
                'x10' => 0,
            ])
            ->assertUnprocessable();
    }

    public function test_poper_calculates_penalties_and_final_time(): void
    {
        $f = $this->makeFixture('poper', 1);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/poper-result', [
                'raw_time_ms' => 20000,
                'miss_count' => 1,
                'procedure_count' => 1,
                'no_shoot_count' => 1,
                'bonus_count' => 1,
                'semi_auto' => true,
                'notes' => 'Test obliczenia',
            ])
            ->assertOk()
            ->assertJsonPath('data.raw_time_ms', 20000)
            ->assertJsonPath('data.semi_auto_penalty_ms', 3000)
            ->assertJsonPath('data.final_time_ms', 43000);

        $this->assertDatabaseHas('poper_results', [
            'event_start_id' => $f['start_id'],
            'raw_time_ms' => 20000,
            'miss_count' => 1,
            'procedure_count' => 1,
            'no_shoot_count' => 1,
            'bonus_count' => 1,
            'semi_auto' => true,
            'semi_auto_penalty_ms' => 3000,
            'final_time_ms' => 43000,
            'entered_by' => $f['user']->id,
        ]);

        $this->assertNotNull(
            DB::table('poper_results')->where('event_start_id', $f['start_id'])->value('entered_at')
        );
    }

    public function test_poper_without_semi_auto_does_not_add_semi_auto_penalty(): void
    {
        $f = $this->makeFixture('poper', 1);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/poper-result', [
                'raw_time_ms' => 15000,
                'miss_count' => 0,
                'procedure_count' => 0,
                'no_shoot_count' => 0,
                'bonus_count' => 0,
                'semi_auto' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.final_time_ms', 15000)
            ->assertJsonPath('data.semi_auto_penalty_ms', 0);
    }

    public function test_poper_rejects_invalid_time_and_penalty_counts(): void
    {
        $f = $this->makeFixture('poper', 1);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/poper-result', [
                'raw_time_ms' => 0,
                'miss_count' => -1,
                'procedure_count' => 0,
                'no_shoot_count' => 0,
                'bonus_count' => 0,
                'semi_auto' => false,
            ])
            ->assertUnprocessable();
    }

    public function test_standard_endpoint_rejects_poper_competition(): void
    {
        $f = $this->makeFixture('poper', 1);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/result', [
                'points' => 100,
                'x10' => 10,
            ])
            ->assertUnprocessable();
    }

    public function test_poper_endpoint_rejects_standard_competition(): void
    {
        $f = $this->makeFixture('standard', 1);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/poper-result', [
                'raw_time_ms' => 10000,
                'miss_count' => 0,
                'procedure_count' => 0,
                'no_shoot_count' => 0,
                'bonus_count' => 0,
                'semi_auto' => false,
            ])
            ->assertUnprocessable();
    }

    public function test_closure_is_blocked_when_active_start_has_no_result(): void
    {
        $f = $this->makeFixture('standard', 1);

        $this->actingAs($f['user'])
            ->postJson('/api/events/' . $f['event_id'] . '/complete')
            ->assertUnprocessable();

        $this->assertDatabaseHas('events', [
            'id' => $f['event_id'],
            'status' => 'in_progress',
            'registration_status' => 'open',
        ]);
    }

    public function test_withdrawn_and_transferred_starts_do_not_block_closure(): void
    {
        $f = $this->makeFixture('standard', 1, 'withdrawn');

        $this->addAnotherStart($f, 'transferred');

        $this->actingAs($f['user'])
            ->getJson('/api/events/' . $f['event_id'] . '/closure-check')
            ->assertOk()
            ->assertJsonPath('checks.active_starts', 0)
            ->assertJsonPath('checks.missing_results', 0)
            ->assertJsonPath('checks.transferred_starts', 1)
            ->assertJsonPath('checks.withdrawn_starts', 1)
            ->assertJsonPath('checks.results_complete', true);

        $this->actingAs($f['user'])
            ->postJson('/api/events/' . $f['event_id'] . '/complete')
            ->assertOk();

        $this->assertDatabaseHas('events', [
            'id' => $f['event_id'],
            'status' => 'completed',
            'registration_status' => 'closed',
            'is_active' => false,
        ]);
    }

    public function test_event_closes_when_all_active_starts_have_results_and_logs_action(): void
    {
        $f = $this->makeFixture('standard', 1);

        DB::table('results')
            ->where('event_start_id', $f['start_id'])
            ->update([
                'points' => 90,
                'x10' => 9,
                'entered_by' => $f['user']->id,
                'entered_at' => now(),
                'updated_at' => now(),
            ]);

        $this->actingAs($f['user'])
            ->postJson('/api/events/' . $f['event_id'] . '/complete')
            ->assertOk()
            ->assertJsonPath('event.status', 'completed')
            ->assertJsonPath('event.registration_status', 'closed')
            ->assertJsonPath('event.is_active', false);

        $this->assertDatabaseHas('event_closure_logs', [
            'event_id' => $f['event_id'],
            'user_id' => $f['user']->id,
            'action' => 'event_closed',
        ]);
    }

    public function test_only_admin_can_reopen_completed_event(): void
    {
        $f = $this->makeFixture('standard', 1);

        DB::table('events')->where('id', $f['event_id'])->update([
            'status' => 'completed',
            'registration_status' => 'closed',
            'is_active' => false,
        ]);

        $this->actingAs($f['user'])
            ->postJson('/api/events/' . $f['event_id'] . '/reopen')
            ->assertForbidden();

        $admin = $this->makeUser('admin');

        $this->actingAs($admin)
            ->postJson('/api/events/' . $f['event_id'] . '/reopen')
            ->assertOk()
            ->assertJsonPath('event.status', 'in_progress')
            ->assertJsonPath('event.registration_status', 'closed')
            ->assertJsonPath('event.is_active', false);

        $this->assertDatabaseHas('event_closure_logs', [
            'event_id' => $f['event_id'],
            'user_id' => $admin->id,
            'action' => 'event_reopened',
        ]);
    }

    public function test_standard_result_cannot_be_saved_after_event_closure(): void
    {
        $f = $this->makeFixture('standard', 1);

        DB::table('events')->where('id', $f['event_id'])->update([
            'status' => 'completed',
            'registration_status' => 'closed',
        ]);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/result', [
                'points' => 100,
                'x10' => 10,
            ])
            ->assertStatus(423);

        $this->assertDatabaseHas('results', [
            'event_start_id' => $f['start_id'],
            'points' => null,
            'x10' => null,
        ]);
    }

    public function test_poper_result_cannot_be_saved_after_event_closure(): void
    {
        $f = $this->makeFixture('poper', 1);

        DB::table('events')->where('id', $f['event_id'])->update([
            'status' => 'completed',
            'registration_status' => 'closed',
        ]);

        $this->actingAs($f['user'])
            ->putJson('/api/scorecards/' . $f['code'] . '/poper-result', [
                'raw_time_ms' => 15000,
                'miss_count' => 0,
                'procedure_count' => 0,
                'no_shoot_count' => 0,
                'bonus_count' => 0,
                'semi_auto' => false,
            ])
            ->assertStatus(423);

        $this->assertDatabaseHas('poper_results', [
            'event_start_id' => $f['start_id'],
            'raw_time_ms' => null,
            'final_time_ms' => null,
            'entered_at' => null,
        ]);
    }
}
