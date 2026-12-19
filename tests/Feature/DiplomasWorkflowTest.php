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
use App\Models\ResultSeries;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class DiplomasWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    private User $admin;
    private Club $club;
    private Event $event;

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
            'name' => 'Administrator dyplomów',
            'email' => 'diplomas-' . Str::random(10) . '@example.test',
            'password' => 'test-password-123',
            'role' => 'admin',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->actingAs($this->admin);

        $this->club = Club::create([
            'name' => 'Klub dyplomowy ' . Str::random(6),
            'short_name' => 'DYP',
            'city' => 'Pleszew',
            'is_active' => true,
        ]);

        $this->event = $this->makeEvent('Zawody dyplomowe', 'completed');
    }

    private function makeEvent(string $name, string $status = 'completed'): Event
    {
        return Event::create([
            'name' => $name,
            'location' => 'Pleszew',
            'start_date' => '2026-12-20',
            'end_date' => '2026-12-20',
            'organizer_name' => 'Gilza',
            'organizer_address' => 'Pleszew',
            'status' => $status,
            'registration_status' => 'closed',
            'is_active' => false,
            'created_by' => $this->admin->id,
        ]);
    }

    private function makeCompetition(
        string $type = 'standard',
        string $name = 'Konkurencja dyplomowa'
    ): EventCompetition {
        $competition = Competition::create([
            'code' => strtoupper(Str::random(10)),
            'name' => $name,
            'type' => $type,
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'is_active' => true,
        ]);

        return EventCompetition::create([
            'event_id' => $this->event->id,
            'competition_id' => $competition->id,
            'series_count' => 1,
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'price_cents' => 1000,
            'configuration_snapshot' => [
                'type' => $type,
                'name' => $name,
                'series_count' => 1,
            ],
        ]);
    }

    private function makeStart(
        EventCompetition $eventCompetition,
        string $firstName,
        string $lastName,
        int $points,
        int $x10,
        ?int $manualOrder = null
    ): EventStart {
        $athlete = Athlete::create([
            'club_id' => $this->club->id,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'license_number' => 'DYP-' . Str::upper(Str::random(12)),
            'is_active' => true,
        ]);

        $registration = EventRegistration::create([
            'event_id' => $this->event->id,
            'athlete_id' => $athlete->id,
            'first_name_snapshot' => $firstName,
            'last_name_snapshot' => $lastName,
            'license_number_snapshot' => $athlete->license_number,
            'numeric_license_number_snapshot' => null,
            'club_name_snapshot' => 'Klub z historii zgłoszenia',
            'club_short_name_snapshot' => 'HIST',
            'club_id_snapshot' => $this->club->id,
            'is_referee' => false,
            'status' => 'registered',
            'registered_by' => $this->admin->id,
        ]);

        $start = EventStart::create([
            'event_registration_id' => $registration->id,
            'event_competition_id' => $eventCompetition->id,
            'price_cents' => 1000,
            'is_free' => false,
            'status' => 'active',
        ]);

        $result = Result::create([
            'event_start_id' => $start->id,
            'points' => $points,
            'x10' => $x10,
            'manual_order' => $manualOrder,
            'entered_by' => $this->admin->id,
            'entered_at' => now(),
        ]);

        ResultSeries::create([
            'result_id' => $result->id,
            'series_number' => 1,
            'points' => $points,
            'x10' => $x10,
        ]);

        return $start;
    }

    public function test_diplomas_are_available_before_event_completion_when_results_are_complete(): void
    {
        $event = $this->makeEvent('Zawody jeszcze trwają', 'in_progress');

        $competition = $this->makeCompetition();
        $competition->event_id = $event->id;
        $competition->save();

        $this->makeStart($competition, 'Jan', 'Kowalski', 950, 5);

        $this->getJson('/api/events/' . $event->id . '/diplomas')
            ->assertOk()
            ->assertJsonPath('competitions.0.ready_for_diplomas', true);

        $this->get('/api/events/' . $event->id . '/diplomas/pdf?competition_id=' . $competition->id)
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
    }

    public function test_diploma_data_returns_classification_from_registration_snapshots(): void
    {
        $competition = $this->makeCompetition();

        $first = $this->makeStart($competition, 'Adam', 'Najlepszy', 990, 9);
        $second = $this->makeStart($competition, 'Bartek', 'Drugi', 950, 5);

        $first->registration->athlete->update([
            'first_name' => 'Zmienione',
            'last_name' => 'Dane',
        ]);

        $response = $this->getJson('/api/events/' . $this->event->id . '/diplomas');

        $response->assertOk()
            ->assertJsonPath('event.name', 'Zawody dyplomowe')
            ->assertJsonPath('competitions.0.name', 'Konkurencja dyplomowa')
            ->assertJsonPath('competitions.0.rows.0.start_id', $first->id)
            ->assertJsonPath('competitions.0.rows.0.full_name', 'Adam Najlepszy')
            ->assertJsonPath('competitions.0.rows.0.club', 'Klub z historii zgłoszenia')
            ->assertJsonPath('competitions.0.rows.0.place', 1)
            ->assertJsonPath('competitions.0.rows.1.start_id', $second->id)
            ->assertJsonPath('competitions.0.rows.1.place', 2);
    }

    public function test_unresolved_tie_is_excluded_from_diploma_classification(): void
    {
        $competition = $this->makeCompetition();

        $first = $this->makeStart($competition, 'Adam', 'Remis A', 950, 5);
        $second = $this->makeStart($competition, 'Bartek', 'Remis B', 950, 5);
        $third = $this->makeStart($competition, 'Celina', 'Trzecia', 900, 3);

        $response = $this->getJson('/api/events/' . $this->event->id . '/diplomas');

        $response->assertOk();

        $rows = collect($response->json('competitions.0.rows'));

        $this->assertCount(1, $rows);
        $this->assertSame($third->id, $rows->first()['start_id']);
        $this->assertFalse($rows->contains('start_id', $first->id));
        $this->assertFalse($rows->contains('start_id', $second->id));
    }

    public function test_resolved_tie_is_included_in_diploma_classification(): void
    {
        $competition = $this->makeCompetition();

        $first = $this->makeStart($competition, 'Adam', 'Remis A', 950, 5, 1);
        $second = $this->makeStart($competition, 'Bartek', 'Remis B', 950, 5, 2);

        $response = $this->getJson('/api/events/' . $this->event->id . '/diplomas');

        $response->assertOk();

        $rows = collect($response->json('competitions.0.rows'));

        $this->assertCount(2, $rows);
        $this->assertSame(
            [$first->id, $second->id],
            $rows->pluck('start_id')->all()
        );
    }

    public function test_pdf_can_be_generated_for_entire_competition(): void
    {
        $competition = $this->makeCompetition();

        $this->makeStart($competition, 'Adam', 'Laureat', 990, 9);

        $response = $this->get(
            '/api/events/' . $this->event->id .
            '/diplomas/pdf?competition_id=' . $competition->id
        );

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    public function test_pdf_can_be_generated_for_one_start(): void
    {
        $competition = $this->makeCompetition();

        $start = $this->makeStart($competition, 'Adam', 'Laureat', 990, 9);

        $response = $this->get(
            '/api/events/' . $this->event->id .
            '/diplomas/pdf?competition_id=' . $competition->id .
            '&start_id=' . $start->id
        );

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    public function test_pdf_rejects_competition_from_another_event_and_missing_start(): void
    {
        $competition = $this->makeCompetition();

        $this->get(
            '/api/events/' . $this->event->id .
            '/diplomas/pdf?competition_id=999999'
        )->assertNotFound();

        $this->get(
            '/api/events/' . $this->event->id .
            '/diplomas/pdf?competition_id=' . $competition->id .
            '&start_id=999999'
        )->assertStatus(422);
    }
}


