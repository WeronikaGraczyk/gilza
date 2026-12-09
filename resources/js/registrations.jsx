import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    Search, RefreshCw, UserPlus, CreditCard, X, AlertCircle,
    CheckCircle2, RotateCcw, ClipboardList, Wallet, ChevronDown,
    ChevronUp, History, Banknote, CheckSquare, Square, ArrowRightLeft
} from "lucide-react";

export default function RegistrationModule({ token, user }) {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [eventDetails, setEventDetails] = useState(null);
    const [registrations, setRegistrations] = useState([]);
    const [financialSummary, setFinancialSummary] = useState(null);

    const [athleteQuery, setAthleteQuery] = useState("");
    const [athletes, setAthletes] = useState([]);
    const [athlete, setAthlete] = useState(null);
    const [selected, setSelected] = useState([]);
    const [isReferee, setIsReferee] = useState(false);
    const [freeRefereeStartsRemaining, setFreeRefereeStartsRemaining] = useState(0);

    const [description, setDescription] = useState("");

    const [transferDialog, setTransferDialog] = useState(null);
    const [transferTargetEventId, setTransferTargetEventId] = useState("");
    const [transferTargetCompetitionId, setTransferTargetCompetitionId] = useState("");
    const [transferTargetCompetitions, setTransferTargetCompetitions] = useState([]);
    const [transferReason, setTransferReason] = useState("");
    const [transferSaving, setTransferSaving] = useState(false);

    const [search, setSearch] = useState("");
    const [selectedStarts, setSelectedStarts] = useState({});
    const [expandedHistory, setExpandedHistory] = useState({});

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const api = useCallback(async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
                ...(options.headers || {}),
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const validationError = data.errors
                ? Object.values(data.errors).flat()[0]
                : null;
            throw new Error(validationError || data.message || "Wystąpił błąd.");
        }

        return data;
    }, [token]);

    const money = cents =>
        `${(Number(cents || 0) / 100).toFixed(2).replace(".", ",")} zł`;

    const dateTime = value => {
        if (!value) return "—";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;
        return date.toLocaleString("pl-PL");
    };

    const paymentMethodName = method => method === "cash" ? "Gotówka" : "Metoda spoza obecnych zasad (stary zapis)";

    const loadEvents = useCallback(async () => {
        try {
            const data = await api("/api/events?active=true&per_page=100");
            const openEvents = (data.data || []).filter(
                event => event.registration_status === "open" &&
                    event.status !== "completed"
            );

            setEvents(openEvents);

            if (!eventId && openEvents.length) {
                setEventId(String(openEvents[0].id));
            }
        } catch (err) {
            setError(err.message);
        }
    }, [api, eventId]);

    const loadRegistrations = useCallback(async () => {
        if (!eventId) {
            setRegistrations([]);
            setEventDetails(null);
            setFinancialSummary(null);
            return;
        }

        setLoading(true);
        try {
            const [details, list] = await Promise.all([
                api(`/api/events/${eventId}`),
                api(`/api/events/${eventId}/registrations`),
            ]);

            setEventDetails(details);
            setRegistrations(list.data || []);
            setFreeRefereeStartsRemaining(
                Number(list.free_referee_starts_remaining ?? 0)
            );

            try {
                const finance = await api(
                    `/api/events/${eventId}/financial-summary`
                );
                setFinancialSummary(finance);
            } catch (financeError) {
                setFinancialSummary(null);
                console.error("Nie udało się pobrać podsumowania finansowego:", financeError);
            }

            setSelectedStarts({});
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    useEffect(() => {
        loadRegistrations();
    }, [loadRegistrations]);

    useEffect(() => {
        if (athleteQuery.trim().length < 2 || athlete) {
            setAthletes([]);
            return;
        }

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({
                    q: athleteQuery.trim(),
                    active: "true",
                    per_page: "20",
                });

                const data = await api(`/api/athletes?${params}`, {
                    signal: controller.signal,
                });

                setAthletes(data.data || []);
            } catch (err) {
                if (err.name !== "AbortError") setError(err.message);
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [api, athleteQuery, athlete]);

    const competitions = eventDetails?.event_competitions || [];

    const selectedCompetitions = useMemo(
        () => selected
            .map(id => competitions.find(item => item.id === id))
            .filter(Boolean),
        [selected, competitions]
    );

    const total = useMemo(() => {
        let freeRemaining = isReferee ? freeRefereeStartsRemaining : 0;

        return selectedCompetitions.reduce((sum, item) => {
            const price = Number(item.price_cents || 0);

            if (price > 0 && freeRemaining > 0) {
                freeRemaining--;
                return sum;
            }

            return sum + price;
        }, 0);
    }, [selectedCompetitions, isReferee, freeRefereeStartsRemaining]);

    function toggleCompetition(id) {
        setSelected(current =>
            current.includes(id)
                ? current.filter(item => item !== id)
                : [...current, id]
        );
    }

    async function registerAthlete(e) {
        e.preventDefault();

        if (!athlete || !selected.length) {
            setError("Wybierz zawodnika i przynajmniej jedną konkurencję.");
            return;
        }

        setSaving(true);
        setError("");
        setMessage("");

        try {
            const result = await api(`/api/events/${eventId}/registrations`, {
                method: "POST",
                body: JSON.stringify({
                    athlete_id: athlete.id,
                    event_competition_ids: selected,
                    is_referee: isReferee,

                    description: description || null,
                }),
            });

            const serverRegistration = result.data || result.registration || {};
            const actualPaid = Number(
                serverRegistration.paid_cents ??
                result.paid_cents ??
                total
            );

            setMessage(
                `Zarejestrowano ${athlete.first_name} ${athlete.last_name}. ` +
                `Przyjęta płatność: ${money(actualPaid)}.`
            );

            setAthlete(null);
            setAthleteQuery("");
            setAthletes([]);
            setSelected([]);
            setIsReferee(false);
            setDescription("");

            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    function getStartRefund(start) {
        return Math.max(
            0,
            Number(start.paid_cents || 0) -
            Number(start.refunded_cents || 0)
        );
    }

    async function withdrawStart(registration, start) {
        const refund = getStartRefund(start);

        const confirmation = window.confirm(
            `Wycofać start: ${start.competition_name}?\n` +
            `Automatyczny zwrot: ${money(refund)}.`
        );

        if (!confirmation) return;

        setError("");
        setMessage("");

        try {
            const result = await api(
                `/api/events/${eventId}/registrations/${registration.id}/starts/${start.id}/withdraw`,
                { method: "POST", body: JSON.stringify({}) }
            );

            setMessage(result.message || "Start został wycofany.");
            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        }
    }

    function toggleStartSelection(registrationId, startId) {
        setSelectedStarts(current => {
            const currentIds = current[registrationId] || [];
            const exists = currentIds.includes(startId);

            return {
                ...current,
                [registrationId]: exists
                    ? currentIds.filter(id => id !== startId)
                    : [...currentIds, startId],
            };
        });
    }

    function selectAllStarts(registration) {
        const activeIds = (registration.starts || [])
            .filter(start => start.status === "active")
            .map(start => start.id);

        setSelectedStarts(current => ({
            ...current,
            [registration.id]: activeIds,
        }));
    }

    function clearStartSelection(registrationId) {
        setSelectedStarts(current => ({
            ...current,
            [registrationId]: [],
        }));
    }

    async function withdrawSelectedStarts(registration) {
        const ids = selectedStarts[registration.id] || [];
        const starts = (registration.starts || []).filter(
            start => ids.includes(start.id) && start.status === "active"
        );

        if (!starts.length) {
            setError("Zaznacz przynajmniej jeden aktywny start.");
            return;
        }

        const estimatedRefund = starts.reduce(
            (sum, start) => sum + getStartRefund(start),
            0
        );

        const confirmation = window.confirm(
            `Wycofać ${starts.length} zaznaczonych startów zawodnika ` +
            `${registration.first_name} ${registration.last_name}?\n\n` +
            `Przewidywany zwrot: ${money(estimatedRefund)}.\n` +
            `Każdy start zostanie rozliczony osobno.`
        );

        if (!confirmation) return;

        setError("");
        setMessage("");

        try {
            const result = await api(
                `/api/events/${eventId}/registrations/${registration.id}/withdraw-starts`,
                {
                    method: "POST",
                    body: JSON.stringify({ start_ids: starts.map(start => start.id) }),
                }
            );

            setMessage(
                `${result.message || "Wycofano zaznaczone starty."} ` +
                `Zwrot: ${money(result.refund_cents)}.`
            );

            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        }
    }

    async function openTransfer(registration, start) {
        const available = events.filter(item => String(item.id) !== String(eventId));
        if (!available.length) {
            setError("Nie ma innych zawodów z otwartą rejestracją, do których można przenieść start.");
            return;
        }

        const targetId = String(available[0].id);
        setTransferDialog({ registration, start });
        setTransferTargetEventId(targetId);
        setTransferTargetCompetitionId("");
        setTransferReason("");
        setTransferTargetCompetitions([]);

        try {
            const details = await api(`/api/events/${targetId}`);
            const items = details.event_competitions || [];
            setTransferTargetCompetitions(items);
            if (items.length) setTransferTargetCompetitionId(String(items[0].id));
        } catch (err) {
            setError(err.message);
        }
    }

    async function changeTransferTargetEvent(targetId) {
        setTransferTargetEventId(targetId);
        setTransferTargetCompetitionId("");
        setTransferTargetCompetitions([]);
        if (!targetId) return;

        try {
            const details = await api(`/api/events/${targetId}`);
            const items = details.event_competitions || [];
            setTransferTargetCompetitions(items);
            if (items.length) setTransferTargetCompetitionId(String(items[0].id));
        } catch (err) {
            setError(err.message);
        }
    }

    async function submitTransfer(e) {
        e.preventDefault();
        if (!transferDialog || !transferTargetEventId || !transferTargetCompetitionId) {
            setError("Wybierz zawody docelowe i konkurencję.");
            return;
        }

        const { registration, start } = transferDialog;
        const confirmed = window.confirm(
            `Przenieść start „${start.competition_name}” zawodnika ${registration.first_name} ${registration.last_name}?\\n\\n` +
            "Start w obecnych zawodach zostanie oznaczony jako przeniesiony. Wpłata zostanie przypisana do nowego startu bez zwrotu i bez ponownego pobierania pieniędzy."
        );
        if (!confirmed) return;

        setTransferSaving(true);
        setError("");
        setMessage("");
        try {
            const result = await api(
                `/api/events/${eventId}/registrations/${registration.id}/starts/${start.id}/transfer`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        target_event_id: Number(transferTargetEventId),
                        target_event_competition_id: Number(transferTargetCompetitionId),
                        reason: transferReason || null,
                    }),
                }
            );
            setMessage(result.message || "Start został przeniesiony.");
            setTransferDialog(null);
            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        } finally {
            setTransferSaving(false);
        }
    }

    function toggleHistory(registrationId) {
        setExpandedHistory(current => ({
            ...current,
            [registrationId]: !current[registrationId],
        }));
    }

    const visibleRegistrations = registrations.filter(item => {
        const text = `${item.first_name} ${item.last_name} ${item.license_number} ${item.club_name}`;
        return text.toLowerCase().includes(search.toLowerCase());
    });

    const activeCount = registrations.filter(
        item => item.active_starts_count > 0
    ).length;

    const totalPaid = Number(
        financialSummary?.payments_total_cents ??
        registrations.reduce((sum, item) => sum + Number(item.paid_cents || 0), 0)
    );

    const totalRefunded = Number(
        financialSummary?.refunds_total_cents ??
        registrations.reduce((sum, item) => sum + Number(item.refunded_cents || 0), 0)
    );

    const balance = Number(
        financialSummary?.balance_cents ?? totalPaid - totalRefunded
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                        Rejestracja zawodników
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Zapisy, starty, płatności i wycofania.
                    </p>
                </div>

                <button
                    onClick={loadRegistrations}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                    Odśwież
                </button>
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                </div>
            )}

            {message && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {message}
                </div>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Aktywne zawody z otwartą rejestracją
                </label>

                <select
                    value={eventId}
                    onChange={e => {
                        setEventId(e.target.value);
                        setAthlete(null);
                        setSelected([]);
                        setSelectedStarts({});
                        setFinancialSummary(null);
                    }}
                    className="w-full max-w-xl rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
                >
                    <option value="">Wybierz zawody</option>
                    {events.map(event => (
                        <option key={event.id} value={event.id}>
                            {event.name} — {event.location}
                        </option>
                    ))}
                </select>

                {events.length === 0 && (
                    <p className="mt-3 text-sm text-amber-700">
                        Brak aktywnych zawodów z otwartą rejestracją.
                    </p>
                )}
            </section>

            {eventId && (
                <>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs text-slate-500">Zarejestrowani zawodnicy</p>
                            <p className="mt-1 text-2xl font-bold text-slate-950">{activeCount}</p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs text-slate-500">Wszystkie wpłaty</p>
                            <p className="mt-1 text-2xl font-bold text-slate-950">{money(totalPaid)}</p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs text-slate-500">Wykonane zwroty</p>
                            <p className="mt-1 text-2xl font-bold text-slate-950">{money(totalRefunded)}</p>
                        </div>

                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                            <p className="text-xs text-emerald-700">Saldo po zwrotach</p>
                            <p className="mt-1 text-2xl font-bold text-emerald-900">{money(balance)}</p>
                        </div>
                    </div>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center gap-2">
                            <Wallet size={19} className="text-slate-600" />
                            <h3 className="font-semibold text-slate-950">
                                Rozliczenie finansowe zawodów
                            </h3>
                        </div>

                        {financialSummary ? (
                            <>
                                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="rounded-lg bg-slate-50 p-3">
                                        <p className="text-xs text-slate-500">Liczba wpłat</p>
                                        <p className="mt-1 text-lg font-semibold">{financialSummary.payments_count ?? 0}</p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                        <p className="text-xs text-slate-500">Liczba zwrotów</p>
                                        <p className="mt-1 text-lg font-semibold">{financialSummary.refunds_count ?? 0}</p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                        <p className="text-xs text-slate-500">Aktywne starty</p>
                                        <p className="mt-1 text-lg font-semibold">{financialSummary.active_starts_count ?? 0}</p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3">
                                        <p className="text-xs text-slate-500">Wycofane starty</p>
                                        <p className="mt-1 text-lg font-semibold">{financialSummary.withdrawn_starts_count ?? 0}</p>
                                    </div>
                                </div>

                                <div className="mt-4">
                                    <h4 className="mb-2 text-sm font-semibold text-slate-800">
                                        Zestawienie zapisanych wpłat
                                    </h4>

                                    {(financialSummary.by_method || []).length ? (
                                        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                                            {financialSummary.by_method.map(item => (
                                                <div key={item.method} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                                                    <span className="text-slate-600">
                                                        {paymentMethodName(item.method)}
                                                        <span className="ml-2 text-xs text-slate-400">
                                                            ({item.count} wpłat)
                                                        </span>
                                                    </span>
                                                    <strong className="text-slate-900">{money(item.amount_cents)}</strong>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                                            Brak zarejestrowanych wpłat.
                                        </p>
                                    )}
                                </div>

                                <div className="mt-6">
                                    <h4 className="mb-3 text-sm font-semibold text-slate-800">
                                        Rozliczenie według konkurencji
                                    </h4>

                                    {(financialSummary.by_competition || []).length > 0 ? (
                                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                                            <table className="w-full min-w-[650px] text-sm">
                                                <thead className="bg-slate-50 text-left text-xs text-slate-500">
                                                    <tr>
                                                        <th className="px-4 py-3 font-medium">Konkurencja</th>
                                                        <th className="px-4 py-3 text-right font-medium">Starty</th>
                                                        <th className="px-4 py-3 text-right font-medium">Wpłaty</th>
                                                        <th className="px-4 py-3 text-right font-medium">Zwroty</th>
                                                        <th className="px-4 py-3 text-right font-medium">Saldo</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {financialSummary.by_competition.map(item => (
                                                        <tr key={item.event_competition_id}>
                                                            <td className="px-4 py-3 font-medium text-slate-800">
                                                                {item.name}
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-slate-600">
                                                                {item.starts_count}
                                                                <span className="ml-1 text-xs text-slate-400">
                                                                    ({item.active_starts_count} aktywnych)
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-slate-700">
                                                                {money(item.paid_cents)}
                                                            </td>
                                                            <td className="px-4 py-3 text-right text-red-600">
                                                                {money(item.refunded_cents)}
                                                            </td>
                                                            <td className="px-4 py-3 text-right font-semibold text-slate-900">
                                                                {money(item.balance_cents)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                                            Brak konkurencji w zestawieniu.
                                        </p>
                                    )}
                                </div>
                            </>
                        ) : (
                            <p className="mt-3 text-sm text-slate-500">
                                Nie udało się pobrać szczegółowego zestawienia finansowego. Odśwież dane lub sprawdź dostępność endpointu rozliczeń.
                            </p>
                        )}
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 p-5">
                            <h3 className="font-semibold text-slate-950">
                                <UserPlus size={17} className="mr-2 inline" />
                                Nowa rejestracja
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                                Wybierz zawodnika, konkurencje i przyjmij płatność.
                            </p>
                        </div>

                        <form onSubmit={registerAthlete} className="space-y-5 p-5">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Wyszukaj zawodnika
                                </label>

                                {athlete ? (
                                    <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                        <div>
                                            <p className="font-semibold text-slate-900">
                                                {athlete.first_name} {athlete.last_name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-600">
                                                {athlete.license_number} · {athlete.club?.name || "Brak klubu"}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAthlete(null)}
                                            className="rounded-lg p-2 text-slate-500 hover:bg-white"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="relative max-w-2xl">
                                        <Search size={17} className="absolute left-3 top-3 text-slate-400" />
                                        <input
                                            value={athleteQuery}
                                            onChange={e => setAthleteQuery(e.target.value)}
                                            placeholder="Imię, nazwisko, numer licencji lub UID karty..."
                                            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-slate-500"
                                        />

                                        {athletes.length > 0 && (
                                            <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                                                {athletes.map(item => (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setAthlete(item);
                                                            setAthleteQuery("");
                                                            setAthletes([]);
                                                        }}
                                                        className="block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50"
                                                    >
                                                        <span className="block text-sm font-semibold text-slate-900">
                                                            {item.first_name} {item.last_name}
                                                        </span>
                                                        <span className="mt-1 block text-xs text-slate-500">
                                                            {item.license_number} · {item.club?.name}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div>
                                <h4 className="mb-3 text-sm font-semibold text-slate-800">
                                    Wybierz konkurencje
                                </h4>

                                {competitions.length === 0 ? (
                                    <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                                        Te zawody nie mają przypisanych konkurencji.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                                        {competitions.map(item => (
                                            <label
                                                key={item.id}
                                                className="flex cursor-pointer items-center justify-between gap-3 p-4 hover:bg-slate-50"
                                            >
                                                <span className="flex items-center gap-3">
                                                    <input
                                                        type="checkbox"
                                                        checked={selected.includes(item.id)}
                                                        onChange={() => toggleCompetition(item.id)}
                                                        className="h-4 w-4 rounded border-slate-300"
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-slate-900">
                                                            {item.configuration_snapshot?.name ||
                                                                item.competition?.name ||
                                                                "Konkurencja"}
                                                        </span>
                                                        <span className="mt-1 block text-xs text-slate-500">
                                                            {item.series_count} serii
                                                        </span>
                                                    </span>
                                                </span>
                                                <span className="text-sm font-semibold text-slate-700">
                                                    {money(item.price_cents)}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                <label className="flex items-center gap-3">
                                    <input
                                        type="checkbox"
                                        checked={isReferee}
                                        onChange={e => setIsReferee(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300"
                                    />
                                    <span className="text-sm font-medium text-slate-800">
                                        Zawodnik jest sędzią — uwzględnij darmowe starty
                                    </span>
                                </label>

                                {isReferee && (
                                    <p className="mt-2 text-xs text-slate-500">
                                        Pozostało globalnie {freeRefereeStartsRemaining} z 5 darmowych startów sędziowskich.
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                

                                <label className="space-y-1.5">
                                    <span className="block text-sm font-medium text-slate-700">
                                        Opis płatności (opcjonalnie)
                                    </span>
                                    <input
                                        value={description}
                                        onChange={e => setDescription(e.target.value)}
                                        maxLength={1000}
                                        placeholder="Dodatkowe informacje"
                                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
                                <div>
                                    <p className="text-xs text-slate-500">Do zapłaty (szacunek)</p>
                                    <p className="text-2xl font-bold text-slate-950">
                                        {money(total)}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        {selected.length} wybranych startów. Ostateczną kwotę potwierdzi serwer.
                                    </p>
                                </div>

                                <button
                                    type="submit"
                                    disabled={saving || !athlete || !selected.length}
                                    className="flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <CreditCard size={17} />
                                    {saving ? "Zapisywanie..." : "Zarejestruj i przyjmij płatność"}
                                </button>
                            </div>
                        </form>
                    </section>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                            <div>
                                <h3 className="font-semibold text-slate-950">
                                    <ClipboardList size={17} className="mr-2 inline" />
                                    Lista rejestracji
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    Starty, wpłaty, zwroty i historia rozliczeń zawodników.
                                </p>
                            </div>

                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Szukaj zawodnika..."
                                className="w-full max-w-xs rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            />
                        </div>

                        {loading ? (
                            <p className="p-10 text-center text-sm text-slate-500">
                                Ładowanie rejestracji...
                            </p>
                        ) : visibleRegistrations.length === 0 ? (
                            <p className="p-10 text-center text-sm text-slate-500">
                                Brak zarejestrowanych zawodników.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {visibleRegistrations.map(registration => {
                                    const activeStarts = (registration.starts || []).filter(
                                        start => start.status === "active"
                                    );
                                    const chosenIds = selectedStarts[registration.id] || [];
                                    const selectedActiveStarts = activeStarts.filter(
                                        start => chosenIds.includes(start.id)
                                    );
                                    const selectedRefund = selectedActiveStarts.reduce(
                                        (sum, start) => sum + getStartRefund(start),
                                        0
                                    );
                                    const payments = registration.payments || [];

                                    return (
                                        <div key={registration.id} className="p-5">
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <p className="font-semibold text-slate-950">
                                                        {registration.first_name} {registration.last_name}
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-500">
                                                        {registration.license_number} · {registration.club_name}
                                                        {registration.is_referee ? " · Sędzia" : ""}
                                                    </p>
                                                </div>

                                                <div className="text-right text-sm">
                                                    <p className="font-semibold text-slate-900">
                                                        {money(Number(registration.paid_cents || 0) - Number(registration.refunded_cents || 0))}
                                                    </p>
                                                    <p className="text-xs text-slate-400">
                                                        Wpłaty {money(registration.paid_cents)} · Zwroty {money(registration.refunded_cents)}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => selectAllStarts(registration)}
                                                        disabled={!activeStarts.length}
                                                        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                                    >
                                                        <CheckSquare size={14} />
                                                        Zaznacz wszystkie aktywne
                                                    </button>

                                                    {chosenIds.length > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => clearStartSelection(registration.id)}
                                                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                                        >
                                                            Odznacz
                                                        </button>
                                                    )}
                                                </div>

                                                {selectedActiveStarts.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => withdrawSelectedStarts(registration)}
                                                        className="flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                                                    >
                                                        <RotateCcw size={14} />
                                                        Wycofaj {selectedActiveStarts.length} i zwróć {money(selectedRefund)}
                                                    </button>
                                                )}
                                            </div>

                                            <div className="mt-3 space-y-2">
                                                {(registration.starts || []).map(start => (
                                                    <div
                                                        key={start.id}
                                                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-3"
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            {start.status === "active" ? (
                                                                <input
                                                                    type="checkbox"
                                                                    checked={chosenIds.includes(start.id)}
                                                                    onChange={() => toggleStartSelection(registration.id, start.id)}
                                                                    className="h-4 w-4 rounded border-slate-300"
                                                                    aria-label={`Zaznacz start ${start.competition_name}`}
                                                                />
                                                            ) : (
                                                                <span className="w-4" />
                                                            )}

                                                            <div>
                                                                <p className="text-sm font-medium text-slate-800">
                                                                    {start.competition_name}
                                                                </p>
                                                                <p className="mt-1 text-xs text-slate-500">
                                                                    {start.status === "withdrawn"
                                                                        ? "Wycofany"
                                                                        : start.status === "transferred"
                                                                            ? "Przeniesiony"
                                                                            : start.is_free
                                                                                ? "Darmowy start sędziowski"
                                                                                : "Aktywny"}
                                                                    {" · "}
                                                                    Cena: {money(start.price_cents)}
                                                                    {" · "}
                                                                    Wpłacono: {money(start.paid_cents)}
                                                                    {" · "}
                                                                    Zwrot: {money(start.refunded_cents)}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {start.status === "active" && (
                                                            <div className="flex flex-wrap gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openTransfer(registration, start)}
                                                                    className="flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
                                                                >
                                                                    <ArrowRightLeft size={14} />
                                                                    Przenieś start
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => withdrawStart(registration, start)}
                                                                    className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                                                                >
                                                                    <RotateCcw size={14} />
                                                                    Wycofaj i zwróć
                                                                </button>
                                                            </div>
                                                        )}

                                                        {start.status === "withdrawn" && (
                                                            <span className="text-xs font-medium text-slate-400">
                                                                {money(start.refunded_cents)} zwrotu
                                                            </span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="mt-4 border-t border-slate-100 pt-3">
                                                <button
                                                    type="button"
                                                    onClick={() => toggleHistory(registration.id)}
                                                    className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-950"
                                                >
                                                    <History size={16} />
                                                    Historia wpłat, zwrotów i przeniesień ({payments.length} wpłat)
                                                    {expandedHistory[registration.id]
                                                        ? <ChevronUp size={16} />
                                                        : <ChevronDown size={16} />}
                                                </button>

                                                {expandedHistory[registration.id] && (
                                                    <div className="mt-3 space-y-3">
                                                        {payments.length === 0 ? (
                                                            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                                                                Brak historii wpłat.
                                                            </p>
                                                        ) : payments.map(payment => (
                                                            <div key={payment.id} className="rounded-lg border border-slate-200 p-3">
                                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                                    <div className="flex items-start gap-2">
                                                                        <Banknote size={16} className="mt-0.5 text-emerald-600" />
                                                                        <div>
                                                                            <p className="text-sm font-semibold text-slate-800">
                                                                                Wpłata: {money(payment.amount_cents)}
                                                                            </p>
                                                                            <p className="mt-1 text-xs text-slate-500">
                                                                                {paymentMethodName(payment.method)} · {dateTime(payment.paid_at)}
                                                                            </p>
                                                                            {payment.description && (
                                                                                <p className="mt-1 text-xs text-slate-500">
                                                                                    {payment.description}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {(payment.refunds || []).length > 0 && (
                                                                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                                                                        {payment.refunds.map(refund => (
                                                                            <div key={refund.id} className="flex flex-wrap items-start justify-between gap-2 pl-2">
                                                                                <div>
                                                                                    <p className="text-sm font-medium text-red-700">
                                                                                        Zwrot: {money(refund.amount_cents)}
                                                                                    </p>
                                                                                    <p className="mt-1 text-xs text-slate-500">
                                                                                        {dateTime(refund.refunded_at)}
                                                                                    </p>
                                                                                    {refund.description && (
                                                                                        <p className="mt-1 text-xs text-slate-500">
                                                                                            {refund.description}
                                                                                        </p>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                        {(registration.transfer_history || []).length > 0 && (
                                                            <div className="space-y-2 border-t border-slate-100 pt-3">
                                                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Historia przeniesień</p>
                                                                {registration.transfer_history.map(transfer => (
                                                                    <div key={transfer.id} className="rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                                                                        <p className="text-sm font-semibold text-slate-800">
                                                                            {transfer.direction === "out" ? "Przeniesiono poza te zawody" : "Przeniesiono do tych zawodów"}
                                                                        </p>
                                                                        <p className="mt-1 text-xs text-slate-600">
                                                                            {transfer.from_event || "Zawody źródłowe"}: {transfer.from_competition}
                                                                            {" → "}
                                                                            {transfer.to_event || "Zawody docelowe"}: {transfer.to_competition}
                                                                        </p>
                                                                        <p className="mt-1 text-xs text-slate-500">
                                                                            {dateTime(transfer.transferred_at)} · {transfer.transferred_by || "Użytkownik"}
                                                                        </p>
                                                                        {transfer.reason && <p className="mt-1 text-xs text-slate-500">{transfer.reason}</p>}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </>
            )}

            {transferDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <form onSubmit={submitTransfer} className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-lg font-bold text-slate-950">Przenieś start do innych zawodów</h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    {transferDialog.registration.first_name} {transferDialog.registration.last_name} · {transferDialog.start.competition_name}
                                </p>
                            </div>
                            <button type="button" onClick={() => setTransferDialog(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                                <X size={18} />
                            </button>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-slate-700">Zawody docelowe</label>
                            <select
                                value={transferTargetEventId}
                                onChange={e => changeTransferTargetEvent(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                required
                            >
                                <option value="">Wybierz zawody</option>
                                {events.filter(item => String(item.id) !== String(eventId)).map(item => (
                                    <option key={item.id} value={item.id}>{item.name} — {item.location}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-slate-700">Konkurencja docelowa</label>
                            <select
                                value={transferTargetCompetitionId}
                                onChange={e => setTransferTargetCompetitionId(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                required
                                disabled={!transferTargetCompetitions.length}
                            >
                                <option value="">Wybierz konkurencję</option>
                                {transferTargetCompetitions.map(item => (
                                    <option key={item.id} value={item.id}>
                                        {item.configuration_snapshot?.name || item.competition?.name || "Konkurencja"}
                                    </option>
                                ))}
                            </select>
                            {!transferTargetCompetitions.length && transferTargetEventId && (
                                <p className="mt-1 text-xs text-amber-700">Zawody docelowe nie mają dostępnych konkurencji.</p>
                            )}
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-slate-700">Powód przeniesienia (opcjonalnie)</label>
                            <textarea
                                value={transferReason}
                                onChange={e => setTransferReason(e.target.value)}
                                maxLength={1000}
                                rows={2}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                            />
                        </div>

                        <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                            Start w zawodach źródłowych zostanie oznaczony jako przeniesiony. Dotychczasowa wpłata zostanie przypisana do nowego startu. System nie utworzy dodatkowej wpłaty ani zwrotu. Nowa karta otrzyma nowy kod QR.
                        </div>

                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setTransferDialog(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600">
                                Anuluj
                            </button>
                            <button
                                type="submit"
                                disabled={transferSaving || !transferTargetEventId || !transferTargetCompetitionId}
                                className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                            >
                                <ArrowRightLeft size={16} />
                                {transferSaving ? "Przenoszenie..." : "Potwierdź przeniesienie"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}