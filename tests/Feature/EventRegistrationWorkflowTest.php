<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Club;
use App\Models\Athlete;
use App\Models\Event;
use App\Models\Competition;
use App\Models\EventCompetition;
use App\Models\EventRegistration;
use App\Models\EventStart;
use App\Models\EventStartTransfer;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\Refund;
use App\Models\RefundAllocation;
use App\Models\Result;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class EventRegistrationWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    private User $operator;

    /**
     * Zabezpieczenie przed przypadkowym uruchomieniem
     * migracji testowych na właściwej bazie.
     */
    protected function refreshDatabase(): void
    {
        $connection = config('database.default');

        if ($connection !== 'pgsql') {
            throw new RuntimeException(
                'Testy Gilzy wymagają PostgreSQL.'
            );
        }

        $database = DB::connection()->getDatabaseName();

        if ($database !== 'gilza_test') {
            throw new RuntimeException(
                'STOP: testy mogą działać wyłącznie na gilza_test. '
                . 'Aktualna baza: ' . $database
            );
        }

        $this->refreshDatabaseWithLaravel();
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->operator = User::create([
            'name' => 'Operator testowy',
            'email' => 'operator-testowy@example.test',
            'password' => 'test-password-123',
            'role' => 'operator',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        Sanctum::actingAs($this->operator);
    }

    private function makeClub(): Club
    {
        return Club::create([
            'name' => 'Klub testowy ' . Str::random(8),
            'short_name' => 'TEST',
            'city' => 'Pleszew',
            'is_active' => true,
        ]);
    }

    private function makeAthlete(): Athlete
    {
        $club = $this->makeClub();

        return Athlete::create([
            'club_id' => $club->id,
            'first_name' => 'Anna',
            'last_name' => 'Testowa',
            'license_number' => 'T' . Str::upper(Str::random(12)),
            'numeric_license_number' => null,
            'card_uid' => null,
            'is_active' => true,
        ]);
    }

    private function makeEvent(string $name): Event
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

    private function makeCompetition(
        string $type = 'standard',
        int $price = 5000,
        string $discipline = 'rifle'
    ): Competition {
        return Competition::create([
            'code' => Str::upper(Str::random(12)),
            'name' => 'Konkurencja testowa',
            'type' => $type,
            'discipline' => $discipline,
            'shots_count' => 10,
            'scored_shots' => 10,
            'max_points_per_series' => 100,
            'max_x10_per_series' => 10,
            'time_limit_seconds' => $type === 'poper' ? 60 : null,
            'price_cents' => $price,
            'is_active' => true,
        ]);
    }
    private function attachCompetition(
        Event $event,
        Competition $competition,
        int $seriesCount = 1
    ): EventCompetition {
        return EventCompetition::create([
            'event_id' => $event->id,
            'competition_id' => $competition->id,
            'series_count' => $seriesCount,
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
                'discipline' => $competition->discipline,
                'shots_count' => $competition->shots_count,
                'scored_shots' => $competition->scored_shots,
                'max_points_per_series' => $competition->max_points_per_series,
                'max_x10_per_series' => $competition->max_x10_per_series,
                'time_limit_seconds' => $competition->time_limit_seconds,
                'price_cents' => $competition->price_cents,
            ],
        ]);
    }

    private function register(
        Event $event,
        Athlete $athlete,
        array $competitionIds,
        bool $isReferee = false
    ) {
        $snapshot = app(\App\Services\PzssLicenseService::class)
            ->snapshot($athlete);

        \App\Models\EventLicenseConfirmation::updateOrCreate(
            [
                'event_id' => $event->id,
                'athlete_id' => $athlete->id,
            ],
            [
                'status' => 'valid',
                'method' => 'manual',
                'checked_at' => now(),
                'expires_at' => null,
                'confirmed_by' => $this->operator->id,
                'response_data' => [
                    'snapshot' => $snapshot,
                ],
            ]
        );

        $response = $this->postJson(
            "/api/events/{$event->id}/registrations",
            [
                'athlete_id' => $athlete->id,
                'event_competition_ids' => $competitionIds,
                'is_referee' => $isReferee,
            ]
        );
return $response;
    }

    public function test_registration_creates_one_cash_payment_and_allocates_it_to_starts(): void
    {
        $event = $this->makeEvent('Zawody testowe');
        $athlete = $this->makeAthlete();

        $first = $this->attachCompetition(
            $event,
            $this->makeCompetition('standard', 5000)
        );

        $second = $this->attachCompetition(
            $event,
            $this->makeCompetition('standard', 7500)
        );

        $response = $this->register(
            $event,
            $athlete,
            [$first->id, $second->id]
        );

        $response->assertCreated()
            ->assertJsonPath('data.paid_cents', 12500)
            ->assertJsonPath('data.refunded_cents', 0);

        $this->assertDatabaseCount('event_registrations', 1);
        $this->assertDatabaseCount('event_starts', 2);
        $this->assertDatabaseCount('payments', 1);
        $this->assertDatabaseCount('payment_allocations', 2);
        $this->assertDatabaseCount('scorecards', 2);
        $this->assertDatabaseCount('results', 2);

        $this->assertDatabaseHas('payments', [
            'amount_cents' => 12500,
            'method' => 'cash',
            'event_registration_id' => $response->json('data.id'),
        ]);

        $this->assertDatabaseHas('event_registrations', [
            'first_name_snapshot' => 'Anna',
            'last_name_snapshot' => 'Testowa',
        ]);
    }

    public function test_referee_gets_five_free_starts_and_pays_for_the_sixth(): void
    {
        $event = $this->makeEvent('Zawody sędziowskie');
        $athlete = $this->makeAthlete();

        $competitionIds = [];

        for ($i = 0; $i < 6; $i++) {
            $competition = $this->attachCompetition(
                $event,
                $this->makeCompetition('standard', 5000)
            );

            $competitionIds[] = $competition->id;
        }

        $response = $this->register(
            $event,
            $athlete,
            $competitionIds,
            true
        );

        $response->assertCreated()
            ->assertJsonPath('data.paid_cents', 5000);

        $registrationId = $response->json('data.id');

        $this->assertSame(
            5,
            EventStart::where('event_registration_id', $registrationId)
                ->where('is_free', true)
                ->count()
        );

        $this->assertSame(
            1,
            EventStart::where('event_registration_id', $registrationId)
                ->where('is_free', false)
                ->count()
        );

        $this->assertDatabaseCount('payments', 1);
        $this->assertDatabaseCount('payment_allocations', 1);

        $this->assertDatabaseHas('payments', [
            'event_registration_id' => $registrationId,
            'amount_cents' => 5000,
            'method' => 'cash',
        ]);
    }

    public function test_withdrawing_paid_start_creates_full_refund(): void
    {
        $event = $this->makeEvent('Zawody ze zwrotem');
        $athlete = $this->makeAthlete();

        $competition = $this->attachCompetition(
            $event,
            $this->makeCompetition('standard', 8000)
        );

        $registrationResponse = $this->register(
            $event,
            $athlete,
            [$competition->id]
        );

        $registrationResponse->assertCreated();

        $registrationId = $registrationResponse->json('data.id');

        $start = EventStart::where(
            'event_registration_id',
            $registrationId
        )->firstOrFail();

        $response = $this->postJson(
            "/api/events/{$event->id}/registrations/{$registrationId}/starts/{$start->id}/withdraw"
        );

        $response->assertOk()
            ->assertJsonPath('refund_cents', 8000)
            ->assertJsonPath('data.refunded_cents', 8000);

        $this->assertDatabaseHas('event_starts', [
            'id' => $start->id,
            'status' => 'withdrawn',
        ]);

        $this->assertDatabaseCount('refunds', 1);
        $this->assertDatabaseCount('refund_allocations', 1);

        $this->assertDatabaseHas('refunds', [
            'amount_cents' => 8000,
        ]);

        $this->assertDatabaseHas('refund_allocations', [
            'payment_allocation_id' => PaymentAllocation::where(
                'event_start_id',
                $start->id
            )->value('id'),
            'amount_cents' => 8000,
        ]);

        // Drugie wycofanie tego samego startu nie może
        // utworzyć kolejnego zwrotu.
        $this->postJson(
            "/api/events/{$event->id}/registrations/{$registrationId}/starts/{$start->id}/withdraw"
        )->assertUnprocessable();

        $this->assertDatabaseCount('refunds', 1);
    }

    public function test_transfer_moves_existing_payment_allocation_without_new_payment_or_refund(): void
    {
        $sourceEvent = $this->makeEvent('Zawody źródłowe');
        $targetEvent = $this->makeEvent('Zawody docelowe');
        $athlete = $this->makeAthlete();

        $sourceCompetition = $this->attachCompetition(
            $sourceEvent,
            $this->makeCompetition('standard', 10000)
        );

        $targetCompetition = $this->attachCompetition(
            $targetEvent,
            $this->makeCompetition('standard', 10000)
        );

        $registrationResponse = $this->register(
            $sourceEvent,
            $athlete,
            [$sourceCompetition->id]
        );

        $registrationResponse->assertCreated();

        $sourceRegistrationId = $registrationResponse->json('data.id');

        $oldStart = EventStart::where(
            'event_registration_id',
            $sourceRegistrationId
        )->firstOrFail();

        $oldAllocation = PaymentAllocation::where(
            'event_start_id',
            $oldStart->id
        )->firstOrFail();

        $oldScorecardCode = DB::table('scorecards')
            ->where('event_start_id', $oldStart->id)
            ->value('code');

        $response = $this->postJson(
            "/api/events/{$sourceEvent->id}/registrations/{$sourceRegistrationId}/starts/{$oldStart->id}/transfer",
            [
                'target_event_id' => $targetEvent->id,
                'target_event_competition_id' => $targetCompetition->id,
                'reason' => 'Test przeniesienia',
            ]
        );

        $response->assertOk();

        $this->assertDatabaseHas('event_starts', [
            'id' => $oldStart->id,
            'status' => 'transferred',
        ]);

        $targetRegistration = EventRegistration::where(
            'event_id',
            $targetEvent->id
        )->where('athlete_id', $athlete->id)->firstOrFail();

        $newStart = EventStart::where(
            'event_registration_id',
            $targetRegistration->id
        )->firstOrFail();

        $this->assertSame('active', $newStart->status);

        $this->assertDatabaseHas('payment_allocations', [
            'id' => $oldAllocation->id,
            'event_start_id' => $newStart->id,
            'amount_cents' => 10000,
        ]);

        $newScorecardCode = DB::table('scorecards')
            ->where('event_start_id', $newStart->id)
            ->value('code');

        $this->assertNotSame($oldScorecardCode, $newScorecardCode);

        $this->assertDatabaseCount('payments', 1);
        $this->assertDatabaseCount('refunds', 0);
        $this->assertDatabaseCount('event_start_transfers', 1);

        $this->assertDatabaseHas('event_start_transfers', [
            'old_start_id' => $oldStart->id,
            'new_start_id' => $newStart->id,
            'from_registration_id' => $sourceRegistrationId,
            'to_registration_id' => $targetRegistration->id,
        ]);
    }

    public function test_transfer_allows_empty_poper_start_with_default_semi_auto_penalty(): void
    {
        $sourceEvent = $this->makeEvent('Zawody POPER źródłowe');
        $targetEvent = $this->makeEvent('Zawody POPER docelowe');
        $athlete = $this->makeAthlete();

        $sourceCompetition = $this->attachCompetition(
            $sourceEvent,
            $this->makeCompetition('poper', 10000)
        );

        $targetCompetition = $this->attachCompetition(
            $targetEvent,
            $this->makeCompetition('poper', 10000)
        );

        $registrationResponse = $this->register(
            $sourceEvent,
            $athlete,
            [$sourceCompetition->id]
        );

        $registrationResponse->assertCreated();

        $registrationId = $registrationResponse->json('data.id');

        $oldStart = EventStart::where(
            'event_registration_id',
            $registrationId
        )->firstOrFail();

        // Pusty wynik POPER ma domyślną karę 3000 ms,
        // ale nie oznacza to jeszcze wpisania wyniku.
        $this->assertDatabaseHas('poper_results', [
            'event_start_id' => $oldStart->id,
            'semi_auto_penalty_ms' => 3000,
        ]);

        $response = $this->postJson(
            "/api/events/{$sourceEvent->id}/registrations/{$registrationId}/starts/{$oldStart->id}/transfer",
            [
                'target_event_id' => $targetEvent->id,
                'target_event_competition_id' => $targetCompetition->id,
                'reason' => 'Test przeniesienia pustego startu POPER',
            ]
        );

        $response->assertOk();

        $this->assertDatabaseHas('event_starts', [
            'id' => $oldStart->id,
            'status' => 'transferred',
        ]);

        $targetRegistration = EventRegistration::where(
            'event_id',
            $targetEvent->id
        )->where('athlete_id', $athlete->id)->firstOrFail();

        $newStart = EventStart::where(
            'event_registration_id',
            $targetRegistration->id
        )->firstOrFail();

        $this->assertSame('active', $newStart->status);

        $this->assertDatabaseHas('poper_results', [
            'event_start_id' => $newStart->id,
        ]);

        $this->assertDatabaseCount('event_start_transfers', 1);
        $this->assertDatabaseCount('payments', 1);
        $this->assertDatabaseCount('refunds', 0);
    }
    public function test_transfer_is_rejected_when_standard_result_has_been_entered(): void
    {
        $sourceEvent = $this->makeEvent('Zawody źródłowe z wynikiem');
        $targetEvent = $this->makeEvent('Zawody docelowe z wynikiem');
        $athlete = $this->makeAthlete();

        $sourceCompetition = $this->attachCompetition(
            $sourceEvent,
            $this->makeCompetition('standard', 5000)
        );

        $targetCompetition = $this->attachCompetition(
            $targetEvent,
            $this->makeCompetition('standard', 5000)
        );

        $registrationResponse = $this->register(
            $sourceEvent,
            $athlete,
            [$sourceCompetition->id]
        );

        $registrationId = $registrationResponse->json('data.id');

        $start = EventStart::where(
            'event_registration_id',
            $registrationId
        )->firstOrFail();

        Result::where('event_start_id', $start->id)->update([
            'points' => 85,
            'x10' => 4,
            'entered_by' => $this->operator->id,
            'entered_at' => now(),
        ]);

        $response = $this->postJson(
            "/api/events/{$sourceEvent->id}/registrations/{$registrationId}/starts/{$start->id}/transfer",
            [
                'target_event_id' => $targetEvent->id,
                'target_event_competition_id' => $targetCompetition->id,
            ]
        );

        $response->assertUnprocessable();

        $this->assertDatabaseHas('event_starts', [
            'id' => $start->id,
            'status' => 'active',
        ]);

        $this->assertDatabaseCount('event_start_transfers', 0);
    }

    public function test_duplicate_registration_for_same_athlete_and_event_is_rejected(): void
    {
        $event = $this->makeEvent('Zawody bez duplikatów');
        $athlete = $this->makeAthlete();

        $competition = $this->attachCompetition(
            $event,
            $this->makeCompetition('standard', 5000)
        );

        $this->register(
            $event,
            $athlete,
            [$competition->id]
        )->assertCreated();

        $this->register(
            $event,
            $athlete,
            [$competition->id]
        )->assertUnprocessable();

        $this->assertDatabaseCount('event_registrations', 1);
        $this->assertDatabaseCount('payments', 1);
    }

    public function test_registration_is_rejected_when_event_registration_is_closed(): void
    {
        $event = $this->makeEvent('Zamknięte zawody');
        $event->update(['registration_status' => 'closed']);

        $athlete = $this->makeAthlete();

        $competition = $this->attachCompetition(
            $event,
            $this->makeCompetition('standard', 5000)
        );

        $this->register(
            $event,
            $athlete,
            [$competition->id]
        )->assertUnprocessable();

        $this->assertDatabaseCount('event_registrations', 0);
        $this->assertDatabaseCount('payments', 0);
    }

    public function test_eight_start_set_uses_normal_cash_registration(): void
    {
        $event = $this->makeEvent('Zestaw ośmiu startów');
        $athlete = $this->makeAthlete();

        $competitionIds = [];
        $disciplines = [
            'rifle', 'rifle', 'rifle', 'rifle',
            'pistol', 'pistol',
            'shotgun', 'shotgun',
        ];

        foreach ($disciplines as $discipline) {
            $competition = $this->makeCompetition(
                'standard',
                5000,
                $discipline
            );

            $eventCompetition = $this->attachCompetition(
                $event,
                $competition
            );

            $competitionIds[] = $eventCompetition->id;

            $this->assertSame(
                $discipline,
                $eventCompetition->fresh()->configuration_snapshot['discipline']
            );
        }

        $response = $this->register(
            $event,
            $athlete,
            $competitionIds
        );

        $response->assertCreated()
            ->assertJsonPath('data.paid_cents', 40000)
            ->assertJsonPath('data.refunded_cents', 0);

        $registrationId = $response->json('data.id');

        $this->assertSame(
            8,
            EventStart::where('event_registration_id', $registrationId)->count()
        );

        $this->assertSame(
            8,
            PaymentAllocation::whereHas('payment', function ($query) use ($registrationId) {
                $query->where('event_registration_id', $registrationId);
            })->count()
        );

        $this->assertDatabaseHas('payments', [
            'event_registration_id' => $registrationId,
            'amount_cents' => 40000,
            'method' => 'cash',
        ]);
    }
}


