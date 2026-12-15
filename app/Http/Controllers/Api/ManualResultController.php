<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Athlete;
use App\Models\Club;
use App\Models\ClubMembership;
use App\Models\Event;
use App\Models\EventCompetition;
use App\Models\EventRegistration;
use App\Models\EventStart;
use App\Models\Scorecard;
use App\Models\Result;
use App\Models\PoperResult;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ManualResultController extends Controller
{
    public function options(Event $event)
    {
        $competitions = EventCompetition::with('competition')
            ->where('event_id', $event->id)
            ->orderBy('id')
            ->get()
            ->map(function ($item) {
                $snapshot = $item->configuration_snapshot ?? [];

                return [
                    'id' => $item->id,
                    'name' => $snapshot['name']
                        ?? $item->competition?->name
                        ?? 'Konkurencja',
                    'type' => $snapshot['type']
                        ?? $item->competition?->type
                        ?? 'standard',
                    'series_count' => $item->series_count,
                    'shots_count' => $item->shots_count,
                    'max_points_per_series' => $item->max_points_per_series,
                    'max_x10_per_series' => $item->max_x10_per_series,
                ];
            });

        $clubs = Club::where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'short_name']);

        return response()->json([
            'competitions' => $competitions,
            'clubs' => $clubs,
        ]);
    }

    public function store(Request $request, Event $event)
    {
        $data = $request->validate([
            'athlete_id' => [
                'nullable',
                'required_without:athlete',
                'integer',
                'exists:athletes,id',
            ],

            'athlete' => [
                'nullable',
                'required_without:athlete_id',
                'array',
            ],

            'athlete.club_id' => [
                'required_with:athlete',
                'integer',
                'exists:clubs,id,is_active,1',
            ],

            'athlete.first_name' => [
                'required_with:athlete',
                'string',
                'max:120',
            ],

            'athlete.last_name' => [
                'required_with:athlete',
                'string',
                'max:120',
            ],

            'athlete.license_number' => [
                'required_with:athlete',
                'string',
                'max:80',
                'alpha_num',
                'unique:athletes,license_number',
            ],

            'athlete.numeric_license_number' => [
                'nullable',
                'string',
                'max:80',
                'unique:athletes,numeric_license_number',
            ],

            'athlete.card_uid' => [
                'nullable',
                'string',
                'max:120',
                'unique:athletes,card_uid',
            ],

            'athlete.phone' => [
                'nullable',
                'string',
                'max:40',
            ],

            'athlete.email' => [
                'nullable',
                'email',
                'max:255',
            ],

            'event_competition_id' => [
                'required',
                'integer',
            ],
        ]);

        $result = DB::transaction(function () use ($data, $event, $request) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedEvent->status === 'completed') {
                throw ValidationException::withMessages([
                    'event' => 'Zawody są zakończone. Nie można dodawać nowych startów.',
                ]);
            }

            $competition = EventCompetition::with('competition')
                ->where('event_id', $lockedEvent->id)
                ->whereKey($data['event_competition_id'])
                ->lockForUpdate()
                ->first();

            if (!$competition) {
                throw ValidationException::withMessages([
                    'event_competition_id' =>
                        'Wybrana konkurencja nie należy do tych zawodów.',
                ]);
            }

            $isNewAthlete = empty($data['athlete_id']);

            if ($isNewAthlete) {
                $athleteData = $data['athlete'];

                $athlete = Athlete::create([
                    'club_id' => $athleteData['club_id'],
                    'first_name' => $athleteData['first_name'],
                    'last_name' => $athleteData['last_name'],
                    'license_number' => $athleteData['license_number'],
                    'numeric_license_number' =>
                        $athleteData['numeric_license_number'] ?? null,
                    'card_uid' => $athleteData['card_uid'] ?? null,
                    'phone' => $athleteData['phone'] ?? null,
                    'email' => $athleteData['email'] ?? null,
                ]);

                ClubMembership::create([
                    'club_id' => $athlete->club_id,
                    'athlete_id' => $athlete->id,
                    'joined_at' => now()->toDateString(),
                    'left_at' => null,
                    'is_active' => true,
                ]);

                $athlete->load('club');
            } else {
                $athlete = Athlete::with('club')
                    ->whereKey($data['athlete_id'])
                    ->where('is_active', true)
                    ->lockForUpdate()
                    ->first();

                if (!$athlete) {
                    throw ValidationException::withMessages([
                        'athlete_id' =>
                            'Zawodnik nie istnieje lub jest nieaktywny.',
                    ]);
                }
            }

            $registration = EventRegistration::where('event_id', $lockedEvent->id)
                ->where('athlete_id', $athlete->id)
                ->lockForUpdate()
                ->first();

            if (!$registration) {
                $registration = EventRegistration::create([
                    'event_id' => $lockedEvent->id,
                    'athlete_id' => $athlete->id,
                    'first_name_snapshot' => $athlete->first_name,
                    'last_name_snapshot' => $athlete->last_name,
                    'license_number_snapshot' => $athlete->license_number,
                    'numeric_license_number_snapshot' =>
                        $athlete->numeric_license_number,
                    'club_name_snapshot' => $athlete->club?->name,
                    'club_short_name_snapshot' => $athlete->club?->short_name,
                    'club_id_snapshot' => $athlete->club_id,
                    'is_referee' => false,
                    'status' => 'registered',
                    'registered_by' => $request->user()->id,
                ]);
            } elseif (in_array(
                $registration->status,
                ['withdrawn', 'partially_withdrawn', 'transferred'],
                true
            )) {
                $registration->update([
                    'status' => 'registered',
                ]);
            }

            $duplicate = EventStart::where(
                'event_registration_id',
                $registration->id
            )
                ->where('event_competition_id', $competition->id)
                ->exists();

            if ($duplicate) {
                throw ValidationException::withMessages([
                    'event_competition_id' =>
                        'Zawodnik ma już zapis na tę konkurencję. Nie można dodać drugiego startu.',
                ]);
            }

            // Start administracyjny bez rozliczenia.
            // Nie tworzymy Payment ani PaymentAllocation.
            $start = EventStart::create([
                'event_registration_id' => $registration->id,
                'event_competition_id' => $competition->id,
                'price_cents' => 0,
                'is_free' => false,
                'free_reason' => null,
                'status' => 'active',
            ]);

            $card = Scorecard::create([
                'event_start_id' => $start->id,
                'code' => (string) Str::uuid(),
                'is_printed' => false,
            ]);

            $type = $competition->configuration_snapshot['type']
                ?? $competition->competition?->type
                ?? 'standard';

            if ($type === 'poper') {
                PoperResult::create([
                    'event_start_id' => $start->id,
                ]);
            } else {
                Result::create([
                    'event_start_id' => $start->id,
                ]);
            }

            return [
                'card_code' => $card->code,
                'start_id' => $start->id,
                'registration_id' => $registration->id,
                'athlete_id' => $athlete->id,
                'is_new_athlete' => $isNewAthlete,
                'competition_type' => $type,
            ];
        });

        return response()->json([
            'message' => 'Utworzono ręczny start bez rozliczenia. Wpisz teraz wynik.',
            ...$result,
        ], 201);
    }
}

