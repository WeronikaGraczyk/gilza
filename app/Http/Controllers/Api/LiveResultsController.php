<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventCompetition;
use Illuminate\Http\JsonResponse;

class LiveResultsController extends Controller
{
    public function events(): JsonResponse
    {
        $events = Event::query()
            ->where('status', 'in_progress')
            ->whereHas('eventCompetitions')
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->get(['id', 'name', 'start_date', 'end_date']);

        return response()->json([
            'data' => $events,
        ]);
    }

    public function show(Event $event): JsonResponse
    {
        abort_unless($event->status === 'in_progress', 404);

        $competitions = EventCompetition::query()
            ->where('event_id', $event->id)
            ->with([
                'competition',
                'starts' => function ($query) use ($event) {
                    $query->where('status', 'active')
                        ->whereHas('registration', function ($registrationQuery) use ($event) {
                            $registrationQuery->where('event_id', $event->id);
                        })
                        ->with([
                            'registration',
                            'result',
                            'poperResult',
                        ]);
                },
            ])
            ->orderBy('id')
            ->get();

        $result = $competitions->map(function ($eventCompetition) {
            $snapshot = $eventCompetition->configuration_snapshot ?? [];
            $competition = $eventCompetition->competition;

            $type = $snapshot['type']
                ?? $competition?->type
                ?? 'standard';

            $name = $snapshot['name']
                ?? $competition?->name
                ?? 'Konkurencja';

            $starts = $eventCompetition->starts->map(function ($start) use ($type) {
                $registration = $start->registration;
                $standard = $start->result;
                $poper = $start->poperResult;

                $hasResult = false;
                $points = null;
                $x10 = null;
                $finalTime = null;
                $rawTime = null;
                $penalty = null;

                if ($type === 'poper') {
                    $hasResult = $poper !== null
                        && $poper->entered_at !== null
                        && $poper->final_time_ms !== null;

                    if ($hasResult) {
                        $finalTime = (int) $poper->final_time_ms;

                        $rawTime = $poper->raw_time_ms !== null
                            ? (int) $poper->raw_time_ms
                            : null;

                        $penalty = (int) ($poper->semi_auto_penalty_ms ?? 0)
                            + ((int) ($poper->miss_count ?? 0) * 10000)
                            + ((int) ($poper->procedure_count ?? 0) * 10000)
                            + ((int) ($poper->no_shoot_count ?? 0) * 5000)
                            - ((int) ($poper->bonus_count ?? 0) * 5000);
                    }
                } else {
                    $hasResult = $standard !== null
                        && $standard->entered_at !== null
                        && $standard->points !== null;

                    if ($hasResult) {
                        $points = (int) $standard->points;
                        $x10 = (int) ($standard->x10 ?? 0);
                    }
                }

                return [
                    'id' => $start->id,
                    'first_name' => $registration?->first_name_snapshot ?? '',
                    'last_name' => $registration?->last_name_snapshot ?? '',
                    'club_name' => $registration?->club_name_snapshot ?? '',
                    'has_result' => $hasResult,
                    'points' => $points,
                    'x10' => $x10,
                    'raw_time_ms' => $rawTime,
                    'final_time_ms' => $finalTime,
                    'penalty_ms' => $penalty,
                    'miss_count' => $poper?->miss_count,
                    'procedure_count' => $poper?->procedure_count,
                    'no_shoot_count' => $poper?->no_shoot_count,
                    'bonus_count' => $poper?->bonus_count,
                    'semi_auto' => $poper?->semi_auto,
                    'place' => null,
                    'percentage' => null,
                ];
            });

            // Do klasyfikacji trafiają wyłącznie kompletne wyniki.
            $classified = $starts->filter(function ($start) {
                return $start['has_result'];
            });

            $classifiedCount = $classified->count();
            $withoutResultCount = $starts->count() - $classifiedCount;
            // Sortowanie wyników.
            if ($type === 'poper') {
                $classified = $classified
                    ->sortBy('final_time_ms')
                    ->values();
            } else {
                $classified = $classified
                    ->sort(function ($a, $b) {
                        $pointsComparison = $b['points'] <=> $a['points'];

                        if ($pointsComparison !== 0) {
                            return $pointsComparison;
                        }

                        return $b['x10'] <=> $a['x10'];
                    })
                    ->values();
            }

            // Najlepszy czas dla konkurencji POPER.
            $bestTime = $type === 'poper' && $classified->isNotEmpty()
                ? (int) $classified->first()['final_time_ms']
                : null;

            // Ustalanie miejsc z zachowaniem remisów.
            $previousKey = null;
            $previousPlace = 0;

            $classified = $classified->values()->map(
                function ($item, $index) use (
                    &$previousKey,
                    &$previousPlace,
                    $type,
                    $bestTime
                ) {
                    if ($type === 'poper') {
                        $key = (string) $item['final_time_ms'];
                    } else {
                        $key = $item['points'] . ':' . $item['x10'];
                    }

                    if ($index === 0 || $key !== $previousKey) {
                        $previousPlace = $index + 1;
                        $previousKey = $key;
                    }

                    $item['place'] = $previousPlace;

                    if ($type === 'poper' && $bestTime > 0) {
                        $item['percentage'] = round(
                            ($bestTime / max(1, $item['final_time_ms'])) * 100,
                            2
                        );
                    }

                    return $item;
                }
            );

            // Publicznie pokazujemy maksymalnie 10 sklasyfikowanych startów.
            // Zawodnicy bez wyniku również są widoczni, ale bez miejsca.
            $topTen = $classified->take(10)->values();

            $withoutResults = $starts
                ->filter(fn ($start) => !$start['has_result'])
                ->values();

            $publicStarts = $topTen
                ->concat($withoutResults)
                ->values();

            return [
                'id' => $eventCompetition->id,
                'name' => $name,
                'type' => $type,
                'series_count' => $eventCompetition->series_count,
                'classified_count' => $classifiedCount,
                'without_result_count' => $withoutResultCount,
                'starts' => $publicStarts,
            ];
        });

        return response()->json([
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'start_date' => $event->start_date,
                'end_date' => $event->end_date,
            ],
            'competitions' => $result->values(),
            'updated_at' => now()->toIso8601String(),
        ]);
    }
}


