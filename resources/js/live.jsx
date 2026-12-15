
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
    RefreshCw,
    Trophy,
    Radio,
    Clock,
    AlertCircle,
    Medal,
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
        () => competitions.find(
            item => String(item.id) === String(competitionId)
        ),
        [competitions, competitionId]
    );

    const loadEvents = useCallback(async () => {
        try {
            const response = await fetch("/api/live/events", {
                headers: { Accept: "application/json" },
                cache: "no-store",
            });

            if (!response.ok) {
                throw new Error("Nie udało się pobrać zawodów.");
            }

            const data = await response.json();
            const list = data.data || [];

            setEvents(list);

            setEventId(current => {
                if (current && list.some(
                    item => String(item.id) === String(current)
                )) {
                    return current;
                }

                return list.length ? String(list[0].id) : "";
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    const loadResults = useCallback(async (silent = false) => {
        if (!eventId) {
            setCompetitions([]);
            setCompetitionId("");
            return;
        }

        if (!silent) setRefreshing(true);

        try {
            const response = await fetch(
                `/api/live/events/${eventId}`,
                {
                    headers: { Accept: "application/json" },
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                throw new Error("Nie udało się pobrać wyników zawodów.");
            }

            const data = await response.json();
            const list = data.competitions || [];

            setCompetitions(list);
            setUpdatedAt(data.updated_at || null);
            setError("");

            setCompetitionId(current => {
                if (current && list.some(
                    item => String(item.id) === String(current)
                )) {
                    return current;
                }

                return list.length ? String(list[0].id) : "";
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setRefreshing(false);
        }
    }, [eventId]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    useEffect(() => {
        if (!eventId) {
            setCompetitions([]);
            setCompetitionId("");
            return;
        }

        loadResults();

        const interval = window.setInterval(() => {
            loadResults(true);
        }, 5000);

        return () => window.clearInterval(interval);
    }, [eventId, loadResults]);

    const isPoper = selectedCompetition?.type === "poper";

    const topTen = useMemo(() => {
        return (selectedCompetition?.starts || [])
            .filter(item => item.has_result)
            .sort((a, b) => {
                const placeA = a.place ?? 999999;
                const placeB = b.place ?? 999999;
                return placeA - placeB;
            })
            .slice(0, 10);
    }, [selectedCompetition]);

    const renderResult = item => {
        if (isPoper) {
            return (
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span className="font-mono text-lg font-black text-emerald-400">
                        {formatTime(item.final_time_ms)}
                    </span>
                    <span className="text-sm text-slate-400">
                        Kary: {formatTime(item.penalty_ms)}
                    </span>
                    {item.percentage !== null && item.percentage !== undefined && (
                        <span className="text-sm font-bold text-sky-400">
                            {Number(item.percentage).toFixed(2)}%
                        </span>
                    )}
                </div>
            );
        }

        return (
            <div className="flex items-center gap-4">
                <span className="text-xl font-black text-emerald-400">
                    {item.points} pkt
                </span>
                <span className="text-sm font-semibold text-slate-300">
                    X10: {item.x10}
                </span>
            </div>
        );
    };

    return (
        <main className="min-h-screen bg-slate-950 text-slate-100">
            <header className="border-b border-slate-800 bg-slate-900">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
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

                    <div className="flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                        LIVE · odświeżanie co 5 s
                    </div>
                </div>
            </header>

            <div className="mx-auto max-w-6xl space-y-5 px-3 py-5 sm:px-6 sm:py-7">
                {error && (
                    <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                        <AlertCircle size={20} />
                        {error}
                    </div>
                )}

                <section className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 md:grid-cols-[1fr_auto] md:items-end">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-300">
                                Zawody
                            </label>
                            <select
                                value={eventId}
                                onChange={event => {
                                    setEventId(event.target.value);
                                    setCompetitionId("");
                                }}
                                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-red-500"
                            >
                                <option value="">Wybierz zawody</option>
                                {events.map(event => (
                                    <option key={event.id} value={event.id}>
                                        {event.name}
                                        {event.start_date
                                            ? ` · ${formatDate(event.start_date)}`
                                            : ""}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-300">
                                Konkurencja
                            </label>
                            <select
                                value={competitionId}
                                onChange={event => setCompetitionId(event.target.value)}
                                disabled={!competitions.length}
                                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-red-500 disabled:opacity-50"
                            >
                                <option value="">Wybierz konkurencję</option>
                                {competitions.map(item => (
                                    <option key={item.id} value={item.id}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => loadResults()}
                        disabled={!eventId || refreshing}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold transition hover:bg-slate-800 disabled:opacity-50 md:w-auto"
                    >
                        <RefreshCw
                            size={17}
                            className={refreshing ? "animate-spin" : ""}
                        />
                        Odśwież wyniki
                    </button>
                </section>

                {loading ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-12 text-center text-slate-400">
                        Ładowanie wyników...
                    </div>
                ) : !eventId ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
                        <Trophy className="mx-auto mb-4 text-slate-500" size={40} />
                        <p className="text-lg font-semibold">
                            Brak dostępnych zawodów LIVE.
                        </p>
                    </div>
                ) : !selectedCompetition ? (
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center text-slate-400">
                        Brak konkurencji w wybranych zawodach.
                    </div>
                ) : (
                    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                        <div className="border-b border-slate-800 p-4 sm:p-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-bold sm:text-xl">
                                        {selectedCompetition.name}
                                    </h2>
                                    <p className="mt-1 text-xs text-slate-400">
                                        {isPoper
                                            ? "Klasyfikacja POPER"
                                            : "Klasyfikacja punktowa"}
                                    </p>
                                </div>
                                <span className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-bold text-red-400">
                                    TOP 10
                                </span>
                            </div>
                        </div>

                        {topTen.length === 0 ? (
                            <div className="p-10 text-center">
                                <Medal className="mx-auto mb-3 text-slate-600" size={36} />
                                <p className="font-semibold text-slate-300">
                                    Wyniki nie są jeszcze dostępne.
                                </p>
                                <p className="mt-1 text-sm text-slate-500">
                                    Klasyfikacja pojawi się po zapisaniu wyników.
                                </p>
                            </div>
                        ) : (
                            <>
                                {/* Widok mobilny */}
                                <div className="divide-y divide-slate-800 sm:hidden">
                                    {topTen.map((item, index) => (
                                        <article
                                            key={item.id}
                                            className={`p-4 ${
                                                index === 0 ? "bg-amber-500/5" : ""
                                            }`}
                                        >
                                            <div className="flex items-start gap-3">
                                                <span className={`flex h-10 min-w-10 items-center justify-center rounded-xl px-2 text-sm font-black ${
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

                                                <div className="min-w-0 flex-1">
                                                    <p className="break-words font-bold text-white">
                                                        {item.first_name} {item.last_name}
                                                    </p>
                                                    <p className="mt-1 truncate text-xs text-slate-500">
                                                        {item.club_name || "—"}
                                                    </p>
                                                    <div className="mt-3">
                                                        {renderResult(item)}
                                                    </div>
                                                </div>
                                            </div>
                                        </article>
                                    ))}
                                </div>

                                {/* Widok komputerowy */}
                                <div className="hidden sm:block">
                                    <table className="w-full text-left">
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
                                                    className={index === 0
                                                        ? "bg-amber-500/5"
                                                        : "hover:bg-slate-800/50"}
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
                                                            <td className="px-5 py-4 text-right font-mono font-bold text-emerald-400">
                                                                {formatTime(item.final_time_ms)}
                                                            </td>
                                                            <td className="px-5 py-4 text-right text-sm text-slate-300">
                                                                {formatTime(item.penalty_ms)}
                                                            </td>
                                                            <td className="px-5 py-4 text-right font-bold text-sky-400">
                                                                {item.percentage !== null && item.percentage !== undefined
                                                                    ? `${Number(item.percentage).toFixed(2)}%`
                                                                    : "—"}
                                                            </td>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <td className="px-5 py-4 text-right text-lg font-black text-emerald-400">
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
                            </>
                        )}
                    </section>
                )}

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 py-5 text-xs text-slate-500">
                    <span>GILZA · Publiczna tablica wyników</span>
                    <span className="flex items-center gap-2">
                        <Clock size={14} />
                        Aktualizacja: {updatedAt
                            ? new Date(updatedAt).toLocaleTimeString("pl-PL")
                            : "—"}
                    </span>
                </footer>
            </div>
        </main>
    );
}

createRoot(document.getElementById("live-app")).render(<LiveModule />);
