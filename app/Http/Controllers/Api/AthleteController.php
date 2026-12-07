<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Athlete;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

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
            'license_number' => ['required', 'string', 'max:80', 'alpha_num', 'unique:athletes,license_number'],
            'numeric_license_number' => ['nullable', 'string', 'max:80', 'unique:athletes,numeric_license_number'],
            'card_uid' => ['nullable', 'string', 'max:120', 'unique:athletes,card_uid'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:255'],
        ]);

        $athlete = Athlete::create($data);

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

    public function update(Request $request, Athlete $athlete)
    {
        $data = $request->validate([
            'club_id' => ['required', 'integer', 'exists:clubs,id,is_active,1'],
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'license_number' => [
                'required', 'string', 'max:80', 'alpha_num',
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

        $athlete->update($data);

        return response()->json([
            'message' => 'Dane zawodnika zostały zaktualizowane.',
            'athlete' => $athlete->fresh()->load('club:id,name,short_name'),
        ]);
    }

    public function setActive(Request $request, Athlete $athlete)
    {
        $data = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $athlete->update($data);

        return response()->json([
            'message' => $athlete->is_active
                ? 'Zawodnik został aktywowany.'
                : 'Zawodnik został dezaktywowany.',
            'athlete' => $athlete,
        ]);
    }
}