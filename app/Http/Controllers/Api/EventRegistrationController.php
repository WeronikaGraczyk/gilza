<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventCompetition;
use App\Models\EventRegistration;
use App\Models\EventStart;
use App\Models\Scorecard;
use App\Models\Result;
use App\Models\PoperResult;
use Illuminate\Support\Str;
use App\Models\Athlete;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\Refund;
use App\Models\RefundAllocation;
use App\Models\EventStartTransfer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EventRegistrationController extends Controller
{
    private const FREE_REFEREE_STARTS = 5;

    public function index(Request $request, Event $event)
    {
        $query = EventRegistration::where('event_id', $event->id)
            ->with([
                'athlete.club:id,name,short_name',
                'starts.eventCompetition.competition',
                'starts.paymentAllocations.payment',
                'starts.paymentAllocations.refundAllocations.refund',
                'payments.refunds.recordedBy',
            ])
            ->orderByDesc('created_at');

        if ($request->filled('q')) {
            $search = trim($request->input('q'));

            $query->where(function ($builder) use ($search) {
                $builder->where('first_name_snapshot', 'ilike', "%{$search}%")
                    ->orWhere('last_name_snapshot', 'ilike', "%{$search}%")
                    ->orWhere('license_number_snapshot', 'ilike', "%{$search}%");
            });
        }

        $registrations = $query->get()->map(function ($registration) {
            return $this->formatRegistration($registration);
        });

        $freeUsed = EventStart::where('is_free', true)
            ->where('free_reason', 'Darmowy start sędziowski')
            ->where('status', 'active')
            ->whereHas('registration', function ($query) use ($event) {
                $query->where('event_id', $event->id);
            })
            ->count();

        return response()->json([
            'data' => $registrations,
            'free_referee_starts_remaining' => max(0, self::FREE_REFEREE_STARTS - $freeUsed),
        ]);
    }

    public function store(Request $request, Event $event)
    {
        $data = $request->validate([
            'athlete_id' => ['required', 'integer', 'exists:athletes,id'],
            'event_competition_ids' => ['required', 'array', 'min:1'],
            'event_competition_ids.*' => ['required', 'integer', 'distinct'],
            'is_referee' => ['sometimes', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $transactionResult = DB::transaction(function () use ($data, $event, $request) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (
                $lockedEvent->status === 'completed' ||
                $lockedEvent->registration_status !== 'open'
            ) {
                throw ValidationException::withMessages([
                    'event' => 'Rejestracja na te zawody jest zamknięta.',
                ]);
            }

            $athlete = Athlete::with('club')
                ->whereKey($data['athlete_id'])
                ->where('is_active', true)
                ->first();

            if (!$athlete) {
                throw ValidationException::withMessages([
                    'athlete_id' => 'Zawodnik nie istnieje lub jest nieaktywny.',
                ]);
            }
$licenseConfirmation = \App\Models\EventLicenseConfirmation::where(
    'event_id',
    $event->id
)
    ->where('athlete_id', $athlete->id)
    ->first();

if (!$licenseConfirmation || $licenseConfirmation->status !== 'valid') {
    return response()->json([
        'message' => 'Przed rejestracją należy potwierdzić ważność licencji zawodnika.',
        'license_verification_required' => true,
    ], 422);
}

$licenseSnapshot = data_get(
    $licenseConfirmation->response_data,
    'snapshot'
);

$currentSnapshot = app(\App\Services\PzssLicenseService::class)
    ->snapshot($athlete);

if (!$licenseSnapshot || (\Illuminate\Support\Arr::sortRecursive($licenseSnapshot) !== \Illuminate\Support\Arr::sortRecursive($currentSnapshot))) {
    return response()->json([
        'message' => 'Dane zawodnika lub klubu zmieniły się od czasu weryfikacji licencji. Wykonaj weryfikację ponownie.',
        'license_verification_required' => true,
    ], 422);
}

if (
    $licenseConfirmation->method === 'pzss'
    && (
        !$licenseConfirmation->expires_at
        || !$licenseConfirmation->expires_at->isFuture()
    )
) {
    return response()->json([
        'message' => 'Licencja PZSS utraciła ważność. Wykonaj ponowną weryfikację.',
        'license_verification_required' => true,
    ], 422);
}
            $ids = $data['event_competition_ids'];

            $competitions = EventCompetition::with('competition')
                ->where('event_id', $event->id)
                ->whereIn('id', $ids)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($competitions->count() !== count($ids)) {
                throw ValidationException::withMessages([
                    'event_competition_ids' => 'Jedna z wybranych konkurencji nie należy do tych zawodów.',
                ]);
            }

            $registration = EventRegistration::where('event_id', $event->id)
                ->where('athlete_id', $athlete->id)
                ->lockForUpdate()
                ->first();

            $isNewRegistration = !$registration;

            if ($registration) {
                $alreadyUsed = EventStart::where('event_registration_id', $registration->id)
                    ->whereIn('event_competition_id', $ids)
                    ->pluck('event_competition_id')
                    ->map(fn ($id) => (int) $id)
                    ->all();

                if (count($alreadyUsed) > 0) {
                    throw ValidationException::withMessages([
                        'event_competition_ids' => 'Zawodnik ma już zapisaną jedną lub więcej wybranych konkurencji. Nie można dodać ich ponownie.',
                    ]);
                }

                // Nie zmieniamy historycznego snapshotu zawodnika.
                // Można jedynie nadać status sędziego, nie odbierając go.
                if (
                    !((bool) $registration->is_referee) &&
                    (bool) ($data['is_referee'] ?? false)
                ) {
                    $registration->update(['is_referee' => true]);
                    $registration->refresh();
                }
            } else {
                $registration = EventRegistration::create([
                    'event_id' => $event->id,
                    'athlete_id' => $athlete->id,
                    'first_name_snapshot' => $athlete->first_name,
                    'last_name_snapshot' => $athlete->last_name,
                    'license_number_snapshot' => $athlete->license_number,
                    'numeric_license_number_snapshot' => $athlete->numeric_license_number,
                    'club_name_snapshot' => $athlete->club->name,
                    'club_short_name_snapshot' => $athlete->club->short_name,
                    'club_id_snapshot' => $athlete->club_id,
                    'is_referee' => (bool) ($data['is_referee'] ?? false),
                    'status' => 'registered',
                    'registered_by' => $request->user()->id,
                ]);
            }

            $isReferee = (bool) $registration->is_referee;
            $freeRemaining = 0;

            if ($isReferee) {
                DB::statement('SELECT pg_advisory_xact_lock(728194205)');

                $freeUsed = EventStart::where('event_starts.is_free', true)
                    ->where('event_starts.free_reason', 'Darmowy start sędziowski')
                    ->where('event_starts.status', 'active')
                    ->join(
                        'event_registrations',
                        'event_registrations.id',
                        '=',
                        'event_starts.event_registration_id'
                    )
                    ->where('event_registrations.event_id', $event->id)
                    ->count();

                $freeRemaining = max(0, self::FREE_REFEREE_STARTS - $freeUsed);
            }

            $createdStarts = [];
            $createdStartIds = [];
            $totalDue = 0;

            // Zachowujemy kolejność konkurencji wybraną przez operatora.
            foreach ($ids as $id) {
                $competition = $competitions->get($id);
                $price = (int) $competition->price_cents;

                $isFree = $isReferee && $freeRemaining > 0 && $price > 0;

                if ($isFree) {
                    $freeRemaining--;
                }

                $start = EventStart::create([
                    'event_registration_id' => $registration->id,
                    'event_competition_id' => $competition->id,
                    'price_cents' => $isFree ? 0 : $price,
                    'is_free' => $isFree,
                    'free_reason' => $isFree
                        ? 'Darmowy start sędziowski'
                        : null,
                    'status' => 'active',
                ]);

                Scorecard::create([
                    'event_start_id' => $start->id,
                    'code' => (string) Str::uuid(),
                    'is_printed' => false,
                ]);

                $competitionType = $competition->configuration_snapshot['type']
                    ?? $competition->competition?->type;

                if ($competitionType === 'poper') {
                    PoperResult::create([
                        'event_start_id' => $start->id,
                    ]);
                } else {
                    Result::create([
                        'event_start_id' => $start->id,
                    ]);
                }

                $createdStarts[] = [
                    'start' => $start,
                    'price' => $isFree ? 0 : $price,
                ];

                $createdStartIds[] = $start->id;
                $totalDue += $isFree ? 0 : $price;
            }

            if ($totalDue > 0) {
                $payment = Payment::create([
                    'event_registration_id' => $registration->id,
                    'amount_cents' => $totalDue,
                    'method' => 'cash',
                    'paid_at' => now(),
                    'recorded_by' => $request->user()->id,
                    'description' => $data['description'] ?? null,
                ]);

                foreach ($createdStarts as $item) {
                    if ($item['price'] <= 0) {
                        continue;
                    }

                    PaymentAllocation::create([
                        'payment_id' => $payment->id,
                        'event_start_id' => $item['start']->id,
                        'amount_cents' => $item['price'],
                    ]);
                }
            }

            return [
                'registration_id' => $registration->id,
                'created_start_ids' => $createdStartIds,
                'created_paid_cents' => $totalDue,
                'is_new_registration' => $isNewRegistration,
            ];
        });

        if ($transactionResult instanceof \Illuminate\Http\JsonResponse) {
            return $transactionResult;
        }
        $registration = EventRegistration::with([
            'athlete.club',
            'starts.eventCompetition.competition',
            'starts.paymentAllocations',
            'payments.refunds.recordedBy',
        ])->findOrFail($transactionResult['registration_id']);

        return response()->json([
            'message' => $transactionResult['is_new_registration']
                ? 'Zawodnik został zarejestrowany.'
                : 'Dodano kolejne starty zawodnika.',
            'data' => $this->formatRegistration($registration),
            'created_start_ids' => $transactionResult['created_start_ids'],
            'created_paid_cents' => $transactionResult['created_paid_cents'],
        ], $transactionResult['is_new_registration'] ? 201 : 200);
    }

    public function withdrawStart(
        Request $request,
        Event $event,
        EventRegistration $registration,
        EventStart $start
    ) {
        $result = DB::transaction(function () use (
            $request,
            $event,
            $registration,
            $start
        ) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedRegistration = EventRegistration::whereKey($registration->id)
                ->where('event_id', $event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (
                $lockedEvent->status === 'completed' &&
                $request->user()->role !== 'admin'
            ) {
                abort(403, 'Tylko administrator może wycofać start po zakończeniu zawodów.');
            }

            $lockedStart = EventStart::whereKey($start->id)
                ->where('event_registration_id', $lockedRegistration->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedStart->status !== 'active') {
                throw ValidationException::withMessages([
                    'start' => 'Ten start został już wycofany.',
                ]);
            }

            $allocations = PaymentAllocation::where('event_start_id', $lockedStart->id)
                ->with('refundAllocations')
                ->lockForUpdate()
                ->get();

            $refundTotal = 0;

            foreach ($allocations as $allocation) {
                $alreadyRefunded = (int) $allocation->refundAllocations
                    ->sum('amount_cents');

                $remaining = (int) $allocation->amount_cents - $alreadyRefunded;

                if ($remaining <= 0) {
                    continue;
                }

                $refund = Refund::create([
                    'payment_id' => $allocation->payment_id,
                    'amount_cents' => $remaining,
                    'refunded_at' => now(),
                    'recorded_by' => $request->user()->id,
                    'description' => 'Automatyczny zwrot za wycofany start.',
                ]);

                RefundAllocation::create([
                    'refund_id' => $refund->id,
                    'payment_allocation_id' => $allocation->id,
                    'amount_cents' => $remaining,
                ]);

                $refundTotal += $remaining;
            }

            $lockedStart->update([
                'status' => 'withdrawn',
                'withdrawn_at' => now(),
            ]);

            $activeStarts = EventStart::where(
                'event_registration_id',
                $lockedRegistration->id
            )->where('status', 'active')->count();

            if ($activeStarts === 0) {
                $lockedRegistration->update(['status' => 'withdrawn']);
            } else {
                $lockedRegistration->update(['status' => 'partially_withdrawn']);
            }

            return [
                'refund_cents' => $refundTotal,
                'registration_id' => $lockedRegistration->id,
            ];
        });

        return response()->json([
            'message' => $result['refund_cents'] > 0
                ? 'Start wycofano. Zwrot został zapisany.'
                : 'Start wycofano. Nie było wpłaty wymagającej zwrotu.',
            'refund_cents' => $result['refund_cents'],
            'data' => $this->getRegistration(
                $event,
                $result['registration_id']
            ),
        ]);
    }

    /**
     * Przenosi pojedynczy start do innych zawodów bez tworzenia nowej wpłaty
     * i bez zwracania pieniędzy. Alokacje istniejącej wpłaty podążają za startem.
     */
    public function transferStart(
        Request $request,
        Event $event,
        EventRegistration $registration,
        EventStart $start
    ) {
        $data = $request->validate([
            'target_event_id' => ['required', 'integer', 'exists:events,id'],
            'target_event_competition_id' => ['required', 'integer', 'exists:event_competitions,id'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        if ((int) $data['target_event_id'] === (int) $event->id) {
            throw ValidationException::withMessages([
                'target_event_id' => 'Wybierz inne zawody niż aktualnie wyświetlane.',
            ]);
        }

        $transfer = DB::transaction(function () use ($request, $event, $registration, $start, $data) {
            DB::statement('SELECT pg_advisory_xact_lock(728194205)');

            $eventIds = collect([$event->id, (int) $data['target_event_id']])->sort()->values();
            $lockedEvents = Event::whereIn('id', $eventIds)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $sourceEvent = $lockedEvents->get($event->id);
            $targetEvent = $lockedEvents->get((int) $data['target_event_id']);

            if (!$sourceEvent || !$targetEvent) {
                throw ValidationException::withMessages(['target_event_id' => 'Nie znaleziono zawodów.']);
            }
            if ($targetEvent->status === 'completed' || $targetEvent->registration_status !== 'open') {
                throw ValidationException::withMessages([
                    'target_event_id' => 'Rejestracja na zawody docelowe jest zamknięta.',
                ]);
            }

            $sourceRegistration = EventRegistration::whereKey($registration->id)
                ->where('event_id', $sourceEvent->id)
                ->lockForUpdate()->firstOrFail();

            $sourceStart = EventStart::whereKey($start->id)
                ->where('event_registration_id', $sourceRegistration->id)
                ->lockForUpdate()->firstOrFail();

            if ($sourceStart->status !== 'active') {
                throw ValidationException::withMessages([
                    'start' => 'Można przenieść wyłącznie aktywny start. Start wycofany lub już przeniesiony nie może być przeniesiony ponownie.',
                ]);
            }

            $targetCompetition = EventCompetition::with('competition')
                ->whereKey($data['target_event_competition_id'])
                ->where('event_id', $targetEvent->id)
                ->lockForUpdate()->first();

            if (!$targetCompetition) {
                throw ValidationException::withMessages([
                    'target_event_competition_id' => 'Wybrana konkurencja nie należy do zawodów docelowych.',
                ]);
            }

            $standardResult = Result::where('event_start_id', $sourceStart->id)->first();
            if ($standardResult) {
                $hasSeries = method_exists($standardResult, 'series') && $standardResult->series()->exists();
                if ($standardResult->entered_at || $standardResult->points !== null ||
                    $standardResult->x10 !== null || $hasSeries) {
                    throw ValidationException::withMessages([
                        'start' => 'Nie można przenieść startu, dla którego zapisano już wynik.',
                    ]);
                }
            }

            $poperResult = PoperResult::where('event_start_id', $sourceStart->id)->first();
            if ($poperResult) {
                $attributes = $poperResult->getAttributes();
                $hasRecordedValue = !empty($poperResult->entered_at)
                    || ($poperResult->raw_time_ms ?? null) !== null
                    || ($poperResult->final_time_ms ?? null) !== null
                    || !empty($poperResult->notes)
                    || !empty($poperResult->semi_auto)
                    || (!empty($poperResult->semi_auto) && (int) ($poperResult->semi_auto_penalty_ms ?? 0) > 0);

                foreach ($attributes as $key => $value) {
                    if (preg_match('/(miss|procedure|no_shoot|bonus)/i', $key) && (int) $value !== 0) {
                        $hasRecordedValue = true;
                    }
                }
                if ($hasRecordedValue) {
                    throw ValidationException::withMessages([
                        'start' => 'Nie można przenieść startu POPER, dla którego zapisano już wynik lub kary.',
                    ]);
                }
            }

            $allocations = PaymentAllocation::where('event_start_id', $sourceStart->id)
                ->with('refundAllocations')->lockForUpdate()->get();

            foreach ($allocations as $allocation) {
                if ($allocation->refundAllocations->isNotEmpty()) {
                    throw ValidationException::withMessages([
                        'start' => 'Nie można przenieść startu, którego wpłata ma już zapisany zwrot.',
                    ]);
                }
            }

            if ($sourceStart->is_free &&
                $sourceStart->free_reason === 'Darmowy start sędziowski') {
                $freeUsed = EventStart::where('is_free', true)
                    ->where('free_reason', 'Darmowy start sędziowski')
                    ->where('status', 'active')
                    ->whereHas('registration', fn ($q) => $q->where('event_id', $targetEvent->id))
                    ->count();

                if ($freeUsed >= self::FREE_REFEREE_STARTS) {
                    throw ValidationException::withMessages([
                        'target_event_id' => 'W zawodach docelowych wykorzystano już limit 5 darmowych startów sędziowskich.',
                    ]);
                }
            }

            $targetRegistration = EventRegistration::where('event_id', $targetEvent->id)
                ->where('athlete_id', $sourceRegistration->athlete_id)
                ->lockForUpdate()->first();

            if (!$targetRegistration) {
                $targetRegistration = EventRegistration::create([
                    'event_id' => $targetEvent->id,
                    'athlete_id' => $sourceRegistration->athlete_id,
                    'first_name_snapshot' => $sourceRegistration->first_name_snapshot,
                    'last_name_snapshot' => $sourceRegistration->last_name_snapshot,
                    'license_number_snapshot' => $sourceRegistration->license_number_snapshot,
                    'numeric_license_number_snapshot' => $sourceRegistration->numeric_license_number_snapshot,
                    'club_name_snapshot' => $sourceRegistration->club_name_snapshot,
                    'club_short_name_snapshot' => $sourceRegistration->club_short_name_snapshot,
                    'club_id_snapshot' => $sourceRegistration->club_id_snapshot,
                    'is_referee' => $sourceRegistration->is_referee,
                    'status' => 'registered',
                    'registered_by' => $request->user()->id,
                ]);
            } else {
                $targetRegistration->update([
                    'status' => 'registered',
                    'is_referee' => $targetRegistration->is_referee || $sourceRegistration->is_referee,
                ]);
            }

            $duplicate = EventStart::where('event_registration_id', $targetRegistration->id)
                ->where('event_competition_id', $targetCompetition->id)->exists();

            if ($duplicate) {
                throw ValidationException::withMessages([
                    'target_event_competition_id' => 'Zawodnik ma już zapis na tę konkurencję w zawodach docelowych.',
                ]);
            }

            $oldScorecard = Scorecard::where('event_start_id', $sourceStart->id)->first();
            $oldScorecardCode = $oldScorecard?->code;

            $newStart = EventStart::create([
                'event_registration_id' => $targetRegistration->id,
                'event_competition_id' => $targetCompetition->id,
                'price_cents' => $sourceStart->price_cents,
                'is_free' => $sourceStart->is_free,
                'free_reason' => $sourceStart->free_reason,
                'status' => 'active',
                'withdrawn_at' => null,
            ]);

            $newScorecard = Scorecard::create([
                'event_start_id' => $newStart->id,
                'code' => (string) Str::uuid(),
                'is_printed' => false,
            ]);

            $targetType = $targetCompetition->configuration_snapshot['type']
                ?? $targetCompetition->competition?->type;

            if ($targetType === 'poper') {
                PoperResult::create(['event_start_id' => $newStart->id]);
            } else {
                Result::create(['event_start_id' => $newStart->id]);
            }

            foreach ($allocations as $allocation) {
                $allocation->update(['event_start_id' => $newStart->id]);
            }

            $sourceStart->update(['status' => 'transferred', 'withdrawn_at' => null]);

            $sourceActiveCount = EventStart::where('event_registration_id', $sourceRegistration->id)
                ->where('status', 'active')->count();
            $sourceRegistration->update([
                'status' => $sourceActiveCount === 0 ? 'transferred' : 'registered',
            ]);

            $audit = EventStartTransfer::create([
                'old_start_id' => $sourceStart->id,
                'new_start_id' => $newStart->id,
                'from_registration_id' => $sourceRegistration->id,
                'to_registration_id' => $targetRegistration->id,
                'from_event_competition_id' => $sourceStart->event_competition_id,
                'to_event_competition_id' => $targetCompetition->id,
                'from_scorecard_code' => $oldScorecardCode,
                'to_scorecard_code' => $newScorecard->code,
                'transferred_by' => $request->user()->id,
                'transferred_at' => now(),
                'reason' => $data['reason'] ?? null,
            ]);

            return $audit;
        });

        return response()->json([
            'message' => 'Start został przeniesiony. Pierwotna wpłata została przypisana do nowego startu; nie utworzono dodatkowej wpłaty ani zwrotu.',
            'transfer_id' => $transfer->id,
            'data' => $this->getRegistration($event, $registration->id),
        ]);
    }

    private function getRegistration(Event $event, int $id): array
    {
        $registration = EventRegistration::where('event_id', $event->id)
            ->whereKey($id)
            ->with([
                'athlete.club',
                'starts.eventCompetition.competition',
                'starts.paymentAllocations.payment',
                'starts.paymentAllocations.refundAllocations.refund',
                'payments.refunds.recordedBy',
            ])
            ->firstOrFail();

        return $this->formatRegistration($registration);
    }

    private function formatRegistration(EventRegistration $registration): array
    {
        $paid = 0;
        $refunded = 0;
        $paymentGroups = [];

        foreach ($registration->starts as $start) {
            foreach ($start->paymentAllocations as $allocation) {
                $amount = (int) $allocation->amount_cents;
                $refundsForAllocation = $allocation->refundAllocations ?? collect();
                $allocationRefunded = (int) $refundsForAllocation->sum('amount_cents');
                $paid += $amount;
                $refunded += $allocationRefunded;

                $payment = $allocation->payment;
                if (!$payment) {
                    continue;
                }

                if (!isset($paymentGroups[$payment->id])) {
                    $paymentGroups[$payment->id] = [
                        'id' => $payment->id,
                        'amount_cents' => 0,
                        'method' => $payment->method,
                        'paid_at' => $payment->paid_at,
                        'description' => $payment->description,
                        'refunds' => [],
                    ];
                }

                $paymentGroups[$payment->id]['amount_cents'] += $amount;

                foreach ($refundsForAllocation as $refundAllocation) {
                    $refund = $refundAllocation->refund;
                    if (!$refund) {
                        continue;
                    }
                    $refundId = $refund->id;
                    if (!isset($paymentGroups[$payment->id]['refunds'][$refundId])) {
                        $paymentGroups[$payment->id]['refunds'][$refundId] = [
                            'id' => $refund->id,
                            'amount_cents' => 0,
                            'refunded_at' => $refund->refunded_at,
                            'description' => $refund->description,
                        ];
                    }
                    $paymentGroups[$payment->id]['refunds'][$refundId]['amount_cents'] +=
                        (int) $refundAllocation->amount_cents;
                }
            }
        }

        $activeStarts = $registration->starts->where('status', 'active');

        $transfers = EventStartTransfer::with([
            'fromEventCompetition.competition',
            'toEventCompetition.competition',
            'fromEventCompetition.event',
            'toEventCompetition.event',
            'transferredBy',
        ])->where(function ($query) use ($registration) {
            $query->where('from_registration_id', $registration->id)
                ->orWhere('to_registration_id', $registration->id);
        })->orderByDesc('transferred_at')->get()->map(function ($transfer) use ($registration) {
            $isOutgoing = (int) $transfer->from_registration_id === (int) $registration->id;
            $fromCompetition = $transfer->fromEventCompetition;
            $toCompetition = $transfer->toEventCompetition;

            return [
                'id' => $transfer->id,
                'direction' => $isOutgoing ? 'out' : 'in',
                'from_event' => $fromCompetition?->event?->name,
                'to_event' => $toCompetition?->event?->name,
                'from_competition' => $fromCompetition?->configuration_snapshot['name']
                    ?? $fromCompetition?->competition?->name ?? 'Konkurencja',
                'to_competition' => $toCompetition?->configuration_snapshot['name']
                    ?? $toCompetition?->competition?->name ?? 'Konkurencja',
                'transferred_at' => $transfer->transferred_at,
                'transferred_by' => $transfer->transferredBy?->name,
                'reason' => $transfer->reason,
                'from_scorecard_code' => $transfer->from_scorecard_code,
                'to_scorecard_code' => $transfer->to_scorecard_code,
            ];
        })->values();

        return [
            'id' => $registration->id,
            'athlete_id' => $registration->athlete_id,
            'first_name' => $registration->first_name_snapshot,
            'last_name' => $registration->last_name_snapshot,
            'license_number' => $registration->license_number_snapshot,
            'club_name' => $registration->club_name_snapshot,
            'is_referee' => $registration->is_referee,
            'status' => $registration->status,
            'starts' => $registration->starts->map(function ($start) {
                return [
                    'id' => $start->id,
                    'event_competition_id' => $start->event_competition_id,
                    'status' => $start->status,
                    'is_free' => $start->is_free,
                    'price_cents' => $start->price_cents,
                    'competition_name' =>
                        $start->eventCompetition?->configuration_snapshot['name']
                        ?? $start->eventCompetition?->competition?->name ?? 'Konkurencja',
                    'paid_cents' => (int) $start->paymentAllocations->sum('amount_cents'),
                    'refunded_cents' => (int) $start->paymentAllocations->sum(
                        fn ($allocation) => ($allocation->refundAllocations ?? collect())->sum('amount_cents')
                    ),
                ];
            })->values(),
            'payments' => collect($paymentGroups)->map(function ($payment) {
                $payment['refunds'] = collect($payment['refunds'])->values();
                return $payment;
            })->values(),
            'transfer_history' => $transfers,
            'paid_cents' => $paid,
            'refunded_cents' => $refunded,
            'active_starts_count' => $activeStarts->count(),
        ];
    }

    /**
     * Zbiorcze wycofanie kilku startów zawodnika.
     * Każdy start otrzymuje osobny, kontrolowany zwrot.
     */
    public function withdrawStarts(
        Request $request,
        Event $event,
        EventRegistration $registration
    ) {
        $data = $request->validate([
            'start_ids' => ['required', 'array', 'min:1'],
            'start_ids.*' => ['required', 'integer', 'distinct', 'exists:event_starts,id'],
        ]);

        $result = DB::transaction(function () use (
            $request,
            $event,
            $registration,
            $data
        ) {
            $lockedEvent = Event::whereKey($event->id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedRegistration = EventRegistration::whereKey($registration->id)
                ->where('event_id', $event->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (
                $lockedEvent->status === 'completed' &&
                $request->user()->role !== 'admin'
            ) {
                abort(403, 'Tylko administrator może wycofać starty po zakończeniu zawodów.');
            }

            $starts = EventStart::where('event_registration_id', $lockedRegistration->id)
                ->whereIn('id', $data['start_ids'])
                ->lockForUpdate()
                ->get();

            if ($starts->count() !== count($data['start_ids'])) {
                throw ValidationException::withMessages([
                    'start_ids' => 'Co najmniej jeden wybrany start nie należy do tej rejestracji.',
                ]);
            }

            if ($starts->contains(fn ($start) => $start->status !== 'active')) {
                throw ValidationException::withMessages([
                    'start_ids' => 'Co najmniej jeden z wybranych startów jest już wycofany.',
                ]);
            }

            $refundTotal = 0;
            $withdrawnCount = 0;

            foreach ($starts as $start) {
                $allocations = PaymentAllocation::where('event_start_id', $start->id)
                    ->with('refundAllocations')
                    ->lockForUpdate()
                    ->get();

                foreach ($allocations as $allocation) {
                    $alreadyRefunded = (int) $allocation->refundAllocations
                        ->sum('amount_cents');

                    $remaining = (int) $allocation->amount_cents - $alreadyRefunded;

                    if ($remaining <= 0) {
                        continue;
                    }

                    $refund = Refund::create([
                        'payment_id' => $allocation->payment_id,
                        'amount_cents' => $remaining,
                        'refunded_at' => now(),
                        'recorded_by' => $request->user()->id,
                        'description' => 'Automatyczny zwrot za zbiorcze wycofanie startu.',
                    ]);

                    RefundAllocation::create([
                        'refund_id' => $refund->id,
                        'payment_allocation_id' => $allocation->id,
                        'amount_cents' => $remaining,
                    ]);

                    $refundTotal += $remaining;
                }

                $start->update([
                    'status' => 'withdrawn',
                    'withdrawn_at' => now(),
                ]);

                $withdrawnCount++;
            }

            $activeStarts = EventStart::where(
                'event_registration_id',
                $lockedRegistration->id
            )->where('status', 'active')->count();

            $lockedRegistration->update([
                'status' => $activeStarts === 0
                    ? 'withdrawn'
                    : 'partially_withdrawn',
            ]);

            return [
                'refund_cents' => $refundTotal,
                'withdrawn_count' => $withdrawnCount,
                'registration_id' => $lockedRegistration->id,
            ];
        });

        return response()->json([
            'message' => 'Wycofano ' . $result['withdrawn_count'] . ' startów.' .
                ($result['refund_cents'] > 0
                    ? ' Zwroty zostały zapisane.'
                    : ' Nie było wpłat wymagających zwrotu.'),
            'refund_cents' => $result['refund_cents'],
            'withdrawn_count' => $result['withdrawn_count'],
            'data' => $this->getRegistration(
                $event,
                $result['registration_id']
            ),
        ]);
    }

    /**
     * Podsumowanie finansowe liczone według aktualnego przypisania alokacji do startów.
     * Dzięki temu transfer startu przenosi również jego rozliczenie między zawodami.
     */
    public function financialSummary(Event $event)
    {
        $allocationBase = DB::table('payment_allocations')
            ->join('event_starts', 'event_starts.id', '=', 'payment_allocations.event_start_id')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id);

        $paidTotal = (int) (clone $allocationBase)->sum('payment_allocations.amount_cents');

        $refundBase = DB::table('refund_allocations')
            ->join('payment_allocations', 'payment_allocations.id', '=', 'refund_allocations.payment_allocation_id')
            ->join('event_starts', 'event_starts.id', '=', 'payment_allocations.event_start_id')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id);

        $refundedTotal = (int) (clone $refundBase)->sum('refund_allocations.amount_cents');
        $paymentsCount = (int) (clone $allocationBase)->distinct()->count('payment_allocations.payment_id');
        $refundsCount = (int) (clone $refundBase)->distinct()->count('refund_allocations.refund_id');

        $activeStarts = EventStart::whereHas('registration', function ($query) use ($event) {
            $query->where('event_id', $event->id);
        })->where('status', 'active')->count();

        $withdrawnStarts = EventStart::whereHas('registration', function ($query) use ($event) {
            $query->where('event_id', $event->id);
        })->where('status', 'withdrawn')->count();

        $transferredStarts = EventStart::whereHas('registration', function ($query) use ($event) {
            $query->where('event_id', $event->id);
        })->where('status', 'transferred')->count();

        $paidByCompetition = DB::table('payment_allocations')
            ->join('event_starts', 'event_starts.id', '=', 'payment_allocations.event_start_id')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->select('event_competitions.id as event_competition_id')
            ->selectRaw('SUM(payment_allocations.amount_cents) as paid_cents')
            ->groupBy('event_competitions.id')
            ->get()->keyBy('event_competition_id');

        $refundedByCompetition = DB::table('refund_allocations')
            ->join('payment_allocations', 'payment_allocations.id', '=', 'refund_allocations.payment_allocation_id')
            ->join('event_starts', 'event_starts.id', '=', 'payment_allocations.event_start_id')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->select('event_competitions.id as event_competition_id')
            ->selectRaw('SUM(refund_allocations.amount_cents) as refunded_cents')
            ->groupBy('event_competitions.id')
            ->get()->keyBy('event_competition_id');

        $startsByCompetition = DB::table('event_starts')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->select('event_competitions.id as event_competition_id')
            ->selectRaw('COUNT(*) as starts_count')
            ->selectRaw("SUM(CASE WHEN event_starts.status = 'active' THEN 1 ELSE 0 END) as active_starts_count")
            ->selectRaw("SUM(CASE WHEN event_starts.status = 'withdrawn' THEN 1 ELSE 0 END) as withdrawn_starts_count")
            ->selectRaw("SUM(CASE WHEN event_starts.status = 'transferred' THEN 1 ELSE 0 END) as transferred_starts_count")
            ->groupBy('event_competitions.id')
            ->get()->keyBy('event_competition_id');

        $byCompetition = EventCompetition::with('competition')
            ->where('event_id', $event->id)
            ->get()
            ->map(function ($competition) use ($paidByCompetition, $refundedByCompetition, $startsByCompetition) {
                $paid = (int) ($paidByCompetition->get($competition->id)->paid_cents ?? 0);
                $refunded = (int) ($refundedByCompetition->get($competition->id)->refunded_cents ?? 0);
                $starts = $startsByCompetition->get($competition->id);

                return [
                    'event_competition_id' => $competition->id,
                    'name' => $competition->configuration_snapshot['name']
                        ?? $competition->competition?->name ?? 'Konkurencja',
                    'paid_cents' => $paid,
                    'refunded_cents' => $refunded,
                    'balance_cents' => $paid - $refunded,
                    'starts_count' => (int) ($starts->starts_count ?? 0),
                    'active_starts_count' => (int) ($starts->active_starts_count ?? 0),
                    'withdrawn_starts_count' => (int) ($starts->withdrawn_starts_count ?? 0),
                    'transferred_starts_count' => (int) ($starts->transferred_starts_count ?? 0),
                ];
            })->sortBy('name')->values();

        $byMethod = DB::table('payment_allocations')
            ->join('payments', 'payments.id', '=', 'payment_allocations.payment_id')
            ->join('event_starts', 'event_starts.id', '=', 'payment_allocations.event_start_id')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->groupBy('payments.method')
            ->select('payments.method')
            ->selectRaw('COUNT(DISTINCT payments.id) as count')
            ->selectRaw('SUM(payment_allocations.amount_cents) as amount_cents')
            ->get();

        return response()->json([
            'event_id' => $event->id,
            'payments_total_cents' => $paidTotal,
            'refunds_total_cents' => $refundedTotal,
            'balance_cents' => $paidTotal - $refundedTotal,
            'payments_count' => $paymentsCount,
            'refunds_count' => $refundsCount,
            'active_starts_count' => $activeStarts,
            'withdrawn_starts_count' => $withdrawnStarts,
            'transferred_starts_count' => $transferredStarts,
            'by_method' => $byMethod,
            'by_competition' => $byCompetition,
        ]);
    }
}



