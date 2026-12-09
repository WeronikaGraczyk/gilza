import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    CreditCard, RefreshCw, Search, Banknote, CalendarDays,
    UserRound, AlertCircle, CheckCircle2, Wallet, Receipt
} from "lucide-react";

export default function PaymentsModule({ token }) {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [registrations, setRegistrations] = useState([]);
    const [summary, setSummary] = useState(null);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [lastUpdated, setLastUpdated] = useState(null);

    const api = useCallback(async (url) => {
        const response = await fetch(url, {
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || "Nie udało się pobrać danych.");
        }

        return data;
    }, [token]);

    const money = value =>
        `${(Number(value || 0) / 100).toFixed(2).replace(".", ",")} zł`;

    const dateTime = value => {
        if (!value) return "—";
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? "—"
            : date.toLocaleString("pl-PL");
    };

    const loadEvents = useCallback(async () => {
        try {
            const result = await api("/api/events?per_page=100");
            const list = result.data || result.events || [];
            setEvents(list);

            if (!eventId && list.length) {
                setEventId(String(list[0].id));
            }
        } catch (err) {
            setError(err.message);
        }
    }, [api, eventId]);

    const loadData = useCallback(async () => {
        if (!eventId) {
            setRegistrations([]);
            setSummary(null);
            return;
        }

        setLoading(true);
        setError("");

        try {
            const [registrationData, financeData] = await Promise.all([
                api(`/api/events/${eventId}/registrations`),
                api(`/api/events/${eventId}/financial-summary`),
            ]);

            setRegistrations(registrationData.data || []);
            setSummary(financeData);
            setLastUpdated(new Date());
        } catch (err) {
            setError(err.message);
            setRegistrations([]);
            setSummary(null);
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    useEffect(() => {
        if (eventId) loadData();
    }, [eventId, loadData]);

    const transactions = useMemo(() => {
        const result = [];

        for (const registration of registrations) {
            for (const payment of registration.payments || []) {
                result.push({
                    ...payment,
                    registration,
                });
            }
        }

        return result.sort((a, b) =>
            new Date(b.paid_at || 0) - new Date(a.paid_at || 0)
        );
    }, [registrations]);

    const filteredTransactions = useMemo(() => {
        const phrase = search.trim().toLocaleLowerCase("pl-PL");
        if (!phrase) return transactions;

        return transactions.filter(payment => {
            const registration = payment.registration;
            const name = `${registration.first_name || ""} ${registration.last_name || ""}`;
            const club = registration.club_name || "";
            const license = registration.license_number || "";
            const description = payment.description || "";

            return `${name} ${club} ${license} ${description}`
                .toLocaleLowerCase("pl-PL")
                .includes(phrase);
        });
    }, [transactions, search]);

    const totals = useMemo(() => {
        const paid = Number(summary?.payments_total_cents || 0);
        const refunded = Number(summary?.refunds_total_cents || 0);

        return {
            paid,
            refunded,
            balance: Number(summary?.balance_cents ?? paid - refunded),
        };
    }, [summary]);

    const selectedEvent = events.find(item => String(item.id) === eventId);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-white">
                            <CreditCard size={22} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-950">Płatności</h1>
                            <p className="mt-1 text-sm text-slate-500">
                                Ewidencja wpłat gotówkowych i zwrotów za starty.
                            </p>
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={loadData}
                    disabled={loading || !eventId}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                    Odśwież
                </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                    Wybierz zawody
                </label>
                <select
                    value={eventId}
                    onChange={event => setEventId(event.target.value)}
                    className="w-full max-w-2xl rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-slate-500"
                >
                    <option value="">Wybierz zawody...</option>
                    {events.map(event => (
                        <option key={event.id} value={event.id}>
                            {event.name || event.title || `Zawody #${event.id}`}
                            {event.start_date ? ` · ${event.start_date}` : ""}
                        </option>
                    ))}
                </select>

                {selectedEvent && (
                    <p className="mt-2 text-xs text-slate-500">
                        Wybrane zawody: {selectedEvent.name || selectedEvent.title || `#${selectedEvent.id}`}
                    </p>
                )}
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                </div>
            )}

            {!eventId ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                    Wybierz zawody, aby wyświetlić rozliczenia.
                </div>
            ) : (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm text-slate-500">Wpłaty gotówkowe</p>
                                <Banknote size={19} className="text-emerald-600" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-slate-950">
                                {money(totals.paid)}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                                {summary?.payments_count ?? 0} wpłat
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm text-slate-500">Zwroty</p>
                                <RefreshCw size={19} className="text-red-500" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-red-600">
                                {money(totals.refunded)}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                                {summary?.refunds_count ?? 0} zwrotów
                            </p>
                        </div>

                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm text-emerald-700">Saldo po zwrotach</p>
                                <Wallet size={19} className="text-emerald-700" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-emerald-800">
                                {money(totals.balance)}
                            </p>
                            <p className="mt-1 text-xs text-emerald-700">
                                Wpłaty pomniejszone o zwroty
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm text-slate-500">Liczba startów</p>
                                <CheckCircle2 size={19} className="text-slate-500" />
                            </div>
                            <p className="mt-2 text-2xl font-bold text-slate-950">
                                {Number(summary?.active_starts_count || 0) +
                                    Number(summary?.withdrawn_starts_count || 0)}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                                Aktywne: {summary?.active_starts_count || 0}
                                {" · "}
                                Wycofane: {summary?.withdrawn_starts_count || 0}
                            </p>
                        </div>
                    </div>

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="border-b border-slate-200 p-5">
                            <h2 className="font-semibold text-slate-900">
                                Rozliczenie według konkurencji
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Kwoty wynikają z rzeczywistych przypisań wpłat i zwrotów do startów.
                            </p>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[650px] text-sm">
                                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3 text-left">Konkurencja</th>
                                        <th className="px-5 py-3 text-right">Starty</th>
                                        <th className="px-5 py-3 text-right">Wpłaty</th>
                                        <th className="px-5 py-3 text-right">Zwroty</th>
                                        <th className="px-5 py-3 text-right">Saldo</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {(summary?.by_competition || []).length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="px-5 py-8 text-center text-slate-500">
                                                Brak danych o konkurencjach.
                                            </td>
                                        </tr>
                                    ) : (summary.by_competition || []).map(item => (
                                        <tr key={item.event_competition_id}>
                                            <td className="px-5 py-3 font-medium text-slate-800">
                                                {item.name}
                                            </td>
                                            <td className="px-5 py-3 text-right text-slate-600">
                                                {item.starts_count}
                                            </td>
                                            <td className="px-5 py-3 text-right text-emerald-700">
                                                {money(item.paid_cents)}
                                            </td>
                                            <td className="px-5 py-3 text-right text-red-600">
                                                {money(item.refunded_cents)}
                                            </td>
                                            <td className="px-5 py-3 text-right font-semibold text-slate-900">
                                                {money(item.balance_cents)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                            <div>
                                <h2 className="font-semibold text-slate-900">
                                    Historia wpłat i zwrotów
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Wszystkie zarejestrowane wpłaty dla wybranych zawodów.
                                </p>
                            </div>
                            <div className="relative w-full sm:w-80">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                    placeholder="Szukaj zawodnika, klubu, licencji..."
                                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-500"
                                />
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
                                <RefreshCw size={17} className="animate-spin" />
                                Pobieranie rozliczeń...
                            </div>
                        ) : filteredTransactions.length === 0 ? (
                            <div className="p-10 text-center">
                                <Receipt size={28} className="mx-auto text-slate-300" />
                                <p className="mt-3 text-sm font-medium text-slate-700">
                                    Brak wpłat do wyświetlenia
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    {search ? "Zmień kryteria wyszukiwania." : "Wpłaty pojawią się po zarejestrowaniu zawodników."}
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {filteredTransactions.map(payment => {
                                    const registration = payment.registration;
                                    const refunds = payment.refunds || [];
                                    const refundTotal = refunds.reduce(
                                        (sum, refund) => sum + Number(refund.amount_cents || 0), 0
                                    );

                                    return (
                                        <article key={payment.id} className="p-5">
                                            <div className="flex flex-wrap items-start justify-between gap-4">
                                                <div className="flex min-w-0 items-start gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                                                        <Banknote size={20} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-semibold text-slate-900">
                                                            {registration.first_name} {registration.last_name}
                                                        </p>
                                                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                                                            {registration.club_name && <span>{registration.club_name}</span>}
                                                            {registration.license_number && <span>Licencja: {registration.license_number}</span>}
                                                        </div>
                                                        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                                                            <CalendarDays size={13} />
                                                            {dateTime(payment.paid_at)}
                                                        </p>
                                                        {payment.description && (
                                                            <p className="mt-1 text-xs text-slate-500">
                                                                {payment.description}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="text-right">
                                                    <p className="text-lg font-bold text-emerald-700">
                                                        {money(payment.amount_cents)}
                                                    </p>
                                                    <p className="text-xs text-slate-500">Gotówka</p>
                                                    {refundTotal > 0 && (
                                                        <p className="mt-1 text-xs text-red-600">
                                                            Zwroty: {money(refundTotal)}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {refunds.length > 0 && (
                                                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                                                    {refunds.map(refund => (
                                                        <div key={refund.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-red-50 px-3 py-2">
                                                            <div>
                                                                <p className="text-sm font-medium text-red-700">
                                                                    Zwrot środków
                                                                </p>
                                                                <p className="mt-1 text-xs text-red-600">
                                                                    {dateTime(refund.refunded_at)}
                                                                </p>
                                                                {refund.description && (
                                                                    <p className="mt-1 text-xs text-slate-500">
                                                                        {refund.description}
                                                                    </p>
                                                                )}
                                                            </div>
                                                            <p className="text-sm font-semibold text-red-700">
                                                                −{money(refund.amount_cents)}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {(registration.starts || [])
                                                    .filter(start => Number(start.paid_cents || 0) > 0)
                                                    .map(start => (
                                                        <span
                                                            key={start.id}
                                                            className="rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-600"
                                                        >
                                                            {start.competition_name}: {money(start.paid_cents)}
                                                        </span>
                                                    ))}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {lastUpdated && (
                        <p className="text-right text-xs text-slate-400">
                            Ostatnia aktualizacja: {lastUpdated.toLocaleTimeString("pl-PL")}
                        </p>
                    )}
                </>
            )}
        </div>
    );
}