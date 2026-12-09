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
                'starts.paymentAllocations.refundAllocations',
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

        $registration = DB::transaction(function () use ($data, $event, $request) {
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

            if (EventRegistration::where('event_id', $event->id)
                ->where('athlete_id', $athlete->id)
                ->exists()) {
                throw ValidationException::withMessages([
                    'athlete_id' => 'Ten zawodnik jest już zarejestrowany na te zawody.',
                ]);
            }

            $ids = $data['event_competition_ids'];

            $competitions = EventCompetition::with('competition')->where('event_id', $event->id)
                ->whereIn('id', $ids)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($competitions->count() !== count($ids)) {
                throw ValidationException::withMessages([
                    'event_competition_ids' => 'Jedna z wybranych konkurencji nie należy do tych zawodów.',
                ]);
            }

            $isReferee = (bool) ($data['is_referee'] ?? false);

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
                'is_referee' => $isReferee,
                'status' => 'registered',
                'registered_by' => $request->user()->id,
            ]);

            $freeRemaining = 0;

            if ($isReferee) {
                DB::statement('SELECT pg_advisory_xact_lock(728194205)');

                $freeUsed = EventStart::where('event_starts.is_free', true)
                    ->where('event_starts.free_reason', 'Darmowy start sędziowski')
                    ->join('event_registrations', 'event_registrations.id', '=', 'event_starts.event_registration_id')
                    ->where('event_registrations.event_id', $event->id)
                    ->count();

                $freeRemaining = max(0, self::FREE_REFEREE_STARTS - $freeUsed);
            }
            $createdStarts = [];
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

                $scorecard = Scorecard::create([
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

            return $registration;
        });

        $registration->load([
            'athlete.club',
            'starts.eventCompetition.competition',
            'starts.paymentAllocations',
            'payments.refunds.recordedBy',
        ]);

        return response()->json([
            'message' => 'Zawodnik został zarejestrowany.',
            'data' => $this->formatRegistration($registration),
        ], 201);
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

    private function getRegistration(Event $event, int $id): array
    {
        $registration = EventRegistration::where('event_id', $event->id)
            ->whereKey($id)
            ->with([
                'athlete.club',
                'starts.eventCompetition.competition',
                'starts.paymentAllocations.refundAllocations',
                'payments.refunds.recordedBy',
            ])
            ->firstOrFail();

        return $this->formatRegistration($registration);
    }

    private function formatRegistration(EventRegistration $registration): array
    {
        $paid = 0;
        $refunded = 0;

        foreach ($registration->starts as $start) {
            foreach ($start->paymentAllocations as $allocation) {
                $paid += (int) $allocation->amount_cents;

                $refunded += (int) $allocation->refundAllocations
                    ->sum('amount_cents');
            }
        }

        $activeStarts = $registration->starts
            ->where('status', 'active');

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
                    'status' => $start->status,
                    'is_free' => $start->is_free,
                    'price_cents' => $start->price_cents,
                    'competition_name' =>
                        $start->eventCompetition?->configuration_snapshot['name']
                        ?? $start->eventCompetition?->competition?->name
                        ?? 'Konkurencja',
                    'paid_cents' => (int) $start->paymentAllocations
                        ->sum('amount_cents'),
                    'refunded_cents' => (int) $start->paymentAllocations
                        ->sum(fn ($allocation) =>
                            $allocation->refundAllocations->sum('amount_cents')
                        ),
                ];
            })->values(),
            'payments' => $registration->payments->map(function ($payment) {
                return [
                    'id' => $payment->id,
                    'amount_cents' => (int) $payment->amount_cents,
                    'method' => $payment->method,
                    'paid_at' => $payment->paid_at,
                    'description' => $payment->description,
                    'refunds' => $payment->refunds->map(function ($refund) {
                        return [
                            'id' => $refund->id,
                            'amount_cents' => (int) $refund->amount_cents,
                            'refunded_at' => $refund->refunded_at,
                            'description' => $refund->description,
                        ];
                    })->values(),
                ];
            })->values(),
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
     * Podsumowanie finansowe całych zawodów.
     */
    public function financialSummary(Event $event)
    {
        $payments = Payment::whereHas('registration', function ($query) use ($event) {
            $query->where('event_id', $event->id);
        })->get();

        $refunds = Refund::whereIn(
            'payment_id',
            $payments->pluck('id')
        )->get();

        $paidTotal = (int) $payments->sum('amount_cents');
        $refundedTotal = (int) $refunds->sum('amount_cents');

        $activeStarts = EventStart::whereHas('registration', function ($query) use ($event) {
            $query->where('event_id', $event->id);
        })->where('status', 'active')->count();

        $withdrawnStarts = EventStart::whereHas('registration', function ($query) use ($event) {
            $query->where('event_id', $event->id);
        })->where('status', 'withdrawn')->count();

        // Zestawienie finansowe według konkurencji.
        // Wpłaty i zwroty pochodzą z rzeczywistych alokacji do startów.
        $paidByCompetition = DB::table('payment_allocations')
            ->join('event_starts', 'event_starts.id', '=', 'payment_allocations.event_start_id')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->select('event_competitions.id as event_competition_id')
            ->selectRaw('SUM(payment_allocations.amount_cents) as paid_cents')
            ->groupBy('event_competitions.id')
            ->get()
            ->keyBy('event_competition_id');

        $refundedByCompetition = DB::table('refund_allocations')
            ->join('payment_allocations', 'payment_allocations.id', '=', 'refund_allocations.payment_allocation_id')
            ->join('event_starts', 'event_starts.id', '=', 'payment_allocations.event_start_id')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->select('event_competitions.id as event_competition_id')
            ->selectRaw('SUM(refund_allocations.amount_cents) as refunded_cents')
            ->groupBy('event_competitions.id')
            ->get()
            ->keyBy('event_competition_id');

        $startsByCompetition = DB::table('event_starts')
            ->join('event_competitions', 'event_competitions.id', '=', 'event_starts.event_competition_id')
            ->where('event_competitions.event_id', $event->id)
            ->select('event_competitions.id as event_competition_id')
            ->selectRaw('COUNT(*) as starts_count')
            ->selectRaw("SUM(CASE WHEN event_starts.status = 'active' THEN 1 ELSE 0 END) as active_starts_count")
            ->selectRaw("SUM(CASE WHEN event_starts.status = 'withdrawn' THEN 1 ELSE 0 END) as withdrawn_starts_count")
            ->groupBy('event_competitions.id')
            ->get()
            ->keyBy('event_competition_id');

        $byCompetition = EventCompetition::with('competition')
            ->where('event_id', $event->id)
            ->get()
            ->map(function ($competition) use (
                $paidByCompetition,
                $refundedByCompetition,
                $startsByCompetition
            ) {
                $paid = (int) ($paidByCompetition->get($competition->id)->paid_cents ?? 0);
                $refunded = (int) ($refundedByCompetition->get($competition->id)->refunded_cents ?? 0);
                $starts = $startsByCompetition->get($competition->id);

                return [
                    'event_competition_id' => $competition->id,
                    'name' => $competition->configuration_snapshot['name']
                        ?? $competition->competition?->name
                        ?? 'Konkurencja',
                    'paid_cents' => $paid,
                    'refunded_cents' => $refunded,
                    'balance_cents' => $paid - $refunded,
                    'starts_count' => (int) ($starts->starts_count ?? 0),
                    'active_starts_count' => (int) ($starts->active_starts_count ?? 0),
                    'withdrawn_starts_count' => (int) ($starts->withdrawn_starts_count ?? 0),
                ];
            })
            ->sortBy('name')
            ->values();
        $byMethod = $payments->groupBy('method')->map(function ($items, $method) {
            return [
                'method' => $method,
                'count' => $items->count(),
                'amount_cents' => (int) $items->sum('amount_cents'),
            ];
        })->values();

        return response()->json([
            'event_id' => $event->id,
            'payments_total_cents' => $paidTotal,
            'refunds_total_cents' => $refundedTotal,
            'balance_cents' => $paidTotal - $refundedTotal,
            'payments_count' => $payments->count(),
            'refunds_count' => $refunds->count(),
            'active_starts_count' => $activeStarts,
            'withdrawn_starts_count' => $withdrawnStarts,
            'by_method' => $byMethod,
            'by_competition' => $byCompetition,
        ]);
    }
}
