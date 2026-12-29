<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventStart;
use App\Models\Scorecard;
use App\Models\Result;
use App\Models\PoperResult;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ScorecardController extends Controller
{
    private function scorecardData(Scorecard $card): array
    {
        $start = $card->eventStart;
        $registration = $start->registration;
        $eventCompetition = $start->eventCompetition;
        $competition = $eventCompetition->competition;

        $snapshot = $eventCompetition->configuration_snapshot ?? [];
        $type = $snapshot['type'] ?? $competition->type ?? 'standard';

        return [
            'code' => $card->code,
            'scorecard_id' => $card->id,
            'is_printed' => $card->is_printed,
            'start_id' => $start->id,
            'start_status' => $start->status,
            'event_id' => $registration->event_id,
            'event_name' => $registration->event->name,
            'first_name' => $registration->first_name_snapshot,
            'last_name' => $registration->last_name_snapshot,
            'license_number' => $registration->license_number_snapshot,
            'club_name' => $registration->club_name_snapshot,
            'is_referee' => $registration->is_referee,
            'competition_name' => $snapshot['name'] ?? $competition->name,
            'competition_type' => $type,
            'series_count' => $eventCompetition->series_count,
            'shots_count' => $eventCompetition->shots_count,
            'scored_shots' => $eventCompetition->scored_shots,
            'max_points_per_series' => $eventCompetition->max_points_per_series,
            'max_x10_per_series' => $eventCompetition->max_x10_per_series,
            'price_cents' => $start->price_cents,
            'result' => $start->result,
            'series' => $start->result?->series ?? [],
            'poper_result' => $start->poperResult,
        ];
    }

    private function loadCard(string $code): Scorecard
    {
        return Scorecard::where('code', $code)
            ->with([
                'eventStart.registration.event',
                'eventStart.eventCompetition.competition',
                'eventStart.result.series',
                'eventStart.poperResult',
            ])
            ->firstOrFail();
    }

    public function index(Event $event)
    {
        $starts = EventStart::where('status', 'active')
            ->whereHas('registration', function ($query) use ($event) {
                $query->where('event_id', $event->id);
            })
            ->with([
                'registration.event',
                'eventCompetition.competition',
                'result.series',
                'poperResult',
                'scorecard',
            ])
            ->orderBy('id')
            ->get();

        $data = $starts->map(function ($start) {
            $card = $start->scorecard;

            if (!$card) {
                $card = Scorecard::create([
                    'event_start_id' => $start->id,
                    'code' => (string) Str::uuid(),
                ]);

                $start->setRelation('scorecard', $card);
            }

            return $this->scorecardData(
                $card->load([
                    'eventStart.registration.event',
                    'eventStart.eventCompetition.competition',
                    'eventStart.result.series',
                    'eventStart.poperResult',
                ])
            );
        });

        return response()->json(['data' => $data]);
    }

    public function show(string $code)
    {
        return response()->json([
            'data' => $this->scorecardData($this->loadCard($code)),
        ]);
    }

    public function markPrinted(Request $request, string $code)
    {
        $card = $this->loadCard($code);

        if ($card->eventStart->status !== 'active') {
            throw ValidationException::withMessages([
                'scorecard' => 'Nie można drukować karty wycofanego startu.',
            ]);
        }

        $duplicate = DB::transaction(function () use ($card, $request) {
            $lockedCard = \App\Models\Scorecard::whereKey($card->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedStart = \App\Models\EventStart::whereKey($lockedCard->event_start_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedStart->status !== 'active') {
                throw ValidationException::withMessages([
                    'scorecard' => 'Nie można drukować karty wycofanego startu.',
                ]);
            }

            $isDuplicate = (bool) $lockedCard->is_printed;

            DB::table('scorecard_prints')->insert([
                'scorecard_id' => $lockedCard->id,
                'printed_by' => $request->user()->id,
                'is_duplicate' => $isDuplicate,
                'printed_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $lockedCard->update([
                'is_printed' => true,
                'first_printed_at' => $lockedCard->first_printed_at ?? now(),
            ]);

            return $isDuplicate;
        });

        return response()->json([
            'message' => $duplicate
                ? 'Zapisano ponowny wydruk karty.'
                : 'Zapisano pierwszy wydruk karty.',
            'is_duplicate' => $duplicate,
        ]);
    }

    public function saveStandard(Request $request, string $code)
    {
        $card = $this->loadCard($code);

// Blokada zapisu wynikow po zamknieciu zawodow.
        $event = $card->eventStart?->registration?->event;

        if (!$event) {
            return response()->json([
                'message' => 'Nie mozna ustalic zawodow dla tej karty startowej.'
            ], 409);
        }

        if ($event->status === 'completed') {
            return response()->json([
                'message' => 'Zawody zostaly zamkniete. Zapis wynikow jest zablokowany.'
            ], 423);
        }
        $start = $card->eventStart;
        $event = $start->registration->event;

        if ($start->status !== 'active') {
            throw ValidationException::withMessages([
                'scorecard' => 'Nie można wpisać wyniku wycofanego startu.',
            ]);
        }

        if (($event->status === 'completed') &&
            $request->user()->role !== 'admin' &&
            $request->user()->role !== 'operator') {
            abort(403);
        }

        $snapshot = $start->eventCompetition->configuration_snapshot ?? [];
        $type = $snapshot['type'] ?? $start->eventCompetition->competition->type;

        if ($type === 'poper') {
            throw ValidationException::withMessages([
                'scorecard' => 'To jest konkurencja POPER. Użyj formularza POPER.',
            ]);
        }

        $seriesCount = (int) $start->eventCompetition->series_count;
        $data = $request->validate([
            'series' => ['sometimes', 'array', 'size:' . $seriesCount],
            'series.*.points' => ['nullable', 'integer', 'min:0'],
            'series.*.x10' => ['nullable', 'integer', 'min:0'],
            'points' => ['nullable', 'integer', 'min:0'],
            'x10' => ['nullable', 'integer', 'min:0'],
        ]);

        $result = DB::transaction(function () use ($data, $start, $request, $event) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedEvent->status === 'completed') {
                throw ValidationException::withMessages([
                    'event' => 'Zawody zostały zamknięte. Zapis wyników jest zablokowany.',
                ]);
            }

            $lockedStart = EventStart::whereKey($start->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedStart->status !== 'active') {
                throw ValidationException::withMessages([
                    'scorecard' => 'Nie można wpisać wyniku wycofanego startu.',
                ]);
            }

            $result = Result::firstOrCreate(
                ['event_start_id' => $lockedStart->id],
                []
            );

            $oldPoints = $result->points === null ? null : (int) $result->points;
            $oldX10 = $result->x10 === null ? null : (int) $result->x10;

            if (isset($data['series'])) {
                $pointsTotal = 0;
                $x10Total = 0;
                $allPointsEntered = true;

                foreach ($data['series'] as $index => $series) {
                    $points = $series['points'] ?? null;
                    $x10 = (int) ($series['x10'] ?? 0);

                    if ($points === null) {
                        $allPointsEntered = false;
                    } else {
                        $pointsTotal += (int) $points;
                    }

                    $x10Total += $x10;

                    $result->series()->updateOrCreate(
                        ['series_number' => $index + 1],
                        ['points' => $points, 'x10' => $x10]
                    );
                }

                $result->points = $allPointsEntered ? $pointsTotal : null;
                $result->x10 = $x10Total;
            } else {
                $result->points = $data['points'] ?? null;
                $result->x10 = (int) ($data['x10'] ?? 0);
            }

            $newPoints = $result->points === null ? null : (int) $result->points;
            $newX10 = $result->x10 === null ? null : (int) $result->x10;

            $scoreChanged = $oldPoints !== $newPoints || $oldX10 !== $newX10;

            if ($scoreChanged) {
                $result->manual_order = null;
            }

            $result->entered_by = $request->user()->id;
            $result->entered_at = now();
            $result->save();

            if ($scoreChanged) {
                $activeStartIds = EventStart::where(
                    'event_competition_id',
                    $lockedStart->event_competition_id
                )
                    ->where('status', 'active')
                    ->pluck('id');

                $affectedResultIds = Result::whereIn('event_start_id', $activeStartIds)
                    ->get()
                    ->filter(function ($row) use ($oldPoints, $oldX10, $newPoints, $newX10) {
                        $rowPoints = $row->points === null ? null : (int) $row->points;
                        $rowX10 = $row->x10 === null ? null : (int) $row->x10;

                        $matchesOldScore = $oldPoints !== null
                            && $rowPoints === $oldPoints
                            && $rowX10 === $oldX10;

                        $matchesNewScore = $newPoints !== null
                            && $rowPoints === $newPoints
                            && $rowX10 === $newX10;

                        return $matchesOldScore || $matchesNewScore;
                    })
                    ->pluck('id');

                if ($affectedResultIds->isNotEmpty()) {
                    Result::whereIn('id', $affectedResultIds)
                        ->update(['manual_order' => null]);
                }
            }

            return $result->load('series');
        });

        return response()->json([
            'message' => 'Wynik został zapisany.',
            'data' => $result,
        ]);
    }

    public function savePoper(Request $request, string $code)
    {
        $card = $this->loadCard($code);

// Blokada zapisu wynikow po zamknieciu zawodow.
        $event = $card->eventStart?->registration?->event;

        if (!$event) {
            return response()->json([
                'message' => 'Nie mozna ustalic zawodow dla tej karty startowej.'
            ], 409);
        }

        if ($event->status === 'completed') {
            return response()->json([
                'message' => 'Zawody zostaly zamkniete. Zapis wynikow jest zablokowany.'
            ], 423);
        }
        $start = $card->eventStart;
        $event = $start->registration->event;

        if ($start->status !== 'active') {
            throw ValidationException::withMessages([
                'scorecard' => 'Nie można wpisać wyniku wycofanego startu.',
            ]);
        }

        $snapshot = $start->eventCompetition->configuration_snapshot ?? [];
        $type = $snapshot['type'] ?? $start->eventCompetition->competition->type;

        if ($type !== 'poper') {
            throw ValidationException::withMessages([
                'scorecard' => 'To nie jest konkurencja POPER.',
            ]);
        }

        $data = $request->validate([
            'raw_time_ms' => ['required', 'integer', 'min:1', 'max:3600000'],
            'miss_count' => ['required', 'integer', 'min:0', 'max:100'],
            'procedure_count' => ['required', 'integer', 'min:0', 'max:100'],
            'no_shoot_count' => ['required', 'integer', 'min:0', 'max:100'],
            'bonus_count' => ['required', 'integer', 'min:0', 'max:100'],
            'semi_auto' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $semiAutoPenalty = $data['semi_auto'] ? 3000 : 0;

        $penalty = ($data['miss_count'] * 10000)
            + ($data['procedure_count'] * 10000)
            + ($data['no_shoot_count'] * 5000)
            - ($data['bonus_count'] * 5000)
            + $semiAutoPenalty;

        $finalTime = max(0, $data['raw_time_ms'] + $penalty);

        $result = DB::transaction(function () use ($data, $start, $request, $semiAutoPenalty, $finalTime, $event) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedEvent->status === 'completed') {
                throw ValidationException::withMessages([
                    'event' => 'Zawody zostały zamknięte. Zapis wyników jest zablokowany.',
                ]);
            }

            $lockedStart = EventStart::whereKey($start->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedStart->status !== 'active') {
                throw ValidationException::withMessages([
                    'scorecard' => 'Nie można wpisać wyniku wycofanego startu.',
                ]);
            }

            return PoperResult::updateOrCreate(
                ['event_start_id' => $lockedStart->id],
                [
                    'raw_time_ms' => $data['raw_time_ms'],
                    'miss_count' => $data['miss_count'],
                    'procedure_count' => $data['procedure_count'],
                    'no_shoot_count' => $data['no_shoot_count'],
                    'bonus_count' => $data['bonus_count'],
                    'semi_auto' => $data['semi_auto'],
                    'semi_auto_penalty_ms' => $semiAutoPenalty,
                    'final_time_ms' => $finalTime,
                    'notes' => $data['notes'] ?? null,
                    'entered_by' => $request->user()->id,
                    'entered_at' => now(),
                ]
            );
        });

        return response()->json([
            'message' => 'Wynik POPER został zapisany.',
            'data' => $result,
        ]);
    }
}
