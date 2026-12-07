<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Carbon\Carbon;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $now = now();

            // Zachowujemy istniejące konto administratora.
            $admin = DB::table('users')->where('role', 'admin')->first();

            if (!$admin) {
                $admin = DB::table('users')->orderBy('id')->first();
            }

            if (!$admin) {
                $adminId = DB::table('users')->insertGetId([
                    'name' => 'Administrator DEMO',
                    'email' => 'admin.demo@gilza.local',
                    'password' => Hash::make('GilzaDemo2026!'),
                    'role' => 'admin',
                    'is_active' => true,
                    'must_change_password' => false,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            } else {
                $adminId = $admin->id;
            }

            // Konto operatora demonstracyjnego.
            $operator = DB::table('users')
                ->where('email', 'operator.demo@gilza.local')
                ->first();

            if (!$operator) {
                $operatorId = DB::table('users')->insertGetId([
                    'name' => 'Operator DEMO',
                    'email' => 'operator.demo@gilza.local',
                    'password' => Hash::make('GilzaDemo2026!'),
                    'role' => 'operator',
                    'is_active' => true,
                    'must_change_password' => false,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            } else {
                $operatorId = $operator->id;
            }

            // Pomocnicza funkcja tworząca lub aktualizująca rekord.
            $record = function ($table, $where, $values) use ($now) {
                DB::table($table)->updateOrInsert(
                    $where,
                    array_merge($values, [
                        'updated_at' => $now,
                        'created_at' => $now,
                    ])
                );

                return DB::table($table)->where($where)->first();
            };

            // KLUBY
            $clubsData = [
                ['Gilza Pleszew', 'GILZA', 'Pleszew'],
                ['KS Celność DEMO', 'CELNOSC', 'Ostrów Wielkopolski'],
                ['LOK Strzelec DEMO', 'STRZELEC', 'Kalisz'],
            ];

            $clubs = [];

            foreach ($clubsData as [$name, $short, $city]) {
                $club = $record('clubs', ['name' => $name], [
                    'short_name' => $short,
                    'city' => $city,
                    'is_active' => true,
                ]);

                $clubs[$name] = $club->id;
            }

            // ZAWODNICY
            $people = [
                ['Anna', 'Kowalska', 0],
                ['Jan', 'Nowak', 0],
                ['Piotr', 'Wiśniewski', 0],
                ['Marek', 'Zieliński', 0],
                ['Ewa', 'Kamińska', 0],
                ['Tomasz', 'Lewandowski', 0],
                ['Katarzyna', 'Wójcik', 0],
                ['Adam', 'Dąbrowski', 0],
                ['Paweł', 'Mazur', 1],
                ['Michał', 'Krawczyk', 1],
                ['Julia', 'Piotrowska', 2],
                ['Robert', 'Grabowski', 2],
            ];

            $athletes = [];

            foreach ($people as $i => [$first, $last, $clubIndex]) {
                $clubName = $clubsData[$clubIndex][0];
                $license = 'DEMO-' . str_pad((string)($i + 1), 4, '0', STR_PAD_LEFT);

                $athlete = $record('athletes', ['license_number' => $license], [
                    'club_id' => $clubs[$clubName],
                    'first_name' => $first,
                    'last_name' => $last,
                    'numeric_license_number' => '9900' . str_pad((string)($i + 1), 4, '0', STR_PAD_LEFT),
                    'card_uid' => 'DEMO-UID-' . ($i + 1),
                    'phone' => '600100' . str_pad((string)($i + 1), 3, '0', STR_PAD_LEFT),
                    'email' => strtolower($first . '.' . $last) . '@demo.gilza.local',
                    'is_active' => true,
                ]);

                $athletes[] = $athlete;

                // Członkostwo w klubie.
                $membership = $record('club_memberships', [
                    'club_id' => $clubs[$clubName],
                    'athlete_id' => $athlete->id,
                ], [
                    'joined_at' => Carbon::now()->subMonths(8)->toDateString(),
                    'left_at' => null,
                    'is_active' => true,
                    'notes' => 'Dane demonstracyjne DEMO',
                ]);

                // Dwie osobne przykładowe opłaty.
                // Typ opłaty jest na razie zapisany w opisie.
                if ($clubIndex === 0) {
                    $fees = [
                        [50000, 'DEMO: składka członkowska 2026'],
                        [5000, 'DEMO: licencja zawodnicza 2026'],
                    ];

                    foreach ($fees as $feeIndex => [$amount, $description]) {
                        $record('club_membership_payments', [
                            'club_membership_id' => $membership->id,
                            'description' => $description,
                        ], [
                            'amount_cents' => $amount,
                            'paid_at' => Carbon::now()->subMonths(2 - $feeIndex)->toDateString(),
                            'recorded_by' => $adminId,
                        ]);
                    }
                }
            }

            // KONKURENCJE
            $competitionData = [
                [
                    'code' => 'DEMO-P10',
                    'name' => 'Pistolet 10 strzałów DEMO',
                    'type' => 'standard',
                    'shots_count' => 10,
                    'scored_shots' => 10,
                    'max_points_per_series' => 100,
                    'max_x10_per_series' => 10,
                    'time_limit_seconds' => null,
                    'price_cents' => 2000,
                ],
                [
                    'code' => 'DEMO-K10',
                    'name' => 'Karabin 10 strzałów DEMO',
                    'type' => 'standard',
                    'shots_count' => 10,
                    'scored_shots' => 10,
                    'max_points_per_series' => 100,
                    'max_x10_per_series' => 10,
                    'time_limit_seconds' => null,
                    'price_cents' => 2000,
                ],
                [
                    'code' => 'DEMO-POPER',
                    'name' => 'POPER DEMO',
                    'type' => 'poper',
                    'shots_count' => 10,
                    'scored_shots' => 10,
                    'max_points_per_series' => 0,
                    'max_x10_per_series' => 0,
                    'time_limit_seconds' => 120,
                    'price_cents' => 3000,
                ],
            ];

            $competitions = [];

            foreach ($competitionData as $data) {
                $competition = $record('competitions', [
                    'code' => $data['code'],
                ], array_merge($data, ['is_active' => true]));

                $competitions[$data['code']] = $competition->id;
            }

            // SĘDZIOWIE
            $refereeData = [
                ['Andrzej', 'Sędziowski', 'I'],
                ['Krzysztof', 'Kontrolny', 'II'],
                ['Monika', 'Celna', 'III'],
                ['Marcin', 'Sportowy', 'II'],
            ];

            $referees = [];

            foreach ($refereeData as [$first, $last, $class]) {
                $referee = $record('referees', [
                    'first_name' => $first,
                    'last_name' => $last,
                ], [
                    'class' => $class,
                    'is_active' => true,
                ]);

                $referees[] = $referee->id;
            }

            $functionsData = [
                'Sędzia główny',
                'Przewodniczący komisji klasyfikacyjnej',
                'Sędzia stanowiskowy',
                'Obserwator WZSS',
            ];

            $functions = [];

            foreach ($functionsData as $i => $name) {
                $function = $record('referee_functions', ['name' => $name], [
                    'show_on_first_page' => $i < 3,
                    'is_active' => true,
                ]);

                $functions[] = $function->id;
            }

            // ZAWODY DEMONSTRACYJNE
            // Nie wyłączamy ani nie modyfikujemy istniejących aktywnych zawodów.
            $anotherActiveEventExists = DB::table('events')
                ->where('is_active', true)
                ->where('name', '!=', 'Zawody Testowe Gilza DEMO')
                ->exists();

            $demoEventActive = !$anotherActiveEventExists;

            $event = $record('events', [
                'name' => 'Zawody Testowe Gilza DEMO',
            ], [
                'location' => 'Strzelnica Pleszew',
                'start_date' => Carbon::now()->toDateString(),
                'end_date' => Carbon::now()->toDateString(),
                'organizer_name' => 'Gilza Pleszew',
                'organizer_address' => 'Pleszew',
                'status' => 'draft',
                'registration_status' => 'open',
                'is_active' => $demoEventActive,
                'created_by' => $adminId,
            ]);

            if (!$demoEventActive) {
                echo "Uwaga: istnieją już aktywne zawody. Zawody DEMO utworzono jako nieaktywne.\n";
            }

            $eventId = $event->id;

            // KONKURENCJE ZAWODÓW
            $eventCompetitions = [];

            foreach ($competitionData as $data) {
                $competitionId = $competitions[$data['code']];

                $ec = $record('event_competitions', [
                    'event_id' => $eventId,
                    'competition_id' => $competitionId,
                ], [
                    'series_count' => $data['type'] === 'standard' ? 2 : 1,
                    'shots_count' => $data['shots_count'],
                    'scored_shots' => $data['scored_shots'],
                    'max_points_per_series' => $data['max_points_per_series'],
                    'max_x10_per_series' => $data['max_x10_per_series'],
                    'time_limit_seconds' => $data['time_limit_seconds'],
                    'price_cents' => $data['price_cents'],
                    'configuration_snapshot' => json_encode($data),
                ]);

                $eventCompetitions[$data['code']] = $ec->id;
            }

            // PRZYPISANIA SĘDZIÓW
            foreach ($referees as $i => $refereeId) {
                $record('event_referee_assignments', [
                    'event_id' => $eventId,
                    'referee_id' => $refereeId,
                ], [
                    'referee_function_id' => $functions[$i],
                    'show_on_first_page' => $i < 3,
                ]);
            }

            // REJESTRACJE, STARTY, PŁATNOŚCI I WYNIKI
            foreach ($athletes as $i => $athlete) {
                $registration = $record('event_registrations', [
                    'event_id' => $eventId,
                    'athlete_id' => $athlete->id,
                ], [
                    'first_name_snapshot' => $athlete->first_name,
                    'last_name_snapshot' => $athlete->last_name,
                    'license_number_snapshot' => $athlete->license_number,
                    'numeric_license_number_snapshot' => $athlete->numeric_license_number,
                    'club_name_snapshot' => $clubsData[
                        array_search($athlete->club_id, array_values($clubs))
                    ][0] ?? 'Gilza Pleszew',
                    'club_short_name_snapshot' => 'DEMO',
                    'club_id_snapshot' => $athlete->club_id,
                    'is_referee' => $i === 0,
                    'status' => 'registered',
                    'registered_by' => $operatorId,
                ]);

                // Potwierdzenie licencji.
                $record('event_license_confirmations', [
                    'event_id' => $eventId,
                    'athlete_id' => $athlete->id,
                ], [
                    'status' => 'valid',
                    'method' => 'manual',
                    'pzss_status_id' => null,
                    'pzss_status_name' => 'Potwierdzona DEMO',
                    'checked_at' => $now,
                    'expires_at' => Carbon::now()->addMonths(6),
                    'confirmed_by' => $adminId,
                    'response_data' => json_encode(['demo' => true]),
                    'notes' => 'Dane demonstracyjne',
                ]);

                $startCodes = ['DEMO-P10', 'DEMO-K10'];

                if ($i < 5) {
                    $startCodes[] = 'DEMO-POPER';
                }

                $paymentStartIds = [];
                $paymentTotal = 0;

                foreach ($startCodes as $code) {
                    $ecId = $eventCompetitions[$code];
                    $price = $code === 'DEMO-POPER' ? 3000 : 2000;

                    $start = $record('event_starts', [
                        'event_registration_id' => $registration->id,
                        'event_competition_id' => $ecId,
                    ], [
                        'price_cents' => $price,
                        'is_free' => false,
                        'free_reason' => null,
                        'status' => 'active',
                        'withdrawn_at' => null,
                    ]);

                    $paymentStartIds[] = [$start->id, $price, $code];
                    $paymentTotal += $price;

                    $scorecard = DB::table('scorecards')
                        ->where('event_start_id', $start->id)
                        ->first();

                    if (!$scorecard) {
                        $scorecardId = DB::table('scorecards')->insertGetId([
                            'event_start_id' => $start->id,
                            'code' => (string) Str::uuid(),
                            'is_printed' => false,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                    } else {
                        $scorecardId = $scorecard->id;
                    }

                    if ($code === 'DEMO-POPER') {
                        $raw = 18000 + ($i * 850);

                        $poper = $record('poper_results', [
                            'event_start_id' => $start->id,
                        ], [
                            'raw_time_ms' => $raw,
                            'miss_count' => $i % 2,
                            'procedure_count' => 0,
                            'no_shoot_count' => 0,
                            'bonus_count' => $i % 2,
                            'semi_auto' => $i % 2 === 0,
                            'semi_auto_penalty_ms' => 3000,
                            'final_time_ms' => max(0, $raw + (($i % 2) * 10000) + (($i % 2 === 0) ? 3000 : 0) - (($i % 2) * 5000)),
                            'manual_order' => null,
                            'notes' => 'Wynik demonstracyjny DEMO',
                            'entered_by' => $operatorId,
                            'entered_at' => $now,
                        ]);
                    } else {
                        $result = $record('results', [
                            'event_start_id' => $start->id,
                        ], [
                            'points' => 160 + ($i * 4) + ($code === 'DEMO-K10' ? 5 : 0),
                            'x10' => 2 + ($i % 8),
                            'manual_order' => null,
                            'entered_by' => $operatorId,
                            'entered_at' => $now,
                        ]);

                        for ($series = 1; $series <= 2; $series++) {
                            $points = 78 + (($i + $series) % 20);

                            $record('result_series', [
                                'result_id' => $result->id,
                                'series_number' => $series,
                            ], [
                                'points' => $points,
                                'x10' => 1 + (($i + $series) % 5),
                            ]);
                        }
                    }
                }

                // Jedna płatność obejmująca kilka startów.
                $payment = $record('payments', [
                    'event_registration_id' => $registration->id,
                    'description' => 'DEMO: płatność za starty',
                ], [
                    'amount_cents' => $paymentTotal,
                    'method' => 'cash',
                    'paid_at' => $now,
                    'recorded_by' => $operatorId,
                ]);

                foreach ($paymentStartIds as [$startId, $amount]) {
                    $record('payment_allocations', [
                        'payment_id' => $payment->id,
                        'event_start_id' => $startId,
                    ], [
                        'amount_cents' => $amount,
                    ]);
                }
            }

            // DRUGIE ZAWODY - ARCHIWALNE
            $record('events', [
                'name' => 'Zawody Archiwalne DEMO',
            ], [
                'location' => 'Strzelnica Pleszew',
                'start_date' => Carbon::now()->subMonths(2)->toDateString(),
                'end_date' => Carbon::now()->subMonths(2)->toDateString(),
                'organizer_name' => 'Gilza Pleszew',
                'organizer_address' => 'Pleszew',
                'status' => 'completed',
                'registration_status' => 'closed',
                'is_active' => false,
                'created_by' => $adminId,
            ]);

            echo "Dane demonstracyjne DEMO zostały utworzone.\n";
            echo "Administrator użyty do wpisów: ID {$adminId}\n";
            echo "Operator DEMO: operator.demo@gilza.local\n";
            echo "Hasło operatora: GilzaDemo2026!\n";
            echo "Kluby: 3, zawodnicy: 12, konkurencje: 3.\n";
            echo "Zawody aktywne i archiwalne, rejestracje, starty, płatności, wyniki i karty.\n";
        });
    }
}
