<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Competition;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EventController extends Controller
{
    public function index(Request $request)
    {
        $query = Event::query()
            ->withCount(['registrations', 'eventCompetitions'])
            ->orderByDesc('start_date');

        if ($request->filled('q')) {
            $search = trim($request->q);

            $query->where(function ($q) use ($search) {
                $q->where('name', 'ilike', "%{$search}%")
                    ->orWhere('location', 'ilike', "%{$search}%");
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('active')) {
            $query->where('is_active', filter_var(
                $request->active,
                FILTER_VALIDATE_BOOLEAN
            ));
        }

        return response()->json(
            $query->paginate(min((int) $request->input('per_page', 25), 100))
        );
    }

    public function show(Event $event)
    {
        return response()->json(
            $event->load([
                'creator:id,name',
                'eventCompetitions.competition',
            ])->loadCount(['registrations'])
        );
    }

    public function store(Request $request)
    {
        $data = $this->validatedEvent($request);

        $event = DB::transaction(function () use ($data, $request) {
            $competitions = $data['competitions'] ?? [];
            unset($data['competitions']);

            $event = Event::create([
                ...$data,
                'status' => 'draft',
                'registration_status' => 'closed',
                'is_active' => false,
                'created_by' => $request->user()->id,
            ]);

            $this->addCompetitions($event, $competitions);

            return $event;
        });

        return response()->json([
            'message' => 'Zawody zostały utworzone.',
            'data' => $event->load('eventCompetitions.competition'),
        ], 201);
    }

    public function update(Request $request, Event $event)
    {
        if ($event->status === 'completed' && $request->user()->role !== 'admin') {
            abort(403, 'Tylko administrator może edytować zakończone zawody.');
        }

        $data = $this->validatedEvent($request, false);

        DB::transaction(function () use ($event, $data) {
            $competitions = $data['competitions'] ?? null;
            unset($data['competitions']);

            $event->update($data);

            if ($competitions !== null) {
                $this->addCompetitions($event, $competitions);
            }
        });

        return response()->json([
            'message' => 'Zawody zostały zaktualizowane.',
            'data' => $event->fresh()->load('eventCompetitions.competition'),
        ]);
    }

    public function setActive(Request $request, Event $event)
    {
        $data = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        DB::transaction(function () use ($event, $data) {
            $lockedEvents = Event::orderBy('id')
                ->lockForUpdate()
                ->get();

            $lockedEvent = $lockedEvents->firstWhere('id', $event->id);

            if (!$lockedEvent) {
                abort(404);
            }

            if ($lockedEvent->status === 'completed' && $data['is_active']) {
                throw ValidationException::withMessages([
                    'is_active' => 'Nie można ponownie aktywować zakończonych zawodów.',
                ]);
            }

            if ($data['is_active']) {
                Event::where('is_active', true)
                    ->where('id', '!=', $lockedEvent->id)
                    ->update(['is_active' => false]);

                $lockedEvent->update([
                    'is_active' => true,
                    'status' => $lockedEvent->status === 'draft'
                        ? 'in_progress'
                        : $lockedEvent->status,
                ]);
            } else {
                $lockedEvent->update(['is_active' => false]);
            }
        });

        return response()->json([
            'message' => $data['is_active']
                ? 'Zawody zostały ustawione jako aktywne.'
                : 'Zawody zostały dezaktywowane.',
            'data' => $event->fresh(),
        ]);
    }

    public function setRegistrationStatus(Request $request, Event $event)
    {
        $data = $request->validate([
            'registration_status' => ['required', 'in:open,closed'],
        ]);

        DB::transaction(function () use ($event, $data) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedEvent->status === 'completed') {
                throw ValidationException::withMessages([
                    'registration_status' => 'Zakończone zawody nie mogą ponownie otworzyć rejestracji.',
                ]);
            }

            $lockedEvent->update([
                'registration_status' => $data['registration_status'],
            ]);
        });

        return response()->json([
            'message' => $data['registration_status'] === 'open'
                ? 'Rejestracja została otwarta.'
                : 'Rejestracja została zamknięta.',
            'data' => $event->fresh(),
        ]);
    }

    public function complete(Event $event)
    {
        DB::transaction(function () use ($event) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedEvent->status === 'completed') {
                throw ValidationException::withMessages([
                    'event' => 'Te zawody są już zakończone.',
                ]);
            }

            $lockedEvent->update([
                'status' => 'completed',
                'registration_status' => 'closed',
                'is_active' => false,
            ]);
        });

        return response()->json([
            'message' => 'Zawody zostały zakończone. Rejestracja została zamknięta.',
            'data' => $event->fresh(),
        ]);
    }

    private function validatedEvent(Request $request, bool $creating = true): array
    {
        return $request->validate([
            'name' => [$creating ? 'required' : 'sometimes', 'string', 'max:200'],
            'location' => [$creating ? 'required' : 'sometimes', 'string', 'max:200'],
            'start_date' => [$creating ? 'required' : 'sometimes', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'organizer_name' => ['nullable', 'string', 'max:200'],
            'organizer_address' => ['nullable', 'string', 'max:255'],

            'competitions' => ['sometimes', 'array'],
            'competitions.*.competition_id' => [
                'required',
                'integer',
                'distinct',
                'exists:competitions,id,is_active,1',
            ],
            'competitions.*.series_count' => [
                'required',
                'integer',
                'min:1',
                'max:100',
            ],
        ]);
    }

    private function addCompetitions(Event $event, array $items): void
    {
        foreach ($items as $item) {
            $competition = Competition::where('is_active', true)
                ->find($item['competition_id']);

            if (!$competition) {
                throw ValidationException::withMessages([
                    'competitions' => 'Wybrana konkurencja nie istnieje lub jest nieaktywna.',
                ]);
            }

            // Istniejącej konkurencji przypisanej do zawodów nie usuwamy
            // ani nie nadpisujemy jej historycznej konfiguracji.
            if ($event->eventCompetitions()
                ->where('competition_id', $competition->id)
                ->exists()) {
                continue;
            }

            $snapshot = [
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
            ];

            $event->eventCompetitions()->create([
                'competition_id' => $competition->id,
                'series_count' => $item['series_count'],
                'shots_count' => $competition->shots_count,
                'scored_shots' => $competition->scored_shots,
                'max_points_per_series' => $competition->max_points_per_series,
                'max_x10_per_series' => $competition->max_x10_per_series,
                'time_limit_seconds' => $competition->time_limit_seconds,
                'price_cents' => $competition->price_cents,
                'configuration_snapshot' => $snapshot,
            ]);
        }
    }
}