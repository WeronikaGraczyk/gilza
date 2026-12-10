<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Event;
use App\Models\Club;
use App\Models\Athlete;
use App\Models\Competition;
use App\Models\EventCompetition;
use App\Models\EventRegistration;
use App\Models\EventStart;
use App\Models\Result;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class ReportsWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    private User $admin;
    private Club $club;
    private Event $event;
    private EventCompetition $eventCompetition;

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

        $this->admin = User::create([
            'name' => 'Administrator raportów',
            'email' => 'reports-' . Str::random(10) . '@example.test',
            'password' => 'test-password-123',
            'role' => 'admin',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->actingAs($this->admin);

        $this->club = Club::create([
            'name' => 'Klub raportowy ' . Str::random(6),
            'short_name' => 'RAP',
            'city' => 'Pleszew',
            'is_active' => true,
        ]);

        $this->event = $this->makeEvent('Zawody raportowe');

        $competition = Competition::create([
            'code' => strtoupper(Str::random(10)),
            'name' => 'Konkurencja raportowa',
            'type' => 'standard',
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'is_active' => true,
        ]);

        $this->eventCompetition = EventCompetition::create([
            'event_id' => $this->event->id,
            'competition_id' => $competition->id,
            'series_count' => 1,
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'configuration_snapshot' => [
                'type' => 'standard',
                'name' => 'Konkurencja raportowa',
                'series_count' => 1,
            ],
        ]);
    }

    private function makeEvent(string $name, string $date = '2026-12-20'): Event
    {
        return Event::create([
            'name' => $name,
            'location' => 'Pleszew',
            'start_date' => $date,
            'end_date' => $date,
            'organizer_name' => 'Gilza',
            'organizer_address' => 'Pleszew',
            'status' => 'completed',
            'registration_status' => 'closed',
            'is_active' => false,
            'created_by' => $this->admin->id,
        ]);
    }

    private function makeStart(
        string $firstName,
        string $lastName,
        int $points,
        int $x10,
        ?int $clubId = null,
        string $status = 'active',
        ?string $snapshotClubName = null
    ): EventStart {
        $clubId = $clubId ?? $this->club->id;

        $athlete = Athlete::create([
            'club_id' => $clubId,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'license_number' => 'RAP-' . Str::upper(Str::random(12)),
            'is_active' => true,
        ]);

        $club = Club::findOrFail($clubId);

        $registration = EventRegistration::create([
            'event_id' => $this->event->id,
            'athlete_id' => $athlete->id,
            'first_name_snapshot' => $firstName,
            'last_name_snapshot' => $lastName,
            'license_number_snapshot' => $athlete->license_number,
            'numeric_license_number_snapshot' => null,
            'club_name_snapshot' => $snapshotClubName ?? $club->name,
            'club_short_name_snapshot' => $club->short_name,
            'club_id_snapshot' => $clubId,
            'is_referee' => false,
            'status' => 'registered',
            'registered_by' => $this->admin->id,
        ]);

        $start = EventStart::create([
            'event_registration_id' => $registration->id,
            'event_competition_id' => $this->eventCompetition->id,
            'price_cents' => 1000,
            'is_free' => false,
            'status' => $status,
            'withdrawn_at' => $status === 'withdrawn' ? now() : null,
        ]);

        if ($status === 'active') {
            Result::create([
                'event_start_id' => $start->id,
                'points' => $points,
                'x10' => $x10,
                'entered_by' => $this->admin->id,
                'entered_at' => now(),
            ]);
        }

        return $start;
    }

    public function test_report_returns_correct_summary_and_grouped_statistics(): void
    {
        $first = $this->makeStart('Adam', 'Pierwszy', 990, 9);
        $second = $this->makeStart('Bartek', 'Drugi', 950, 5);

        $response = $this->getJson('/api/reports');

        $response->assertOk()
            ->assertJsonPath('summary.events', 1)
            ->assertJsonPath('summary.athletes', 2)
            ->assertJsonPath('summary.clubs', 1)
            ->assertJsonPath('summary.starts', 2)
            ->assertJsonPath('summary.results', 2)
            ->assertJsonPath('summary.without_result', 0)
            ->assertJsonPath('summary.podiums', 2)
            ->assertJsonPath('athletes.0.starts', 1)
            ->assertJsonPath('clubs.0.athletes', 2)
            ->assertJsonPath('competitions.0.starts', 2)
            ->assertJsonPath('competitions.0.results', 2);

        $this->assertSame(
            [$first->id, $second->id],
            collect($response->json('results'))->pluck('start_id')->all()
        );
    }

    public function test_report_uses_registration_snapshots_after_athlete_and_club_changes(): void
    {
        $start = $this->makeStart(
            'Adam',
            'Historyczny',
            980,
            8,
            null,
            'active',
            'Klub zapisany w historii'
        );

        $newClub = Club::create([
            'name' => 'Nowy klub zawodnika',
            'short_name' => 'NOWY',
            'city' => 'Poznań',
            'is_active' => true,
        ]);

        $start->registration->athlete->update([
            'first_name' => 'NoweImie',
            'last_name' => 'NoweNazwisko',
            'club_id' => $newClub->id,
        ]);

        $response = $this->getJson('/api/reports');

        $response->assertOk()
            ->assertJsonPath('results.0.full_name', 'Adam Historyczny')
            ->assertJsonPath('results.0.club', 'Klub zapisany w historii')
            ->assertJsonPath('athletes.0.name', 'Adam Historyczny')
            ->assertJsonPath('clubs.0.name', 'Klub zapisany w historii');
    }

    public function test_report_excludes_withdrawn_and_transferred_starts(): void
    {
        $active = $this->makeStart('Adam', 'Aktywny', 990, 9);
        $withdrawn = $this->makeStart(
            'Bartek',
            'Wycofany',
            900,
            3,
            null,
            'withdrawn'
        );
        $transferred = $this->makeStart(
            'Celina',
            'Przeniesiona',
            850,
            2,
            null,
            'transferred'
        );

        $response = $this->getJson('/api/reports');

        $response->assertOk()
            ->assertJsonPath('summary.starts', 1)
            ->assertJsonPath('summary.athletes', 1)
            ->assertJsonPath('summary.results', 1);

        $ids = collect($response->json('results'))->pluck('start_id')->all();

        $this->assertSame([$active->id], $ids);
        $this->assertNotContains($withdrawn->id, $ids);
        $this->assertNotContains($transferred->id, $ids);
    }

    public function test_report_filters_by_event_athlete_club_and_date(): void
    {
        $first = $this->makeStart('Adam', 'Filtrowany', 990, 9);

        $otherEvent = $this->makeEvent('Inne zawody', '2026-11-10');

        $otherCompetition = Competition::create([
            'code' => strtoupper(Str::random(10)),
            'name' => 'Inna konkurencja',
            'type' => 'standard',
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'is_active' => true,
        ]);

        $otherEventCompetition = EventCompetition::create([
            'event_id' => $otherEvent->id,
            'competition_id' => $otherCompetition->id,
            'series_count' => 1,
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'configuration_snapshot' => ['type' => 'standard'],
        ]);

        $otherAthlete = Athlete::create([
            'club_id' => $this->club->id,
            'first_name' => 'Inny',
            'last_name' => 'Zawodnik',
            'license_number' => 'RAP-' . Str::upper(Str::random(12)),
            'is_active' => true,
        ]);

        $otherRegistration = EventRegistration::create([
            'event_id' => $otherEvent->id,
            'athlete_id' => $otherAthlete->id,
            'first_name_snapshot' => 'Inny',
            'last_name_snapshot' => 'Zawodnik',
            'license_number_snapshot' => $otherAthlete->license_number,
            'club_name_snapshot' => $this->club->name,
            'club_short_name_snapshot' => $this->club->short_name,
            'club_id_snapshot' => $this->club->id,
            'is_referee' => false,
            'status' => 'registered',
            'registered_by' => $this->admin->id,
        ]);

        $otherStart = EventStart::create([
            'event_registration_id' => $otherRegistration->id,
            'event_competition_id' => $otherEventCompetition->id,
            'price_cents' => 1000,
            'is_free' => false,
            'status' => 'active',
        ]);

        Result::create([
            'event_start_id' => $otherStart->id,
            'points' => 800,
            'x10' => 2,
            'entered_by' => $this->admin->id,
            'entered_at' => now(),
        ]);

        $this->getJson('/api/reports?event_id=' . $this->event->id)
            ->assertOk()
            ->assertJsonPath('summary.starts', 1)
            ->assertJsonPath('results.0.start_id', $first->id);

        $this->getJson('/api/reports?athlete_id=' . $otherAthlete->id)
            ->assertOk()
            ->assertJsonPath('summary.starts', 1)
            ->assertJsonPath('results.0.start_id', $otherStart->id);

        $this->getJson('/api/reports?club_id=' . $this->club->id)
            ->assertOk()
            ->assertJsonPath('summary.starts', 2);

        $this->getJson('/api/reports?date_from=2026-12-01&date_to=2026-12-31')
            ->assertOk()
            ->assertJsonPath('summary.starts', 1);
    }

    public function test_csv_export_contains_headers_and_registration_snapshot_data(): void
    {
        $this->makeStart(
            'Adam',
            'Eksportowany',
            990,
            9,
            null,
            'active',
            'Klub CSV'
        );

        $response = $this->get('/api/reports/export/csv');

        $response->assertOk()
            ->assertHeader('Content-Type', 'text/csv; charset=UTF-8');

        $csv = $response->streamedContent();

        $this->assertStringContainsString('Zawody', $csv);
        $this->assertStringContainsString('Zawodnik', $csv);
        $this->assertStringContainsString('Adam Eksportowany', $csv);
        $this->assertStringContainsString('Klub CSV', $csv);
        $this->assertStringContainsString('990', $csv);
    }

    public function test_pdf_export_returns_valid_pdf_with_result_data(): void
    {
        $this->makeStart('Adam', 'PDF', 990, 9);

        $response = $this->get('/api/reports/export/pdf');

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF', $response->getContent());
    }
}

