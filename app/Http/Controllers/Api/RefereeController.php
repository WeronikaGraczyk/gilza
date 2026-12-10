<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventRefereeAssignment;
use App\Models\Referee;
use App\Models\RefereeFunction;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Database\QueryException;

class RefereeController extends Controller
{
    public function referees(Request $request)
    {
        $query = Referee::query();

        if ($request->filled('q')) {
            $search = trim($request->q);

            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'ilike', "%{$search}%")
                    ->orWhere('last_name', 'ilike', "%{$search}%")
                    ->orWhere('class', 'ilike', "%{$search}%");
            });
        }

        if ($request->input('active') !== 'all') {
            $query->where('is_active', $request->input('active', 'true') === 'true');
        }

        return response()->json([
            'data' => $query
                ->orderBy('last_name')
                ->orderBy('first_name')
                ->get(),
        ]);
    }

    public function storeReferee(Request $request)
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'class' => ['nullable', 'string', 'max:20'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $validated['class'] = $validated['class'] ?? 'none';
        $validated['is_active'] = $validated['is_active'] ?? true;

        $referee = Referee::create($validated);

        return response()->json([
            'message' => 'Dodano sędziego.',
            'data' => $referee,
        ], 201);
    }

    public function updateReferee(Request $request, Referee $referee)
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'class' => ['nullable', 'string', 'max:20'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $validated['class'] = $validated['class'] ?? 'none';

        $referee->update($validated);

        return response()->json([
            'message' => 'Zapisano dane sędziego.',
            'data' => $referee->fresh(),
        ]);
    }

    public function setRefereeActive(Request $request, Referee $referee)
    {
        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $referee->update($validated);

        return response()->json([
            'message' => $referee->is_active ? 'Aktywowano sędziego.' : 'Dezaktywowano sędziego.',
            'data' => $referee,
        ]);
    }

    public function functions(Request $request)
    {
        $query = RefereeFunction::query();

        if ($request->filled('q')) {
            $search = trim($request->q);
            $query->where('name', 'ilike', "%{$search}%");
        }

        if ($request->input('active') !== 'all') {
            $query->where('is_active', $request->input('active', 'true') === 'true');
        }

        return response()->json([
            'data' => $query->orderBy('name')->get(),
        ]);
    }

    public function storeFunction(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150', 'unique:referee_functions,name'],
            'show_on_first_page' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $validated['show_on_first_page'] = $validated['show_on_first_page'] ?? false;
        $validated['is_active'] = $validated['is_active'] ?? true;

        $function = RefereeFunction::create($validated);

        return response()->json([
            'message' => 'Dodano funkcję sędziowską.',
            'data' => $function,
        ], 201);
    }

    public function updateFunction(Request $request, RefereeFunction $refereeFunction)
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('referee_functions', 'name')->ignore($refereeFunction->id),
            ],
            'show_on_first_page' => ['required', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $refereeFunction->update($validated);

        return response()->json([
            'message' => 'Zapisano funkcję sędziowską.',
            'data' => $refereeFunction->fresh(),
        ]);
    }

    public function setFunctionActive(Request $request, RefereeFunction $refereeFunction)
    {
        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $refereeFunction->update($validated);

        return response()->json([
            'message' => $refereeFunction->is_active
                ? 'Aktywowano funkcję.'
                : 'Dezaktywowano funkcję.',
            'data' => $refereeFunction,
        ]);
    }

    public function eventAssignments(Event $event)
    {
        return response()->json([
            'data' => $event->refereeAssignments()
                ->with(['referee', 'refereeFunction'])
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function storeAssignment(Request $request, Event $event)
    {
        $validated = $request->validate([
            'referee_id' => [
                'required',
                'integer',
                Rule::exists('referees', 'id')->where('is_active', true),
                Rule::unique('event_referee_assignments', 'referee_id')
                    ->where(fn ($query) => $query->where('event_id', $event->id)),
            ],
            'referee_function_id' => [
                'required',
                'integer',
                Rule::exists('referee_functions', 'id')->where('is_active', true),
            ],
            'show_on_first_page' => ['sometimes', 'boolean'],
        ], [
            'referee_id.unique' => 'Ten sędzia jest już przypisany do tych zawodów.',
            'referee_id.exists' => 'Wybrany sędzia nie istnieje lub jest nieaktywny.',
            'referee_function_id.exists' => 'Wybrana funkcja nie istnieje lub jest nieaktywna.',
        ]);

        try {
            $assignment = $event->refereeAssignments()->create([
                'referee_id' => $validated['referee_id'],
                'referee_function_id' => $validated['referee_function_id'],
                'show_on_first_page' => $validated['show_on_first_page'] ?? false,
            ]);
        } catch (QueryException $exception) {
            $sqlState = $exception->errorInfo[0] ?? $exception->getCode();

            if ((string) $sqlState !== '23505') {
                throw $exception;
            }

            return response()->json([
                'message' => 'Ten sędzia jest już przypisany do tych zawodów. Odśwież obsadę i spróbuj ponownie.',
            ], 409);
        }

        return response()->json([
            'message' => 'Dodano sędziego do obsady zawodów.',
            'data' => $assignment->load(['referee', 'refereeFunction']),
        ], 201);
    }

    public function updateAssignment(Request $request, Event $event, EventRefereeAssignment $assignment)
    {
        abort_unless($assignment->event_id === $event->id, 404);

        $validated = $request->validate([
            'referee_function_id' => [
                'required',
                'integer',
                Rule::exists('referee_functions', 'id')->where(
                    fn ($query) => $query
                        ->where('is_active', true)
                        ->orWhere('id', $assignment->referee_function_id)
                ),
            ],
            'show_on_first_page' => ['required', 'boolean'],
        ], [
            'referee_function_id.exists' => 'Wybrana funkcja nie istnieje lub jest nieaktywna.',
        ]);

        $assignment->update($validated);

        return response()->json([
            'message' => 'Zapisano zmiany w obsadzie.',
            'data' => $assignment->fresh()->load(['referee', 'refereeFunction']),
        ]);
    }

    public function destroyAssignment(Event $event, EventRefereeAssignment $assignment)
    {
        abort_unless($assignment->event_id === $event->id, 404);

        $assignment->delete();

        return response()->json([
            'message' => 'Usunięto sędziego z obsady zawodów.',
        ]);
    }
}

