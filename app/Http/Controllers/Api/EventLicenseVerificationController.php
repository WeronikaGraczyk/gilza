<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Athlete;
use App\Models\Event;
use App\Models\EventLicenseConfirmation;
use App\Services\PzssLicenseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EventLicenseVerificationController extends Controller
{
    public function verify(
        Request $request,
        Event $event,
        PzssLicenseService $pzss
    ) {
        $data = $request->validate([
            'athlete_id' => ['required', 'integer', 'exists:athletes,id'],
            'qr_payload' => ['required', 'string', 'max:5000'],
        ]);

        $athlete = Athlete::with('club')
            ->where('is_active', true)
            ->findOrFail($data['athlete_id']);

        try {
            $qr = $pzss->parseQr($data['qr_payload']);
        } catch (\InvalidArgumentException $e) {
            return response()->json([
                'valid' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        $comparison = $pzss->compareQr($athlete, $qr);

        if (!$comparison['valid']) {
            $confirmation = $this->saveConfirmation(
                $event,
                $athlete,
                [
                    'valid' => false,
                    'error' => 'Niezgodność danych QR z danymi w GILZA.',
                    'response' => null,
                ],
                $comparison['snapshot'],
                $request->user()->id,
                $comparison['mismatches']
            );

            return response()->json([
                'valid' => false,
                'status' => 'invalid',
                'message' => 'Dane na licencji nie zgadzają się z danymi zawodnika w GILZA.',
                'mismatches' => $comparison['mismatches'],
                'confirmation_id' => $confirmation->id,
            ], 422);
        }

        // Roczny cache: wykorzystaj wcześniejszą pozytywną weryfikację
        // tego zawodnika, jeśli nadal obowiązuje i dane nie uległy zmianie.
        $cached = EventLicenseConfirmation::where(
            'athlete_id',
            $athlete->id
        )
            ->where('method', 'pzss')
            ->where('status', 'valid')
            ->where('pzss_status_id', '1')
            ->whereNotNull('expires_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('checked_at')
            ->get()
            ->first(function ($item) use ($comparison) {
                return \Illuminate\Support\Arr::sortRecursive(
                    data_get($item->response_data, 'snapshot', [])
                ) === \Illuminate\Support\Arr::sortRecursive(
                    $comparison['snapshot']
                );
            });

        if ($cached) {
            $confirmation = EventLicenseConfirmation::updateOrCreate(
                [
                    'event_id' => $event->id,
                    'athlete_id' => $athlete->id,
                ],
                [
                    'status' => 'valid',
                    'method' => 'pzss',
                    'pzss_status_id' => $cached->pzss_status_id,
                    'pzss_status_name' => $cached->pzss_status_name,
                    'checked_at' => $cached->checked_at,
                    'expires_at' => $cached->expires_at,
                    'confirmed_by' => $request->user()->id,
                    'response_data' => $cached->response_data,
                    'notes' => 'Wykorzystano wcześniejszą ważną weryfikację PZSS.',
                ]
            );

            return response()->json([
                'valid' => true,
                'status' => 'valid',
                'method' => 'pzss',
                'cached' => true,
                'status_id' => $cached->pzss_status_id,
                'status_name' => $cached->pzss_status_name,
                'expires_at' => $cached->expires_at->toIso8601String(),
                'message' => 'Wykorzystano wcześniejszą weryfikację PZSS. Licencja jest nadal ważna.',
                'confirmation_id' => $confirmation->id,
            ]);
        }

        // Brak aktualnej weryfikacji w cache — kontakt z PZSS.
        $result = $pzss->verifyWithPzss($qr);

        $confirmation = $this->saveConfirmation(
            $event,
            $athlete,
            $result,
            $comparison['snapshot'],
            $request->user()->id,
            []
        );

        return response()->json([
            'valid' => $result['valid'],
            'status' => $result['valid'] ? 'valid' : 'invalid',
            'method' => 'pzss',
            'status_id' => $result['status_id'] ?? null,
            'status_name' => $result['status_name'] ?? null,
            'expires_at' => isset($result['expires_at'])
                ? $result['expires_at']?->toIso8601String()
                : null,
            'message' => $result['error'] ?? 'Licencja jest ważna.',
            'confirmation_id' => $confirmation->id,
        ], $result['valid'] ? 200 : 422);
    }

    public function manual(
        Request $request,
        Event $event,
        PzssLicenseService $pzss
    ) {
        abort_unless(
            $request->user()?->role === 'admin',
            403,
            'Ręczne potwierdzenie licencji jest dostępne wyłącznie dla administratora.'
        );

        $data = $request->validate([
            'athlete_id' => ['required', 'integer', 'exists:athletes,id'],
            'notes' => ['nullable', 'string', 'min:5', 'max:2000'],
        ]);

        $athlete = Athlete::with('club')
            ->where('is_active', true)
            ->findOrFail($data['athlete_id']);

        $existing = EventLicenseConfirmation::where('event_id', $event->id)
            ->where('athlete_id', $athlete->id)
            ->first();

        if ($existing && $existing->method === 'pzss' && $existing->status !== 'valid') {
            $existingResponse = $existing->response_data ?? [];

            $hasQrMismatch = !empty($existingResponse['mismatches'] ?? []);

            $hasPzssResponse = !empty($existingResponse['pzss_response'] ?? null)
                || $existing->pzss_status_id !== null;

            if ($hasQrMismatch || $hasPzssResponse) {
                return response()->json([
                    'message' => 'Wykryto niezgodność danych QR lub negatywną odpowiedź PZSS. Ręczne potwierdzenie nie może nadpisać tego wyniku.',
                ], 422);
            }
        }

        $confirmation = EventLicenseConfirmation::updateOrCreate(
            [
                'event_id' => $event->id,
                'athlete_id' => $athlete->id,
            ],
            [
                'status' => 'valid',
                'method' => 'manual',
                'pzss_status_id' => null,
                'pzss_status_name' => 'Potwierdzono ręcznie przez administratora',
                'checked_at' => now(),
                'expires_at' => null,
                'confirmed_by' => $request->user()->id,
                'response_data' => [
                    'snapshot' => $pzss->snapshot($athlete),
                    'source' => 'manual',
                ],
                'notes' => $data['notes'] ?? null,
            ]
        );

        return response()->json([
            'valid' => true,
            'status' => 'valid',
            'method' => 'manual',
            'message' => 'Licencję potwierdzono ręcznie. Nie jest to weryfikacja online PZSS.',
            'confirmation_id' => $confirmation->id,
        ]);
    }

    private function saveConfirmation(
        Event $event,
        Athlete $athlete,
        array $result,
        array $snapshot,
        int $userId,
        array $mismatches
    ): EventLicenseConfirmation {
        $response = [
            'snapshot' => $snapshot,
            'pzss_response' => $result['response'] ?? null,
            'mismatches' => $mismatches,
            'error' => $result['error'] ?? null,
        ];

        return EventLicenseConfirmation::updateOrCreate(
            [
                'event_id' => $event->id,
                'athlete_id' => $athlete->id,
            ],
            [
                'status' => $result['valid'] ? 'valid' : 'invalid',
                'method' => 'pzss',
                'pzss_status_id' => $result['status_id'] ?? null,
                'pzss_status_name' => $result['status_name'] ?? null,
                'checked_at' => now(),
                'expires_at' => $result['expires_at'] ?? null,
                'confirmed_by' => $userId,
                'response_data' => $response,
                'notes' => $result['error'] ?? (
                    count($mismatches)
                        ? implode('; ', $mismatches)
                        : null
                ),
            ]
        );
    }
}

