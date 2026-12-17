<?php

namespace Tests\Feature;

use App\Models\Athlete;
use App\Models\Club;
use App\Models\Competition;
use App\Models\Event;
use App\Models\EventCompetition;
use App\Models\EventLicenseConfirmation;
use App\Models\User;
use App\Services\PzssLicenseService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class EventLicenseVerificationWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    private User $operator;

    protected function refreshDatabase(): void
    {
        if (config('database.default') !== 'pgsql') {
            throw new RuntimeException('Testy wymagają PostgreSQL.');
        }

        $database = DB::connection()->getDatabaseName();

        if ($database !== 'gilza_test') {
            throw new RuntimeException(
                'STOP: testy mogą działać wyłącznie na gilza_test. Aktualna baza: ' . $database
            );
        }

        $this->refreshDatabaseWithLaravel();
    }

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.pzss.url' => 'https://soz.pzss.org.pl/Integrations/Qualif',
            'services.pzss.timeout' => 8,
        ]);

        $this->operator = $this->makeUser('operator');
        Sanctum::actingAs($this->operator);
    }

    private function makeUser(string $role): User
    {
        return User::create([
            'name' => ucfirst($role) . ' testowy',
            'email' => $role . '-' . Str::random(10) . '@example.test',
            'password' => 'test-password-123',
            'role' => $role,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    private function makeAthlete(): Athlete
    {
        $club = Club::create([
            'name' => 'Klub testowy ' . Str::random(8),
            'short_name' => 'TEST',
            'pzss_club_id' => '987',
            'city' => 'Pleszew',
            'is_active' => true,
        ]);

        return Athlete::create([
            'club_id' => $club->id,
            'first_name' => 'Anna',
            'last_name' => 'Testowa',
            'license_number' => 'LIC-' . Str::upper(Str::random(10)),
            'numeric_license_number' => '123456',
            'card_uid' => 'UID-' . Str::upper(Str::random(10)),
            'is_active' => true,
        ]);
    }

    private function makeEvent(string $name = 'Zawody testowe'): Event
    {
        return Event::create([
            'name' => $name,
            'location' => 'Pleszew',
            'start_date' => now()->toDateString(),
            'end_date' => now()->toDateString(),
            'status' => 'in_progress',
            'registration_status' => 'open',
            'is_active' => false,
            'created_by' => $this->operator->id,
        ]);
    }

    private function makeCompetition(): EventCompetition
    {
        $competition = Competition::create([
            'code' => Str::upper(Str::random(12)),
            'name' => 'Konkurencja testowa',
            'type' => 'standard',
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'time_limit_seconds' => null,
            'price_cents' => 5000,
            'is_active' => true,
        ]);

        return EventCompetition::create([
            'event_id' => $this->makeEvent()->id,
            'competition_id' => $competition->id,
            'series_count' => 1,
            'shots_count' => $competition->shots_count,
            'scored_shots' => $competition->scored_shots,
            'max_points_per_series' => $competition->max_points_per_series,
            'max_x10_per_series' => $competition->max_x10_per_series,
            'time_limit_seconds' => $competition->time_limit_seconds,
            'price_cents' => $competition->price_cents,
            'configuration_snapshot' => [
                'code' => $competition->code,
                'name' => $competition->name,
                'type' => $competition->type,
                'shots_count' => $competition->shots_count,
                'scored_shots' => $competition->scored_shots,
                'max_points_per_series' => $competition->max_points_per_series,
                'max_x10_per_series' => $competition->max_x10_per_series,
                'time_limit_seconds' => $competition->time_limit_seconds,
                'price_cents' => $competition->price_cents,
            ],
        ]);
    }

    private function qrPayload(Athlete $athlete): string
    {
        $athlete->load('club');

        return json_encode([
            $athlete->first_name,
            $athlete->last_name,
            $athlete->license_number,
            $athlete->numeric_license_number,
            $athlete->card_uid,
            $athlete->club->short_name,
            $athlete->club->pzss_club_id,
        ], JSON_THROW_ON_ERROR);
    }

    private function fakeValidPzssResponse(): void
    {
        Http::fake([
            '*' => Http::response([
                'StatusId' => '1',
                'StatusName' => 'Licencja ważna',
                'Comments' => '',
                'ExpirationDate' => now()->addMonths(6)->toIso8601String(),
            ], 200),
        ]);
    }

    private function verify(Event $event, Athlete $athlete, ?string $payload = null)
    {
        return $this->postJson(
            "/api/events/{$event->id}/license-verification",
            [
                'athlete_id' => $athlete->id,
                'qr_payload' => $payload ?? $this->qrPayload($athlete),
            ]
        );
    }

    public function test_valid_pzss_verification_is_saved_in_database(): void
    {
        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $this->fakeValidPzssResponse();

        $response = $this->verify($event, $athlete);

        $response->assertOk()
            ->assertJson([
                'valid' => true,
                'status' => 'valid',
                'method' => 'pzss',
            ]);

        $this->assertDatabaseHas('event_license_confirmations', [
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'status' => 'valid',
            'method' => 'pzss',
            'pzss_status_id' => '1',
        ]);

        $this->assertNotNull(
            EventLicenseConfirmation::where('event_id', $event->id)
                ->where('athlete_id', $athlete->id)
                ->first()
                ->expires_at
        );
    }

    public function test_second_verification_uses_valid_cache_without_calling_pzss_again(): void
    {
        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $this->fakeValidPzssResponse();

        $first = $this->verify($event, $athlete);
        $first->assertOk()->assertJsonPath('valid', true);

        $second = $this->verify($event, $athlete);

        $second->assertOk()
            ->assertJson([
                'valid' => true,
                'cached' => true,
                'method' => 'pzss',
            ]);

        Http::assertSentCount(1);

        $this->assertDatabaseHas('event_license_confirmations', [
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'status' => 'valid',
            'method' => 'pzss',
        ]);
    }

    public function test_expired_cached_verification_requires_new_pzss_request(): void
    {
        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $snapshot = app(PzssLicenseService::class)->snapshot($athlete);

        EventLicenseConfirmation::create([
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'status' => 'valid',
            'method' => 'pzss',
            'pzss_status_id' => '1',
            'pzss_status_name' => 'Licencja ważna',
            'checked_at' => now()->subYear(),
            'expires_at' => now()->subDay(),
            'confirmed_by' => $this->operator->id,
            'response_data' => [
                'snapshot' => $snapshot,
                'pzss_response' => ['StatusId' => '1'],
            ],
        ]);

        $this->fakeValidPzssResponse();

        $response = $this->verify($event, $athlete);

        $response->assertOk()
            ->assertJson([
                'valid' => true,
                
            ]);

        Http::assertSentCount(1);
    }

    public function test_qr_data_mismatch_is_rejected_and_saved(): void
    {
        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $qr = json_decode($this->qrPayload($athlete), true);
        $qr[1] = 'InneNazwisko';

        $response = $this->verify(
            $event,
            $athlete,
            json_encode($qr, JSON_THROW_ON_ERROR)
        );

        $response->assertStatus(422)
            ->assertJson([
                'valid' => false,
                'status' => 'invalid',
            ]);

        $this->assertDatabaseHas('event_license_confirmations', [
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'status' => 'invalid',
            'method' => 'pzss',
        ]);

        Http::assertNothingSent();
    }

    public function test_malformed_qr_is_rejected(): void
    {
        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $response = $this->verify($event, $athlete, 'to-nie-jest-json');

        $response->assertStatus(422)
            ->assertJson([
                'valid' => false,
            ]);

        $this->assertDatabaseMissing('event_license_confirmations', [
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
        ]);

        Http::assertNothingSent();
    }

    public function test_admin_can_confirm_license_manually(): void
    {
        $admin = $this->makeUser('admin');
        Sanctum::actingAs($admin);

        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $response = $this->postJson(
            "/api/events/{$event->id}/license-manual-confirmation",
            [
                'athlete_id' => $athlete->id,
                'notes' => 'Sprawdzono dokument zawodnika.',
            ]
        );

        $response->assertOk()
            ->assertJson([
                'valid' => true,
                'status' => 'valid',
                'method' => 'manual',
            ]);

        $this->assertDatabaseHas('event_license_confirmations', [
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'status' => 'valid',
            'method' => 'manual',
            'confirmed_by' => $admin->id,
        ]);

        Http::assertNothingSent();
    }

    public function test_operator_cannot_confirm_license_manually(): void
    {
        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $response = $this->postJson(
            "/api/events/{$event->id}/license-manual-confirmation",
            [
                'athlete_id' => $athlete->id,
                'notes' => 'Sprawdzono dokument.',
            ]
        );

        $response->assertForbidden();

        $this->assertDatabaseMissing('event_license_confirmations', [
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
        ]);
    }

    public function test_admin_cannot_manually_override_qr_mismatch(): void
    {
        $admin = $this->makeUser('admin');
        Sanctum::actingAs($admin);

        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $qr = json_decode($this->qrPayload($athlete), true);
        $qr[1] = 'InneNazwisko';

        $this->verify(
            $event,
            $athlete,
            json_encode($qr, JSON_THROW_ON_ERROR)
        )->assertStatus(422);

        $manual = $this->postJson(
            "/api/events/{$event->id}/license-manual-confirmation",
            [
                'athlete_id' => $athlete->id,
                'notes' => 'Próba ręcznego nadpisania.',
            ]
        );

        $manual->assertStatus(422);

        $this->assertDatabaseHas('event_license_confirmations', [
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'status' => 'invalid',
            'method' => 'pzss',
        ]);
    }

    public function test_registration_is_blocked_without_license_confirmation(): void
    {
        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $competition = $this->makeCompetition();

        $response = $this->postJson(
            "/api/events/{$event->id}/registrations",
            [
                'athlete_id' => $athlete->id,
                'event_competition_ids' => [$competition->id],
                'is_referee' => false,
            ]
        );

        $response->assertStatus(422)
            ->assertJson([
                'license_verification_required' => true,
            ]);
    }

    public function test_registration_is_blocked_when_athlete_data_changes_after_manual_confirmation(): void
    {
        $admin = $this->makeUser('admin');
        Sanctum::actingAs($admin);

        $event = $this->makeEvent();
        $athlete = $this->makeAthlete();

        $this->postJson(
            "/api/events/{$event->id}/license-manual-confirmation",
            [
                'athlete_id' => $athlete->id,
                'notes' => 'Sprawdzono dokument.',
            ]
        )->assertOk();

        $athlete->update([
            'last_name' => 'ZmienioneNazwisko',
        ]);

        $competition = $this->makeCompetition();

        $response = $this->postJson(
            "/api/events/{$event->id}/registrations",
            [
                'athlete_id' => $athlete->id,
                'event_competition_ids' => [$competition->id],
                'is_referee' => false,
            ]
        );

        $response->assertStatus(422)
            ->assertJson([
                'license_verification_required' => true,
            ]);
    }
}


