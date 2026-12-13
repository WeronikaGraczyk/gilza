<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\EventDocumentController;
use PHPUnit\Framework\TestCase;
use ReflectionMethod;

class EventCommunicationDataTest extends TestCase
{
    private function prepare(array $data, bool $limitToTopTen = true): array
    {
        $method = new ReflectionMethod(
            EventDocumentController::class,
            'buildCommunicationData'
        );

        return $method->invoke(
            new EventDocumentController(),
            $data,
            $limitToTopTen
        );
    }

    public function test_communication_contains_only_active_starts(): void
    {
        $data = [
            'competitions' => [[
                'id' => 1,
                'name' => 'Konkurencja',
                'type' => 'standard',
                'rows' => [
                    ['start_id' => 1, 'status' => 'active', 'total_points' => 900],
                    ['start_id' => 2, 'status' => 'transferred', 'total_points' => 950],
                    ['start_id' => 3, 'status' => 'withdrawn', 'total_points' => 850],
                ],
            ]],
        ];

        $result = $this->prepare($data);

        $this->assertSame(
            [1],
            array_column($result['competitions'][0]['rows'], 'start_id')
        );
    }

    public function test_communication_contains_all_classified_starts_per_competition(): void
    {
        $rows = [];

        for ($i = 1; $i <= 35; $i++) {
            $rows[] = [
                'start_id' => $i,
                'status' => 'active',
                'total_points' => 1000 - $i,
            ];
        }

        $data = [
            'competitions' => [[
                'id' => 1,
                'name' => 'Konkurencja',
                'type' => 'standard',
                'rows' => $rows,
            ]],
        ];

        $result = $this->prepare($data);

        $this->assertCount(35, $result['competitions'][0]['rows']);
        $this->assertSame(
            range(1, 35),
            array_column($result['competitions'][0]['rows'], 'start_id')
        );
    }

    public function test_communication_excludes_starts_without_classification_result(): void
    {
        $data = [
            'competitions' => [[
                'id' => 1,
                'name' => 'Konkurencja standard',
                'type' => 'standard',
                'rows' => [
                    ['start_id' => 1, 'status' => 'active', 'total_points' => 900],
                    ['start_id' => 2, 'status' => 'active', 'total_points' => null],
                ],
            ], [
                'id' => 2,
                'name' => 'Konkurencja POPER',
                'type' => 'poper',
                'rows' => [
                    ['start_id' => 3, 'status' => 'active', 'final_time_ms' => 12000],
                    ['start_id' => 4, 'status' => 'active', 'final_time_ms' => null],
                ],
            ]],
        ];

        $result = $this->prepare($data);

        $this->assertSame(
            [1],
            array_column($result['competitions'][0]['rows'], 'start_id')
        );

        $this->assertSame(
            [3],
            array_column($result['competitions'][1]['rows'], 'start_id')
        );
    }

    public function test_validation_mode_keeps_active_unclassified_starts(): void
    {
        $data = [
            'competitions' => [[
                'id' => 1,
                'name' => 'Konkurencja',
                'type' => 'standard',
                'rows' => [
                    ['start_id' => 1, 'status' => 'active', 'total_points' => 900],
                    ['start_id' => 2, 'status' => 'active', 'total_points' => null],
                    ['start_id' => 3, 'status' => 'transferred', 'total_points' => 800],
                ],
            ]],
        ];

        $result = $this->prepare($data, false);

        $this->assertSame(
            [1, 2],
            array_column($result['competitions'][0]['rows'], 'start_id')
        );
    }

    private function validateCommunication(array $data): array
    {
        $method = new ReflectionMethod(
            EventDocumentController::class,
            'validateDocumentData'
        );

        return $method->invoke(
            new EventDocumentController(),
            $data
        );
    }

    public function test_validation_blocks_publication_when_standard_result_is_missing(): void
    {
        $data = [
            'event' => (object) ['status' => 'completed'],
            'officials' => [],
            'settings' => [],
            'competitions' => [[
                'id' => 1,
                'name' => 'Pistolet',
                'type' => 'standard',
                'series_count' => 1,
                'rows' => [[
                    'start_id' => 1,
                    'status' => 'active',
                    'first_name' => 'Jan',
                    'last_name' => 'Kowalski',
                    'total_points' => null,
                    'total_x10' => null,
                    'series' => [],
                ]],
            ]],
        ];

        $result = $this->validateCommunication($data);

        $this->assertFalse($result['can_publish']);
        $this->assertContains(
            'Brak wyniku: Jan Kowalski — Pistolet.',
            $result['errors']
        );
        $this->assertNotEmpty($result['errors']);
    }

    public function test_validation_blocks_publication_when_poper_time_is_missing(): void
    {
        $data = [
            'event' => (object) ['status' => 'completed'],
            'officials' => [],
            'settings' => [],
            'competitions' => [[
                'id' => 2,
                'name' => 'POPER',
                'type' => 'poper',
                'series_count' => 1,
                'rows' => [[
                    'start_id' => 2,
                    'status' => 'active',
                    'first_name' => 'Anna',
                    'last_name' => 'Nowak',
                    'final_time_ms' => null,
                    'raw_time_ms' => null,
                    'miss_count' => 0,
                    'procedure_count' => 0,
                    'no_shoot_count' => 0,
                    'bonus_count' => 0,
                    'semi_auto' => false,
                    'semi_auto_penalty_ms' => 3000,
                ]],
            ]],
        ];

        $result = $this->validateCommunication($data);

        $this->assertFalse($result['can_publish']);
        $this->assertContains(
            'Brak wyniku POPER: Anna Nowak — POPER.',
            $result['errors']
        );
        $this->assertContains(
            'Brak czasu surowego POPER: Anna Nowak — POPER.',
            $result['errors']
        );
    }
}