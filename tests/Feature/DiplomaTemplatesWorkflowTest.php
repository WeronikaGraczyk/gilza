<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Event;
use App\Models\DiplomaTemplate;
use App\Models\EventDiplomaTemplate;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class DiplomaTemplatesWorkflowTest extends TestCase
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

        $this->admin = User::create([
            'name' => 'Administrator szablonów',
            'email' => 'templates-admin-' . Str::random(10) . '@example.test',
            'password' => 'test-password-123',
            'role' => 'admin',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->actingAs($this->admin);

        $this->event = Event::create([
            'name' => 'Zawody testowe szablonów',
            'location' => 'Pleszew',
            'start_date' => '2026-12-20',
            'end_date' => '2026-12-20',
            'organizer_name' => 'Gilza',
            'organizer_address' => 'Pleszew',
            'status' => 'completed',
            'registration_status' => 'closed',
            'is_active' => false,
            'created_by' => $this->admin->id,
        ]);
    }

    private function layout(): array
    {
        $template = DiplomaTemplate::where('name', 'Klasyczny')->firstOrFail();

        return $template->layout;
    }

    private function operator(): User
    {
        return User::create([
            'name' => 'Operator szablonów',
            'email' => 'templates-operator-' . Str::random(10) . '@example.test',
            'password' => 'test-password-123',
            'role' => 'operator',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_system_templates_are_seeded(): void
    {
        $this->assertDatabaseCount('diploma_templates', 3);

        $this->assertDatabaseHas('diploma_templates', [
            'name' => 'Klasyczny',
            'is_system' => true,
        ]);

        $this->assertDatabaseHas('diploma_templates', [
            'name' => 'Nowoczesny',
            'is_system' => true,
        ]);

        $this->assertDatabaseHas('diploma_templates', [
            'name' => 'Sportowy',
            'is_system' => true,
        ]);
    }

    public function test_admin_can_create_and_update_custom_template(): void
    {
        $layout = $this->layout();

        $response = $this->postJson('/api/diploma-templates', [
            'name' => 'Mój szablon',
            'description' => 'Testowy układ',
            'layout' => $layout,
        ]);

        $response->assertCreated()
            ->assertJsonPath('template.name', 'Mój szablon')
            ->assertJsonPath('template.is_system', false);

        $templateId = $response->json('template.id');

        $layout['elements'][0]['x'] = 35;

        $this->putJson('/api/diploma-templates/' . $templateId, [
            'name' => 'Mój szablon po zmianie',
            'description' => 'Zmieniony opis',
            'layout' => $layout,
        ])
            ->assertOk()
            ->assertJsonPath('template.name', 'Mój szablon po zmianie')
            ->assertJsonPath('template.layout.elements.0.x', 35);

        $this->assertDatabaseHas('diploma_templates', [
            'id' => $templateId,
            'name' => 'Mój szablon po zmianie',
            'is_system' => false,
        ]);
    }

    public function test_operator_cannot_manage_template_library(): void
    {
        $operator = $this->operator();
        $this->actingAs($operator);

        $template = DiplomaTemplate::where('name', 'Klasyczny')->firstOrFail();

        $this->getJson('/api/diploma-templates')
            ->assertForbidden();

        $this->postJson('/api/diploma-templates', [
            'name' => 'Niedozwolony',
            'layout' => $this->layout(),
        ])->assertForbidden();

        $this->putJson('/api/diploma-templates/' . $template->id, [
            'name' => 'Zmiana przez operatora',
            'layout' => $this->layout(),
        ])->assertForbidden();

        $this->deleteJson('/api/diploma-templates/' . $template->id)
            ->assertForbidden();
    }

    public function test_operator_can_read_and_assign_event_template(): void
    {
        $operator = $this->operator();
        $this->actingAs($operator);

        $template = DiplomaTemplate::where('name', 'Nowoczesny')->firstOrFail();

        $this->getJson('/api/events/' . $this->event->id . '/diploma-template')
            ->assertOk()
            ->assertJsonPath('default_template_id', 1)
            ->assertJsonPath('assignment', null);

        $this->putJson('/api/events/' . $this->event->id . '/diploma-template', [
            'template_id' => $template->id,
        ])
            ->assertOk()
            ->assertJsonPath('assignment.template_id', $template->id)
            ->assertJsonPath('assignment.template_name', 'Nowoczesny');

        $this->assertDatabaseHas('event_diploma_templates', [
            'event_id' => $this->event->id,
            'template_id' => $template->id,
            'template_name' => 'Nowoczesny',
            'assigned_by' => $operator->id,
        ]);
    }

    public function test_system_template_cannot_be_deleted(): void
    {
        $template = DiplomaTemplate::where('name', 'Klasyczny')->firstOrFail();

        $this->deleteJson('/api/diploma-templates/' . $template->id)
            ->assertStatus(422);

        $this->assertDatabaseHas('diploma_templates', [
            'id' => $template->id,
            'name' => 'Klasyczny',
        ]);
    }

    public function test_invalid_dynamic_field_is_rejected(): void
    {
        $layout = $this->layout();
        $layout['elements'][0]['key'] = 'unauthorized_field';

        $this->postJson('/api/diploma-templates', [
            'name' => 'Nieprawidłowy szablon',
            'layout' => $layout,
        ])->assertUnprocessable();

        $this->assertDatabaseMissing('diploma_templates', [
            'name' => 'Nieprawidłowy szablon',
        ]);
    }

    public function test_event_template_uses_classic_layout_by_default(): void
    {
        $classic = DiplomaTemplate::where('name', 'Klasyczny')->firstOrFail();

        $this->getJson('/api/events/' . $this->event->id . '/diploma-template')
            ->assertOk()
            ->assertJsonPath('default_template_id', $classic->id)
            ->assertJsonPath('layout.elements.0.key', 'brand')
            ->assertJsonPath('assignment', null);
    }

    public function test_event_template_snapshot_is_independent_and_version_increases(): void
    {
        $template = DiplomaTemplate::where('name', 'Klasyczny')->firstOrFail();
        $originalLayout = $template->layout;

        $this->putJson('/api/events/' . $this->event->id . '/diploma-template', [
            'template_id' => $template->id,
        ])->assertOk()
            ->assertJsonPath('assignment.template_version', 1);

        $assignment = EventDiplomaTemplate::where('event_id', $this->event->id)->firstOrFail();

        $this->assertSame($originalLayout, $assignment->template_snapshot);

        $changedLayout = $originalLayout;
        $changedLayout['elements'][0]['x'] = 77;

        $template->update([
            'layout' => $changedLayout,
        ]);

        $assignment->refresh();
        $this->assertSame($originalLayout, $assignment->template_snapshot);

        $modern = DiplomaTemplate::where('name', 'Nowoczesny')->firstOrFail();

        $this->putJson('/api/events/' . $this->event->id . '/diploma-template', [
            'template_id' => $modern->id,
        ])->assertOk()
            ->assertJsonPath('assignment.template_version', 2)
            ->assertJsonPath('assignment.template_name', 'Nowoczesny');

        $this->assertDatabaseHas('event_diploma_templates', [
            'event_id' => $this->event->id,
            'template_id' => $modern->id,
            'template_version' => 2,
        ]);
    }

    public function test_event_template_assignment_rejects_unknown_template(): void
    {
        $this->putJson('/api/events/' . $this->event->id . '/diploma-template', [
            'template_id' => 999999,
        ])->assertUnprocessable();

        $this->assertDatabaseMissing('event_diploma_templates', [
            'event_id' => $this->event->id,
        ]);
    }

    public function test_guest_cannot_access_template_endpoints(): void
    {
        auth()->logout();

        $this->getJson('/api/diploma-templates')
            ->assertUnauthorized();

        $this->getJson('/api/events/' . $this->event->id . '/diploma-template')
            ->assertUnauthorized();
    }
}
