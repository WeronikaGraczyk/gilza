<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Club;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ClubController extends Controller
{
    public function index(Request $request)
    {
        $query = Club::query();

        if ($request->filled('q')) {
            $search = trim($request->input('q'));

            $query->where(function ($builder) use ($search) {
                $builder->where('name', 'ilike', "%{$search}%")
                    ->orWhere('short_name', 'ilike', "%{$search}%")
                    ->orWhere('city', 'ilike', "%{$search}%");
            });
        }

        if ($request->has('active')) {
            $query->where('is_active', filter_var(
                $request->input('active'),
                FILTER_VALIDATE_BOOLEAN
            ));
        }

        return response()->json(
            $query->withCount('athletes')
                ->orderBy('name')
                ->paginate(min(max((int) $request->input('per_page', 25), 1), 100))
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:180', 'unique:clubs,name'],
            'short_name' => ['nullable', 'string', 'max:80'],
            'pzss_club_id' => ['nullable', 'string', 'max:100', 'unique:clubs,pzss_club_id'],
            'city' => ['nullable', 'string', 'max:120'],
        ]);

        $club = Club::create($data);

        return response()->json([
            'message' => 'Klub został dodany.',
            'club' => $club,
        ], 201);
    }

    public function show(Club $club)
    {
        return response()->json([
            'club' => $club->loadCount('athletes'),
        ]);
    }

    public function update(Request $request, Club $club)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:180', Rule::unique('clubs', 'name')->ignore($club->id)],
            'short_name' => ['nullable', 'string', 'max:80'],
            'pzss_club_id' => ['nullable', 'string', 'max:100', Rule::unique('clubs', 'pzss_club_id')->ignore($club->id)],
            'city' => ['nullable', 'string', 'max:120'],
        ]);

        $club->update($data);

        return response()->json([
            'message' => 'Dane klubu zostały zaktualizowane.',
            'club' => $club->fresh(),
        ]);
    }

    public function setActive(Request $request, Club $club)
    {
        $data = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $club->update($data);

        return response()->json([
            'message' => $club->is_active ? 'Klub aktywowany.' : 'Klub dezaktywowany.',
            'club' => $club,
        ]);
    }
}