import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    Search, RefreshCw, UserPlus, CreditCard, X, AlertCircle,
    CheckCircle2, RotateCcw, Users, ClipboardList
} from "lucide-react";

export default function RegistrationModule({ token, user }) {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [eventDetails, setEventDetails] = useState(null);
    const [registrations, setRegistrations] = useState([]);
    const [athleteQuery, setAthleteQuery] = useState("");
    const [athletes, setAthletes] = useState([]);
    const [athlete, setAthlete] = useState(null);
    const [selected, setSelected] = useState([]);
    const [isReferee, setIsReferee] = useState(false);
    const [freeRefereeStartsRemaining, setFreeRefereeStartsRemaining] = useState(0);
    const [paymentMethod, setPaymentMethod] = useState("cash");
    const [description, setDescription] = useState("");
    const [search, setSearch] = useState("");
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
            setFreeRefereeStartsRemaining(Number(list.free_referee_starts_remaining ?? 0));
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
            await api(`/api/events/${eventId}/registrations`, {
                method: "POST",
                body: JSON.stringify({
                    athlete_id: athlete.id,
                    event_competition_ids: selected,
                    is_referee: isReferee,
                    payment_method: total > 0 ? paymentMethod : null,
                    description: description || null,
                }),
            });

            setMessage(
                `Zarejestrowano ${athlete.first_name} ${athlete.last_name}. ` +
                `Płatność: ${(total / 100).toFixed(2).replace(".", ",")} zł.`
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

    async function withdrawStart(registration, start) {
        const refund = Number(start.paid_cents || 0) -
            Number(start.refunded_cents || 0);

        const confirmation = window.confirm(
            `Wycofać start: ${start.competition_name}?\n` +
            `Automatyczny zwrot: ${(refund / 100).toFixed(2)} zł.`
        );

        if (!confirmation) return;

        setError("");
        setMessage("");

        try {
            const result = await api(
                `/api/events/${eventId}/registrations/${registration.id}/starts/${start.id}/withdraw`,
                { method: "POST", body: JSON.stringify({}) }
            );

            setMessage(result.message);
            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        }
    }

    const visibleRegistrations = registrations.filter(item => {
        const text = `${item.first_name} ${item.last_name} ${item.license_number} ${item.club_name}`;
        return text.toLowerCase().includes(search.toLowerCase());
    });

    const activeCount = registrations.filter(
        item => item.active_starts_count > 0
    ).length;

    const totalPaid = registrations.reduce(
        (sum, item) => sum + Number(item.paid_cents || 0), 0
    );

    const totalRefunded = registrations.reduce(
        (sum, item) => sum + Number(item.refunded_cents || 0), 0
    );

    const money = cents =>
        `${(Number(cents || 0) / 100).toFixed(2).replace(".", ",")} zł`;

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
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                    <RefreshCw size={16} />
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
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs text-slate-500">Zarejestrowani</p>
                            <p className="mt-1 text-2xl font-bold text-slate-950">{activeCount}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs text-slate-500">Zarejestrowane wpłaty</p>
                            <p className="mt-1 text-2xl font-bold text-slate-950">{money(totalPaid)}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs text-slate-500">Zwroty</p>
                            <p className="mt-1 text-2xl font-bold text-slate-950">{money(totalRefunded)}</p>
                        </div>
                    </div>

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
        {`Pozostało globalnie ${freeRefereeStartsRemaining} z 5 darmowych startów sędziowskich.`}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <label className="space-y-1.5">
                                    <span className="block text-sm font-medium text-slate-700">
                                        Metoda płatności
                                    </span>
                                    <select
                                        value={paymentMethod}
                                        onChange={e => setPaymentMethod(e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                                    >
                                        <option value="cash">Gotówka</option>
                                        <option value="card">Karta</option>
                                        <option value="bank_transfer">Przelew</option>
                                        <option value="other">Inna</option>
                                    </select>
                                </label>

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
                                    <p className="text-xs text-slate-500">Do zapłaty</p>
                                    <p className="text-2xl font-bold text-slate-950">
                                        {money(total)}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        {selected.length} wybranych startów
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
                                    Starty, wpłaty i wycofania zawodników.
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
                                {visibleRegistrations.map(registration => (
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
                                                    {money(registration.paid_cents - registration.refunded_cents)}
                                                </p>
                                                <p className="text-xs text-slate-400">
                                                    Wpłaty {money(registration.paid_cents)} · Zwroty {money(registration.refunded_cents)}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-4 space-y-2">
                                            {registration.starts.map(start => (
                                                <div
                                                    key={start.id}
                                                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-3"
                                                >
                                                    <div>
                                                        <p className="text-sm font-medium text-slate-800">
                                                            {start.competition_name}
                                                        </p>
                                                        <p className="mt-1 text-xs text-slate-500">
                                                            {start.status === "withdrawn"
                                                                ? "Wycofany"
                                                                : start.is_free
                                                                    ? "Darmowy start sędziowski"
                                                                    : "Aktywny"}
                                                            {" · "}
                                                            {money(start.price_cents)}
                                                        </p>
                                                    </div>

                                                    {start.status === "active" && (
                                                        <button
                                                            onClick={() => withdrawStart(registration, start)}
                                                            className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                                                        >
                                                            <RotateCcw size={14} />
                                                            Wycofaj i zwróć
                                                        </button>
                                                    )}

                                                    {start.status === "withdrawn" && (
                                                        <span className="text-xs font-medium text-slate-400">
                                                            {money(start.refunded_cents)} zwrotu
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </>
            )}
        </div>
    );
}