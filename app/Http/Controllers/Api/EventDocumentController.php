<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventDocumentSetting;
use App\Models\EventDocumentVersion;
use App\Models\EventStart;
use App\Models\Result;
use App\Models\PoperResult;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class EventDocumentController extends Controller
{
    public function settings(Event $event)
    {
        $settings = EventDocumentSetting::firstOrNew([
            'event_id' => $event->id,
        ]);

        return response()->json([
            'settings' => [
                'classification_chair' => $settings->classification_chair,
                'chief_referee' => $settings->chief_referee,
                'wzss_observer' => $settings->wzss_observer,
            ],
        ]);
    }

public function publicAnnouncements()
{
    $versions = \App\Models\EventDocumentVersion::query()
        ->with('event')
        ->whereNotNull('published_at')
        ->orderByDesc('published_at')
        ->orderByDesc('id')
        ->get();

    $items = $versions
        ->filter(fn ($version) => $version->event !== null)
        ->map(function ($version) {
            $event = $version->event;

            return [
                'id' => $version->id,
                'event_id' => $event->id,
                'event_name' => $event->name,
                'event_date' => $event->start_date?->format('Y-m-d'),
                'published_at' => $version->published_at->toIso8601String(),
                'version' => $version->version,
                'pdf_url' => url(
                    "/public/events/{$event->id}/document/versions/{$version->version}"
                ),
            ];
        })
        ->values();

    return response()->json([
        'data' => $items,
    ]);
}

    public function saveSettings(Request $request, Event $event)
    {
        $validated = $request->validate([
            'classification_chair' => ['nullable', 'string', 'max:180'],
            'chief_referee' => ['nullable', 'string', 'max:180'],
            'wzss_observer' => ['nullable', 'string', 'max:180'],
        ]);

        $settings = EventDocumentSetting::updateOrCreate(
            ['event_id' => $event->id],
            $validated
        );

        return response()->json([
            'message' => 'Zapisano dane podpisów.',
            'settings' => $settings,
        ]);
    }

    public function versions(Event $event)
    {
        return response()->json([
            'versions' => $event->documentVersions()
                ->with('publishedBy:id,name')
                ->orderByDesc('version')
                ->get()
                ->map(fn ($version) => [
                    'id' => $version->id,
                    'version' => $version->version,
                    'published_at' => $version->published_at,
                    'published_by' => $version->publishedBy?->name,
                    'checksum' => $version->checksum,
                    'public_url' => url(
                        "/public/events/{$event->id}/document/versions/{$version->version}"
                    ),
                ]),
        ]);
    }

    public function validation(Event $event)
    {
        $data = $this->buildDocumentData($event);
        $data = $this->buildCommunicationData($data, false);
        $validation = $this->validateDocumentData($data);

        return response()->json([
            'validation' => $validation,
        ]);
    }

    public function preview(Event $event)
    {
        abort_unless(
            $event->status === 'completed',
            422,
            'Komunikat można przygotować po zakończeniu zawodów.'
        );

        $data = $this->buildDocumentData($event);
        $data = $this->buildCommunicationData($data, true);

        $pdf = Pdf::loadView('pdf.event-communication', $data)
            ->setPaper('a4', 'portrait')
            ->setOptions([
                'defaultFont' => 'DejaVu Sans',
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => false,
            ]);

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="komunikat-podglad.pdf"',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    public function publish(Request $request, Event $event)
    {
        abort_unless(
            $event->status === 'completed',
            422,
            'Zawody muszą być zakończone przed publikacją komunikatu.'
        );

        $storedPath = null;

        try {
            $version = DB::transaction(function () use ($event, &$storedPath) {
                $lockedEvent = Event::whereKey($event->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                abort_unless(
                    $lockedEvent->status === 'completed',
                    422,
                    'Zawody nie są zakończone.'
                );

                $nextVersion = (
                    (int) $lockedEvent->documentVersions()->max('version')
                ) + 1;

                $data = $this->buildDocumentData($lockedEvent);
                $validationData = $this->buildCommunicationData($data, false);

                $validation = $this->validateDocumentData($validationData);

                if (!$validation['can_publish']) {
                    throw \Illuminate\Validation\ValidationException::withMessages([
                        'document' => $validation['errors'],
                    ]);
                }

                $pdfData = $this->buildCommunicationData($data, true);

                $pdf = Pdf::loadView('pdf.event-communication', $pdfData)
                    ->setPaper('a4', 'portrait')
                    ->setOptions([
                        'defaultFont' => 'DejaVu Sans',
                        'isHtml5ParserEnabled' => true,
                        'isRemoteEnabled' => false,
                    ]);

                $contents = $pdf->output();

                $storedPath = "event-documents/{$lockedEvent->id}/v{$nextVersion}.pdf";

                Storage::disk('local')->put($storedPath, $contents);

                return EventDocumentVersion::create([
                    'event_id' => $lockedEvent->id,
                    'version' => $nextVersion,
                    'file_path' => $storedPath,
                    'checksum' => hash('sha256', $contents),
                    'published_by' => auth()->id(),
                    'published_at' => now(),
                ]);
            });

            return response()->json([
                'message' => "Opublikowano komunikat w wersji {$version->version}.",
                'version' => $version->version,
                'published_at' => $version->published_at,
                'public_url' => url("/public/events/{$event->id}/document"),
            ], 201);
        } catch (\Throwable $exception) {
            if ($storedPath && Storage::disk('local')->exists($storedPath)) {
                Storage::disk('local')->delete($storedPath);
            }

            throw $exception;
        }
    }

    /**
     * Dane klasyfikacji dostępne do wystawienia dyplomów.
     */
    /**
     * Dane klasyfikacji dostępne do wystawienia dyplomów.
     */
    public function diplomaData(Event $event)
    {

        $data = $this->buildDocumentData($event);
        $tieGroups = $this->buildTieGroups($data['competitions']);

        $competitions = collect($data['competitions'])
            ->map(function ($competition) use ($tieGroups) {
                $complete = $this->competitionResultsComplete($competition);

                $unresolvedPodiumTie = collect($tieGroups)->contains(
                    fn ($group) =>
                        (int) $group['competition_id'] === (int) $competition['id']
                        && !$group['resolved']
                        && (int) $group['place'] <= 3
                );

                $unresolvedStartIds = collect($tieGroups)
                    ->filter(fn ($group) =>
                        (int) $group['competition_id'] === (int) $competition['id']
                        && !$group['resolved']
                        && (int) $group['place'] <= 3
                    )
                    ->flatMap(fn ($group) => collect($group['rows'])->pluck('start_id'))
                    ->map(fn ($id) => (int) $id)
                    ->all();

                $rows = collect($competition['rows'])
                    ->filter(fn ($row) =>
                        $complete
                        && ($row['status'] ?? null) === 'active'
                        && in_array((int) ($row['place'] ?? 0), [1, 2, 3], true)
                        && !in_array((int) $row['start_id'], $unresolvedStartIds, true)
                    )
                    ->map(fn ($row) => [
                        'start_id' => (int) $row['start_id'],
                        'full_name' => $row['full_name'],
                        'first_name' => $row['first_name'],
                        'last_name' => $row['last_name'],
                        'club' => $row['club'],
                        'place' => (int) $row['place'],
                    ])
                    ->values()
                    ->all();

                return [
                    'id' => (int) $competition['id'],
                    'name' => $competition['name'],
                    'type' => $competition['type'],
                    'results_complete' => $complete,
                    'unresolved_podium_tie' => $unresolvedPodiumTie,
                    'ready_for_diplomas' => $complete && !$unresolvedPodiumTie,
                    'rows' => $rows,
                ];
            })
            ->values()
            ->all();

        return response()->json([
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'location' => $event->location,
                'start_date' => $event->start_date,
                'end_date' => $event->end_date,
                'organizer_name' => $event->organizer_name,
                'status' => $event->status,
            ],
            'competitions' => $competitions,
        ]);
    }

    /**
     * Generowanie dyplomów: miejsca I-III w jednej lub wszystkich gotowych konkurencjach.
     */
    public function diplomaPdf(Request $request, Event $event)
    {

        $validated = $request->validate([
            'competition_id' => ['nullable', 'integer', 'required_without:all_competitions'],
            'all_competitions' => ['nullable', 'boolean'],
        ]);

        $allCompetitions = (bool) ($validated['all_competitions'] ?? false);

        if (!$allCompetitions && empty($validated['competition_id'])) {
            abort(422, 'Wybierz konkurencję albo drukuj wszystkie konkurencje.');
        }

        $data = $this->buildDocumentData($event);
        $tieGroups = $this->buildTieGroups($data['competitions']);

        $competitions = collect($data['competitions']);

        if (!$allCompetitions) {
            $competitions = $competitions->filter(
                fn ($item) => (int) $item['id'] === (int) $validated['competition_id']
            );

            abort_if(
                $competitions->isEmpty(),
                404,
                'Nie znaleziono konkurencji w tych zawodach.'
            );
        }

        $notReady = $competitions->filter(function ($competition) use ($tieGroups) {
            if (!$this->competitionResultsComplete($competition)) {
                return true;
            }

            return collect($tieGroups)->contains(
                fn ($group) =>
                    (int) $group['competition_id'] === (int) $competition['id']
                    && !$group['resolved']
                    && (int) $group['place'] <= 3
            );
        });

        abort_if(
            $notReady->isNotEmpty(),
            422,
            $allCompetitions
                ? 'Nie można wydrukować wszystkich dyplomów. Co najmniej jedna konkurencja nie ma kompletu wyników albo nierozstrzygnięty remis wpływa na podium.'
                : 'Ta konkurencja nie jest jeszcze gotowa do wydrukowania dyplomów. Sprawdź kompletność wyników i rozstrzygnij remisy na podium.'
        );

        $diplomas = [];

        foreach ($competitions as $competition) {
            $unresolvedStartIds = collect($tieGroups)
                ->filter(fn ($group) =>
                    (int) $group['competition_id'] === (int) $competition['id']
                    && !$group['resolved']
                    && (int) $group['place'] <= 3
                )
                ->flatMap(fn ($group) => collect($group['rows'])->pluck('start_id'))
                ->map(fn ($id) => (int) $id)
                ->all();

            $rows = collect($competition['rows'])
                ->filter(fn ($row) =>
                    ($row['status'] ?? null) === 'active'
                    && in_array((int) ($row['place'] ?? 0), [1, 2, 3], true)
                    && !in_array((int) $row['start_id'], $unresolvedStartIds, true)
                )
                ->values();

            foreach ($rows as $row) {
                $diplomas[] = [
                    'row' => $row,
                    'competition_name' => $competition['name'],
                ];
            }
        }

        abort_if(
            count($diplomas) === 0,
            422,
            'Brak zawodników na miejscach I-III z rozstrzygniętą klasyfikacją.'
        );

        $assignment = \App\Models\EventDiplomaTemplate::where('event_id', $event->id)->first();
        $defaultTemplate = \App\Models\DiplomaTemplate::where('name', 'Klasyczny')->first();
        $layout = $assignment?->template_snapshot
            ?? $defaultTemplate?->layout
            ?? ['elements' => []];

        $pdf = Pdf::loadView('pdf.event-diplomas', [
            'event' => $event,
            'diplomas' => $diplomas,
            'layout' => $layout,
        ])
            ->setPaper('a4', 'portrait')
            ->setOptions([
                'defaultFont' => 'DejaVu Sans',
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => false,
            ]);

        $filename = $allCompetitions
            ? 'dyplomy-zawody-' . $event->id . '-wszystkie-konkurencje.pdf'
            : 'dyplomy-zawody-' . $event->id . '-konkurencja-' . $validated['competition_id'] . '.pdf';

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
    public function publicLatest(Event $event, Request $request)
    {
        $version = $event->documentVersions()
            ->orderByDesc('version')
            ->first();

        abort_unless($version, 404, 'Komunikat nie został jeszcze opublikowany.');

        return $this->fileResponse($version, $request);
    }

    public function publicVersion(Event $event, int $version, Request $request)
    {
        $document = $event->documentVersions()
            ->where('version', $version)
            ->firstOrFail();

        return $this->fileResponse($document, $request);
    }

    public function publicVersions(Event $event)
    {
        return response()->json([
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'start_date' => $event->start_date,
                'location' => $event->location,
            ],
            'versions' => $event->documentVersions()
                ->orderByDesc('version')
                ->get(['version', 'published_at', 'checksum']),
        ]);
    }

    private function fileResponse(EventDocumentVersion $version, Request $request)
    {
        abort_unless(
            Storage::disk('local')->exists($version->file_path),
            404,
            'Plik komunikatu nie jest dostępny.'
        );

        $path = Storage::disk('local')->path($version->file_path);
        $filename = "komunikat-zawodow-v{$version->version}.pdf";

        if ($request->boolean('download')) {
            return response()->download($path, $filename, [
                'Content-Type' => 'application/pdf',
            ]);
        }

        return response()->file($path, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . $filename . '"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }


    /**
     * Remisy wpływające na pierwszą szóstkę w module Wyniki.
     * Dostęp: administrator i operator.
     */
    /**
     * Remisy wpływające na TOP 6 w module Wyniki.
     * Konkurencja musi mieć komplet wyników.
     */
    public function resultsTieGroups(Event $event)
    {
        $data = $this->buildDocumentData($event);

        $completeCompetitionIds = collect($data['competitions'])
            ->filter(fn ($competition) => $this->competitionResultsComplete($competition))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $groups = array_values(array_filter(
            $this->buildTieGroups($data['competitions']),
            fn ($group) =>
                in_array((int) $group['competition_id'], $completeCompetitionIds, true)
                && (int) $group['place'] <= 6
        ));

        return response()->json([
            'groups' => $groups,
        ]);
    }

    /**
     * Zapis ręcznej kolejności remisu wpływającego na TOP 6.
     */
    public function saveResultsTieOrder(Request $request, Event $event)
    {
        $validated = $request->validate([
            'competition_id' => ['required', 'integer'],
            'start_ids' => ['required', 'array', 'min:2'],
            'start_ids.*' => ['required', 'integer', 'distinct'],
        ]);

        $eventCompetition = $event->eventCompetitions()
            ->whereKey($validated['competition_id'])
            ->firstOrFail();

        $data = $this->buildDocumentData($event);

        $competitionData = collect($data['competitions'])
            ->first(fn ($item) => (int) $item['id'] === (int) $eventCompetition->id);

        if (!$competitionData || !$this->competitionResultsComplete($competitionData)) {
            return response()->json([
                'message' => 'Nie można rozstrzygnąć remisu. Konkurencja nie ma jeszcze kompletu wyników.',
            ], 422);
        }

        $groups = array_values(array_filter(
            $this->buildTieGroups($data['competitions']),
            fn ($group) =>
                (int) $group['competition_id'] === (int) $eventCompetition->id
                && (int) $group['place'] <= 6
        ));

        $submittedIds = array_map('intval', $validated['start_ids']);
        sort($submittedIds);

        $matchingGroup = null;

        foreach ($groups as $group) {
            $groupIds = array_map(
                fn ($row) => (int) $row['start_id'],
                $group['rows']
            );

            sort($groupIds);

            if ($groupIds === $submittedIds) {
                $matchingGroup = $group;
                break;
            }
        }

        if (!$matchingGroup) {
            return response()->json([
                'message' => 'Ten remis nie wpływa na pierwszą szóstkę albo lista zawodników jest nieaktualna.',
            ], 422);
        }

        DB::transaction(function () use ($matchingGroup, $validated, $event) {
            $type = $matchingGroup['type'];
            $competitionId = (int) $matchingGroup['competition_id'];

            foreach ($validated['start_ids'] as $index => $startId) {
                $start = EventStart::query()
                    ->whereKey((int) $startId)
                    ->where('event_competition_id', $competitionId)
                    ->whereHas('eventCompetition', function ($query) use ($event) {
                        $query->where('event_id', $event->id);
                    })
                    ->first();

                if (!$start) {
                    throw new \RuntimeException(
                        'Start nie należy do tej konkurencji i tych zawodów.'
                    );
                }

                $result = $type === 'poper'
                    ? $start->poperResult
                    : $start->result;

                if (!$result) {
                    throw new \RuntimeException(
                        'Nie znaleziono wyniku zawodnika.'
                    );
                }

                $result->manual_order = $index + 1;
                $result->save();
            }
        });

        $freshData = $this->buildDocumentData($event);

        $freshGroups = array_values(array_filter(
            $this->buildTieGroups($freshData['competitions']),
            fn ($group) =>
                (int) $group['competition_id'] === (int) $eventCompetition->id
                && (int) $group['place'] <= 6
        ));

        return response()->json([
            'message' => 'Kolejność remisu została zapisana.',
            'groups' => $freshGroups,
        ]);
    }
    public function classification(Event $event)
    {
        if ($event->status !== 'completed') {
            return response()->json([
                'groups' => [],
                'message' => 'Zawody muszą być zakończone.',
            ]);
        }

        $data = $this->buildDocumentData($event);

        return response()->json([
            'groups' => $this->buildTieGroups($data['competitions']),
        ]);
    }

    public function saveClassificationOrder(Request $request, Event $event)
    {
        if ($event->status !== 'completed') {
            return response()->json([
                'message' => 'Zawody muszą być zakończone.',
            ], 422);
        }

        $validated = $request->validate([
            'competition_id' => ['required', 'integer'],
            'start_ids' => ['required', 'array', 'min:2'],
            'start_ids.*' => ['required', 'integer', 'distinct'],
        ]);

        $eventCompetition = $event->eventCompetitions()
            ->whereKey($validated['competition_id'])
            ->firstOrFail();

        $data = $this->buildDocumentData($event);
        $groups = $this->buildTieGroups($data['competitions']);

        $submittedIds = array_map('intval', $validated['start_ids']);
        sort($submittedIds);

        $matchingGroup = null;

        foreach ($groups as $group) {
            if ((int) $group['competition_id'] !== (int) $eventCompetition->id) {
                continue;
            }

            $groupIds = array_map(
                fn ($row) => (int) $row['start_id'],
                $group['rows']
            );
            sort($groupIds);

            if ($groupIds === $submittedIds) {
                $matchingGroup = $group;
                break;
            }
        }

        if (!$matchingGroup) {
            return response()->json([
                'message' => 'Podana lista zawodników nie odpowiada aktualnej grupie remisu.',
            ], 422);
        }

        DB::transaction(function () use ($matchingGroup, $validated, $event) {
            $type = $matchingGroup['type'];
            $competitionId = (int) $matchingGroup['competition_id'];

            foreach ($validated['start_ids'] as $index => $startId) {
                $startId = (int) $startId;

                $startBelongsToGroup = collect($matchingGroup['rows'])
                    ->contains(fn ($row) => (int) $row['start_id'] === $startId);

                if (!$startBelongsToGroup) {
                    throw new \RuntimeException('Nieprawidłowy zawodnik w grupie remisu.');
                }

                $start = EventStart::query()
                    ->whereKey($startId)
                    ->where('event_competition_id', $competitionId)
                    ->whereHas('eventCompetition', function ($query) use ($event) {
                        $query->where('event_id', $event->id);
                    })
                    ->first();

                if (!$start) {
                    throw new \RuntimeException('Start nie należy do tej konkurencji i wydarzenia.');
                }

                $result = $type === 'poper'
                    ? $start->poperResult
                    : $start->result;

                if (!$result) {
                    throw new \RuntimeException('Nie znaleziono właściwego wyniku zawodnika.');
                }

                $result->manual_order = $index + 1;
                $result->save();
            }
        });

        $freshData = $this->buildDocumentData($event);

        return response()->json([
            'message' => 'Kolejność w grupie remisu została zapisana.',
            'groups' => $this->buildTieGroups($freshData['competitions']),
        ]);
    }

    private function classificationTieKey(array $row, string $type): ?string
    {
        if ($type === 'poper') {
            if ($row['final_time_ms'] === null) {
                return null;
            }

            return 'poper:' . (int) $row['final_time_ms'];
        }

        if ($row['total_points'] === null || $row['total_x10'] === null) {
            return null;
        }

        return 'standard:' . (int) $row['total_points'] . ':' . (int) $row['total_x10'];
    }

    private function buildTieGroups(array $competitions): array
    {
        $groups = [];

        foreach ($competitions as $competition) {
            $buckets = [];

            foreach ($competition['rows'] as $row) {
                $key = $this->classificationTieKey($row, $competition['type']);

                if ($key === null || empty($row['start_id'])) {
                    continue;
                }

                $buckets[$key][] = $row;
            }

            foreach ($buckets as $key => $rows) {
                if (count($rows) < 2) {
                    continue;
                }

                usort($rows, function ($a, $b) {
                    $aOrder = $a['manual_order'] ?? PHP_INT_MAX;
                    $bOrder = $b['manual_order'] ?? PHP_INT_MAX;

                    if ($aOrder !== $bOrder) {
                        return $aOrder <=> $bOrder;
                    }

                    return strcmp($a['last_name'], $b['last_name']);
                });

                $orders = array_map(
                    fn ($row) => $row['manual_order'],
                    $rows
                );

                $resolved = !in_array(null, $orders, true)
                    && count(array_unique($orders)) === count($orders);

                $groups[] = [
                    'competition_id' => $competition['id'],
                    'competition_name' => $competition['name'],
                    'type' => $competition['type'],
                    'tie_key' => $key,
                    'resolved' => $resolved,
                    'place' => min(array_filter(
                        array_column($rows, 'place'),
                        fn ($place) => $place !== null
                    )),
                    'rows' => array_map(function ($row) use ($competition) {
                        return [
                            'start_id' => $row['start_id'],
                            'full_name' => $row['full_name'],
                            'last_name' => $row['last_name'],
                            'manual_order' => $row['manual_order'],
                            'score_label' => $competition['type'] === 'poper'
                                ? (($row['final_time_ms'] ?? '-') . ' ms')
                                : (($row['total_points'] ?? '-') . ' pkt / X10 ' . ($row['total_x10'] ?? '-')),
                        ];
                    }, $rows),
                ];
            }
        }

        return $groups;
    }
    private function validateDocumentData(array $data): array
    {
        $errors = [];
        $warnings = [];
        $infos = [];

        $event = $data['event'] ?? null;
        $competitions = $data['competitions'] ?? [];
        $officials = $data['officials'] ?? [];
        $settings = $data['settings'] ?? null;

        if (!$event || $event->status !== 'completed') {
            $errors[] = 'Zawody muszą być zakończone przed publikacją komunikatu.';
        }

        if (count($competitions) === 0) {
            $errors[] = 'Zawody nie mają przypisanych konkurencji.';
        }

        foreach ($competitions as $competition) {
            $name = $competition['name'] ?? 'Nieznana konkurencja';
            $type = $competition['type'] ?? 'standard';
            $rows = $competition['rows'] ?? [];

            if (count($rows) === 0) {
                $infos[] = "Konkurencja „{$name}” nie ma aktywnych startów.";
                continue;
            }

            $expectedSeriesCount = max(1, (int) ($competition['series_count'] ?? 1));

            foreach ($rows as $row) {
                $hasClassificationResult = $type === 'poper'
                    ? ($row['final_time_ms'] ?? null) !== null
                    : ($row['total_points'] ?? null) !== null;

                // Nie pomijamy aktywnych startów bez wyniku.
                // Walidacja musi zgłosić brakujące dane przed publikacją.

                $fullName = trim(
                    ($row['first_name'] ?? '') . ' ' . ($row['last_name'] ?? '')
                );

                if ($fullName === '') {
                    $fullName = 'Zawodnik bez danych osobowych';
                }

                if ($type === 'poper') {
                    $finalTime = $row['final_time_ms'] ?? null;
                    $rawTime = $row['raw_time_ms'] ?? null;

                    if ($finalTime === null) {
                        $errors[] = "Brak wyniku POPER: {$fullName} — {$name}.";
                    }

                    if ($rawTime === null) {
                        $errors[] = "Brak czasu surowego POPER: {$fullName} — {$name}.";
                        continue;
                    }

                    $misses = (int) ($row['miss_count'] ?? 0);
                    $procedures = (int) ($row['procedure_count'] ?? 0);
                    $noShoots = (int) ($row['no_shoot_count'] ?? 0);
                    $bonuses = (int) ($row['bonus_count'] ?? 0);
                    $semiAuto = (bool) ($row['semi_auto'] ?? false);
                    $semiAutoPenalty = $semiAuto
                        ? (int) ($row['semi_auto_penalty_ms'] ?? 3000)
                        : 0;

                    if (
                        $misses < 0 ||
                        $procedures < 0 ||
                        $noShoots < 0 ||
                        $bonuses < 0 ||
                        $semiAutoPenalty < 0 ||
                        (int) $rawTime < 0
                    ) {
                        $errors[] = "Nieprawidłowe wartości czasu lub kar POPER: {$fullName} — {$name}.";
                        continue;
                    }

                    $calculatedTime = max(0, (int) $rawTime
                        + ($misses * 10000)
                        + ($procedures * 10000)
                        + ($noShoots * 5000)
                        + $semiAutoPenalty
                        - ($bonuses * 5000));

                    if (
                        $finalTime !== null &&
                        (int) $finalTime !== $calculatedTime
                    ) {
                        $errors[] = "Czas końcowy POPER nie zgadza się z naliczonymi karami i bonusami: {$fullName} — {$name}.";
                    }

                    continue;
                }

                $totalPoints = $row['total_points'] ?? null;
                $totalX10 = $row['total_x10'] ?? null;

                if ($totalPoints === null) {
                    $errors[] = "Brak wyniku: {$fullName} — {$name}.";
                }

                $series = $row['series'] ?? [];
                $seenNumbers = [];
                $seriesByNumber = [];
                $duplicateNumbers = [];

                foreach ($series as $seriesRow) {
                    $number = (int) ($seriesRow['number'] ?? 0);

                    if (isset($seenNumbers[$number])) {
                        $duplicateNumbers[] = $number;
                    }

                    $seenNumbers[$number] = true;
                    $seriesByNumber[$number] = $seriesRow;
                }

                if (count($duplicateNumbers) > 0) {
                    $duplicateNumbers = array_unique($duplicateNumbers);
                    $numbers = implode(', ', $duplicateNumbers);

                    $errors[] = "Powtórzone numery serii ({$numbers}): {$fullName} — {$name}.";
                }

                $sumPoints = 0;
                $sumX10 = 0;
                $seriesComplete = true;

                for ($number = 1; $number <= $expectedSeriesCount; $number++) {
                    if (!isset($seriesByNumber[$number])) {
                        $errors[] = "Brak serii nr {$number}: {$fullName} — {$name}.";
                        $seriesComplete = false;
                        continue;
                    }

                    $seriesRow = $seriesByNumber[$number];

                    if (
                        !array_key_exists('points', $seriesRow) ||
                        $seriesRow['points'] === null ||
                        !array_key_exists('x10', $seriesRow) ||
                        $seriesRow['x10'] === null
                    ) {
                        $errors[] = "Niekompletne dane serii nr {$number}: {$fullName} — {$name}.";
                        $seriesComplete = false;
                        continue;
                    }

                    $points = (int) $seriesRow['points'];
                    $x10 = (int) $seriesRow['x10'];

                    if ($points < 0 || $x10 < 0) {
                        $errors[] = "Ujemna liczba punktów lub X10 w serii nr {$number}: {$fullName} — {$name}.";
                        $seriesComplete = false;
                        continue;
                    }

                    $sumPoints += $points;
                    $sumX10 += $x10;
                }

                foreach (array_keys($seriesByNumber) as $number) {
                    if ($number < 1 || $number > $expectedSeriesCount) {
                        $errors[] = "Nieprawidłowy numer serii ({$number}): {$fullName} — {$name}.";
                        $seriesComplete = false;
                    }
                }

                if ($seriesComplete) {
                    if ($totalPoints !== null && (int) $totalPoints !== $sumPoints) {
                        $errors[] = "Suma punktów z serii nie zgadza się z wynikiem końcowym: {$fullName} — {$name}.";
                    }

                    if ($totalX10 !== null && (int) $totalX10 !== $sumX10) {
                        $errors[] = "Suma X10 z serii nie zgadza się z wynikiem końcowym: {$fullName} — {$name}.";
                    }
                }
            }
        }

        foreach ($this->buildTieGroups($competitions) as $group) {
            if (!$group['resolved'] && ($group['place'] ?? 999) <= 6) {
                $warnings[] = 'Nierozstrzygnięty remis w TOP 6 konkurencji: ' . $group['competition_name'] . '. Ustal kolejność zawodników w panelu klasyfikacji.';
            }
        }

        if (count($officials) === 0) {
            $warnings[] = 'Nie przypisano obsady sędziowskiej do zawodów.';
        }

        $signatureFields = [
            'classification_chair' => 'Przewodniczący komisji klasyfikacyjnej',
            'chief_referee' => 'Sędzia główny zawodów',
            'wzss_observer' => 'Obserwator WZSS',
        ];

        foreach ($signatureFields as $field => $label) {
            if (trim((string) data_get($settings, $field, '')) === '') {
                $warnings[] = "Nie uzupełniono danych: {$label}.";
            }
        }

        return [
            'can_publish' => count($errors) === 0,
            'errors' => $errors,
            'warnings' => $warnings,
            'infos' => $infos,
            'summary' => [
                'errors' => count($errors),
                'warnings' => count($warnings),
                'infos' => count($infos),
            ],
        ];
    }
    private function buildCommunicationData(
        array $data,
        bool $limitToTopTen = true
    ): array {
        foreach ($data['competitions'] as &$competition) {
            $rows = array_values(array_filter(
                $competition['rows'] ?? [],
                fn ($row) => ($row['status'] ?? null) === 'active'
            ));

            if ($limitToTopTen) {
                $rows = array_values(array_filter(
                    $rows,
                    function ($row) use ($competition) {
                        return ($competition['type'] ?? 'standard') === 'poper'
                            ? ($row['final_time_ms'] ?? null) !== null
                            : ($row['total_points'] ?? null) !== null;
                    }
                ));


            }

            $competition['rows'] = $rows;
        }
        unset($competition);

        return $data;
    }

    /**
     * Sprawdza, czy wszystkie aktywne starty konkurencji mają kompletne wyniki.
     */
    private function competitionResultsComplete(array $competition): bool
    {
        $activeRows = array_values(array_filter(
            $competition['rows'] ?? [],
            fn ($row) => ($row['status'] ?? null) === 'active'
        ));

        if (count($activeRows) === 0) {
            return false;
        }

        $type = $competition['type'] ?? 'standard';

        foreach ($activeRows as $row) {
            if ($type === 'poper') {
                if (
                    ($row['raw_time_ms'] ?? null) === null ||
                    ($row['final_time_ms'] ?? null) === null
                ) {
                    return false;
                }

                continue;
            }

            $totalPoints = $row['total_points'] ?? null;
            $totalX10 = $row['total_x10'] ?? null;

            if ($totalPoints === null || $totalX10 === null) {
                return false;
            }

            $expectedSeriesCount = max(
                1,
                (int) ($competition['series_count'] ?? 1)
            );

            $series = $row['series'] ?? [];
            $seriesByNumber = [];

            foreach ($series as $seriesRow) {
                $number = (int) ($seriesRow['number'] ?? 0);

                if (
                    $number < 1 ||
                    $number > $expectedSeriesCount ||
                    isset($seriesByNumber[$number]) ||
                    !array_key_exists('points', $seriesRow) ||
                    $seriesRow['points'] === null ||
                    !array_key_exists('x10', $seriesRow) ||
                    $seriesRow['x10'] === null
                ) {
                    return false;
                }

                if (
                    (int) $seriesRow['points'] < 0 ||
                    (int) $seriesRow['x10'] < 0
                ) {
                    return false;
                }

                $seriesByNumber[$number] = $seriesRow;
            }

            if (count($seriesByNumber) !== $expectedSeriesCount) {
                return false;
            }

            $sumPoints = 0;
            $sumX10 = 0;

            for ($number = 1; $number <= $expectedSeriesCount; $number++) {
                if (!isset($seriesByNumber[$number])) {
                    return false;
                }

                $sumPoints += (int) $seriesByNumber[$number]['points'];
                $sumX10 += (int) $seriesByNumber[$number]['x10'];
            }

            if (
                (int) $totalPoints !== $sumPoints ||
                (int) $totalX10 !== $sumX10
            ) {
                return false;
            }
        }

        return true;
    }

    private function buildDocumentData(Event $event): array
    {
        $event->load([
            'eventCompetitions.competition',
            'refereeAssignments.referee',
            'refereeAssignments.refereeFunction',
        ]);

        $settings = EventDocumentSetting::firstOrNew([
            'event_id' => $event->id,
        ]);

        $officials = $event->refereeAssignments
            ->sortBy(fn ($assignment) => mb_strtolower(
                $assignment->refereeFunction?->name ?? ''
            ))
            ->map(function ($assignment) {
                $referee = $assignment->referee;

                return [
                    'function' => $assignment->refereeFunction?->name ?? 'Sędzia',
                    'first_name' => $referee?->first_name ?? '',
                    'last_name' => $referee?->last_name ?? '',
                    'class' => $referee?->class ?? '',
                    'show_on_first_page' => (bool) $assignment->show_on_first_page,
                ];
            })
            ->values()
            ->all();

        $starts = EventStart::query()
            ->with([
                'registration',
                'eventCompetition.competition',
                'result.series',
                'poperResult',
            ])
            ->whereNull('withdrawn_at')
            ->whereHas('eventCompetition', function ($query) use ($event) {
                $query->where('event_id', $event->id);
            })
            ->get();

        $competitions = $event->eventCompetitions
            ->map(function ($eventCompetition) use ($starts) {
                $snapshot = $eventCompetition->configuration_snapshot ?? [];
                $competition = $eventCompetition->competition;

                $type = $snapshot['type']
                    ?? $snapshot['competition_type']
                    ?? $competition?->type
                    ?? 'standard';

                $name = $snapshot['name']
                    ?? $snapshot['competition_name']
                    ?? $competition?->name
                    ?? 'Konkurencja';

                $competitionStarts = $starts
                    ->where('event_competition_id', $eventCompetition->id)
                    ->map(fn ($start) => $this->formatStart($start, $type))
                    ->values()
                    ->all();

                if ($type === 'poper') {
                    $times = collect($competitionStarts)
                        ->pluck('final_time_ms')
                        ->filter(fn ($time) => $time !== null)
                        ->map(fn ($time) => (int) $time);

                    $bestTime = $times->isNotEmpty() ? $times->min() : null;

                    foreach ($competitionStarts as &$row) {
                        $time = $row['final_time_ms'];

                        if ($time === null || $bestTime === null) {
                            $row['percentage'] = null;
                        } elseif ((int) $time === 0) {
                            $row['percentage'] = ((int) $bestTime === 0) ? 100 : null;
                        } else {
                            $row['percentage'] = round(($bestTime / $time) * 100, 2);
                        }
                    }
                    unset($row);

                    usort($competitionStarts, function ($a, $b) {
                        $order = $this->compareAscNullable(
                            $a['final_time_ms'],
                            $b['final_time_ms']
                        );

                        if ($order !== 0) return $order;

                        $order = $this->compareAscNullable(
                            $a['manual_order'],
                            $b['manual_order']
                        );

                        if ($order !== 0) return $order;

                        return strcmp($a['last_name'], $b['last_name']);
                    });
                } else {
                    usort($competitionStarts, function ($a, $b) {
                        $order = $this->compareDescNullable(
                            $a['total_points'],
                            $b['total_points']
                        );

                        if ($order !== 0) return $order;

                        $order = $this->compareDescNullable(
                            $a['total_x10'],
                            $b['total_x10']
                        );

                        if ($order !== 0) return $order;

                        $order = $this->compareAscNullable(
                            $a['manual_order'],
                            $b['manual_order']
                        );

                        if ($order !== 0) return $order;

                        return strcmp($a['last_name'], $b['last_name']);
                    });
                }

                                // Stabilne losowanie kolejności nierozstrzygniętych
                // remisów rozpoczynających się od 7. miejsca.
                $tieIndexes = [];

                foreach ($competitionStarts as $position => $candidate) {
                    $key = $this->classificationTieKey($candidate, $type);

                    if ($key !== null) {
                        $tieIndexes[$key][] = $position;
                    }
                }

                foreach ($tieIndexes as $key => $positions) {
                    if (count($positions) < 2 || min($positions) < 6) {
                        continue;
                    }

                    $manualOrders = array_map(
                        fn ($position) => $competitionStarts[$position]['manual_order'] ?? null,
                        $positions
                    );

                    $manuallyResolved = !in_array(null, $manualOrders, true)
                        && count(array_unique($manualOrders)) === count($manualOrders);

                    if ($manuallyResolved) {
                        continue;
                    }

                    $tiedRows = [];

                    foreach ($positions as $position) {
                        $tiedRows[] = $competitionStarts[$position];
                    }

                    usort($tiedRows, function ($a, $b) use ($eventCompetition, $key) {
                        $aHash = hash(
                            'sha256',
                            $eventCompetition->id . ':' . $key . ':' . ($a['start_id'] ?? 0)
                        );

                        $bHash = hash(
                            'sha256',
                            $eventCompetition->id . ':' . $key . ':' . ($b['start_id'] ?? 0)
                        );

                        return strcmp($aHash, $bHash);
                    });

                    foreach ($positions as $offset => $position) {
                        $competitionStarts[$position] = $tiedRows[$offset];
                    }
                }

                $previousTieKey = null;
                $previousPlace = null;

                foreach ($competitionStarts as $index => &$row) {
                    $hasResult = $type === 'poper'
                        ? $row['final_time_ms'] !== null
                        : $row['total_points'] !== null;

                    if (!$hasResult) {
                        $row['place'] = null;
                        continue;
                    }

                    $tieKey = $this->classificationTieKey($row, $type);

                    $tieOrders = [];
                    foreach ($competitionStarts as $tieCandidate) {
                        if ($this->classificationTieKey($tieCandidate, $type) === $tieKey) {
                            $tieOrders[] = $tieCandidate['manual_order'];
                        }
                    }

                    $tieResolved = count($tieOrders) > 1
                        && !in_array(null, $tieOrders, true)
                        && count(array_unique($tieOrders)) === count($tieOrders);

                    if (
                        $tieKey !== null &&
                        $tieKey === $previousTieKey &&
                        !$tieResolved &&
                        $index < 6
                    ) {
                        $row['place'] = $previousPlace;
                    } else {
                        $row['place'] = $index + 1;
                    }

                    $previousTieKey = $tieKey;
                    $previousPlace = $row['place'];
                }
                unset($row);

                return [
                    'id' => $eventCompetition->id,
                    'name' => $name,
                    'type' => $type,
                    'series_count' => (int) ($snapshot['series_count'] ?? $eventCompetition->series_count ?? 1),
                    'shots_count' => $snapshot['shots_count']
                        ?? $eventCompetition->shots_count
                        ?? null,
                    'time_limit_seconds' => $snapshot['time_limit_seconds']
                        ?? $eventCompetition->time_limit_seconds
                        ?? null,
                    'rows' => $competitionStarts,
                ];
            })
            ->values()
            ->all();

        return [
            'event' => $event,
            'officials' => $officials,
            'coverOfficials' => array_values(array_filter(
                $officials,
                fn ($official) => $official['show_on_first_page']
            )),
            'competitions' => $competitions,
            'settings' => $settings,
            'generatedAt' => now(),
        ];
    }

    private function formatStart(EventStart $start, string $type): array
    {
        $registration = $start->registration;
        $result = $start->result;
        $poper = $start->poperResult;

        $firstName = $registration?->first_name_snapshot ?? '';
        $lastName = $registration?->last_name_snapshot ?? '';

        $series = collect($result?->series ?? [])
            ->sortBy(fn ($item) => (int) ($item->series_number ?? 0))
            ->map(fn ($item) => [
                'number' => $item->series_number,
                'points' => $item->points,
                'x10' => $item->x10,
            ])
            ->values()
            ->all();

        return [
            'start_id' => (int) $start->id,
            'status' => (string) $start->status,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'full_name' => trim($firstName . ' ' . $lastName),
            'license' => $registration?->license_number_snapshot ?? '',
            'club' => $registration?->club_name_snapshot ?? '',
            'club_short' => $registration?->club_short_name_snapshot ?? '',
            'is_referee' => (bool) ($registration?->is_referee ?? false),

            // W bazie Result pola nazywają się points i x10.
            'total_points' => $result?->points !== null
                ? (int) $result->points
                : null,
            'total_x10' => $result?->x10 !== null
                ? (int) $result->x10
                : null,

            'series' => $series,
            'manual_order' => $type === 'poper'
                ? $poper?->manual_order
                : $result?->manual_order,

            'raw_time_ms' => $poper?->raw_time_ms !== null
                ? (int) $poper->raw_time_ms
                : null,
            'final_time_ms' => $poper?->final_time_ms !== null
                ? (int) $poper->final_time_ms
                : null,
            'miss_count' => (int) ($poper?->miss_count ?? 0),
            'procedure_count' => (int) ($poper?->procedure_count ?? 0),
            'no_shoot_count' => (int) ($poper?->no_shoot_count ?? 0),
            'bonus_count' => (int) ($poper?->bonus_count ?? 0),
            'semi_auto' => (bool) ($poper?->semi_auto ?? false),
            'semi_auto_penalty_ms' => $poper?->semi_auto_penalty_ms !== null
                ? (int) $poper->semi_auto_penalty_ms
                : 3000,
            'notes' => $poper?->notes ?? '',
            'percentage' => null,
        ];
    }

    private function compareDescNullable($a, $b): int
    {
        if ($a === null && $b === null) return 0;
        if ($a === null) return 1;
        if ($b === null) return -1;

        return $b <=> $a;
    }

    private function compareAscNullable($a, $b): int
    {
        if ($a === null && $b === null) return 0;
        if ($a === null) return 1;
        if ($b === null) return -1;

        return $a <=> $b;
    }
}



