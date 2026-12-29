<?php

namespace Tests\Unit;

use App\Models\Athlete;
use App\Models\Club;
use App\Services\PzssLicenseService;
use Tests\TestCase;

class PzssLicenseServiceComparisonTest extends TestCase
{
    private const QR = '["Weronika","GRACZYK","L-106490","106490","656cbce8-6d50-4927-8c68-8bd5e64321f2","GILZA Pleszew","142"]';

    private function athlete(): Athlete
    {
        $club = new Club([
            'name' => 'Gilza Pleszew',
            'short_name' => 'GILZA',
            'pzss_club_id' => '142',
        ]);

        $club->setAttribute('id', 7);

        $athlete = new Athlete([
            'first_name' => 'Weronika',
            'last_name' => 'GRACZYK',
            'license_number' => 'L-106490',
            'numeric_license_number' => '106490',
            'card_uid' => '656cbce8-6d50-4927-8c68-8bd5e64321f2',
            'club_id' => 7,
        ]);

        $athlete->setAttribute('id', 67);
        $athlete->setRelation('club', $club);

        return $athlete;
    }

    public function test_qr_accepts_full_club_name_and_matching_pzss_id(): void
    {
        $service = new PzssLicenseService();
        $qr = $service->parseQr(self::QR);

        $result = $service->compareQr($this->athlete(), $qr);

        $this->assertTrue($result['valid'], implode('; ', $result['mismatches']));
        $this->assertSame([], $result['mismatches']);
    }

    public function test_qr_rejects_wrong_pzss_club_id(): void
    {
        $service = new PzssLicenseService();
        $qr = $service->parseQr(self::QR);
        $qr['club_id'] = '999';

        $result = $service->compareQr($this->athlete(), $qr);

        $this->assertFalse($result['valid']);
        $this->assertContains('ID klubu PZSS', $result['mismatches']);
    }

    public function test_qr_rejects_wrong_club_name(): void
    {
        $service = new PzssLicenseService();
        $qr = $service->parseQr(self::QR);
        $qr['club_short_name'] = 'INNY KLUB';

        $result = $service->compareQr($this->athlete(), $qr);

        $this->assertFalse($result['valid']);
        $this->assertContains('Nazwa klubu', $result['mismatches']);
    }

    public function test_qr_compares_club_name_without_case_sensitivity(): void
    {
        $service = new PzssLicenseService();
        $qr = $service->parseQr(self::QR);
        $qr['club_short_name'] = 'GILZA PLESZEW';

        $result = $service->compareQr($this->athlete(), $qr);

        $this->assertTrue($result['valid']);
    }

    public function test_qr_rejects_missing_pzss_club_id_in_gilza(): void
    {
        $service = new PzssLicenseService();
        $qr = $service->parseQr(self::QR);

        $athlete = $this->athlete();
        $athlete->club->pzss_club_id = null;

        $result = $service->compareQr($athlete, $qr);

        $this->assertFalse($result['valid']);
        $this->assertContains(
            'Brak ID klubu PZSS w GILZA',
            $result['mismatches']
        );
    }
}