<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Athlete;
use App\Models\Club;
use App\Models\ClubMembership;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use ZipArchive;

class AthleteImportController extends Controller
{
    private const MAX_ROWS = 3000;

    private const FIELDS = [
        'first_name',
        'last_name',
        'license_number',
        'club_name',
        'numeric_license_number',
        'phone',
        'email',
    ];

    private const REQUIRED_FIELDS = [
        'first_name',
        'last_name',
        'license_number',
        'club_name',
    ];

    public function preview(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240'],
        ]);

        [$headers, $records] = $this->readUploadedTable($request->file('file'));
        $mapping = $this->resolveMapping($request, $headers);
        $columns = $this->formatColumns($headers);

        $missing = $this->missingRequiredMapping($mapping);

        if ($missing) {
            return response()->json([
                'needs_mapping' => true,
                'message' => 'Wskaż kolumny zawierające wymagane dane.',
                'columns' => $columns,
                'mapping' => $mapping,
                'required_fields' => self::REQUIRED_FIELDS,
                'rows' => [],
                'clubs' => [],
            ]);
        }

        $analysis = $this->analyseRows($records, $mapping);

        return response()->json([
            'needs_mapping' => false,
            'columns' => $columns,
            'mapping' => $mapping,
            'rows' => $analysis['rows'],
            'clubs' => $analysis['clubs'],
            'available_clubs' => Club::where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'short_name']),
            'summary' => $analysis['summary'],
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240'],
        ]);

        [$headers, $records] = $this->readUploadedTable($request->file('file'));
        $mapping = $this->resolveMapping($request, $headers);

        $missing = $this->missingRequiredMapping($mapping);

        if ($missing) {
            throw ValidationException::withMessages([
                'mapping' => 'Wskaż wszystkie wymagane kolumny przed importem.',
            ]);
        }

        $analysis = $this->analyseRows($records, $mapping);
        $rawAssignments = $request->input('club_assignments', '{}');
        $assignments = is_array($rawAssignments)
            ? $rawAssignments
            : json_decode((string) $rawAssignments, true);

        if (!is_array($assignments)) {
            throw ValidationException::withMessages([
                'club_assignments' => 'Nieprawidłowe przypisania klubów.',
            ]);
        }

        $result = DB::transaction(function () use ($analysis, $assignments) {
            $clubsByKey = collect($analysis['clubs'])->keyBy('key');
            $resolvedClubIds = [];
            $clubErrors = [];
            $createdClubs = [];

            $neededKeys = collect($analysis['rows'])
                ->filter(fn ($row) => $row['can_import'])
                ->pluck('club_key')
                ->filter()
                ->unique()
                ->values();

            foreach ($neededKeys as $key) {
                $group = $clubsByKey->get($key);

                if (!$group) {
                    $clubErrors[$key] = 'Nie rozpoznano klubu.';
                    continue;
                }

                $choice = $assignments[$key] ?? null;

                if (($choice === null || $choice === '') && $group['suggested_club_id']) {
                    $choice = (string) $group['suggested_club_id'];
                }

                if ($choice === '__create__') {
                    $clubName = trim($group['source_name']);

                    if ($clubName === '' || mb_strlen($clubName) > 180) {
                        $clubErrors[$key] = 'Nazwa nowego klubu jest pusta lub zbyt długa.';
                        continue;
                    }

                    $existingClub = Club::whereRaw(
                        'LOWER(name) = ?',
                        [mb_strtolower($clubName)]
                    )
                        ->lockForUpdate()
                        ->first();

                    if ($existingClub) {
                        if (!$existingClub->is_active) {
                            $clubErrors[$key] = 'Klub istnieje, ale jest nieaktywny. Wybierz inny aktywny klub.';
                            continue;
                        }

                        $resolvedClubIds[$key] = $existingClub->id;
                        continue;
                    }

                    $newClub = Club::create([
                        'name' => $clubName,
                        'is_active' => true,
                    ]);

                    $resolvedClubIds[$key] = $newClub->id;
                    $createdClubs[] = [
                        'id' => $newClub->id,
                        'name' => $newClub->name,
                    ];

                    continue;
                }

                if (is_numeric($choice)) {
                    $club = Club::whereKey((int) $choice)
                        ->where('is_active', true)
                        ->lockForUpdate()
                        ->first();

                    if ($club) {
                        $resolvedClubIds[$key] = $club->id;
                    } else {
                        $clubErrors[$key] = 'Wybrany klub nie istnieje lub jest nieaktywny.';
                    }

                    continue;
                }

                $clubErrors[$key] = 'Wybierz istniejący klub albo zatwierdź utworzenie nowego.';
            }

            $existingAthletes = Athlete::query()
                ->get(['license_number', 'numeric_license_number']);

            $existingLicenses = [];
            $existingNumericLicenses = [];

            foreach ($existingAthletes as $existing) {
                if ($existing->license_number) {
                    $existingLicenses[$this->normalizeIdentifier($existing->license_number)] = true;
                }

                if ($existing->numeric_license_number) {
                    $existingNumericLicenses[$this->normalizeIdentifier($existing->numeric_license_number)] = true;
                }
            }

            $imported = 0;
            $skipped = 0;
            $details = [];

            foreach ($analysis['rows'] as $row) {
                if (!$row['can_import']) {
                    $skipped++;
                    $details[] = [
                        'row_number' => $row['row_number'],
                        'status' => 'skipped',
                        'reason' => implode(' ', $row['issues']),
                    ];
                    continue;
                }

                $key = $row['club_key'];

                if (isset($clubErrors[$key]) || !isset($resolvedClubIds[$key])) {
                    $skipped++;
                    $details[] = [
                        'row_number' => $row['row_number'],
                        'status' => 'skipped',
                        'reason' => $clubErrors[$key] ?? 'Nie przypisano klubu.',
                    ];
                    continue;
                }

                $licenseKey = $this->normalizeIdentifier($row['license_number']);
                $numericKey = $this->normalizeIdentifier($row['numeric_license_number']);

                if (isset($existingLicenses[$licenseKey])) {
                    $skipped++;
                    $details[] = [
                        'row_number' => $row['row_number'],
                        'status' => 'skipped',
                        'reason' => 'Numer licencji istnieje już w bazie.',
                    ];
                    continue;
                }

                if ($numericKey !== '' && isset($existingNumericLicenses[$numericKey])) {
                    $skipped++;
                    $details[] = [
                        'row_number' => $row['row_number'],
                        'status' => 'skipped',
                        'reason' => 'Numer licencji numerycznej istnieje już w bazie.',
                    ];
                    continue;
                }

                $athlete = Athlete::create([
                    'club_id' => $resolvedClubIds[$key],
                    'first_name' => $row['first_name'],
                    'last_name' => $row['last_name'],
                    'license_number' => $row['license_number'],
                    'numeric_license_number' => $row['numeric_license_number'] ?: null,
                    'phone' => $row['phone'] ?: null,
                    'email' => $row['email'] ?: null,
                    'is_active' => true,
                ]);

                ClubMembership::create([
                    'club_id' => $athlete->club_id,
                    'athlete_id' => $athlete->id,
                    'joined_at' => now()->toDateString(),
                    'left_at' => null,
                    'is_active' => true,
                ]);

                $existingLicenses[$licenseKey] = true;

                if ($numericKey !== '') {
                    $existingNumericLicenses[$numericKey] = true;
                }

                $imported++;
                $details[] = [
                    'row_number' => $row['row_number'],
                    'status' => 'imported',
                    'athlete' => $row['first_name'] . ' ' . $row['last_name'],
                ];
            }

            return [
                'imported_count' => $imported,
                'skipped_count' => $skipped,
                'created_clubs' => $createdClubs,
                'details' => $details,
            ];
        }, 3);

        return response()->json([
            'message' => 'Import został zakończony.',
            ...$result,
        ]);
    }

    private function readUploadedTable(UploadedFile $file): array
    {
        $extension = strtolower($file->getClientOriginalExtension());

        if (!in_array($extension, ['csv', 'txt', 'xlsx'], true)) {
            throw ValidationException::withMessages([
                'file' => 'Dozwolone formaty: CSV, TXT i XLSX. Pliki XLS nie są obsługiwane.',
            ]);
        }

        $matrix = $extension === 'xlsx'
            ? $this->readXlsx($file)
            : $this->readCsv($file);

        $headerIndex = null;

        foreach ($matrix as $index => $line) {
            if (count(array_filter($line, fn ($value) => trim((string) $value) !== '')) > 0) {
                $headerIndex = $index;
                break;
            }
        }

        if ($headerIndex === null) {
            throw ValidationException::withMessages([
                'file' => 'Plik jest pusty.',
            ]);
        }

        $headers = array_map(
            fn ($value, $index) => trim((string) $value) !== ''
                ? trim((string) $value)
                : 'Kolumna ' . ($index + 1),
            $matrix[$headerIndex],
            array_keys($matrix[$headerIndex])
        );

        $records = [];

        for ($i = $headerIndex + 1; $i < count($matrix); $i++) {
            $values = $matrix[$i];

            if (count(array_filter($values, fn ($value) => trim((string) $value) !== '')) === 0) {
                continue;
            }

            $records[] = [
                'row_number' => $i + 1,
                'values' => $values,
            ];

            if (count($records) > self::MAX_ROWS) {
                throw ValidationException::withMessages([
                    'file' => 'Plik przekracza limit ' . self::MAX_ROWS . ' wierszy danych.',
                ]);
            }
        }

        if (!$records) {
            throw ValidationException::withMessages([
                'file' => 'Plik zawiera nagłówki, ale nie zawiera danych.',
            ]);
        }

        return [$headers, $records];
    }

    private function readCsv(UploadedFile $file): array
    {
        $content = file_get_contents($file->getRealPath());

        if ($content === false) {
            throw ValidationException::withMessages([
                'file' => 'Nie udało się odczytać pliku.',
            ]);
        }

        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);

        // UTF-8 jest preferowany. Starsze pliki z Excela
        // konwertujemy z kodowania Windows-1250 przez iconv.
        if (!mb_check_encoding($content, 'UTF-8')) {
            $converted = iconv('CP1250', 'UTF-8', $content);

            if ($converted === false) {
                throw ValidationException::withMessages([
                    'file' => 'Nie udało się rozpoznać kodowania pliku CSV.',
                ]);
            }

            $content = $converted;
        }

        $firstLine = preg_split('/\r\n|\n|\r/', $content)[0] ?? '';

        $counts = [
            ';' => substr_count($firstLine, ';'),
            ',' => substr_count($firstLine, ','),
            "\t" => substr_count($firstLine, "\t"),
        ];

        arsort($counts);
        $delimiter = array_key_first($counts);

        $stream = fopen('php://temp', 'r+');
        fwrite($stream, $content);
        rewind($stream);

        $matrix = [];

        while (($row = fgetcsv($stream, 0, $delimiter, '"', '\\')) !== false) {
            $matrix[] = array_map(
                fn ($value) => trim((string) ($value ?? '')),
                $row
            );
        }

        fclose($stream);

        return $matrix;
    }

    private function readXlsx(UploadedFile $file): array
    {
        $zip = new ZipArchive();

        if ($zip->open($file->getRealPath()) !== true) {
            throw ValidationException::withMessages([
                'file' => 'Nie udało się otworzyć pliku XLSX.',
            ]);
        }

        try {
            $mainNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
            $relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
            $packageNs = 'http://schemas.openxmlformats.org/package/2006/relationships';

            $workbookContent = $zip->getFromName('xl/workbook.xml');

            if ($workbookContent === false) {
                throw ValidationException::withMessages([
                    'file' => 'Nieprawidłowa struktura pliku XLSX.',
                ]);
            }

            $workbook = simplexml_load_string($workbookContent, 'SimpleXMLElement', LIBXML_NONET);
            $firstSheet = $workbook->children($mainNs)->sheets->children($mainNs)->sheet[0] ?? null;

            if (!$firstSheet) {
                throw ValidationException::withMessages([
                    'file' => 'Plik XLSX nie zawiera arkusza.',
                ]);
            }

            $sheetAttributes = $firstSheet->attributes($relNs);
            $relationshipId = (string) $sheetAttributes['id'];

            $relationshipsContent = $zip->getFromName('xl/_rels/workbook.xml.rels');

            if ($relationshipsContent === false) {
                throw ValidationException::withMessages([
                    'file' => 'Nie udało się odczytać relacji arkuszy XLSX.',
                ]);
            }

            $relationships = simplexml_load_string(
                $relationshipsContent,
                'SimpleXMLElement',
                LIBXML_NONET
            );

            $sheetTarget = null;

            foreach ($relationships->children($packageNs)->Relationship as $relationship) {
                if ((string) $relationship['Id'] === $relationshipId) {
                    $sheetTarget = (string) $relationship['Target'];
                    break;
                }
            }

            if (!$sheetTarget) {
                throw ValidationException::withMessages([
                    'file' => 'Nie znaleziono pierwszego arkusza XLSX.',
                ]);
            }

            $sheetTarget = str_replace('\\', '/', $sheetTarget);
            $sheetPath = str_starts_with($sheetTarget, '/')
                ? ltrim($sheetTarget, '/')
                : 'xl/' . ltrim($sheetTarget, '/');

            $sheetContent = $zip->getFromName($sheetPath);

            if ($sheetContent === false) {
                throw ValidationException::withMessages([
                    'file' => 'Nie udało się odczytać danych arkusza XLSX.',
                ]);
            }

            $sharedStrings = [];
            $sharedContent = $zip->getFromName('xl/sharedStrings.xml');

            if ($sharedContent !== false) {
                $sharedXml = simplexml_load_string(
                    $sharedContent,
                    'SimpleXMLElement',
                    LIBXML_NONET
                );

                foreach ($sharedXml->children($mainNs)->si as $item) {
                    $item->registerXPathNamespace('m', $mainNs);
                    $texts = $item->xpath('.//m:t') ?: [];
                    $sharedStrings[] = implode('', array_map(
                        fn ($text) => (string) $text,
                        $texts
                    ));
                }
            }

            $sheetXml = simplexml_load_string($sheetContent, 'SimpleXMLElement', LIBXML_NONET);
            $sheetData = $sheetXml->children($mainNs)->sheetData;

            $matrix = [];

            foreach ($sheetData->children($mainNs)->row as $row) {
                $values = [];

                foreach ($row->children($mainNs)->c as $cell) {
                    $reference = (string) $cell['r'];

                    if (!preg_match('/^([A-Z]+)/i', $reference, $matches)) {
                        continue;
                    }

                    $column = $this->columnLettersToIndex(strtoupper($matches[1]));
                    $type = (string) $cell['t'];
                    $cellData = $cell->children($mainNs);

                    if ($type === 's') {
                        $value = $sharedStrings[(int) $cellData->v] ?? '';
                    } elseif ($type === 'inlineStr') {
                        $cell->registerXPathNamespace('m', $mainNs);
                        $texts = $cell->xpath('.//m:t') ?: [];
                        $value = implode('', array_map(
                            fn ($text) => (string) $text,
                            $texts
                        ));
                    } else {
                        $value = (string) $cellData->v;
                    }

                    $values[$column] = trim((string) $value);
                }

                if ($values) {
                    $maxColumn = max(array_keys($values));
                    $line = [];

                    for ($i = 0; $i <= $maxColumn; $i++) {
                        $line[] = $values[$i] ?? '';
                    }

                    $matrix[] = $line;
                } else {
                    $matrix[] = [];
                }
            }

            return $matrix;
        } finally {
            $zip->close();
        }
    }

    private function columnLettersToIndex(string $letters): int
    {
        $number = 0;

        foreach (str_split($letters) as $letter) {
            $number = ($number * 26) + (ord($letter) - 64);
        }

        return $number - 1;
    }

    private function formatColumns(array $headers): array
    {
        $columns = [];

        foreach ($headers as $index => $header) {
            $columns[] = [
                'index' => $index,
                'label' => $header,
            ];
        }

        return $columns;
    }

    private function normalizeName(?string $value): string
    {
        $value = mb_strtolower(trim((string) $value), 'UTF-8');

        $value = strtr($value, [
            'ą' => 'a', 'ć' => 'c', 'ę' => 'e',
            'ł' => 'l', 'ń' => 'n', 'ó' => 'o',
            'ś' => 's', 'ź' => 'z', 'ż' => 'z',
        ]);

        $value = preg_replace('/[^\p{L}\p{N}]+/u', ' ', $value);

        return trim(preg_replace('/\s+/u', ' ', $value));
    }

    private function normalizeIdentifier(?string $value): string
    {
        return mb_strtoupper(trim((string) $value), 'UTF-8');
    }

    private function suggestMapping(array $headers): array
    {
        $aliases = [
            'first_name' => ['imie', 'imie zawodnika', 'first name', 'firstname'],
            'last_name' => ['nazwisko', 'nazwisko zawodnika', 'last name', 'lastname', 'surname'],
            'license_number' => ['nr licencji', 'numer licencji', 'licencja', 'license number', 'licensenumber'],
            'club_name' => ['klub', 'nazwa klubu', 'klub zawodnika', 'club', 'club name', 'clubname'],
            'numeric_license_number' => ['numer licencji numerycznej', 'licencja numeryczna', 'nr licencji numeryczny'],
            'phone' => ['telefon', 'nr telefonu', 'phone'],
            'email' => ['email', 'e mail', 'adres email'],
        ];

        $mapping = array_fill_keys(self::FIELDS, null);

        foreach ($headers as $index => $header) {
            $headerKey = $this->normalizeName($header);

            foreach ($aliases as $field => $fieldAliases) {
                if ($mapping[$field] !== null) {
                    continue;
                }

                foreach ($fieldAliases as $alias) {
                    if ($headerKey === $this->normalizeName($alias)) {
                        $mapping[$field] = $index;
                        break;
                    }
                }
            }
        }

        return $mapping;
    }

    private function resolveMapping(Request $request, array $headers): array
    {
        $raw = $request->input('mapping');

        if (is_string($raw)) {
            $raw = json_decode($raw, true);
        }

        $suggested = $this->suggestMapping($headers);
        $mapping = [];

        foreach (self::FIELDS as $field) {
            if (is_array($raw) && array_key_exists($field, $raw)) {
                $value = $raw[$field];

                $mapping[$field] = $value === '' || $value === null
                    ? null
                    : (is_numeric($value) ? (int) $value : null);
            } else {
                $mapping[$field] = $suggested[$field];
            }

            if (
                $mapping[$field] !== null &&
                ($mapping[$field] < 0 || $mapping[$field] >= count($headers))
            ) {
                $mapping[$field] = null;
            }
        }

        return $mapping;
    }

    private function missingRequiredMapping(array $mapping): array
    {
        return array_values(array_filter(
            self::REQUIRED_FIELDS,
            fn ($field) => $mapping[$field] === null
        ));
    }

    private function analyseRows(array $records, array $mapping): array
    {
        $existingAthletes = Athlete::query()->get([
            'first_name',
            'last_name',
            'license_number',
            'numeric_license_number',
        ]);

        $existingLicenses = [];
        $existingNumericLicenses = [];
        $existingNames = [];

        foreach ($existingAthletes as $existing) {
            if ($existing->license_number) {
                $existingLicenses[$this->normalizeIdentifier($existing->license_number)] = true;
            }

            if ($existing->numeric_license_number) {
                $existingNumericLicenses[$this->normalizeIdentifier($existing->numeric_license_number)] = true;
            }

            $existingNames[$this->normalizeName(
                $existing->first_name . ' ' . $existing->last_name
            )] = true;
        }

        $activeClubs = Club::where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'short_name']);

        $clubIdsByName = [];
        $shortNameCounts = [];

        foreach ($activeClubs as $club) {
            $fullNameKey = $this->normalizeName($club->name);

            if ($fullNameKey !== '') {
                $clubIdsByName[$fullNameKey] = $club->id;
            }

            $shortKey = $this->normalizeName($club->short_name);

            if ($shortKey !== '') {
                $shortNameCounts[$shortKey] = ($shortNameCounts[$shortKey] ?? 0) + 1;
            }
        }

        foreach ($activeClubs as $club) {
            $shortKey = $this->normalizeName($club->short_name);

            if (
                $shortKey !== '' &&
                ($shortNameCounts[$shortKey] ?? 0) === 1 &&
                !isset($clubIdsByName[$shortKey])
            ) {
                $clubIdsByName[$shortKey] = $club->id;
            }
        }

        $seenLicenses = [];
        $seenNumericLicenses = [];
        $rows = [];
        $clubGroups = [];

        foreach ($records as $record) {
            $values = $record['values'];

            $value = function (string $field) use ($mapping, $values): string {
                $index = $mapping[$field] ?? null;

                return $index === null
                    ? ''
                    : trim((string) ($values[$index] ?? ''));
            };

            $firstName = $value('first_name');
            $lastName = $value('last_name');
            $license = $value('license_number');
            $numericLicense = $value('numeric_license_number');
            $clubName = $value('club_name');
            $phone = $value('phone');
            $email = $value('email');

            $issues = [];
            $warnings = [];

            if ($firstName === '' || mb_strlen($firstName) > 100) {
                $issues[] = 'Brak imienia albo przekroczono limit 100 znaków.';
            }

            if ($lastName === '' || mb_strlen($lastName) > 100) {
                $issues[] = 'Brak nazwiska albo przekroczono limit 100 znaków.';
            }

            if (
                $license === '' ||
                mb_strlen($license) > 80 ||
                !preg_match('/^[A-Za-z0-9-]+$/', $license)
            ) {
                $issues[] = 'Brak poprawnego numeru licencji (dozwolone litery, cyfry i myślnik).';
            }

            if ($numericLicense !== '' && mb_strlen($numericLicense) > 30) {
                $issues[] = 'Numer licencji numerycznej przekracza 30 znaków.';
            }

            if ($phone !== '' && mb_strlen($phone) > 30) {
                $issues[] = 'Numer telefonu przekracza 30 znaków.';
            }

            if ($email !== '' && (
                mb_strlen($email) > 190 ||
                filter_var($email, FILTER_VALIDATE_EMAIL) === false
            )) {
                $issues[] = 'Adres e-mail jest nieprawidłowy.';
            }

            if ($clubName === '') {
                $issues[] = 'Brak nazwy klubu.';
            }

            $licenseKey = $this->normalizeIdentifier($license);

            if ($licenseKey !== '') {
                if (isset($existingLicenses[$licenseKey])) {
                    $issues[] = 'Numer licencji istnieje już w bazie.';
                }

                if (isset($seenLicenses[$licenseKey])) {
                    $issues[] = 'Numer licencji powtarza się w tym pliku.';
                }

                $seenLicenses[$licenseKey] = true;
            }

            $numericKey = $this->normalizeIdentifier($numericLicense);

            if ($numericKey !== '') {
                if (isset($existingNumericLicenses[$numericKey])) {
                    $issues[] = 'Numer licencji numerycznej istnieje już w bazie.';
                }

                if (isset($seenNumericLicenses[$numericKey])) {
                    $issues[] = 'Numer licencji numerycznej powtarza się w tym pliku.';
                }

                $seenNumericLicenses[$numericKey] = true;
            }

            $nameKey = $this->normalizeName($firstName . ' ' . $lastName);

            if ($nameKey !== '' && isset($existingNames[$nameKey])) {
                $warnings[] = 'W bazie jest już osoba o takim imieniu i nazwisku. Sprawdź licencję.';
            }

            $clubKey = $this->normalizeName($clubName);
            $matchedClubId = $clubKey !== ''
                ? ($clubIdsByName[$clubKey] ?? null)
                : null;

            if ($clubKey !== '' && !isset($clubGroups[$clubKey])) {
                $matchedClub = $matchedClubId
                    ? $activeClubs->firstWhere('id', $matchedClubId)
                    : null;

                $clubGroups[$clubKey] = [
                    'key' => $clubKey,
                    'source_name' => $clubName,
                    'suggested_club_id' => $matchedClubId,
                    'suggested_club_name' => $matchedClub?->name,
                ];
            }

            $rows[] = [
                'row_number' => $record['row_number'],
                'first_name' => $firstName,
                'last_name' => $lastName,
                'license_number' => $license,
                'numeric_license_number' => $numericLicense,
                'club_name' => $clubName,
                'club_key' => $clubKey,
                'phone' => $phone,
                'email' => $email,
                'matched_club_id' => $matchedClubId,
                'issues' => array_values(array_unique($issues)),
                'warnings' => array_values(array_unique($warnings)),
                'can_import' => count($issues) === 0,
            ];
        }

        $readyCount = count(array_filter(
            $rows,
            fn ($row) => $row['can_import']
        ));

        return [
            'rows' => $rows,
            'clubs' => array_values($clubGroups),
            'summary' => [
                'total' => count($rows),
                'ready' => $readyCount,
                'blocked' => count($rows) - $readyCount,
                'clubs' => count($clubGroups),
                'unmatched_clubs' => count(array_filter(
                    $clubGroups,
                    fn ($club) => !$club['suggested_club_id']
                )),
            ],
        ];
    }
}