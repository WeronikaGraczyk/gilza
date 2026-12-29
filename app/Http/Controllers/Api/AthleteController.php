<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Athlete;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use App\Models\ClubMembership;
use Illuminate\Support\Facades\DB;

class AthleteController extends Controller
{
    public function index(Request $request)
    {
        $query = Athlete::query()->with('club:id,name,short_name');

        if ($request->filled('q')) {
            $search = trim($request->input('q'));

            $query->where(function ($builder) use ($search) {
                $builder->where('first_name', 'ilike', "%{$search}%")
                    ->orWhere('last_name', 'ilike', "%{$search}%")
                    ->orWhere('license_number', 'ilike', "%{$search}%")
                    ->orWhere('numeric_license_number', 'ilike', "%{$search}%")
                    ->orWhere('card_uid', 'ilike', "%{$search}%")
                    ->orWhereHas('club', function ($clubQuery) use ($search) {
                        $clubQuery->where('name', 'ilike', "%{$search}%");
                    });
            });
        }

        if ($request->filled('club_id')) {
            $query->where('club_id', $request->input('club_id'));
        }

        if ($request->has('active')) {
            $query->where('is_active', filter_var(
                $request->input('active'),
                FILTER_VALIDATE_BOOLEAN
            ));
        }

        return response()->json(
            $query->orderBy('last_name')
                ->orderBy('first_name')
                ->paginate(min(max((int) $request->input('per_page', 25), 1), 100))
        );
    }


public function store(Request $request)
{
    $data = $request->validate([
        'club_id' => ['required', 'integer', 'exists:clubs,id,is_active,1'],
        'first_name' => ['required', 'string', 'max:120'],
        'last_name' => ['required', 'string', 'max:120'],
        'license_number' => ['required', 'string', 'max:80', 'regex:/^[A-Za-z0-9-]+$/', 'unique:athletes,license_number'],
        'numeric_license_number' => ['nullable', 'string', 'max:80', 'unique:athletes,numeric_license_number'],
        'card_uid' => ['nullable', 'string', 'max:120', 'unique:athletes,card_uid'],
        'phone' => ['nullable', 'string', 'max:40'],
        'email' => ['nullable', 'email', 'max:255'],
    ]);

    $athlete = DB::transaction(function () use ($data) {
        $athlete = Athlete::create($data);

        ClubMembership::create([
            'club_id' => $athlete->club_id,
            'athlete_id' => $athlete->id,
            'joined_at' => now()->toDateString(),
            'left_at' => null,
            'is_active' => true,
        ]);

        return $athlete;
    });

    $duplicateName = Athlete::where('id', '!=', $athlete->id)
        ->whereRaw('LOWER(first_name) = LOWER(?)', [$athlete->first_name])
        ->whereRaw('LOWER(last_name) = LOWER(?)', [$athlete->last_name])
        ->exists();

    return response()->json([
        'message' => 'Zawodnik został dodany.',
        'athlete' => $athlete->load('club:id,name,short_name'),
        'warnings' => $duplicateName
            ? ['Istnieje już zawodnik o takim samym imieniu i nazwisku. Sprawdź numer licencji.']
            : [],
    ], 201);
}


