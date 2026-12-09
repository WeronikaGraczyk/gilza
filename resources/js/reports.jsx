import React, { useCallback, useEffect, useState } from "react";
import {
    BarChart3, RefreshCw, Download, FileText,
    Users, Building2, Target, Trophy, AlertCircle
} from "lucide-react";

export default function ReportsModule({ token }) {
    const [data, setData] = useState(null);
    const [eventId, setEventId] = useState("");
    const [tab, setTab] = useState("athletes");
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState("");

    const api = useCallback(async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
                ...(options.headers || {}),
            },
        });

        if (!response.ok) {
            const result = await response.json().catch(() => ({}));
            throw new Error(result.message || "Nie udało się pobrać raportu.");
        }

        return response;
    }, [token]);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams();
            if (eventId) params.set("event_id", eventId);

            const response = await api(`/api/reports?${params}`);
            setData(await response.json());
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);

    useEffect(() => {
        load();
    }, [load]);

    async function downloadFile(type) {
        setExporting(true);
        setError("");

        try {
            const params = new URLSearchParams();
            if (eventId) params.set("event_id", eventId);

            const response = await api(
                `/api/reports/export/${type}?${params}`
            );

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = type === "csv"
                ? "gilza-raporty.csv"
                : "gilza-raport-wynikow.pdf";

            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } catch (err) {
            setError(err.message);
        } finally {
            setExporting(false);
        }
    }

    const number = value =>
        new Intl.NumberFormat("pl-PL").format(Number(value || 0));

    const time = value =>
        value === null || value === undefined
            ? "—"
            : `${(Number(value) / 1000).toFixed(3)} s`;

    const tabs = [
        ["athletes", "Zawodnicy"],
        ["clubs", "Kluby"],
        ["competitions", "Konkurencje"],
        ["results", "Wyniki"],
    ];

    const summary = data?.summary;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs text-slate-400">Gilza / Raporty</p>
                    <h2 className="mt-1 text-2xl font-bold text-slate-950">
                        Raporty i statystyki
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Zestawienia startów, wyników, zawodników i klubów.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => downloadFile("csv")}
                        disabled={exporting || loading}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
                    >
                        <Download size={16} /> CSV
                    </button>
                    <button
                        onClick={() => downloadFile("pdf")}
                        disabled={exporting || loading}
                        className="flex items-center gap-2 rounded-lg bg-slate-950 px-3 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                        <FileText size={16} /> PDF
                    </button>
                    <button
                        onClick={load}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm hover:bg-slate-50"
                    >
                        <RefreshCw size={16} /> Odśwież
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} /> {error}
                </div>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-5">
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Filtr zawodów
                </label>
                <select
                    value={eventId}
                    onChange={e => setEventId(e.target.value)}
                    className="w-full max-w-xl rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
                >
                    <option value="">Wszystkie zawody</option>
                    {(data?.events || []).map(event => (
                        <option key={event.id} value={event.id}>
                            {event.name} · {event.start_date || ""}
                        </option>
                    ))}
                </select>
            </section>

            {loading && !data ? (
                <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                    Ładowanie raportów...
                </div>
            ) : summary && (
                <>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {[
                            [Trophy, "Zawody", summary.events],
                            [Users, "Zawodnicy", summary.athletes],
                            [Target, "Wszystkie starty", summary.starts],
                            [BarChart3, "Zapisane wyniki", summary.results],
                        ].map(([Icon, label, value]) => (
                            <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                                <div className="flex items-center gap-2 text-sm text-slate-500">
                                    <Icon size={17} /> {label}
                                </div>
                                <p className="mt-3 text-3xl font-bold text-slate-950">
                                    {number(value)}
                                </p>
                            </div>
                        ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-sm text-slate-500">Kluby</p>
                            <p className="mt-1 text-2xl font-bold">{number(summary.clubs)}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-sm text-slate-500">Wyniki do uzupełnienia</p>
                            <p className="mt-1 text-2xl font-bold">{number(summary.without_result)}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-sm text-slate-500">Miejsca na podium</p>
                            <p className="mt-1 text-2xl font-bold">{number(summary.podiums)}</p>
                        </div>
                    </div>

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3">
                            {tabs.map(([key, label]) => (
                                <button
                                    key={key}
                                    onClick={() => setTab(key)}
                                    className={`rounded-lg px-4 py-2 text-sm font-medium ${
                                        tab === key
                                            ? "bg-slate-950 text-white"
                                            : "text-slate-600 hover:bg-slate-100"
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <div className="overflow-x-auto">
                            {tab === "athletes" && (
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-xs text-slate-500">
                                        <tr>
                                            <th className="p-3">Zawodnik</th>
                                            <th className="p-3">Klub</th>
                                            <th className="p-3 text-right">Starty</th>
                                            <th className="p-3 text-right">Wyniki</th>
                                            <th className="p-3 text-right">1. miejsca</th>
                                            <th className="p-3 text-right">Podia</th>
                                            <th className="p-3 text-right">Punkty</th>
                                            <th className="p-3 text-right">X10</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(data.athletes || []).map((row, i) => (
                                            <tr key={`${row.athlete_id}-${i}`}>
                                                <td className="p-3 font-medium">{row.name}</td>
                                                <td className="p-3">{row.club}</td>
                                                <td className="p-3 text-right">{number(row.starts)}</td>
                                                <td className="p-3 text-right">{number(row.results)}</td>
                                                <td className="p-3 text-right">{number(row.first_places)}</td>
                                                <td className="p-3 text-right">{number(row.podiums)}</td>
                                                <td className="p-3 text-right">{number(row.points)}</td>
                                                <td className="p-3 text-right">{number(row.x10)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {tab === "clubs" && (
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-xs text-slate-500">
                                        <tr>
                                            <th className="p-3">Klub</th>
                                            <th className="p-3 text-right">Zawodnicy</th>
                                            <th className="p-3 text-right">Starty</th>
                                            <th className="p-3 text-right">Wyniki</th>
                                            <th className="p-3 text-right">1. miejsca</th>
                                            <th className="p-3 text-right">Podia</th>
                                            <th className="p-3 text-right">Punkty</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(data.clubs || []).map((row, i) => (
                                            <tr key={`${row.name}-${i}`}>
                                                <td className="p-3 font-medium">{row.name}</td>
                                                <td className="p-3 text-right">{number(row.athletes)}</td>
                                                <td className="p-3 text-right">{number(row.starts)}</td>
                                                <td className="p-3 text-right">{number(row.results)}</td>
                                                <td className="p-3 text-right">{number(row.first_places)}</td>
                                                <td className="p-3 text-right">{number(row.podiums)}</td>
                                                <td className="p-3 text-right">{number(row.points)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {tab === "competitions" && (
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-xs text-slate-500">
                                        <tr>
                                            <th className="p-3">Zawody</th>
                                            <th className="p-3">Konkurencja</th>
                                            <th className="p-3">Typ</th>
                                            <th className="p-3 text-right">Starty</th>
                                            <th className="p-3 text-right">Wyniki</th>
                                            <th className="p-3 text-right">Brak wyniku</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(data.competitions || []).map((row, i) => (
                                            <tr key={`${row.event}-${row.competition}-${i}`}>
                                                <td className="p-3">{row.event}</td>
                                                <td className="p-3 font-medium">{row.competition}</td>
                                                <td className="p-3">{row.type === "poper" ? "POPER" : "Punktowa"}</td>
                                                <td className="p-3 text-right">{number(row.starts)}</td>
                                                <td className="p-3 text-right">{number(row.results)}</td>
                                                <td className="p-3 text-right">{number(row.without_result)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {tab === "results" && (
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 text-xs text-slate-500">
                                        <tr>
                                            <th className="p-3">Zawody</th>
                                            <th className="p-3">Konkurencja</th>
                                            <th className="p-3">Miejsce</th>
                                            <th className="p-3">Zawodnik</th>
                                            <th className="p-3">Klub</th>
                                            <th className="p-3 text-right">Punkty</th>
                                            <th className="p-3 text-right">X10</th>
                                            <th className="p-3 text-right">Czas</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(data.results || []).map(row => (
                                            <tr key={row.start_id}>
                                                <td className="p-3">{row.event_name}</td>
                                                <td className="p-3">{row.competition_name}</td>
                                                <td className="p-3 font-semibold">{row.place ?? "—"}</td>
                                                <td className="p-3">{row.full_name}</td>
                                                <td className="p-3">{row.club}</td>
                                                <td className="p-3 text-right">{row.points ?? "—"}</td>
                                                <td className="p-3 text-right">{row.x10 ?? "—"}</td>
                                                <td className="p-3 text-right">{time(row.final_time_ms)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {(
                                (tab === "athletes" && !data.athletes?.length) ||
                                (tab === "clubs" && !data.clubs?.length) ||
                                (tab === "competitions" && !data.competitions?.length) ||
                                (tab === "results" && !data.results?.length)
                            ) && (
                                <p className="p-10 text-center text-sm text-slate-500">
                                    Brak danych dla wybranych filtrów.
                                </p>
                            )}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}