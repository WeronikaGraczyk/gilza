<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DiplomaTemplate;
use App\Models\Event;
use App\Models\EventDiplomaTemplate;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class DiplomaTemplateController extends Controller
{
    private const FIELDS = [
        'brand', 'diploma_title', 'subtitle', 'recipient_prefix',
        'full_name', 'place', 'competition_prefix', 'competition_name',
        'event_name', 'event_details', 'club', 'organizer',
        'score', 'signature_organizer', 'signature_organizer_label',
        'signature_referee', 'signature_referee_label',
    ];

    private function layoutRules(): array
    {
        return [
            'layout' => ['required', 'array'],
            'layout.elements' => ['required', 'array', 'min:1', 'max:100'],
            'layout.elements.*.id' => ['required', 'string', 'max:80'],
            'layout.elements.*.type' => ['required', Rule::in(['text', 'field'])],
            'layout.elements.*.key' => ['nullable', 'required_if:layout.elements.*.type,field', Rule::in(self::FIELDS)],
            'layout.elements.*.text' => ['nullable', 'string', 'max:2000'],
            'layout.elements.*.x' => ['required', 'numeric', 'min:0', 'max:205'],
            'layout.elements.*.y' => ['required', 'numeric', 'min:0', 'max:292'],
            'layout.elements.*.width' => ['required', 'numeric', 'min:3', 'max:210'],
            'layout.elements.*.fontSize' => ['required', 'numeric', 'min:4', 'max:100'],
            'layout.elements.*.fontFamily' => ['required', Rule::in(['DejaVu Sans', 'DejaVu Serif', 'DejaVu Sans Mono'])],
            'layout.elements.*.fontWeight' => ['required', Rule::in(['normal', 'bold'])],
            'layout.elements.*.italic' => ['required', 'boolean'],
            'layout.elements.*.align' => ['required', Rule::in(['left', 'center', 'right'])],
            'layout.elements.*.color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ];
    }

    public function index()
    {
        return response()->json([
            'templates' => DiplomaTemplate::query()
                ->orderByDesc('is_system')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate(array_merge([
            'name' => ['required', 'string', 'max:120', 'unique:diploma_templates,name'],
            'description' => ['nullable', 'string', 'max:500'],
        ], $this->layoutRules()));

        $template = DiplomaTemplate::create([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'layout' => $validated['layout'],
            'is_system' => false,
            'created_by' => Auth::id(),
        ]);

        return response()->json(['template' => $template], 201);
    }

    public function show(DiplomaTemplate $template)
    {
        return response()->json(['template' => $template]);
    }

    public function update(Request $request, DiplomaTemplate $template)
    {
        $validated = $request->validate(array_merge([
            'name' => ['required', 'string', 'max:120', Rule::unique('diploma_templates', 'name')->ignore($template->id)],
            'description' => ['nullable', 'string', 'max:500'],
        ], $this->layoutRules()));

        $template->update([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'layout' => $validated['layout'],
        ]);

        return response()->json(['template' => $template->fresh()]);
    }

    public function destroy(DiplomaTemplate $template)
    {
        abort_if($template->is_system, 422, 'Szablonów systemowych nie można usuwać.');

        $template->delete();

        return response()->json(['message' => 'Szablon został usunięty.']);
    }

    public function eventTemplate(Event $event)
    {
        $assignment = EventDiplomaTemplate::where('event_id', $event->id)->first();

        $templates = DiplomaTemplate::orderBy('name')
            ->get(['id', 'name', 'description', 'is_system']);

        $default = DiplomaTemplate::where('name', 'Klasyczny')->first();

        if ($assignment) {
            return response()->json([
                'assignment' => $assignment,
                'layout' => $assignment->template_snapshot,
                'default_template_id' => $default?->id,
                'templates' => $templates,
            ]);
        }

        return response()->json([
            'assignment' => null,
            'layout' => $default?->layout ?? ['elements' => []],
            'default_template_id' => $default?->id,
            'templates' => $templates,
        ]);
    }

    public function saveEventTemplate(Request $request, Event $event)
    {
        $validated = $request->validate([
            'template_id' => ['required', 'integer', 'exists:diploma_templates,id'],
        ]);

        $template = DiplomaTemplate::findOrFail($validated['template_id']);

        $assignment = EventDiplomaTemplate::updateOrCreate(
            ['event_id' => $event->id],
            [
                'template_id' => $template->id,
                'template_name' => $template->name,
                'template_version' => (int) (EventDiplomaTemplate::where('event_id', $event->id)->value('template_version') ?? 0) + 1,
                'template_snapshot' => $template->layout,
                'assigned_by' => Auth::id(),
            ]
        );

        return response()->json([
            'message' => 'Szablon został przypisany do zawodów. Układ został zapisany jako kopia.',
            'assignment' => $assignment,
            'layout' => $assignment->template_snapshot,
        ]);
    }
}