    public function show(Athlete $athlete)
    {
        return response()->json([
            'athlete' => $athlete->load('club:id,name,short_name'),
        ]);
    }
public function memberships(Athlete $athlete)
{
    $athlete->load([
        'memberships' => function ($query) {
            $query->with([
                'club:id,name,short_name',
                'payments' => function ($paymentQuery) {
                    $paymentQuery
                        ->orderByDesc('paid_at')
                        ->orderByDesc('id');
                },
            ])
            ->orderByDesc('joined_at')
            ->orderByDesc('id');
        },
    ]);

    return response()->json([
        'athlete' => [
            'id' => $athlete->id,
            'first_name' => $athlete->first_name,
            'last_name' => $athlete->last_name,
            'is_active' => $athlete->is_active,
            'club_id' => $athlete->club_id,
        ],
        'memberships' => $athlete->memberships,
    ]);
}

public function update(Request $request, Athlete $athlete)
{
    $data = $request->validate([
        'club_id' => [
            'required',
            'integer',
            Rule::exists('clubs', 'id')->where(function ($query) use ($athlete) {
                $query->where('is_active', true)
                    ->orWhere('id', $athlete->club_id);
            }),
        ],
        'first_name' => ['required', 'string', 'max:120'],
        'last_name' => ['required', 'string', 'max:120'],
        'license_number' => [
            'required', 'string', 'max:80', 'regex:/^[A-Za-z0-9-]+$/',
            Rule::unique('athletes', 'license_number')->ignore($athlete->id),
        ],
        'numeric_license_number' => [
            'nullable', 'string', 'max:80',
            Rule::unique('athletes', 'numeric_license_number')->ignore($athlete->id),
        ],
        'card_uid' => [
            'nullable', 'string', 'max:120',
            Rule::unique('athletes', 'card_uid')->ignore($athlete->id),
        ],
        'phone' => ['nullable', 'string', 'max:40'],
        'email' => ['nullable', 'email', 'max:255'],
    ]);

    $updatedAthlete = DB::transaction(function () use ($athlete, $data) {
        $lockedAthlete = Athlete::whereKey($athlete->id)
            ->lockForUpdate()
            ->firstOrFail();

        $newClubId = (int) $data['club_id'];

        // Blokujemy i pobieramy wszystkie aktywne członkostwa.
        $activeMemberships = ClubMembership::where(
            'athlete_id',
            $lockedAthlete->id
        )
            ->where('is_active', true)
            ->lockForUpdate()
            ->get();

        // Zamykamy członkostwa w innych klubach.
        foreach ($activeMemberships as $membership) {
            if (
                !$lockedAthlete->is_active ||
                (int) $membership->club_id !== $newClubId
            ) {
                $membership->update([
                    'is_active' => false,
                    'left_at' => now()->toDateString(),
                ]);
            }
        }

        // Aktualizujemy dane zawodnika.
        $lockedAthlete->update($data);

        // Aktywny zawodnik powinien mieć jedno aktywne
        // członkostwo w aktualnym klubie.
        if ($lockedAthlete->is_active) {
            $existingMembership = ClubMembership::where(
                'club_id',
                $newClubId
            )
                ->where('athlete_id', $lockedAthlete->id)
                ->where('is_active', true)
                ->lockForUpdate()
                ->first();

            if (!$existingMembership) {
                ClubMembership::create([
                    'club_id' => $newClubId,
                    'athlete_id' => $lockedAthlete->id,
                    'joined_at' => now()->toDateString(),
                    'left_at' => null,
                    'is_active' => true,
                ]);
            }
        }

        return $lockedAthlete->fresh()
            ->load('club:id,name,short_name');
    });

    return response()->json([
        'message' => 'Dane zawodnika zostały zaktualizowane.',
        'athlete' => $updatedAthlete,
    ]);
}

public function setActive(Request $request, Athlete $athlete)
{
    $data = $request->validate([
        'is_active' => ['required', 'boolean'],
    ]);

    $updatedAthlete = DB::transaction(function () use ($athlete, $data) {
        $lockedAthlete = Athlete::whereKey($athlete->id)
            ->lockForUpdate()
            ->firstOrFail();

        $shouldBeActive = (bool) $data['is_active'];

        if ($lockedAthlete->is_active === $shouldBeActive) {
            return $lockedAthlete->fresh()
                ->load('club:id,name,short_name');
        }

        if (!$shouldBeActive) {
            $memberships = ClubMembership::where(
                'athlete_id',
                $lockedAthlete->id
            )
                ->where('club_id', $lockedAthlete->club_id)
                ->where('is_active', true)
                ->lockForUpdate()
                ->get();

            foreach ($memberships as $membership) {
                $membership->update([
                    'is_active' => false,
                    'left_at' => now()->toDateString(),
                ]);
            }
        }

        $lockedAthlete->update([
            'is_active' => $shouldBeActive,
        ]);

        if ($shouldBeActive) {
            $existingMembership = ClubMembership::where(
                'club_id',
                $lockedAthlete->club_id
            )
                ->where('athlete_id', $lockedAthlete->id)
                ->where('is_active', true)
                ->lockForUpdate()
                ->first();

            if (!$existingMembership) {
                ClubMembership::create([
                    'club_id' => $lockedAthlete->club_id,
                    'athlete_id' => $lockedAthlete->id,
                    'joined_at' => now()->toDateString(),
                    'left_at' => null,
                    'is_active' => true,
                ]);
            }
        }

        return $lockedAthlete->fresh()
            ->load('club:id,name,short_name');
    });

    return response()->json([
        'message' => $updatedAthlete->is_active
            ? 'Zawodnik został aktywowany.'
            : 'Zawodnik został dezaktywowany.',
        'athlete' => $updatedAthlete,
    ]);
}
}