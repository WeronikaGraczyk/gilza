<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventStart;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class ReportController extends Controller
{
    private function getRows(Request $request): Collection
    {
        $query = EventStart::query()
            ->with([
                'registration.event',
                'eventCompetition.competition',
                'result.series',
                'poperResult',
            ])
            ->where('status', 'active')
            ->whereNull('withdrawn_at')
            ->whereHas('registration')
            ->whereHas('eventCompetition');

        if ($request->filled('event_id')) {
            $query->whereHas('registration', function ($q) use ($request) {
                $q->where('event_id', $request->integer('event_id'));
            });
        }

        if ($request->filled('athlete_id')) {
            $query->whereHas('registration', function ($q) use ($request) {
                $q->where('athlete_id', $request->integer('athlete_id'));
            });
        }

        if ($request->filled('club_id')) {
            $query->whereHas('registration', function ($q) use ($request) {
                $q->where('club_id_snapshot', $request->integer('club_id'));
            });
        }

        if ($request->filled('date_from')) {
            $query->whereHas('registration.event', function ($q) use ($request) {
                $q->whereDate('start_date', '>=', $request->date_from);
            });
        }

        if ($request->filled('date_to')) {
            $query->whereHas('registration.event', function ($q) use ($request) {
                $q->whereDate('start_date', '<=', $request->date_to);
            });
        }

        $starts = $query->get();

        $rows = $starts->map(function ($start) {
            $registration = $start->registration;
            $event = $registration?->event;
            $eventCompetition = $start->eventCompetition;
            $competition = $eventCompetition?->competition;
            $snapshot = $eventCompetition?->configuration_snapshot ?? [];

            $type = $snapshot['type']
                ?? $snapshot['competition_type']
                ?? $competition?->type
                ?? 'standard';

            $name = $snapshot['name']
                ?? $snapshot['competition_name']
                ?? $competition?->name
                ?? 'Konkurencja';

            $result = $start->result;
            $poper = $start->poperResult;

            $points = $type === 'poper' ? null : $result?->points;
            $x10 = $type === 'poper' ? null : $result?->x10;
            $time = $type === 'poper' ? $poper?->final_time_ms : null;

            $hasResult = $type === 'poper'
                ? $time !== null
                : $points !== null;

            return [
                'event_id' => $event?->id,
                'event_name' => $event?->name ?? 'Zawody',
                'event_date' => $event?->start_date?->format('Y-m-d') ?? '',
                'event_competition_id' => $eventCompetition?->id,
                'competition_name' => $name,
                'competition_type' => $type,
                'start_id' => $start->id,
                'athlete_id' => $registration?->athlete_id,
                'first_name' => $registration?->first_name_snapshot ?? '',
                'last_name' => $registration?->last_name_snapshot ?? '',
                'full_name' => trim(
                    ($registration?->first_name_snapshot ?? '') . ' ' .
                    ($registration?->last_name_snapshot ?? '')
                ),
                'license' => $registration?->license_number_snapshot ?? '',
                'club_id' => $registration?->club_id_snapshot,
                'club' => $registration?->club_name_snapshot ?? 'Bez klubu',
                'club_short' => $registration?->club_short_name_snapshot ?? '',
                'points' => $points !== null ? (int) $points : null,
                'x10' => $x10 !== null ? (int) $x10 : null,
                'final_time_ms' => $time !== null ? (int) $time : null,
                'manual_order' => $type === 'poper'
                    ? $poper?->manual_order
                    : $result?->manual_order,
                'has_result' => $hasResult,
                'place' => null,
            ];
        });

        return $this->assignPlaces($rows);
    }

    private function assignPlaces(Collection $rows): Collection
    {
        foreach ($rows->groupBy('event_competition_id') as $group) {
            $items = $group->values()->all();

            $type = $items[0]['competition_type'] ?? 'standard';

            usort($items, function ($a, $b) use ($type) {
                if ($type === 'poper') {
                    $aValue = $a['final_time_ms'];
                    $bValue = $b['final_time_ms'];

                    if ($aValue === null && $bValue !== null) return 1;
                    if ($aValue !== null && $bValue === null) return -1;

                    if ($aValue !== $bValue) {
                        return ($aValue ?? PHP_INT_MAX) <=> ($bValue ?? PHP_INT_MAX);
                    }
                } else {
                    foreach (['points', 'x10'] as $field) {
                        $aValue = $a[$field];
                        $bValue = $b[$field];

                        if ($aValue === null && $bValue !== null) return 1;
                        if ($aValue !== null && $bValue === null) return -1;

                        if ($aValue !== $bValue) {
                            return ($bValue ?? -1) <=> ($aValue ?? -1);
                        }
                    }
                }

                $aOrder = $a['manual_order'];
                $bOrder = $b['manual_order'];

                if ($aOrder === null && $bOrder !== null) return 1;
                if ($aOrder !== null && $bOrder === null) return -1;

                if ($aOrder !== $bOrder) {
                    return ($aOrder ?? PHP_INT_MAX) <=> ($bOrder ?? PHP_INT_MAX);
                }

                return strcmp($a['last_name'], $b['last_name']);
            });

            $position = 0;
            $previousTieKey = null;
            $previousPlace = null;

            foreach ($items as $item) {
                if (!$item['has_result']) {
                    continue;
                }

                $position++;

                $tieKey = $type === 'poper'
                    ? 'p:' . $item['final_time_ms']
                    : 's:' . $item['points'] . ':' . $item['x10'];

                $tieOrders = collect($items)
                    ->filter(function ($candidate) use ($tieKey, $type) {
                        if (!$candidate['has_result']) return false;

                        $candidateKey = $type === 'poper'
                            ? 'p:' . $candidate['final_time_ms']
                            : 's:' . $candidate['points'] . ':' . $candidate['x10'];

                        return $candidateKey === $tieKey;
                    })
                    ->pluck('manual_order');

                $tieResolved = $tieOrders->count() > 1
                    && !$tieOrders->contains(null)
                    && $tieOrders->unique()->count() === $tieOrders->count();

                $place = (
                    $tieKey === $previousTieKey &&
                    !$tieResolved
                ) ? $previousPlace : $position;

                $rows->transform(function ($row) use ($item, $place) {
                    if ($row['start_id'] === $item['start_id']) {
                        $row['place'] = $place;
                    }

                    return $row;
                });

                $previousTieKey = $tieKey;
                $previousPlace = $place;
            }
        }

        return $rows;
    }

    public function index(Request $request)
    {
        $request->validate([
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'athlete_id' => ['nullable', 'integer', 'exists:athletes,id'],
            'club_id' => ['nullable', 'integer', 'exists:clubs,id'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $rows = $this->getRows($request);

        $withResults = $rows->where('has_result', true);
        $podium = $withResults->where('place', '<=', 3);

        $athletes = $rows->groupBy('athlete_id')
            ->map(function ($group) {
                $first = $group->first();
                $completed = $group->where('has_result', true);

                return [
                    'athlete_id' => $first['athlete_id'],
                    'name' => $first['full_name'],
                    'license' => $first['license'],
                    'club' => $first['club'],
                    'starts' => $group->count(),
                    'results' => $completed->count(),
                    'first_places' => $completed->where('place', 1)->count(),
                    'podiums' => $completed->where('place', '<=', 3)->count(),
                    'points' => $completed->sum('points'),
                    'x10' => $completed->sum('x10'),
                ];
            })
            ->sortBy('name')
            ->values();

        $clubs = $rows->groupBy(function ($row) {
            return $row['club_id'] !== null
                ? 'id:' . $row['club_id']
                : 'name:' . $row['club'];
        })
            ->map(function ($group) {
                $completed = $group->where('has_result', true);

                return [
                    'name' => $group->first()['club'],
                    'athletes' => $group->pluck('athlete_id')->unique()->count(),
                    'starts' => $group->count(),
                    'results' => $completed->count(),
                    'first_places' => $completed->where('place', 1)->count(),
                    'podiums' => $completed->where('place', '<=', 3)->count(),
                    'points' => $completed->sum('points'),
                ];
            })
            ->sortByDesc('podiums')
            ->values();

        $competitions = $rows->groupBy('event_competition_id')
            ->map(function ($group) {
                $completed = $group->where('has_result', true);

                return [
                    'event' => $group->first()['event_name'],
                    'competition' => $group->first()['competition_name'],
                    'type' => $group->first()['competition_type'],
                    'starts' => $group->count(),
                    'results' => $completed->count(),
                    'without_result' => $group->count() - $completed->count(),
                ];
            })
            ->values();

        $events = Event::query()
            ->orderByDesc('start_date')
            ->get(['id', 'name', 'start_date', 'end_date', 'status']);

        return response()->json([
            'summary' => [
                'events' => $rows->pluck('event_id')->unique()->count(),
                'athletes' => $rows->pluck('athlete_id')->unique()->count(),
                'clubs' => $rows->pluck('club')->unique()->count(),
                'starts' => $rows->count(),
                'results' => $withResults->count(),
                'without_result' => $rows->count() - $withResults->count(),
                'podiums' => $podium->count(),
            ],
            'events' => $events,
            'athletes' => $athletes,
            'clubs' => $clubs,
            'competitions' => $competitions,
            'results' => $rows->sortBy([
                ['event_date', 'desc'],
                ['event_name', 'asc'],
                ['competition_name', 'asc'],
                ['place', 'asc'],
            ])->values(),
        ]);
    }

    public function exportCsv(Request $request)
    {
        $rows = $this->getRows($request);

        return response()->streamDownload(function () use ($rows) {
            $output = fopen('php://output', 'w');

            fwrite($output, "\xEF\xBB\xBF");

            fputcsv($output, [
                'Zawody',
                'Data',
                'Konkurencja',
                'Typ',
                'Miejsce',
                'Zawodnik',
                'Licencja',
                'Klub',
                'Punkty',
                'X10',
                'Czas końcowy (ms)',
                'Wynik zapisany',
            ], ';');

            foreach ($rows as $row) {
                fputcsv($output, [
                    $row['event_name'],
                    $row['event_date'],
                    $row['competition_name'],
                    $row['competition_type'] === 'poper' ? 'POPER' : 'Punktowa',
                    $row['place'] ?? '',
                    $row['full_name'],
                    $row['license'],
                    $row['club'],
                    $row['points'] ?? '',
                    $row['x10'] ?? '',
                    $row['final_time_ms'] ?? '',
                    $row['has_result'] ? 'Tak' : 'Nie',
                ], ';');
            }

            fclose($output);
        }, 'gilza-raporty.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function exportPdf(Request $request)
    {
        $rows = $this->getRows($request)
            ->where('has_result', true)
            ->values();

        $html = '<html><head><meta charset="UTF-8"><style>
            body { font-family: DejaVu Sans, sans-serif; font-size: 9px; }
            h1 { font-size: 18px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #bbb; padding: 5px; }
            th { background: #eee; }
            </style></head><body>';

        $html .= '<h1>Gilza - raport wyników</h1>';
        $html .= '<p>Data wygenerowania: ' . now()->format('d.m.Y H:i') . '</p>';
        $html .= '<table><thead><tr>
            <th>Zawody</th><th>Konkurencja</th><th>Miejsce</th>
            <th>Zawodnik</th><th>Klub</th><th>Punkty</th>
            <th>X10</th><th>Czas</th>
            </tr></thead><tbody>';

        foreach ($rows as $row) {
            $values = [
                $row['event_name'],
                $row['competition_name'],
                $row['place'] ?? '',
                $row['full_name'],
                $row['club'],
                $row['points'] ?? '',
                $row['x10'] ?? '',
                $row['final_time_ms'] !== null
                    ? number_format($row['final_time_ms'] / 1000, 3, ',', ' ') . ' s'
                    : '',
            ];

            $html .= '<tr>';

            foreach ($values as $value) {
                $html .= '<td>' . htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8') . '</td>';
            }

            $html .= '</tr>';
        }

        $html .= '</tbody></table></body></html>';

        return Pdf::loadHTML($html)
            ->setPaper('a4', 'landscape')
            ->download('gilza-raport-wynikow.pdf');
    }
}