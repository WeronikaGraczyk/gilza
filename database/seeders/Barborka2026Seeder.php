<?php

namespace Database\Seeders;

use App\Models\Athlete;
use App\Models\Club;
use App\Models\Competition;
use App\Models\Event;
use App\Models\EventCompetition;
use App\Models\EventRefereeAssignment;
use App\Models\EventRegistration;
use App\Models\EventStart;
use App\Models\Referee;
use App\Models\RefereeFunction;
use App\Models\Result;
use App\Models\ResultSeries;
use App\Models\PoperResult;
use App\Models\Scorecard;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class Barborka2026Seeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $eventName = 'Puchar Barbórki 2026 [TEST]';

            if (Event::where('name', $eventName)->exists()) {
                throw new RuntimeException(
                    'Zawody testowe już istnieją. Seeder nie będzie ich nadpisywał.'
                );
            }

            $event = Event::create([
                'name' => $eventName,
                'location' => 'Karczemka',
                'start_date' => '2026-12-06',
                'end_date' => '2026-12-06',
                'organizer_name' => 'Klub Strzelecki GILZA LOK Pleszew',
                'organizer_address' => 'Pleszew',
                'status' => 'completed',
                'registration_status' => 'closed',
                'is_active' => false,
            ]);

            /*
             * Dane zawodników: nazwiska, imiona, numery licencji
             * i kluby przepisane z komunikatu.
             * Wyniki poniżej będą losowe, wyłącznie testowe.
             */
            $athletes = [
                ['Włodzimierz', 'WLAZŁY', '62463', 'Gilza Pleszew'],
                ['Włodzimierz', 'KAŹMIERCZAK', '79294', 'Gilza Pleszew'],
                ['Dawid Piotr', 'MARCINIAK', '113567', 'Perun Luboń'],
                ['Kamila', 'WÓJCICKA', '159936', 'VIS Gostyń'],
                ['Paweł', 'STANIEWSKI', '108558', 'Gilza Pleszew'],
                ['Tomasz', 'KAROŃ', '116964', 'Gilza Pleszew'],
                ['Piotr', 'DZIUBAK', '44963', 'Gilza Pleszew'],
                ['Tobiasz', 'ARENDZ', '120174', 'Gilza Pleszew'],
                ['Marcin', 'GORZELACZYK', '92065', 'Gilza Pleszew'],
                ['Łukasz', 'STACHOWIAK', '44544', 'Gilza Pleszew'],
                ['Leszek', 'TARANEK', '32157', 'Gilza Pleszew'],
                ['Dariusz', 'ADAMKIEWICZ', '61353', 'Gilza Pleszew'],
                ['Łukasz', 'NAPIERAŁA', '110222', 'VIS LOK'],
                ['Marcin', 'POŁCZYŃSKI', '158825', 'Gilza Pleszew'],
                ['Robert', 'WANDZEL', '71931', 'Gilza Pleszew'],
                ['Szymon', 'KLESZCZ', '120437', 'VIS LOK'],
                ['Radosław', 'KOWALSKI', '139658', 'Gilza Pleszew'],
                ['Rafał', 'SOBORA', '116965', 'Nie określono'],
                ['Michał', 'KOWALIŃSKI', '142333', 'KSS VIS Gostyń'],
                ['Agnieszka', 'PONIATOWSKA', '133771', 'Gilza Pleszew'],
                ['Sebastian', 'RABIEGA', '145454', 'Gilza Pleszew'],
                ['Monika', 'KULAWIK', '145613', 'Gilza Pleszew'],
                ['Radosław', 'KULAWIK', '145614', 'Gilza Pleszew'],
                ['Jakub', 'POMORSKI', '161496', 'Gilza Pleszew'],
                ['Kamil', 'STAL', '159911', 'Gilza Pleszew'],
                ['Piotr', 'IWACHÓW', '159904', 'Gilza Pleszew'],
                ['Marcin', 'MIELCAREK', '121244', 'KSS VIS Gostyń'],
                ['Daniel', 'KOSMALA', '158819', 'Gilza Pleszew'],
                ['Leszek', 'KOWALIŃSKI', '107986', 'KSS VIS Gostyń'],
                ['Wojciech', 'SZAFIROWSKI', '92049', 'Bellona Kalisz'],
            ];

            $cityByClub = [
                'Gilza Pleszew' => 'Pleszew',
                'Perun Luboń' => 'Luboń',
                'VIS Gostyń' => 'Gostyń',
                'KSS VIS Gostyń' => 'Gostyń',
                'VIS LOK' => null,
                'Bellona Kalisz' => 'Kalisz',
                'Nie określono' => null,
            ];

            $athleteModels = [];

            foreach ($athletes as [$first, $last, $license, $clubName]) {
                $club = Club::firstOrCreate(
                    ['name' => $clubName],
                    [
                        'city' => $cityByClub[$clubName] ?? null,
                        'is_active' => true,
                    ]
                );

                $athlete = Athlete::where('license_number', $license)->first();

                if ($athlete) {
                    if (
                        $athlete->first_name !== $first ||
                        $athlete->last_name !== $last ||
                        (int) $athlete->club_id !== (int) $club->id
                    ) {
                        throw new RuntimeException(
                            "Konflikt danych zawodnika z licencją {$license}. Import przerwany."
                        );
                    }
                } else {
                    $athlete = Athlete::create([
                        'club_id' => $club->id,
                        'first_name' => $first,
                        'last_name' => $last,
                        'license_number' => $license,
                        'numeric_license_number' => null,
                        'is_active' => true,
                    ]);
                }

                $athleteModels[] = $athlete;
            }

            /*
             * Konkurencje z komunikatu.
             * Jedna seria wynikowa w danych testowych.
             */
            $competitionData = [
                ['KCZ100', 'KCZ 100 - Karabin Centralny Zapłon 100m', 'standard'],
                ['KCZ100S', 'KCZ 100S - Karabin Centralny Zapłon 100 semi', 'standard'],
                ['KCZ200OP', 'KCZ 200-OP - Karabin Centralny Zapłon 200m OPTYKA', 'standard'],
                ['KCZ200', 'KCZ 200 - Karabin Centralny Zapłon 200m', 'standard'],
                ['KCZ300', 'KCZ 300 - Karabin Centralny Zapłon 300m', 'standard'],
                ['KSP-M', 'KSP-M - Karabin sportowy Młodzicy', 'standard'],
                ['KSP', 'KSP - Karabin Sportowy Dowolny', 'standard'],
                ['PCZ', 'PCZ - Pistolet Centralnego Zapłonu', 'standard'],
                ['PM', 'PM - Pistolet Maszynowy', 'standard'],
                ['POP10', 'POP10 - Popery 10 TP', 'poper'],
                ['PSP', 'PSP - Pistolet Sportowy', 'standard'],
                ['SLUG', 'SLUG - SLUG', 'standard'],
            ];

            $eventCompetitions = [];

            foreach ($competitionData as [$code, $name, $type]) {
                $competition = Competition::where('code', $code)->first();

                if ($competition) {
                    if ($competition->name !== $name || $competition->type !== $type) {
                        throw new RuntimeException(
                            "Kod konkurencji {$code} jest już zajęty przez inne dane."
                        );
                    }
                } else {
                    $competition = Competition::create([
                        'code' => $code,
                        'name' => $name,
                        'type' => $type,
                        'shots_count' => 10,
                        'scored_shots' => 10,
                        'max_points_per_series' => 100,
                        'max_x10_per_series' => 10,
                        'time_limit_seconds' => null,
                        'price_cents' => 0,
                        'is_active' => true,
                    ]);
                }

                $eventCompetition = EventCompetition::create([
                    'event_id' => $event->id,
                    'competition_id' => $competition->id,
                    'series_count' => 1,
                    'shots_count' => 10,
                    'scored_shots' => 10,
                    'max_points_per_series' => 100,
                    'max_x10_per_series' => 10,
                    'time_limit_seconds' => null,
                    'price_cents' => 0,
                    'configuration_snapshot' => [
                        'name' => $name,
                        'type' => $type,
                        'shots_count' => 10,
                        'scored_shots' => 10,
                        'max_points_per_series' => 100,
                        'max_x10_per_series' => 10,
                        'time_limit_seconds' => null,
                        'price_cents' => 0,
                    ],
                ]);

                $eventCompetitions[] = $eventCompetition;
            }

            /*
             * Deterministyczne losowe wyniki testowe.
             * Ten sam zestaw zostanie wygenerowany przy każdym świeżym imporcie.
             */
            mt_srand(20261206);

            $registrations = [];

            foreach ($eventCompetitions as $competitionIndex => $eventCompetition) {
                foreach ($athleteModels as $athleteIndex => $athlete) {
                    // Różna liczba startów w poszczególnych konkurencjach.
                    if ((($athleteIndex * 3 + $competitionIndex * 5) % 7) === 0) {
                        continue;
                    }

                    if (!isset($registrations[$athlete->id])) {
                        $registrations[$athlete->id] = EventRegistration::firstOrCreate(
                            [
                                'event_id' => $event->id,
                                'athlete_id' => $athlete->id,
                            ],
                            [
                                'first_name_snapshot' => $athlete->first_name,
                                'last_name_snapshot' => $athlete->last_name,
                                'license_number_snapshot' => $athlete->license_number,
                                'numeric_license_number_snapshot' => $athlete->numeric_license_number,
                                'club_name_snapshot' => $athlete->club->name,
                                'club_short_name_snapshot' => $athlete->club->short_name,
                                'club_id_snapshot' => $athlete->club_id,
                                'is_referee' => false,
                                'status' => 'registered',
                                'registered_by' => null,
                            ]
                        );
                    }

                    $registration = $registrations[$athlete->id];

                    $start = EventStart::create([
                        'event_registration_id' => $registration->id,
                        'event_competition_id' => $eventCompetition->id,
                        'price_cents' => 0,
                        'is_free' => false,
                        'status' => 'active',
                        'withdrawn_at' => null,
                    ]);

                    Scorecard::create([
                        'event_start_id' => $start->id,
                        'code' => (string) Str::uuid(),
                        'is_printed' => false,
                    ]);

                    if ($eventCompetition->configuration_snapshot['type'] === 'poper') {
                        $rawTime = mt_rand(12000, 45000);
                        $semiAuto = (bool) mt_rand(0, 1);

                        $missCount = mt_rand(0, 3);
                        $procedureCount = mt_rand(0, 1);
                        $noShootCount = 0;
                        $bonusCount = 0;
                        $semiAutoPenalty = $semiAuto ? 3000 : 0;

                        $penalty = ($missCount * 10000)
                            + ($procedureCount * 10000)
                            + ($noShootCount * 5000)
                            - ($bonusCount * 5000)
                            + $semiAutoPenalty;

                        $finalTime = max(0, $rawTime + $penalty);

                        PoperResult::create([
                            'event_start_id' => $start->id,
                            'raw_time_ms' => $rawTime,
                            'miss_count' => $missCount,
                            'procedure_count' => $procedureCount,
                            'no_shoot_count' => $noShootCount,
                            'bonus_count' => $bonusCount,
                            'semi_auto' => $semiAuto,
                            'semi_auto_penalty_ms' => $semiAutoPenalty,
                            'final_time_ms' => $finalTime,
                            'manual_order' => null,
                            'notes' => 'WYNIK TESTOWY - WARTOŚCI LOSOWE',
                            'entered_at' => now(),
                        ]);
                    } else {
                        $points = mt_rand(15, 100);
                        $x10 = mt_rand(0, min(10, (int) floor($points / 10)));

                        $result = Result::create([
                            'event_start_id' => $start->id,
                            'points' => $points,
                            'x10' => $x10,
                            'manual_order' => null,
                            'entered_by' => null,
                            'entered_at' => now(),
                        ]);

                        ResultSeries::create([
                            'result_id' => $result->id,
                            'series_number' => 1,
                            'points' => $points,
                            'x10' => $x10,
                        ]);
                    }
                }
            }

            /*
             * Funkcje obsługi zawodów.
             */
            $functions = [
                'Prezes Klubu KS Gilza' => true,
                'Prezes RO LOK Pleszew' => true,
                'Kierownik zawodów' => true,
                'Kierownik zawodów / Prezes Klubu KS Gilza' => true,
                'Obsługa komputera' => true,
                'Przewodniczący Komisji Klasyfikacyjnej' => true,
                'Sekretarz zawodów' => true,
                'Sędzia stanowiskowy konkurencji Pistolet' => false,
                'Sędzia Główny konkurencji praktycznej' => false,
                'Sędzia stanowiskowy konkurencji Karabin' => false,
                'Sędzia biura obliczeń' => false,
                'Sędzia główny' => true,
                'Sędzia główny konkurencji Karabin' => false,
                'Sędzia główny konkurencji Pistolet' => false,
                'Sędzia Główny konkurencji TRAP' => false,
                'Sędzia stanowiskowy TRAP' => false,
                'Sędzia Pomocniczy konkurencji praktycznej' => false,
            ];

            $functionModels = [];
            foreach ($functions as $name => $firstPage) {
                $functionModels[$name] = RefereeFunction::firstOrCreate(
                    ['name' => $name],
                    [
                        'show_on_first_page' => $firstPage,
                        'is_active' => true,
                    ]
                );
            }

            /*
             * Zbieć Bogumił ma w źródle dwie funkcje.
             * Ze względu na unikalność obsady przypisujemy mu jedną,
             * łączoną funkcję: Kierownik zawodów / Prezes Klubu KS Gilza.
             */
            $officials = [
                ['Bogumił', 'Zbieć', 'III', 'Kierownik zawodów / Prezes Klubu KS Gilza'],
                ['Zygmunt', 'Urbaniak', 'I', 'Prezes RO LOK Pleszew'],
                ['Waldemar', 'Frąckowiak', 'III', 'Obsługa komputera'],
                ['Weronika', 'Graczyk', 'none', 'Obsługa komputera'],
                ['Jerzy', 'Stempniak', 'I', 'Przewodniczący Komisji Klasyfikacyjnej'],
                ['Maciej', 'Mazurek', 'III', 'Sekretarz zawodów'],
                ['Janusz', 'Skrzypczak', 'III', 'Sędzia stanowiskowy konkurencji Pistolet'],
                ['Karol', 'Jaworski', 'III', 'Sędzia Główny konkurencji praktycznej'],
                ['Wojciech', 'Ziętkowski', 'III', 'Sędzia stanowiskowy konkurencji Karabin'],
                ['Zbigniew', 'Półtorak', 'III', 'Sędzia stanowiskowy konkurencji Karabin'],
                ['Łukasz', 'Urbaniak', 'III', 'Sędzia biura obliczeń'],
                ['Wiesław', 'Mendyka', 'II', 'Sędzia główny'],
                ['Wiesław', 'Wielebski', 'III', 'Sędzia główny konkurencji Karabin'],
                ['Michał', 'Olczyk', 'III', 'Sędzia stanowiskowy konkurencji Karabin'],
                ['Krzysztof', 'Kubiak', 'III', 'Sędzia stanowiskowy konkurencji Karabin'],
                ['Roman', 'Tomczak', 'I', 'Sędzia stanowiskowy konkurencji Karabin'],
                ['Przemysław', 'Wróbel', 'II', 'Sędzia główny konkurencji Pistolet'],
                ['Karol', 'Nowacki', 'II', 'Sędzia stanowiskowy konkurencji Pistolet'],
                ['Maciej', 'Dziuba', 'III', 'Sędzia stanowiskowy konkurencji Pistolet'],
                ['Leszek', 'Taranek', 'II', 'Sędzia Główny konkurencji TRAP'],
                ['Paweł', 'Czuwaj', 'II', 'Sędzia stanowiskowy TRAP'],
                ['Jakub', 'Witek', 'III', 'Sędzia Pomocniczy konkurencji praktycznej'],
                ['Zenon', 'Staniszewski', 'III', 'Sędzia stanowiskowy konkurencji Karabin'],
                ['Piotr', 'Cuprych', 'III', 'Sędzia stanowiskowy konkurencji Karabin'],
            ];

            foreach ($officials as [$first, $last, $class, $functionName]) {
                $referee = Referee::firstOrCreate(
                    [
                        'first_name' => $first,
                        'last_name' => $last,
                        'class' => $class,
                    ],
                    ['is_active' => true]
                );

                $function = $functionModels[$functionName];

                EventRefereeAssignment::create([
                    'event_id' => $event->id,
                    'referee_id' => $referee->id,
                    'referee_function_id' => $function->id,
                    'show_on_first_page' => $function->show_on_first_page,
                ]);
            }

            $this->command?->info('Utworzono testowe zawody: ' . $eventName);
            $this->command?->info('Zawodnicy: ' . count($athleteModels));
            $this->command?->info('Konkurencje: ' . count($eventCompetitions));
            $this->command?->info('Sędziowie: ' . count($officials));
            $this->command?->warn('WYNIKI SĄ LOSOWE I SŁUŻĄ WYŁĄCZNIE DO TESTÓW.');
            $this->command?->warn('Komunikat nie został opublikowany.');
        });
    }
}

