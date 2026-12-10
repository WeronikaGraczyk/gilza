<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Event;
use App\Models\Referee;
use App\Models\RefereeFunction;
use App\Models\EventRefereeAssignment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class RefereeWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    private User $admin;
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

        $this->admin = $this->makeUser('admin');
        Sanctum::actingAs($this->admin);

        $this->event = $this->makeEvent('Zawody testowe');
    }

    private function makeUser(string $role): User
    {
        return User::create([
            'name' => ucfirst($role) . ' testowy',
            'email' => $role . '-referee-' . Str::random(10) . '@example.test',
            'password' => 'test-password-123',
            'role' => $role,
            'is_active' => true,
            'must_change_password' => false,
        ]);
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
            'status' => 'draft',
            'registration_status' => 'closed',
            'is_active' => false,
            'created_by' => $this->admin->id,
        ]);
    }

    private function makeReferee(array $attributes = []): Referee
    {
        return Referee::create(array_merge([
            'first_name' => 'Jan',
            'last_name' => 'Sędzia',
            'class' => 'II',
            'is_active' => true,
        ], $attributes));
    }

    private function makeFunction(array $attributes = []): RefereeFunction
    {
        return RefereeFunction::create(array_merge([
            'name' => 'Sędzia główny',
            'show_on_first_page' => true,
            'is_active' => true,
        ], $attributes));
    }

    private function assignmentData(
        int $refereeId,
        int $functionId,
        bool $showOnFirstPage = false
    ): array {
        return [
            'referee_id' => $refereeId,
            'referee_function_id' => $functionId,
            'show_on_first_page' => $showOnFirstPage,
        ];
    }

    public function test_admin_can_list_referees_and_filter_active_status(): void
    {
        $active = $this->makeReferee([
            'first_name' => 'Adam',
            'last_name' => 'Aktywny',
        ]);

        $inactive = $this->makeReferee([
            'first_name' => 'Piotr',
            'last_name' => 'Nieaktywny',
            'is_active' => false,
        ]);

        $response = $this->getJson('/api/referees');

        $response->assertOk()
            ->assertJsonFragment(['id' => $active->id])
            ->assertJsonMissing(['id' => $inactive->id]);

        $all = $this->getJson('/api/referees?active=all');

        $all->assertOk()
            ->assertJsonFragment(['id' => $active->id])
            ->assertJsonFragment(['id' => $inactive->id]);
    }

    public function test_referee_search_filters_by_name_and_class(): void
    {
        $wanted = $this->makeReferee([
            'first_name' => 'Marek',
            'last_name' => 'Kowalski',
            'class' => 'I',
        ]);

        $this->makeReferee([
            'first_name' => 'Adam',
            'last_name' => 'Nowak',
            'class' => 'III',
        ]);

        $response = $this->getJson('/api/referees?q=Kowalski');

        $response->assertOk()
            ->assertJsonFragment(['id' => $wanted->id])
            ->assertJsonMissing(['last_name' => 'Nowak']);
    }

    public function test_admin_can_create_referee_with_default_values(): void
    {
        $response = $this->postJson('/api/referees', [
            'first_name' => 'Anna',
            'last_name' => 'Nowa',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.first_name', 'Anna')
            ->assertJsonPath('data.last_name', 'Nowa')
            ->assertJsonPath('data.class', 'none')
            ->assertJsonPath('data.is_active', true);

        $this->assertDatabaseHas('referees', [
            'first_name' => 'Anna',
            'last_name' => 'Nowa',
            'class' => 'none',
            'is_active' => true,
        ]);
    }

    public function test_referee_creation_requires_first_and_last_name(): void
    {
        $this->postJson('/api/referees', [
            'first_name' => '',
            'last_name' => '',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['first_name', 'last_name']);
    }

    public function test_admin_can_update_and_deactivate_referee(): void
    {
        $referee = $this->makeReferee();

        $this->putJson('/api/referees/' . $referee->id, [
            'first_name' => 'Janusz',
            'last_name' => 'Zmieniony',
            'class' => 'I',
        ])->assertOk()
            ->assertJsonPath('data.first_name', 'Janusz')
            ->assertJsonPath('data.last_name', 'Zmieniony');

        $this->patchJson('/api/referees/' . $referee->id . '/active', [
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('referees', [
            'id' => $referee->id,
            'first_name' => 'Janusz',
            'last_name' => 'Zmieniony',
            'is_active' => false,
        ]);
    }

    public function test_admin_can_create_update_and_deactivate_referee_function(): void
    {
        $created = $this->postJson('/api/referee-functions', [
            'name' => 'Przewodniczący komisji',
            'show_on_first_page' => true,
        ]);

        $created->assertCreated()
            ->assertJsonPath('data.name', 'Przewodniczący komisji')
            ->assertJsonPath('data.show_on_first_page', true)
            ->assertJsonPath('data.is_active', true);

        $functionId = $created->json('data.id');

        $this->putJson('/api/referee-functions/' . $functionId, [
            'name' => 'Przewodniczący',
            'show_on_first_page' => false,
        ])->assertOk()
            ->assertJsonPath('data.name', 'Przewodniczący')
            ->assertJsonPath('data.show_on_first_page', false);

        $this->patchJson('/api/referee-functions/' . $functionId . '/active', [
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('referee_functions', [
            'id' => $functionId,
            'name' => 'Przewodniczący',
            'is_active' => false,
        ]);
    }

    public function test_duplicate_referee_function_name_is_rejected(): void
    {
        $this->makeFunction(['name' => 'Sędzia liniowy']);

        $this->postJson('/api/referee-functions', [
            'name' => 'Sędzia liniowy',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['name']);
    }

    public function test_operator_can_read_but_cannot_manage_referees_or_functions(): void
    {
        $this->makeReferee();
        $this->makeFunction();

        $operator = $this->makeUser('operator');
        Sanctum::actingAs($operator);

        $this->getJson('/api/referees')->assertOk();
        $this->getJson('/api/referee-functions')->assertOk();

        $this->postJson('/api/referees', [
            'first_name' => 'Nowy',
            'last_name' => 'Sędzia',
        ])->assertForbidden();

        $this->postJson('/api/referee-functions', [
            'name' => 'Nowa funkcja',
        ])->assertForbidden();
    }

    public function test_operator_can_manage_event_assignments(): void
    {
        $referee = $this->makeReferee();
        $function = $this->makeFunction();

        Sanctum::actingAs($this->makeUser('operator'));

        $this->postJson(
            '/api/events/' . $this->event->id . '/referee-assignments',
            $this->assignmentData($referee->id, $function->id)
        )->assertCreated();
    }

    public function test_admin_can_assign_referee_to_event(): void
    {
        $referee = $this->makeReferee();
        $function = $this->makeFunction();

        $response = $this->postJson(
            '/api/events/' . $this->event->id . '/referee-assignments',
            $this->assignmentData($referee->id, $function->id, true)
        );

        $response->assertCreated()
            ->assertJsonPath('data.referee.id', $referee->id)
            ->assertJsonPath('data.referee_function.id', $function->id)
            ->assertJsonPath('data.show_on_first_page', true);

        $this->assertDatabaseHas('event_referee_assignments', [
            'event_id' => $this->event->id,
            'referee_id' => $referee->id,
            'referee_function_id' => $function->id,
            'show_on_first_page' => true,
        ]);

        $this->getJson('/api/events/' . $this->event->id . '/referee-assignments')
            ->assertOk()
            ->assertJsonFragment(['id' => $referee->id]);
    }

    public function test_same_referee_cannot_be_assigned_twice_to_one_event(): void
    {
        $referee = $this->makeReferee();
        $function = $this->makeFunction();

        $url = '/api/events/' . $this->event->id . '/referee-assignments';

        $this->postJson($url, $this->assignmentData($referee->id, $function->id))
            ->assertCreated();

        $this->postJson($url, $this->assignmentData($referee->id, $function->id))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['referee_id']);

        $this->assertDatabaseCount('event_referee_assignments', 1);
    }

    public function test_inactive_referee_cannot_be_assigned(): void
    {
        $referee = $this->makeReferee(['is_active' => false]);
        $function = $this->makeFunction();

        $this->postJson(
            '/api/events/' . $this->event->id . '/referee-assignments',
            $this->assignmentData($referee->id, $function->id)
        )->assertUnprocessable()
            ->assertJsonValidationErrors(['referee_id']);

        $this->assertDatabaseCount('event_referee_assignments', 0);
    }

    public function test_inactive_function_cannot_be_assigned(): void
    {
        $referee = $this->makeReferee();
        $function = $this->makeFunction(['is_active' => false]);

        $this->postJson(
            '/api/events/' . $this->event->id . '/referee-assignments',
            $this->assignmentData($referee->id, $function->id)
        )->assertUnprocessable()
            ->assertJsonValidationErrors(['referee_function_id']);

        $this->assertDatabaseCount('event_referee_assignments', 0);
    }

    public function test_same_referee_can_be_assigned_to_different_events(): void
    {
        $referee = $this->makeReferee();
        $function = $this->makeFunction();
        $anotherEvent = $this->makeEvent('Drugie zawody');

        $this->postJson(
            '/api/events/' . $this->event->id . '/referee-assignments',
            $this->assignmentData($referee->id, $function->id)
        )->assertCreated();

        $this->postJson(
            '/api/events/' . $anotherEvent->id . '/referee-assignments',
            $this->assignmentData($referee->id, $function->id)
        )->assertCreated();

        $this->assertDatabaseCount('event_referee_assignments', 2);
    }

    public function test_assignment_can_be_updated(): void
    {
        $referee = $this->makeReferee();
        $firstFunction = $this->makeFunction();
        $secondFunction = $this->makeFunction([
            'name' => 'Sędzia stanowiskowy',
            'show_on_first_page' => false,
        ]);

        $assignment = EventRefereeAssignment::create([
            'event_id' => $this->event->id,
            'referee_id' => $referee->id,
            'referee_function_id' => $firstFunction->id,
            'show_on_first_page' => false,
        ]);

        $this->putJson(
            '/api/events/' . $this->event->id . '/referee-assignments/' . $assignment->id,
            [
                'referee_function_id' => $secondFunction->id,
                'show_on_first_page' => true,
            ]
        )->assertOk()
            ->assertJsonPath('data.referee_function.id', $secondFunction->id)
            ->assertJsonPath('data.show_on_first_page', true);

        $this->assertDatabaseHas('event_referee_assignments', [
            'id' => $assignment->id,
            'referee_function_id' => $secondFunction->id,
            'show_on_first_page' => true,
        ]);
    }

    public function test_assignment_cannot_be_modified_through_another_event(): void
    {
        $referee = $this->makeReferee();
        $function = $this->makeFunction();
        $anotherEvent = $this->makeEvent('Obce zawody');

        $assignment = EventRefereeAssignment::create([
            'event_id' => $this->event->id,
            'referee_id' => $referee->id,
            'referee_function_id' => $function->id,
            'show_on_first_page' => false,
        ]);

        $url = '/api/events/' . $anotherEvent->id
            . '/referee-assignments/' . $assignment->id;

        $this->putJson($url, [
            'referee_function_id' => $function->id,
            'show_on_first_page' => true,
        ])->assertNotFound();

        $this->deleteJson($url)->assertNotFound();

        $this->assertDatabaseHas('event_referee_assignments', [
            'id' => $assignment->id,
            'event_id' => $this->event->id,
        ]);
    }

    public function test_assignment_can_be_removed_from_event(): void
    {
        $referee = $this->makeReferee();
        $function = $this->makeFunction();

        $assignment = EventRefereeAssignment::create([
            'event_id' => $this->event->id,
            'referee_id' => $referee->id,
            'referee_function_id' => $function->id,
            'show_on_first_page' => false,
        ]);

        $this->deleteJson(
            '/api/events/' . $this->event->id . '/referee-assignments/' . $assignment->id
        )->assertOk();

        $this->assertDatabaseMissing('event_referee_assignments', [
            'id' => $assignment->id,
        ]);
    }
}
