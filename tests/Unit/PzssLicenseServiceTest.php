<?php

namespace Tests\Unit;

use App\Models\Athlete;
use App\Models\Club;
use App\Services\PzssLicenseService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PzssLicenseServiceTest extends TestCase
{
    private PzssLicenseService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = new PzssLicenseService();

        config([
            'services.pzss.url' => 'https://soz.pzss.org.pl/Integrations/Qualif',
            'services.pzss.timeout' => 8,
        ]);
    }

    private function validQr(): array
    {
        return [
            'firstname' => 'Anna',
            'surname' => 'Testowa',
            'license_number' => 'ABC123',
            'numeric_license_number' => '123456',
            'uid' => 'UID-123',
            'club_short_name' => 'TEST',
            'club_id' => '987',
        ];
    }

    private function validQrPayload(): string
    {
        return json_encode([
            'Anna', 'Testowa', 'ABC123', '123456',
            'UID-123', 'TEST', '987',
        ], JSON_THROW_ON_ERROR);
    }

    public function test_it_parses_valid_qr(): void
    {
        $result = $this->service->parseQr($this->validQrPayload());

        $this->assertSame($this->validQr(), $result);
    }

    public function test_it_rejects_invalid_json(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->service->parseQr('invalid-json');
    }

    public function test_it_rejects_wrong_number_of_qr_fields(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->service->parseQr(json_encode(['Anna', 'Testowa']));
    }

    public function test_it_rejects_empty_qr_field(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        $this->service->parseQr(json_encode([
            'Anna', 'Testowa', 'ABC123', '123456',
            'UID-123', '', '987',
        ]));
    }

    public function test_it_compares_qr_with_athlete_data(): void
    {
        $athlete = new Athlete([
            'id' => 10,
            'first_name' => 'Anna',
            'last_name' => 'Testowa',
            'license_number' => 'ABC123',
            'numeric_license_number' => '123456',
            'card_uid' => 'UID-123',
            'club_id' => 5,
        ]);

        $athlete->setRelation('club', new Club([
            'id' => 5,
            'name' => 'TEST',
            'short_name' => 'TEST',
            'pzss_club_id' => '987',
        ]));

        $result = $this->service->compareQr($athlete, $this->validQr());

        $this->assertTrue($result['valid']);
        $this->assertSame([], $result['mismatches']);
    }

    public function test_it_detects_qr_mismatch(): void
    {
        $athlete = new Athlete([
            'id' => 10,
            'first_name' => 'Anna',
            'last_name' => 'Testowa',
            'license_number' => 'ABC123',
            'numeric_license_number' => '123456',
            'card_uid' => 'UID-123',
            'club_id' => 5,
        ]);

        $athlete->setRelation('club', new Club([
            'id' => 5,
            'name' => 'TEST',
            'short_name' => 'TEST',
            'pzss_club_id' => '987',
        ]));

        $qr = $this->validQr();
        $qr['surname'] = 'Inna';

        $result = $this->service->compareQr($athlete, $qr);

        $this->assertFalse($result['valid']);
        $this->assertContains('Nazwisko', $result['mismatches']);
    }

    public function test_it_accepts_valid_pzss_response(): void
    {
        Http::fake([
            '*' => Http::response([
                'StatusId' => '1',
                'StatusName' => 'Licencja ważna',
                'Comments' => '',
                'ExpirationDate' => now()->addMonths(6)->toIso8601String(),
            ], 200),
        ]);

        $result = $this->service->verifyWithPzss($this->validQr());

        $this->assertTrue($result['valid']);
        $this->assertSame('1', $result['status_id']);

        Http::assertSent(fn ($request) =>
            $request['guid'] === 'UID-123'
            && $request['shortNumber'] === '123456'
            && $request['surname'] === 'Testowa'
            && $request['firstname'] === 'Anna'
            && $request['clubid'] === '987'
        );
    }

    public function test_it_rejects_expired_license(): void
    {
        Http::fake([
            '*' => Http::response([
                'StatusId' => '1',
                'StatusName' => 'Licencja',
                'Comments' => '',
                'ExpirationDate' => now()->subDay()->toIso8601String(),
            ], 200),
        ]);

        $result = $this->service->verifyWithPzss($this->validQr());

        $this->assertFalse($result['valid']);
    }

    public function test_it_rejects_negative_status(): void
    {
        Http::fake([
            '*' => Http::response([
                'StatusId' => '0',
                'StatusName' => 'Nieważna',
                'Comments' => '',
                'ExpirationDate' => now()->addMonths(6)->toIso8601String(),
            ], 200),
        ]);

        $result = $this->service->verifyWithPzss($this->validQr());

        $this->assertFalse($result['valid']);
    }

    public function test_it_rejects_pzss_comments(): void
    {
        Http::fake([
            '*' => Http::response([
                'StatusId' => '1',
                'StatusName' => 'Licencja',
                'Comments' => 'Wymaga wyjaśnienia',
                'ExpirationDate' => now()->addMonths(6)->toIso8601String(),
            ], 200),
        ]);

        $result = $this->service->verifyWithPzss($this->validQr());

        $this->assertFalse($result['valid']);
        $this->assertSame('Wymaga wyjaśnienia', $result['error']);
    }

    public function test_it_handles_http_error(): void
    {
        Http::fake([
            '*' => Http::response('Unavailable', 503),
        ]);

        $result = $this->service->verifyWithPzss($this->validQr());

        $this->assertFalse($result['valid']);
        $this->assertStringContainsString('503', $result['error']);
    }

    public function test_it_handles_invalid_pzss_json(): void
    {
        Http::fake([
            '*' => Http::response('not-json', 200),
        ]);

        $result = $this->service->verifyWithPzss($this->validQr());

        $this->assertFalse($result['valid']);
    }

    public function test_it_handles_connection_failure(): void
    {
        Http::fake(function () {
            throw new ConnectionException('Connection timeout');
        });

        $result = $this->service->verifyWithPzss($this->validQr());

        $this->assertFalse($result['valid']);
        $this->assertNull($result['response']);
    }
}
