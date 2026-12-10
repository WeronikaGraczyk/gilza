<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Club;
use App\Models\Athlete;
use App\Models\ClubMembership;
use App\Models\ClubFeeType;
use App\Models\ClubFeePrice;
use App\Models\ClubMembershipPayment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class ClubMembershipFeesWorkflowTest extends TestCase
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithLaravel;
    }

    private User $admin;
    private Club $gilza;
    private Club $otherClub;
    private Athlete $athlete;
    private ClubMembership $membership;
    private ClubFeeType $membershipFee;
    private ClubFeeType $licenseFee;

    protected function refreshDatabase(): void
    {
        if (config('database.default') !== 'pgsql') {
            throw new RuntimeException('Testy wymagają PostgreSQL.');
        }

        $database = DB::connection()->getDatabaseName();

        if ($database !== 'gilza_test') {
            throw new RuntimeException(
                'STOP: testy mogą działać wyłącznie na gilza_test. Aktualna baza: ' . $database
            );
        }

        $this->refreshDatabaseWithLaravel();
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Administrator testowy',
            'email' => 'admin-fees-' . Str::random(8) . '@example.test',
            'password' => 'test-password-123',
            'role' => 'admin',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        Sanctum::actingAs($this->admin);

        $this->gilza = $this->makeClub('Gilza Pleszew');
        $this->otherClub = $this->makeClub('Inny klub');

        $this->athlete = Athlete::create([
            'club_id' => $this->gilza->id,
            'first_name' => 'Anna',
            'last_name' => 'Testowa',
            'license_number' => 'F' . Str::upper(Str::random(12)),
            'numeric_license_number' => null,
            'card_uid' => null,
            'is_active' => true,
        ]);

        $this->membership = ClubMembership::create([
            'club_id' => $this->gilza->id,
            'athlete_id' => $this->athlete->id,
            'joined_at' => now()->toDateString(),
            'is_active' => true,
        ]);

        $this->membershipFee = ClubFeeType::where('name', 'Składka członkowska')->firstOrFail();
        $this->licenseFee = ClubFeeType::where('name', 'Licencja zawodnicza')->firstOrFail();

        ClubFeePrice::firstOrCreate(
            [
                'club_fee_type_id' => $this->membershipFee->id,
                'year' => 2026,
            ],
            ['amount_cents' => 50000]
        );

        ClubFeePrice::firstOrCreate(
            [
                'club_fee_type_id' => $this->licenseFee->id,
                'year' => 2026,
            ],
            ['amount_cents' => 5000]
        );
    }

    private function makeClub(string $name): Club
    {
        return Club::create([
            'name' => $name,
            'short_name' => 'TEST',
            'city' => 'Pleszew',
            'is_active' => true,
        ]);
    }

    private function paymentData(
        int $feeTypeId,
        int $amount,
        int $year = 2026
    ): array {
        return [
            'amount_cents' => $amount,
            'paid_at' => '2026-03-15',
            'fee_type_id' => $feeTypeId,
            'fee_year' => $year,
            'description' => 'Wpłata testowa',
        ];
    }

    public function test_admin_can_view_club_fee_panel(): void
    {
        $response = $this->getJson('/api/admin/club-membership-fees?year=2026');

        $response->assertOk()
            ->assertJsonPath('club.name', 'Gilza Pleszew')
            ->assertJsonPath('year', 2026)
            ->assertJsonPath('summary.members_count', 1);

        $response->assertJsonFragment([
            'first_name' => 'Anna',
            'last_name' => 'Testowa',
        ]);
    }

    public function test_fee_panel_does_not_show_members_of_other_clubs(): void
    {
        $otherAthlete = Athlete::create([
            'club_id' => $this->otherClub->id,
            'first_name' => 'Jan',
            'last_name' => 'Obcy',
            'license_number' => 'O' . Str::upper(Str::random(12)),
            'numeric_license_number' => null,
            'card_uid' => null,
            'is_active' => true,
        ]);

        ClubMembership::create([
            'club_id' => $this->otherClub->id,
            'athlete_id' => $otherAthlete->id,
            'joined_at' => now()->toDateString(),
            'is_active' => true,
        ]);

        $response = $this->getJson('/api/admin/club-membership-fees?year=2026');

        $response->assertOk()
            ->assertJsonFragment(['first_name' => 'Anna'])
            ->assertJsonMissing(['first_name' => 'Jan']);
    }

    public function test_operator_cannot_access_club_fee_panel(): void
    {
        $operator = User::create([
            'name' => 'Operator',
            'email' => 'operator-fees-' . Str::random(8) . '@example.test',
            'password' => 'test-password-123',
            'role' => 'operator',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        Sanctum::actingAs($operator);

        $this->getJson('/api/admin/club-membership-fees?year=2026')
            ->assertForbidden();
    }

    public function test_admin_can_record_membership_fee_payment(): void
    {
        $response = $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 50000)
        );

        $response->assertSuccessful();

        $this->assertDatabaseHas('club_membership_payments', [
            'club_membership_id' => $this->membership->id,
            'club_fee_type_id' => $this->membershipFee->id,
            'amount_cents' => 50000,
            'fee_year' => 2026,
            'recorded_by' => $this->admin->id,
        ]);
    }

    public function test_membership_fee_and_license_are_separate_payments(): void
    {
        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 50000)
        )->assertSuccessful();

        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->licenseFee->id, 5000)
        )->assertSuccessful();

        $this->assertDatabaseHas('club_membership_payments', [
            'club_membership_id' => $this->membership->id,
            'club_fee_type_id' => $this->membershipFee->id,
            'amount_cents' => 50000,
        ]);

        $this->assertDatabaseHas('club_membership_payments', [
            'club_membership_id' => $this->membership->id,
            'club_fee_type_id' => $this->licenseFee->id,
            'amount_cents' => 5000,
        ]);

        $this->assertSame(
            55000,
            (int) ClubMembershipPayment::where(
                'club_membership_id',
                $this->membership->id
            )->sum('amount_cents')
        );
    }

    public function test_partial_payments_are_summed_and_remaining_amount_is_correct(): void
    {
        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 20000)
        )->assertSuccessful();

        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 15000)
        )->assertSuccessful();

        $response = $this->getJson('/api/admin/club-membership-fees?year=2026');

        $response->assertOk()
            ->assertJsonFragment([
                'name' => 'Składka członkowska',
                'required_cents' => 50000,
                'paid_cents' => 35000,
                'remaining_cents' => 15000,
                'status' => 'partial',
            ]);
    }

    public function test_payment_cannot_exceed_remaining_fee(): void
    {
        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 40000)
        )->assertSuccessful();

        $response = $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 15000)
        );

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('amount_cents');

        $this->assertSame(
            40000,
            (int) ClubMembershipPayment::where(
                'club_membership_id',
                $this->membership->id
            )->sum('amount_cents')
        );
    }

    public function test_payment_for_inactive_membership_is_rejected(): void
    {
        $this->membership->update(['is_active' => false]);

        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 50000)
        )->assertNotFound();

        $this->assertDatabaseCount('club_membership_payments', 0);
    }

    public function test_payment_for_another_club_membership_is_rejected(): void
    {
        $otherAthlete = Athlete::create([
            'club_id' => $this->otherClub->id,
            'first_name' => 'Jan',
            'last_name' => 'Obcy',
            'license_number' => 'X' . Str::upper(Str::random(12)),
            'numeric_license_number' => null,
            'card_uid' => null,
            'is_active' => true,
        ]);

        $otherMembership = ClubMembership::create([
            'club_id' => $this->otherClub->id,
            'athlete_id' => $otherAthlete->id,
            'joined_at' => now()->toDateString(),
            'is_active' => true,
        ]);

        $this->postJson(
            '/api/admin/club-membership-fees/' . $otherMembership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 50000)
        )->assertNotFound();

        $this->assertDatabaseCount('club_membership_payments', 0);
    }

    public function test_payment_requires_existing_price_for_selected_year(): void
    {
        $response = $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->membershipFee->id, 50000, 2027)
        );

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('fee_type_id');

        $this->assertDatabaseCount('club_membership_payments', 0);
    }

    public function test_inactive_fee_type_cannot_receive_payment(): void
    {
        $this->licenseFee->update(['is_active' => false]);

        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            $this->paymentData($this->licenseFee->id, 5000)
        )->assertNotFound();

        $this->assertDatabaseCount('club_membership_payments', 0);
    }

    public function test_invalid_zero_or_negative_payment_is_rejected(): void
    {
        foreach ([0, -100] as $amount) {
            $this->postJson(
                '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
                $this->paymentData($this->membershipFee->id, $amount)
            )->assertUnprocessable()
                ->assertJsonValidationErrors('amount_cents');
        }

        $this->assertDatabaseCount('club_membership_payments', 0);
    }

    public function test_payment_is_recorded_with_date_description_and_user(): void
    {
        $this->postJson(
            '/api/admin/club-membership-fees/' . $this->membership->id . '/payments',
            [
                ...$this->paymentData($this->licenseFee->id, 2500),
                'paid_at' => '2026-05-20',
                'description' => 'Częściowa opłata licencyjna',
            ]
        )->assertSuccessful();

        $this->assertDatabaseHas('club_membership_payments', [
            'club_membership_id' => $this->membership->id,
            'club_fee_type_id' => $this->licenseFee->id,
            'amount_cents' => 2500,
            'paid_at' => '2026-05-20',
            'description' => 'Częściowa opłata licencyjna',
            'recorded_by' => $this->admin->id,
        ]);
    }
}

