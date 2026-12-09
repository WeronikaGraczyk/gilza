import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
    Activity,
    RefreshCw,
    Trophy,
    Clock,
    Target,
    AlertCircle,
    ExternalLink,
    Radio,
    Users,
    Timer,
} from "lucide-react";

function formatTime(ms) {
    if (ms === null || ms === undefined) return "—";
    return `${(Number(ms) / 1000).toFixed(3)} s`;
}

function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("pl-PL");
}

function LiveModule() {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [competitions, setCompetitions] = useState([]);
    const [competitionId, setCompetitionId] = useState("");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [updatedAt, setUpdatedAt] = useState(null);

    const selectedCompetition = useMemo(
        () => competitions.find(item => String(item.id) === String(competitionId)),
        [competitions, competitionId]
    );

    const loadEvents = useCallback(async () => {
        try {
            const response = await fetch("/api/live/events", {
                headers: { Accept: "application/json" },
            });

            if (!response.ok) throw new Error("Nie udało się pobrać zawodów.");

            const data = await response.json();
            const list = data.data || [];

            setEvents(list);

            if (list.length && !eventId) {
                setEventId(String(list[0].id));
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [eventId]);

    const loadResults = useCallback(async (silent = false) => {
        if (!eventId) {
            setCompetitions([]);
            return;
        }

        if (!silent) setRefreshing(true);

        try {
            const response = await fetch(`/api/live/events/${eventId}`, {
                headers: { Accept: "application/json" },
                cache: "no-store",
            });

            if (!response.ok) {
                throw new Error("Nie udało się pobrać wyników zawodów.");
            }

            const data = await response.json();
            const list = data.competitions || [];

            setCompetitions(list);
            setUpdatedAt(data.updated_at || null);
            setError("");

            if (!list.some(item => String(item.id) === String(competitionId))) {
                setCompetitionId(list.length ? String(list[0].id) : "");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setRefreshing(false);
        }
    }, [eventId, competitionId]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    useEffect(() => {
        if (!eventId) return;

        loadResults();

        const interval = window.setInterval(() => {
            loadResults(true);
        }, 5000);

        return () => window.clearInterval(interval);
    }, [eventId, loadResults]);

    const starts = selectedCompetition?.starts || [];
    const classified = starts
        .filter(item => item.has_result)
        .sort((a, b) => (a.place || 999999) - (b.place || 999999));

    const withoutResult = starts.filter(item => !item.has_result);
    const topTen = classified.slice(0, 10);
    const isPoper = selectedCompetition?.type === "poper";

    const officialUrl = eventId
        ? `/public/events/${eventId}/document`
        : null;

    return (
        <main className="min-h-screen bg-slate-950 text-slate-100">
            <header className="border-b border-slate-800 bg-slate-900">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-red-600 p-3">
                            <Radio size={25} />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                                GILZA <span className="text-red-500">LIVE</span>
                            </h1>
                            <p className="text-xs text-slate-400">
                                Publiczna tablica wyników zawodów
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-400">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                        LIVE · odświeżanie co 5 s
                    </div>
                </div>
            </header>

            <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
                {error && (
                    <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        <AlertCircle size={20} />
                        {error}
                    </div>
                )}

                <section className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 md:grid-cols-[1fr_auto] md:items-end">
                    <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-300">
                            Wybierz zawody
                        </label>
                        <select
                            value={eventId}
                            onChange={event => {
                                setEventId(event.target.value);
                                setCompetitionId("");
                            }}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-red-500"
                        >
                            <option value="">Wybierz zawody</option>
                            {events.map(event => (
                                <option key={event.id} value={event.id}>
                                    {event.name}
                                    {event.start_date ? ` · ${formatDate(event.start_date)}` : ""}
                                </option>
                            ))}
                        </select>

                        <div className="mt-4">
                            <label className="mb-2 block text-sm font-semibold text-slate-300">
                                Konkurencja
                            </label>
                            <select
                                value={competitionId}
                                onChange={event => setCompetitionId(event.target.value)}
                                disabled={!competitions.length}
                                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-red-500 disabled:opacity-50"
                            >
                                <option value="">Wybierz konkurencję</option>
                                {competitions.map(item => (
                                    <option key={item.id} value={item.id}>
                                        {item.name} · {item.type === "poper" ? "POPER" : "Punktowa"}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => loadResults()}
                            disabled={!eventId || refreshing}
                            className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                        >
                            <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
                            Odśwież
                        </button>

                        {officialUrl && (
                            <a
                                href={officialUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-500"
                            >
                                <ExternalLink size={17} />
                                Komunikat oficjalny
                            </a>
                        )}
                    </div>
                </section>

                {loading ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-12 text-center text-slate-400">
                        Ładowanie tablicy wyników...
                    </div>
                ) : !eventId ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-12 text-center">
                        <Trophy className="mx-auto mb-4 text-slate-500" size={40} />
                        <p className="text-lg font-semibold">Brak dostępnych zawodów.</p>
                    </div>
                ) : !selectedCompetition ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-12 text-center text-slate-400">
                        Brak konkurencji w wybranych zawodach.
                    </div>
                ) : (
                    <>
                        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                                <div className="flex items-center gap-2 text-sm text-slate-400">
                                    <Users size={17} /> Aktywne starty
                                </div>
                                <p className="mt-2 text-3xl font-black">
                                    {starts.length}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                                <div className="flex items-center gap-2 text-sm text-slate-400">
                                    <Trophy size={17} /> Wyniki
                                </div>
                                <p className="mt-2 text-3xl font-black text-emerald-400">
                                    {classified.length}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                                <div className="flex items-center gap-2 text-sm text-slate-400">
                                    <Target size={17} /> Bez wyniku
                                </div>
                                <p className="mt-2 text-3xl font-black text-amber-400">
                                    {withoutResult.length}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                                <div className="flex items-center gap-2 text-sm text-slate-400">
                                    <Activity size={17} /> Rodzaj
                                </div>
                                <p className="mt-2 text-xl font-black">
                                    {isPoper ? "POPER" : "Punktowa"}
                                </p>
                            </div>
                        </section>

                        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-5">
                                <div>
                                    <h2 className="text-xl font-bold">
                                        {selectedCompetition.name}
                                    </h2>
                                    <p className="mt-1 text-xs text-slate-400">
                                        {isPoper
                                            ? "Klasyfikacja według najkrótszego czasu końcowego"
                                            : "Klasyfikacja według punktów i liczby X10"}
                                    </p>
                                </div>
                                <span className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-bold text-red-400">
                                    TOP 10
                                </span>
                            </div>

                            {topTen.length === 0 ? (
                                <p className="p-8 text-center text-slate-400">
                                    Nie ma jeszcze wpisanych wyników.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[620px] text-left">
                                        <thead className="bg-slate-950 text-xs uppercase text-slate-400">
                                            <tr>
                                                <th className="px-5 py-4">Miejsce</th>
                                                <th className="px-5 py-4">Zawodnik</th>
                                                <th className="px-5 py-4">Klub</th>
                                                {isPoper ? (
                                                    <>
                                                        <th className="px-5 py-4 text-right">Czas końcowy</th>
                                                        <th className="px-5 py-4 text-right">Kary</th>
                                                        <th className="px-5 py-4 text-right">Wynik %</th>
                                                    </>
                                                ) : (
                                                    <>
                                                        <th className="px-5 py-4 text-right">Punkty</th>
                                                        <th className="px-5 py-4 text-right">X10</th>
                                                    </>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800">
                                            {topTen.map((item, index) => (
                                                <tr
                                                    key={item.id}
                                                    className={index === 0 ? "bg-amber-500/5" : "hover:bg-slate-800/50"}
                                                >
                                                    <td className="px-5 py-4">
                                                        <span className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 font-black ${
                                                            item.place === 1
                                                                ? "bg-amber-400 text-slate-950"
                                                                : item.place === 2
                                                                    ? "bg-slate-300 text-slate-950"
                                                                    : item.place === 3
                                                                        ? "bg-orange-700 text-white"
                                                                        : "bg-slate-800 text-slate-300"
                                                        }`}>
                                                            {item.place}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4 font-bold text-white">
                                                        {item.first_name} {item.last_name}
                                                    </td>
                                                    <td className="px-5 py-4 text-sm text-slate-400">
                                                        {item.club_name || "—"}
                                                    </td>
                                                    {isPoper ? (
                                                        <>
                                                            <td className="px-5 py-4 text-right font-mono text-lg font-bold text-emerald-400">
                                                                {formatTime(item.final_time_ms)}
                                                            </td>
                                                            <td className="px-5 py-4 text-right text-sm text-slate-300">
                                                                {formatTime(item.penalty_ms)}
                                                            </td>
                                                            <td className="px-5 py-4 text-right font-bold text-sky-400">
                                                                {item.percentage !== null
                                                                    ? `${Number(item.percentage).toFixed(2)}%`
                                                                    : "—"}
                                                            </td>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <td className="px-5 py-4 text-right text-xl font-black text-emerald-400">
                                                                {item.points}
                                                            </td>
                                                            <td className="px-5 py-4 text-right font-semibold text-slate-300">
                                                                {item.x10}
                                                            </td>
                                                        </>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>

                        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                            <div className="border-b border-slate-800 p-5">
                                <h2 className="font-bold">Pozostali sklasyfikowani zawodnicy</h2>
                            </div>
                            {classified.length <= 10 ? (
                                <p className="p-5 text-sm text-slate-400">
                                    Wszyscy sklasyfikowani zawodnicy są pokazani w TOP 10.
                                </p>
                            ) : (
                                <div className="divide-y divide-slate-800">
                                    {classified.slice(10).map(item => (
                                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                                            <div>
                                                <span className="mr-3 font-bold text-slate-400">
                                                    {item.place}.
                                                </span>
                                                <span className="font-semibold">
                                                    {item.first_name} {item.last_name}
                                                </span>
                                                <span className="ml-2 text-xs text-slate-500">
                                                    {item.club_name}
                                                </span>
                                            </div>
                                            <span className="font-mono font-semibold text-slate-300">
                                                {isPoper
                                                    ? formatTime(item.final_time_ms)
                                                    : `${item.points} pkt · X10 ${item.x10}`}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="overflow-hidden rounded-2xl border border-amber-500/20 bg-slate-900">
                            <div className="flex items-center justify-between gap-3 border-b border-slate-800 p-5">
                                <div>
                                    <h2 className="font-bold text-amber-400">
                                        Zawodnicy bez wyniku
                                    </h2>
                                    <p className="mt-1 text-xs text-slate-400">
                                        Aktywne starty, dla których nie zapisano jeszcze kompletnego wyniku klasyfikacyjnego.
                                    </p>
                                </div>
                                <span className="rounded-lg bg-amber-500/10 px-3 py-2 font-bold text-amber-400">
                                    {withoutResult.length}
                                </span>
                            </div>

                            {withoutResult.length === 0 ? (
                                <p className="p-5 text-sm text-emerald-400">
                                    Wszyscy zawodnicy mają wpisane wyniki.
                                </p>
                            ) : (
                                <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
                                    {withoutResult.map(item => (
                                        <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                            <p className="font-semibold">
                                                {item.first_name} {item.last_name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {item.club_name || "Brak klubu"}
                                            </p>
                                            <span className="mt-2 inline-block text-xs font-semibold text-amber-400">
                                                Oczekuje na wynik
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </>
                )}

                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 py-5 text-xs text-slate-500">
                    <span>Gilza · Publiczna tablica wyników</span>
                    <span className="flex items-center gap-2">
                        <Clock size={14} />
                        Ostatnia aktualizacja: {updatedAt
                            ? new Date(updatedAt).toLocaleTimeString("pl-PL")
                            : "—"}
                    </span>
                </footer>
            </div>
        </main>
    );
}

createRoot(document.getElementById("live-app")).render(<LiveModule />);