<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class EventClosureController extends Controller
{
    private function isAdmin(Request $request): bool
    {
        return $request->user()?->role === 'admin';
    }

    private function activeStarts(Event $event)
    {
        return DB::table('event_starts')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->where('event_starts.status', 'active')
            ->select('event_starts.*')
            ->get();
    }

    private function resultIsEntered(object $start): bool
    {
        $standard = null;
        $poper = null;

        if (Schema::hasTable('results')) {
            $standard = DB::table('results')
                ->where('event_start_id', $start->id)
                ->first();
        }

        if (Schema::hasTable('poper_results')) {
            $poper = DB::table('poper_results')
                ->where('event_start_id', $start->id)
                ->first();
        }

        $standardEntered = $standard && (
            $standard->entered_at !== null ||
            $standard->points !== null
        );

        $poperEntered = $poper && (
            $poper->entered_at !== null ||
            $poper->final_time_ms !== null
        );

        return (bool) ($standardEntered || $poperEntered);
    }

    private function checkResults(Event $event): array
    {
        $missing = [];

        foreach ($this->activeStarts($event) as $start) {
            if (!$this->resultIsEntered($start)) {
                $missing[] = [
                    'start_id' => $start->id,
                    'registration_id' => $start->registration_id ?? null,
                    'event_competition_id' => $start->event_competition_id,
                ];
            }
        }

        return $missing;
    }

    private function log(Event $event, Request $request, string $action, array $details = []): void
    {
        DB::table('event_closure_logs')->insert([
            'event_id' => $event->id,
            'user_id' => $request->user()?->id,
            'action' => $action,
            'details' => json_encode($details, JSON_UNESCAPED_UNICODE),
            'created_at' => now(),
        ]);
    }

    public function check(Request $request, Event $event)
    {
        $missingResults = $this->checkResults($event);

        $transferred = DB::table('event_starts')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->where('event_starts.status', 'transferred')
            ->count();

        $withdrawn = DB::table('event_starts')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->where(function ($query) {
                $query->where('event_starts.status', 'withdrawn')
                    ->orWhereNotNull('event_starts.withdrawn_at');
            })
            ->count();

        $activeCount = $this->activeStarts($event)->count();

        return response()->json([
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'status' => $event->status,
            ],
            'checks' => [
                'active_starts' => $activeCount,
                'missing_results' => count($missingResults),
                'transferred_starts' => $transferred,
                'withdrawn_starts' => $withdrawn,
                'results_complete' => count($missingResults) === 0,
            ],
            'missing' => $missingResults,
            'history' => DB::table('event_closure_logs')
                ->leftJoin('users', 'users.id', '=', 'event_closure_logs.user_id')
                ->where('event_closure_logs.event_id', $event->id)
                ->orderByDesc('event_closure_logs.created_at')
                ->select(
                    'event_closure_logs.*',
                    'users.name as user_name'
                )
                ->get(),
        ]);
    }

    public function complete(Request $request, Event $event)
    {
        if ($event->status === 'completed') {
            throw ValidationException::withMessages([
                'event' => 'Zawody są już zamknięte.',
            ]);
        }

        $missing = $this->checkResults($event);

        if (count($missing) > 0) {
            throw ValidationException::withMessages([
                'results' => 'Nie można zamknąć zawodów. Są aktywne starty bez wyników.',
            ]);
        }

        DB::transaction(function () use ($event, $request) {
            $lockedEvent = Event::whereKey($event->id)->lockForUpdate()->firstOrFail();

            if ($lockedEvent->status === 'completed') {
                throw ValidationException::withMessages([
                    'event' => 'Zawody zostały już zamknięte.',
                ]);
            }

            // Ponowna kontrola po zablokowaniu zawodów.
            $missing = $this->checkResults($lockedEvent);

            if (count($missing) > 0) {
                throw ValidationException::withMessages([
                    'results' => 'Nie można zamknąć zawodów. Są aktywne starty bez wyników.',
                ]);
            }

            $lockedEvent->status = 'completed';
            $lockedEvent->registration_status = 'closed';
            $lockedEvent->is_active = false;
            $lockedEvent->save();

            $this->log($lockedEvent, $request, 'event_closed', [
                'active_starts' => $this->activeStarts($lockedEvent)->count(),
            ]);
        });

        return response()->json([
            'message' => 'Zawody zostały zamknięte.',
            'event' => $event->fresh(),
        ]);
    }

    public function reopen(Request $request, Event $event)
    {
        if (!$this->isAdmin($request)) {
            abort(403, 'Ponownie otworzyć zawody może wyłącznie administrator.');
        }

        if ($event->status !== 'completed') {
            throw ValidationException::withMessages([
                'event' => 'Te zawody nie są zamknięte.',
            ]);
        }

        DB::transaction(function () use ($event, $request) {
            $lockedEvent = Event::whereKey($event->id)->lockForUpdate()->firstOrFail();

            $lockedEvent->status = 'in_progress';
            $lockedEvent->registration_status = 'closed';
            $lockedEvent->is_active = false;
            $lockedEvent->save();

            $this->log($lockedEvent, $request, 'event_reopened');
        });

        return response()->json([
            'message' => 'Zawody zostały ponownie otwarte. Rejestracja pozostaje zamknięta.',
            'event' => $event->fresh(),
        ]);
    }
}

