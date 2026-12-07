<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Athlete;
use App\Models\Club;
use App\Models\ClubFeePrice;
use App\Models\ClubFeeType;
use App\Models\ClubMembership;
use App\Models\ClubMembershipPayment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ClubMembershipFeeController extends Controller
{
    private function gilzaClub(): Club
    {
        return Club::whereRaw('LOWER(name) = ?', ['gilza pleszew'])->firstOrFail();
    }

    public function index(Request $request)
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:150'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
        ]);

        $year = (int) ($validated['year'] ?? now()->year);
        $club = $this->gilzaClub();

        $athletes = Athlete::where('club_id', $club->id)
            ->where('is_active', true)
            ->get();

        foreach ($athletes as $athlete) {
            ClubMembership::firstOrCreate(
                [
                    'club_id' => $club->id,
                    'athlete_id' => $athlete->id,
                ],
                [
                    'joined_at' => null,
                    'is_active' => true,
                ]
            );
        }

        $types = ClubFeeType::with([
            'prices' => fn ($query) => $query->where('year', $year),
        ])
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        $memberships = ClubMembership::with([
            'athlete',
            'payments.recordedBy',
        ])
            ->where('club_id', $club->id)
            ->where('is_active', true)
            ->whereHas('athlete', function ($builder) use ($club, $validated) {
                $builder->where('club_id', $club->id)
                    ->where('is_active', true);

                if (!empty($validated['q'])) {
                    $search = trim($validated['q']);

                    $builder->where(function ($q) use ($search) {
                        $q->where('first_name', 'ilike', "%{$search}%")
                            ->orWhere('last_name', 'ilike', "%{$search}%")
                            ->orWhere('license_number', 'ilike', "%{$search}%");
                    });
                }
            })
            ->orderBy('id')
            ->get()
            ->map(function ($membership) use ($year, $types) {
                $payments = $membership->payments
                    ->sortByDesc('paid_at')
                    ->values();

                $feeSummaries = $types->map(function ($type) use ($payments, $year) {
                    $paid = (int) $payments
                        ->where('club_fee_type_id', $type->id)
                        ->where('fee_year', $year)
                        ->sum('amount_cents');

                    $price = $type->prices->first();
                    $required = $price ? (int) $price->amount_cents : null;
                    $remaining = $required === null
                        ? null
                        : max(0, $required - $paid);

                    $status = 'no_price';

                    if ($required !== null) {
                        if ($paid >= $required) {
                            $status = 'paid';
                        } elseif ($paid > 0) {
                            $status = 'partial';
                        } else {
                            $status = 'unpaid';
                        }
                    }

                    return [
                        'fee_type_id' => $type->id,
                        'name' => $type->name,
                        'required_cents' => $required,
                        'paid_cents' => $paid,
                        'remaining_cents' => $remaining,
                        'status' => $status,
                    ];
                })->values();

                $yearPayments = $payments->where('fee_year', $year);

                return [
                    'id' => $membership->id,
                    'athlete' => [
                        'id' => $membership->athlete->id,
                        'first_name' => $membership->athlete->first_name,
                        'last_name' => $membership->athlete->last_name,
                        'license_number' => $membership->athlete->license_number,
                    ],
                    'joined_at' => $membership->joined_at?->format('Y-m-d'),
                    'fee_summaries' => $feeSummaries,
                    'total_paid_cents' => (int) $yearPayments->sum('amount_cents'),
                    'payments' => $payments->map(function ($payment) {
                        return [
                            'id' => $payment->id,
                            'amount_cents' => (int) $payment->amount_cents,
                            'paid_at' => $payment->paid_at?->format('Y-m-d'),
                            'description' => $payment->description,
                            'fee_type_id' => $payment->club_fee_type_id,
                            'fee_type_name' => $payment->fee_type_name
                                ?? $payment->feeType?->name
                                ?? $payment->fee_type,
                            'fee_year' => (int) $payment->fee_year,
                            'recorded_by' => $payment->recordedBy?->name,
                        ];
                    })->values(),
                ];
            });

        return response()->json([
            'club' => [
                'id' => $club->id,
                'name' => $club->name,
            ],
            'year' => $year,
            'fee_types' => $types->map(function ($type) use ($year) {
                $price = $type->prices->first();

                return [
                    'id' => $type->id,
                    'name' => $type->name,
                    'is_active' => $type->is_active,
                    'price_cents' => $price ? (int) $price->amount_cents : null,
                    'year' => $year,
                ];
            })->values(),
            'members' => $memberships,
            'summary' => [
                'members_count' => $memberships->count(),
                'payments_count' => $memberships->sum(
                    fn ($membership) => collect($membership['payments'])
                        ->where('fee_year', $year)->count()
                ),
                'total_paid_cents' => (int) $memberships->sum('total_paid_cents'),
            ],
        ]);
    }

    public function storeType(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:club_fee_types,name'],
        ]);

        $type = ClubFeeType::create([
            'name' => trim($data['name']),
            'is_active' => true,
            'sort_order' => (int) ClubFeeType::max('sort_order') + 10,
        ]);

        return response()->json([
            'message' => 'Dodano nowy rodzaj opłaty.',
            'fee_type' => $type,
        ], 201);
    }

    public function updateType(Request $request, ClubFeeType $feeType)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120', 'unique:club_fee_types,name,' . $feeType->id],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $feeType->update($data);

        return response()->json([
            'message' => 'Zapisano rodzaj opłaty.',
            'fee_type' => $feeType->fresh(),
        ]);
    }

    public function storePrice(Request $request, ClubFeeType $feeType, int $year)
    {
        $data = $request->validate([
            'amount_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
        ]);

        $price = ClubFeePrice::updateOrCreate(
            [
                'club_fee_type_id' => $feeType->id,
                'year' => $year,
            ],
            [
                'amount_cents' => $data['amount_cents'],
            ]
        );

        return response()->json([
            'message' => 'Zapisano cenę opłaty na wybrany rok.',
            'price' => $price,
        ]);
    }

    public function storePayment(Request $request, ClubMembership $membership)
    {
        $data = $request->validate([
            'amount_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
            'paid_at' => ['required', 'date'],
            'fee_type_id' => ['required', 'integer', 'exists:club_fee_types,id'],
            'fee_year' => ['required', 'integer', 'min:2000', 'max:2100'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $club = $this->gilzaClub();

        if (
            (int) $membership->club_id !== (int) $club->id ||
            !$membership->is_active
        ) {
            abort(404, 'Nie znaleziono aktywnego członkostwa w klubie Gilza Pleszew.');
        }

        $payment = DB::transaction(function () use ($membership, $club, $data, $request) {
            $lockedMembership = ClubMembership::whereKey($membership->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (
                (int) $lockedMembership->club_id !== (int) $club->id ||
                !$lockedMembership->is_active
            ) {
                abort(404, 'Członkostwo jest nieaktywne.');
            }

            Athlete::whereKey($lockedMembership->athlete_id)
                ->where('club_id', $club->id)
                ->where('is_active', true)
                ->firstOrFail();

            $type = ClubFeeType::whereKey($data['fee_type_id'])
                ->where('is_active', true)
                ->firstOrFail();

            $price = ClubFeePrice::where('club_fee_type_id', $type->id)
                ->where('year', $data['fee_year'])
                ->lockForUpdate()
                ->first();

            if (!$price) {
                throw ValidationException::withMessages([
                    'fee_type_id' => 'Nie ustawiono ceny tej opłaty na wybrany rok. Najpierw uzupełnij cennik.',
                ]);
            }

            $alreadyPaid = (int) ClubMembershipPayment::where(
                'club_membership_id',
                $lockedMembership->id
            )
                ->where('club_fee_type_id', $type->id)
                ->where('fee_year', $data['fee_year'])
                ->sum('amount_cents');

            $remaining = max(0, (int) $price->amount_cents - $alreadyPaid);

            if ((int) $data['amount_cents'] > $remaining) {
                throw ValidationException::withMessages([
                    'amount_cents' => 'Wpłata jest większa niż pozostała należność. Pozostało do zapłaty: '
                        . number_format($remaining / 100, 2, ',', ' ') . ' zł.',
                ]);
            }

            return ClubMembershipPayment::create([
                'club_membership_id' => $lockedMembership->id,
                'amount_cents' => $data['amount_cents'],
                'paid_at' => $data['paid_at'],
                'fee_type' => 'type_' . $type->id,
                'fee_type_name' => $type->name,
                'club_fee_type_id' => $type->id,
                'fee_year' => $data['fee_year'],
                'description' => $data['description'] ?? null,
                'recorded_by' => $request->user()->id,
            ]);
        });

        return response()->json([
            'message' => 'Wpłata została zapisana.',
            'payment' => [
                'id' => $payment->id,
                'amount_cents' => (int) $payment->amount_cents,
                'paid_at' => $payment->paid_at?->format('Y-m-d'),
                'fee_type_id' => $payment->club_fee_type_id,
                'fee_type_name' => $payment->fee_type_name,
                'fee_year' => (int) $payment->fee_year,
                'description' => $payment->description,
            ],
        ], 201);
    }
}