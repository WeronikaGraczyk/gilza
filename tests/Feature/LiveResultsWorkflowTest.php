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
use App\Models\PoperResult;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class LiveResultsWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    private Event $event;
    private Club $club;
    private User $admin;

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
            'name' => 'Administrator LIVE',
            'email' => 'live-' . Str::random(10) . '@example.test',
            'password' => 'test-password-123',
            'role' => 'admin',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->club = Club::create([
            'name' => 'Klub LIVE ' . Str::random(6),
            'short_name' => 'LIVE',
            'city' => 'Pleszew',
            'is_active' => true,
        ]);

        $this->event = $this->makeEvent('Zawody LIVE');
    }

    private function makeEvent(string $name): Event
    {
        return Event::create([
            'name' => $name,
            'location' => 'Pleszew',
            'start_date' => '2026-12-20',
            'end_date' => '2026-12-20',
            'organizer_name' => 'Gilza',
            'organizer_address' => 'Pleszew',
            'status' => 'in_progress',
            'registration_status' => 'closed',
            'is_active' => false,
            'created_by' => $this->admin->id,
        ]);
    }

    private function makeCompetition(string $type = 'standard', string $name = 'Konkurencja LIVE'): Competition
    {
        return Competition::create([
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
    }

    private function makeEventCompetition(
        Event $event,
        string $type = 'standard',
        string $name = 'Konkurencja LIVE'
    ): EventCompetition {
        $competition = $this->makeCompetition($type, $name);

        return EventCompetition::create([
            'event_id' => $event->id,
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
            ],
        ]);
    }

    private function makeStart(
        Event $event,
        EventCompetition $eventCompetition,
        string $firstName,
        string $lastName,
        string $status = 'active'
    ): EventStart {
        $athlete = Athlete::create([
            'club_id' => $this->club->id,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'license_number' => 'LIVE-' . Str::upper(Str::random(12)),
            'is_active' => true,
        ]);

        $registration = EventRegistration::create([
            'event_id' => $event->id,
            'athlete_id' => $athlete->id,
            'first_name_snapshot' => $firstName,
            'last_name_snapshot' => $lastName,
            'license_number_snapshot' => $athlete->license_number,
            'numeric_license_number_snapshot' => null,
            'club_name_snapshot' => 'Klub historyczny LIVE',
            'club_short_name_snapshot' => 'KHL',
            'club_id_snapshot' => $this->club->id,
            'is_referee' => false,
            'status' => 'registered',
            'registered_by' => $this->admin->id,
        ]);

        return EventStart::create([
            'event_registration_id' => $registration->id,
            'event_competition_id' => $eventCompetition->id,
            'price_cents' => 1000,
            'is_free' => false,
            'status' => $status,
            'withdrawn_at' => $status === 'withdrawn' ? now() : null,
        ]);
    }

    private function enterStandardResult(EventStart $start, int $points, int $x10 = 0): void
    {
        Result::create([
            'event_start_id' => $start->id,
            'points' => $points,
            'x10' => $x10,
            'entered_by' => $this->admin->id,
            'entered_at' => now(),
        ]);
    }

    private function enterPoperResult(
        EventStart $start,
        int $finalTime,
        int $rawTime,
        int $misses = 0,
        int $procedures = 0,
        int $noShoots = 0,
        int $bonuses = 0
    ): void {
        PoperResult::create([
            'event_start_id' => $start->id,
            'raw_time_ms' => $rawTime,
            'miss_count' => $misses,
            'procedure_count' => $procedures,
            'no_shoot_count' => $noShoots,
            'bonus_count' => $bonuses,
            'semi_auto' => false,
            'semi_auto_penalty_ms' => 0,
            'final_time_ms' => $finalTime,
            'entered_by' => $this->admin->id,
            'entered_at' => now(),
        ]);
    }

    public function test_live_event_list_is_public_and_contains_events_with_competitions(): void
    {
        $this->makeEventCompetition($this->event);

        $withoutCompetition = $this->makeEvent('Zawody bez konkurencji');

        $response = $this->getJson('/api/live/events');

        $response->assertOk()
            ->assertJsonFragment([
                'id' => $this->event->id,
                'name' => 'Zawody LIVE',
            ])
            ->assertJsonMissing([
                'id' => $withoutCompetition->id,
            ]);
    }

    public function test_live_shows_standard_results_in_points_and_x10_order(): void
    {
        $eventCompetition = $this->makeEventCompetition($this->event);

        $first = $this->makeStart($this->event, $eventCompetition, 'Adam', 'Pierwszy');
        $second = $this->makeStart($this->event, $eventCompetition, 'Bartek', 'Drugi');
        $third = $this->makeStart($this->event, $eventCompetition, 'Celina', 'Trzecia');

        $this->enterStandardResult($first, 950, 5);
        $this->enterStandardResult($second, 980, 2);
        $this->enterStandardResult($third, 980, 8);

        $response = $this->getJson('/api/live/events/' . $this->event->id);

        $response->assertOk()
            ->assertJsonPath('competitions.0.starts.0.first_name', 'Celina')
            ->assertJsonPath('competitions.0.starts.0.place', 1)
            ->assertJsonPath('competitions.0.starts.1.first_name', 'Bartek')
            ->assertJsonPath('competitions.0.starts.1.place', 2)
            ->assertJsonPath('competitions.0.starts.2.first_name', 'Adam')
            ->assertJsonPath('competitions.0.starts.2.place', 3)
            ->assertJsonPath('competitions.0.classified_count', 3);
    }

    public function test_live_assigns_shared_place_for_equal_standard_results(): void
    {
        $eventCompetition = $this->makeEventCompetition($this->event);

        $first = $this->makeStart($this->event, $eventCompetition, 'Adam', 'Remis A');
        $second = $this->makeStart($this->event, $eventCompetition, 'Bartek', 'Remis B');
        $third = $this->makeStart($this->event, $eventCompetition, 'Celina', 'Trzecia');

        $this->enterStandardResult($first, 980, 8);
        $this->enterStandardResult($second, 980, 8);
        $this->enterStandardResult($third, 970, 10);

        $response = $this->getJson('/api/live/events/' . $this->event->id);

        $response->assertOk();

        $starts = collect($response->json('competitions.0.starts'))->keyBy('id');

        $this->assertSame(1, $starts[$first->id]['place']);
        $this->assertSame(1, $starts[$second->id]['place']);
        $this->assertSame(3, $starts[$third->id]['place']);
    }

    public function test_live_shows_starts_without_results_but_does_not_classify_them(): void
    {
        $eventCompetition = $this->makeEventCompetition($this->event);

        $withResult = $this->makeStart($this->event, $eventCompetition, 'Adam', 'Wynik');
        $withoutResult = $this->makeStart($this->event, $eventCompetition, 'Bartek', 'Bez wyniku');

        $this->enterStandardResult($withResult, 900, 5);

        $response = $this->getJson('/api/live/events/' . $this->event->id);

        $response->assertOk()
            ->assertJsonPath('competitions.0.classified_count', 1)
            ->assertJsonPath('competitions.0.without_result_count', 1);

        $starts = collect($response->json('competitions.0.starts'))->keyBy('id');

        $this->assertTrue($starts[$withResult->id]['has_result']);
        $this->assertSame(1, $starts[$withResult->id]['place']);
        $this->assertFalse($starts[$withoutResult->id]['has_result']);
        $this->assertNull($starts[$withoutResult->id]['place']);
    }

    public function test_live_does_not_show_withdrawn_starts(): void
    {
        $eventCompetition = $this->makeEventCompetition($this->event);

        $active = $this->makeStart($this->event, $eventCompetition, 'Adam', 'Aktywny');
        $withdrawn = $this->makeStart(
            $this->event,
            $eventCompetition,
            'Bartek',
            'Wycofany',
            'withdrawn'
        );

        $this->enterStandardResult($active, 900, 5);
        $this->enterStandardResult($withdrawn, 1000, 10);

        $response = $this->getJson('/api/live/events/' . $this->event->id);

        $response->assertOk()
            ->assertJsonFragment(['id' => $active->id])
            ->assertJsonMissing(['id' => $withdrawn->id]);
    }

    public function test_live_uses_registration_snapshot_instead_of_current_athlete_profile(): void
    {
        $eventCompetition = $this->makeEventCompetition($this->event);
        $start = $this->makeStart($this->event, $eventCompetition, 'Imię', 'Historyczne');

        $start->registration->athlete->update([
            'first_name' => 'Nowe',
            'last_name' => 'Dane',
        ]);

        $this->enterStandardResult($start, 900, 5);

        $response = $this->getJson('/api/live/events/' . $this->event->id);

        $response->assertOk()
            ->assertJsonPath('competitions.0.starts.0.first_name', 'Imię')
            ->assertJsonPath('competitions.0.starts.0.last_name', 'Historyczne')
            ->assertJsonPath('competitions.0.starts.0.club_name', 'Klub historyczny LIVE');
    }

    public function test_live_orders_poper_by_final_time_and_calculates_percentage(): void
    {
        $eventCompetition = $this->makeEventCompetition(
            $this->event,
            'poper',
            'Pistolet dynamiczny'
        );

        $slower = $this->makeStart($this->event, $eventCompetition, 'Adam', 'Wolniejszy');
        $faster = $this->makeStart($this->event, $eventCompetition, 'Bartek', 'Szybszy');
        $unclassified = $this->makeStart($this->event, $eventCompetition, 'Celina', 'Bez wyniku');

        $this->enterPoperResult($slower, 12000, 10000, 1);
        $this->enterPoperResult($faster, 10000, 9500);
        
        PoperResult::create([
            'event_start_id' => $unclassified->id,
            'semi_auto' => false,
            'semi_auto_penalty_ms' => 0,
        ]);

        $response = $this->getJson('/api/live/events/' . $this->event->id);

        $response->assertOk()
            ->assertJsonPath('competitions.0.type', 'poper')
            ->assertJsonPath('competitions.0.starts.0.first_name', 'Bartek')
            ->assertJsonPath('competitions.0.starts.0.place', 1)
            ->assertJsonPath('competitions.0.starts.0.percentage', 100)
            ->assertJsonPath('competitions.0.starts.1.first_name', 'Adam')
            ->assertJsonPath('competitions.0.starts.1.place', 2)
            ->assertJsonPath('competitions.0.starts.1.percentage', 83.33)
            ->assertJsonPath('competitions.0.classified_count', 2)
            ->assertJsonPath('competitions.0.without_result_count', 1);
    }

    public function test_live_event_list_shows_only_in_progress_events(): void
    {
        $this->makeEventCompetition($this->event);

        $draft = $this->makeEvent('Zawody draft');
        $draft->update(['status' => 'draft']);
        $this->makeEventCompetition($draft);

        $planned = $this->makeEvent('Zawody planowane');
        $planned->update(['status' => 'planned']);
        $this->makeEventCompetition($planned);

        $completed = $this->makeEvent('Zawody zakonczone');
        $completed->update(['status' => 'completed']);
        $this->makeEventCompetition($completed);

        $response = $this->getJson('/api/live/events');

        $response->assertOk()
            ->assertJsonFragment(['id' => $this->event->id])
            ->assertJsonMissing(['id' => $draft->id])
            ->assertJsonMissing(['id' => $planned->id])
            ->assertJsonMissing(['id' => $completed->id]);
    }

    public function test_live_event_details_return_404_for_draft_and_planned_events(): void
    {
        $draft = $this->makeEvent('Szczegoly draft');
        $draft->update(['status' => 'draft']);
        $this->makeEventCompetition($draft);

        $planned = $this->makeEvent('Szczegoly planowane');
        $planned->update(['status' => 'planned']);
        $this->makeEventCompetition($planned);

        $this->getJson('/api/live/events/' . $draft->id)->assertNotFound();
        $this->getJson('/api/live/events/' . $planned->id)->assertNotFound();
    }

    public function test_live_event_details_return_404_for_completed_events(): void
    {
        $completed = $this->makeEvent('Szczegoly zakonczone');
        $completed->update(['status' => 'completed']);
        $this->makeEventCompetition($completed);

        $this->getJson('/api/live/events/' . $completed->id)->assertNotFound();
    }
    public function test_live_reading_does_not_create_or_modify_scorecards_or_results(): void
    {
        $eventCompetition = $this->makeEventCompetition($this->event);
        $start = $this->makeStart($this->event, $eventCompetition, 'Adam', 'Bez karty');

        $this->assertDatabaseCount('scorecards', 0);
        $this->assertDatabaseCount('results', 0);
        $this->assertDatabaseCount('poper_results', 0);

        $this->getJson('/api/live/events/' . $this->event->id)->assertOk();

        $this->assertDatabaseCount('scorecards', 0);
        $this->assertDatabaseCount('results', 0);
        $this->assertDatabaseCount('poper_results', 0);

        $this->assertDatabaseHas('event_starts', [
            'id' => $start->id,
            'status' => 'active',
        ]);
    }
}

