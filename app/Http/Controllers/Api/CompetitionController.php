<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Competition;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CompetitionController extends Controller
{
    public function index(Request $request)
    {
        $query = Competition::query();

        if ($request->filled('q')) {
            $search = trim($request->q);

            $query->where(function ($q) use ($search) {
                $q->where('name', 'ilike', "%{$search}%")
                    ->orWhere('code', 'ilike', "%{$search}%");
            });
        }

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('active')) {
            $query->where('is_active', filter_var(
                $request->active,
                FILTER_VALIDATE_BOOLEAN
            ));
        }

        return response()->json(
            $query->orderBy('name')->paginate(
                min((int) $request->input('per_page', 25), 100)
            )
        );
    }

    public function show(Competition $competition)
    {
        return response()->json($competition);
    }

    public function store(Request $request)
    {
        $data = $this->validatedData($request);

        $competition = Competition::create($data);

        return response()->json([
            'message' => 'Konkurencja została dodana.',
            'data' => $competition,
        ], 201);
    }

    public function update(Request $request, Competition $competition)
    {
        $data = $this->validatedData($request, $competition);

        $competition->update($data);

        return response()->json([
            'message' => 'Konkurencja została zaktualizowana.',
            'data' => $competition->fresh(),
        ]);
    }

    public function setActive(Request $request, Competition $competition)
    {
        $data = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $competition->update([
            'is_active' => $data['is_active'],
        ]);

        return response()->json([
            'message' => $data['is_active']
                ? 'Konkurencja została aktywowana.'
                : 'Konkurencja została dezaktywowana.',
            'data' => $competition->fresh(),
        ]);
    }

    private function validatedData(
        Request $request,
        ?Competition $competition = null
    ): array {
        $codeRule = Rule::unique('competitions', 'code');

        if ($competition) {
            $codeRule->ignore($competition->id);
        }

        $data = $request->validate([
            'code' => [
                'required',
                'string',
                'max:40',
                'alpha_dash',
                $codeRule,
            ],
            'name' => ['required', 'string', 'max:180'],
            'type' => ['required', Rule::in(['standard', 'poper'])],
            'discipline' => [
                'required',
                Rule::in(['rifle', 'pistol', 'shotgun']),
            ],

            'shots_count' => [
                'required',
                'integer',
                'min:1',
                'max:1000',
            ],
            'scored_shots' => [
                'required',
                'integer',
                'min:1',
                'lte:shots_count',
            ],
            'max_points_per_series' => [
                'required',
                'integer',
                'min:1',
                'max:100000',
            ],
            'max_x10_per_series' => [
                'required',
                'integer',
                'min:0',
                'lte:scored_shots',
            ],
            'time_limit_seconds' => [
                'nullable',
                'integer',
                'min:1',
                'max:86400',
            ],
            'price_cents' => [
                'required',
                'integer',
                'min:0',
                'max:100000000',
            ],
        ]);

        $data['code'] = strtoupper($data['code']);

        if ($data['type'] === 'poper') {
            $data['time_limit_seconds'] = $data['time_limit_seconds'] ?? null;
        }

        return $data;
    }
}