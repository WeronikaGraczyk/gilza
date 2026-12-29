<?php

namespace App\Services;

use App\Models\Athlete;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

class PzssLicenseService
{
    public function parseQr(string $payload): array
    {
        try {
            $data = json_decode($payload, true, 512, JSON_THROW_ON_ERROR);
        } catch (Throwable $e) {
            throw new \InvalidArgumentException(
                'Nieprawidłowy format kodu QR. Oczekiwano tablicy JSON.'
            );
        }

        if (!is_array($data) || !array_is_list($data) || count($data) !== 7) {
            throw new \InvalidArgumentException(
                'Kod QR musi zawierać dokładnie 7 pól.'
            );
        }

        foreach ($data as $value) {
            if (!is_string($value) || trim($value) === '') {
                throw new \InvalidArgumentException(
                    'Kod QR zawiera puste lub nieprawidłowe pole.'
                );
            }
        }

        return [
            'firstname' => trim($data[0]),
            'surname' => trim($data[1]),
            'license_number' => trim($data[2]),
            'numeric_license_number' => trim($data[3]),
            'uid' => trim($data[4]),
            'club_short_name' => trim($data[5]),
            'club_id' => trim($data[6]),
        ];
    }

    public function snapshot(Athlete $athlete): array
    {
        $athlete->loadMissing('club');

        return [
            'athlete_id' => (int) $athlete->id,
            'first_name' => (string) $athlete->first_name,
            'last_name' => (string) $athlete->last_name,
            'license_number' => (string) $athlete->license_number,
            'numeric_license_number' => (string) $athlete->numeric_license_number,
            'card_uid' => (string) $athlete->card_uid,
            'club_id' => (int) $athlete->club_id,
            'club_short_name' => (string) ($athlete->club?->short_name ?? ''),
            'club_name' => (string) ($athlete->club?->name ?? ''),
            'pzss_club_id' => (string) ($athlete->club?->pzss_club_id ?? ''),
        ];
    }

    public function compareQr(Athlete $athlete, array $qr): array
    {
        $snapshot = $this->snapshot($athlete);
        $mismatches = [];

        $compare = function (
            string $label,
            string $actual,
            string $expected,
            bool $caseInsensitive = false
        ) use (&$mismatches) {
            $left = trim($actual);
            $right = trim($expected);

            if ($caseInsensitive) {
                $left = mb_strtolower($left);
                $right = mb_strtolower($right);
            }

            if ($left !== $right) {
                $mismatches[] = $label;
            }
        };

        $compare('Imię', $qr['firstname'], $snapshot['first_name'], true);
        $compare('Nazwisko', $qr['surname'], $snapshot['last_name'], true);
        $compare('Numer licencji', $qr['license_number'], $snapshot['license_number']);

        $compare(
            'Liczbowy numer licencji',
            $qr['numeric_license_number'],
            $snapshot['numeric_license_number']
        );

        if ($snapshot['card_uid'] !== '') {
            $compare('UID karty', $qr['uid'], $snapshot['card_uid'], true);
        }

        // QR zawiera pełną nazwę klubu, np. GILZA Pleszew.
        // Porównujemy ją z clubs.name, a nie z clubs.short_name.
        if ($snapshot['club_name'] === '') {
            $mismatches[] = 'Brak pełnej nazwy klubu w GILZA';
        } else {
            $compare(
                'Nazwa klubu',
                $qr['club_short_name'],
                $snapshot['club_name'],
                true
            );
        }

        // Identyfikator PZSS pozostaje wymagany i musi być zgodny.
        if ($snapshot['pzss_club_id'] === '') {
            $mismatches[] = 'Brak ID klubu PZSS w GILZA';
        } else {
            $compare('ID klubu PZSS', $qr['club_id'], $snapshot['pzss_club_id']);
        }

        return [
            'valid' => count($mismatches) === 0,
            'mismatches' => $mismatches,
            'snapshot' => $snapshot,
        ];
    }
    public function verifyWithPzss(array $qr): array
    {
        $url = config('services.pzss.url');
        $timeout = config('services.pzss.timeout', 8);

        try {
            $response = Http::asForm()
                ->acceptJson()
                ->timeout($timeout)
                ->post($url, [
                    'guid' => $qr['uid'],
                    'shortNumber' => $qr['numeric_license_number'],
                    'surname' => $qr['surname'],
                    'firstname' => $qr['firstname'],
                    'clubid' => $qr['club_id'],
                ]);

            if (!$response->successful()) {
                return [
                    'valid' => false,
                    'error' => 'PZSS zwrócił błąd HTTP: ' . $response->status(),
                    'response' => null,
                ];
            }

            $data = $response->json();

            if (!is_array($data)) {
                return [
                    'valid' => false,
                    'error' => 'PZSS zwrócił nieprawidłową odpowiedź.',
                    'response' => null,
                ];
            }

            $statusId = (string) ($data['StatusId'] ?? '');
            $statusName = (string) ($data['StatusName'] ?? '');
            $comments = trim((string) ($data['Comments'] ?? ''));
            $expiresAt = $this->parsePzssDate($data['ExpirationDate'] ?? null);

            $valid = $statusId === '1'
                && $expiresAt !== null
                && $expiresAt->isFuture()
                && $comments === '';

            return [
                'valid' => $valid,
                'status_id' => $statusId,
                'status_name' => $statusName,
                'comments' => $comments,
                'expires_at' => $expiresAt,
                'response' => $data,
                'error' => $valid
                    ? null
                    : ($comments !== ''
                        ? $comments
                        : 'Licencja nie jest ważna lub upłynął termin jej ważności.'),
            ];
        } catch (Throwable $e) {
            report($e);

            return [
                'valid' => false,
                'error' => 'Nie udało się połączyć z systemem PZSS.',
                'response' => null,
            ];
        }
    }

    private function parsePzssDate(mixed $value): ?\Carbon\Carbon
    {
        if (!is_string($value) || $value === '') {
            return null;
        }

        if (preg_match('/^\/Date\((-?\d+)(?:[+-]\d+)?\)\/$/', $value, $matches)) {
            return \Carbon\Carbon::createFromTimestampMs((int) $matches[1]);
        }

        try {
            return \Carbon\Carbon::parse($value);
        } catch (Throwable $e) {
            return null;
        }
    }
}
