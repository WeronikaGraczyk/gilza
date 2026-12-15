<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Athlete;
use App\Models\Club;
use App\Models\Competition;
use App\Models\Event;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $activeEvent = Event::query()
            ->where('is_active', true)
            ->withCount(['registrations', 'eventCompetitions'])
            ->first();

        $activeStarts = 0;
        $withdrawnStarts = 0;
        $paymentsTotal = 0;

        if ($activeEvent) {
            $activeStarts = DB::table('event_starts')
                ->join(
                    'event_registrations',
                    'event_registrations.id',
                    '=',
                    'event_starts.event_registration_id'
                )
                ->where('event_registrations.event_id', $activeEvent->id)
                ->where('event_starts.status', 'active')
                ->count();

            $withdrawnStarts = DB::table('event_starts')
                ->join(
                    'event_registrations',
                    'event_registrations.id',
                    '=',
                    'event_starts.event_registration_id'
                )
                ->where('event_registrations.event_id', $activeEvent->id)
                ->where('event_starts.status', 'withdrawn')
                ->count();

            $paymentsTotal = DB::table('payments')
                ->join(
                    'event_registrations',
                    'event_registrations.id',
                    '=',
                    'payments.event_registration_id'
                )
                ->where('event_registrations.event_id', $activeEvent->id)
                ->sum('payments.amount_cents');
        }

        $notifications = $this->buildNotifications($activeEvent);

        $dismissedKeys = DB::table('dashboard_notification_dismissals')
            ->where('user_id', $user->id)
            ->whereIn('notification_key', collect($notifications)->pluck('key'))
            ->pluck('notification_key')
            ->all();

        $notifications = collect($notifications)
            ->reject(fn ($item) => in_array($item['key'], $dismissedKeys, true))
            ->values();

        return response()->json([
            'stats' => [
                'athletes' => Athlete::count(),
                'clubs' => Club::count(),
                'events' => Event::count(),
                'competitions' => Competition::count(),
            ],
            'active_event' => $activeEvent ? [
                'id' => $activeEvent->id,
                'name' => $activeEvent->name,
                'location' => $activeEvent->location,
                'start_date' => $activeEvent->start_date,
                'end_date' => $activeEvent->end_date,
                'status' => $activeEvent->status,
                'registration_status' => $activeEvent->registration_status,
                'registrations_count' => $activeEvent->registrations_count,
                'competitions_count' => $activeEvent->event_competitions_count,
                'active_starts' => $activeStarts,
                'withdrawn_starts' => $withdrawnStarts,
                'payments_total_cents' => (int) $paymentsTotal,
            ] : null,
            'notifications' => $notifications,
            'activity' => $this->recentActivity(),
            'generated_at' => now()->toIso8601String(),
        ]);
    }

    private function buildNotifications($activeEvent): array
    {
        if (!$activeEvent) {
            return [];
        }

        $items = [];

        if (
            $activeEvent->end_date &&
            Carbon::parse($activeEvent->end_date)->isPast() &&
            $activeEvent->status !== 'completed'
        ) {
            $items[] = [
                'key' => 'event-overdue-' . $activeEvent->id,
                'type' => 'warning',
                'title' => 'Zawody wymagają zamknięcia',
                'message' => 'Termin zakończenia zawodów już minął. Sprawdź wyniki i zamknij zawody.',
                'event_id' => $activeEvent->id,
                'event_name' => $activeEvent->name,
            ];
        }

        if (
            $activeEvent->registration_status === 'open' &&
            (int) $activeEvent->registrations_count === 0
        ) {
            $items[] = [
                'key' => 'event-no-registrations-' . $activeEvent->id,
                'type' => 'info',
                'title' => 'Brak zapisanych zawodników',
                'message' => 'Rejestracja jest otwarta, ale nie ma jeszcze żadnego zgłoszenia.',
                'event_id' => $activeEvent->id,
                'event_name' => $activeEvent->name,
            ];
        }

        return $items;
    }

    private function recentActivity(): array
    {
        $items = [];

        $registrations = DB::table('event_registrations as r')
            ->join('events as e', 'e.id', '=', 'r.event_id')
            ->select([
                'r.id',
                'r.first_name_snapshot',
                'r.last_name_snapshot',
                'r.created_at',
                'e.name as event_name',
            ])
            ->orderByDesc('r.created_at')
            ->limit(5)
            ->get();

        foreach ($registrations as $row) {
            $items[] = [
                'type' => 'registration',
                'title' => trim($row->first_name_snapshot . ' ' . $row->last_name_snapshot),
                'description' => 'Rejestracja na zawody: ' . $row->event_name,
                'date' => $row->created_at,
            ];
        }

        $payments = DB::table('payments as p')
            ->join('event_registrations as r', 'r.id', '=', 'p.event_registration_id')
            ->join('events as e', 'e.id', '=', 'r.event_id')
            ->select([
                'p.id',
                'p.amount_cents',
                'p.paid_at',
                'r.first_name_snapshot',
                'r.last_name_snapshot',
                'e.name as event_name',
            ])
            ->orderByDesc('p.paid_at')
            ->limit(5)
            ->get();

        foreach ($payments as $row) {
            $items[] = [
                'type' => 'payment',
                'title' => trim($row->first_name_snapshot . ' ' . $row->last_name_snapshot),
                'description' => 'Wpłata ' .
                    number_format($row->amount_cents / 100, 2, ',', ' ') .
                    ' zł – ' . $row->event_name,
                'date' => $row->paid_at,
            ];
        }

        $results = DB::table('results as r')
            ->join('event_starts as s', 's.id', '=', 'r.event_start_id')
            ->join('event_registrations as er', 'er.id', '=', 's.event_registration_id')
            ->join('events as e', 'e.id', '=', 'er.event_id')
            ->whereNotNull('r.entered_at')
            ->select([
                'r.id',
                'r.entered_at',
                'er.first_name_snapshot',
                'er.last_name_snapshot',
                'e.name as event_name',
            ])
            ->orderByDesc('r.entered_at')
            ->limit(5)
            ->get();

        foreach ($results as $row) {
            $items[] = [
                'type' => 'result',
                'title' => trim($row->first_name_snapshot . ' ' . $row->last_name_snapshot),
                'description' => 'Zapisano wynik – ' . $row->event_name,
                'date' => $row->entered_at,
            ];
        }

        $poperResults = DB::table('poper_results as r')
            ->join('event_starts as s', 's.id', '=', 'r.event_start_id')
            ->join('event_registrations as er', 'er.id', '=', 's.event_registration_id')
            ->join('events as e', 'e.id', '=', 'er.event_id')
            ->whereNotNull('r.entered_at')
            ->select([
                'r.id',
                'r.entered_at',
                'er.first_name_snapshot',
                'er.last_name_snapshot',
                'e.name as event_name',
            ])
            ->orderByDesc('r.entered_at')
            ->limit(5)
            ->get();

        foreach ($poperResults as $row) {
            $items[] = [
                'type' => 'result',
                'title' => trim($row->first_name_snapshot . ' ' . $row->last_name_snapshot),
                'description' => 'Zapisano wynik konkurencji POPER – ' . $row->event_name,
                'date' => $row->entered_at,
            ];
        }

        usort($items, function ($a, $b) {
            return strtotime($b['date'] ?? '') <=> strtotime($a['date'] ?? '');
        });

        return array_slice($items, 0, 8);
    }

    public function search(Request $request)
    {
        $query = trim((string) $request->query('q', ''));

        if (mb_strlen($query) < 2) {
            return response()->json(['results' => []]);
        }

        $pattern = '%' . $query . '%';
        $results = [];

        $athletes = Athlete::query()
            ->where(function ($builder) use ($pattern) {
                $builder->where('first_name', 'ilike', $pattern)
                    ->orWhere('last_name', 'ilike', $pattern)
                    ->orWhere('license_number', 'ilike', $pattern);
            })
            ->limit(5)
            ->get(['id', 'first_name', 'last_name', 'license_number']);

        foreach ($athletes as $athlete) {
            $results[] = [
                'type' => 'athlete',
                'id' => $athlete->id,
                'title' => $athlete->first_name . ' ' . $athlete->last_name,
                'description' => 'Zawodnik · Licencja ' . $athlete->license_number,
                'page' => 'Zawodnicy',
            ];
        }

        $clubs = Club::query()
            ->where(function ($builder) use ($pattern) {
                $builder->where('name', 'ilike', $pattern)
                    ->orWhere('short_name', 'ilike', $pattern)
                    ->orWhere('city', 'ilike', $pattern);
            })
            ->limit(5)
            ->get(['id', 'name', 'city']);

        foreach ($clubs as $club) {
            $results[] = [
                'type' => 'club',
                'id' => $club->id,
                'title' => $club->name,
                'description' => 'Klub' . ($club->city ? ' · ' . $club->city : ''),
                'page' => 'Kluby',
            ];
        }

        $events = Event::query()
            ->where(function ($builder) use ($pattern) {
                $builder->where('name', 'ilike', $pattern)
                    ->orWhere('location', 'ilike', $pattern);
            })
            ->limit(5)
            ->get(['id', 'name', 'location', 'start_date']);

        foreach ($events as $event) {
            $results[] = [
                'type' => 'event',
                'id' => $event->id,
                'title' => $event->name,
                'description' => 'Zawody · ' . ($event->location ?? 'Brak lokalizacji'),
                'page' => 'Zawody',
            ];
        }

        $competitions = Competition::query()
            ->where(function ($builder) use ($pattern) {
                $builder->where('name', 'ilike', $pattern)
                    ->orWhere('code', 'ilike', $pattern);
            })
            ->limit(5)
            ->get(['id', 'name', 'code']);

        foreach ($competitions as $competition) {
            $results[] = [
                'type' => 'competition',
                'id' => $competition->id,
                'title' => $competition->name,
                'description' => 'Konkurencja · ' . $competition->code,
                'page' => 'Konkurencje',
            ];
        }

        return response()->json([
            'results' => array_slice($results, 0, 15),
        ]);
    }

    public function dismissNotification(Request $request, string $key)
    {
        $request->validate([
            'key' => ['nullable', 'string', 'max:180'],
        ]);

        DB::table('dashboard_notification_dismissals')->updateOrInsert(
            [
                'user_id' => $request->user()->id,
                'notification_key' => $key,
            ],
            [
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        return response()->json(['message' => 'Powiadomienie zostało ukryte.']);
    }
}