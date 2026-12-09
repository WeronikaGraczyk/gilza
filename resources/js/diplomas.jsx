import React, { useCallback, useEffect, useState } from "react";
import { Award, Download, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";

export default function DiplomasModule({ token }) {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [competitions, setCompetitions] = useState([]);
    const [competitionId, setCompetitionId] = useState("");
    const [loading, setLoading] = useState(false);
    const [downloading, setDownloading] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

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

    const loadEvents = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api("/api/events?per_page=100");
            const completed = (response.data || []).filter(
                event => event.status === "completed"
            );

            setEvents(completed);

            if (completed.length && !eventId) {
                setEventId(String(completed[0].id));
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);

    const loadDiplomaData = useCallback(async () => {
        if (!eventId) {
            setCompetitions([]);
            setCompetitionId("");
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await api(`/api/events/${eventId}/diplomas`);
            const list = response.competitions || [];

            setCompetitions(list);
            setCompetitionId(current =>
                list.some(item => String(item.id) === current)
                    ? current
                    : (list.length ? String(list[0].id) : "")
            );
        } catch (err) {
            setError(err.message);
            setCompetitions([]);
            setCompetitionId("");
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    useEffect(() => {
        loadDiplomaData();
    }, [loadDiplomaData]);

    const selectedCompetition = competitions.find(
        item => String(item.id) === competitionId
    );

    async function downloadPdf(startId = null) {
        if (!eventId || !competitionId) return;

        const key = startId ? String(startId) : "all";
        setDownloading(key);
        setError("");
        setMessage("");

        try {
            const params = new URLSearchParams({
                competition_id: competitionId,
            });

            if (startId) params.set("start_id", String(startId));

            const response = await fetch(
                `/api/events/${eventId}/diplomas/pdf?${params.toString()}`,
                {
                    headers: {
                        Accept: "application/pdf",
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Nie udało się wygenerować dyplomu.");
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = `dyplomy-zawody-${eventId}-konkurencja-${competitionId}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1000);

            setMessage(
                startId
                    ? "Dyplom zawodnika został wygenerowany."
                    : "Komplet dyplomów został wygenerowany."
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setDownloading("");
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                        <Award size={23} />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-950">Dyplomy</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Generowanie dyplomów na podstawie końcowej klasyfikacji zawodów
                        </p>
                    </div>
                </div>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="grid gap-4 md:grid-cols-2">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Zakończone zawody
                        </label>
                        <select
                            value={eventId}
                            onChange={event => setEventId(event.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                        >
                            <option value="">Wybierz zawody</option>
                            {events.map(event => (
                                <option key={event.id} value={event.id}>
                                    {event.name} — {event.location}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Konkurencja
                        </label>
                        <select
                            value={competitionId}
                            onChange={event => setCompetitionId(event.target.value)}
                            disabled={!competitions.length}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm disabled:bg-slate-50"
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

                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={loadDiplomaData}
                        disabled={!eventId || loading}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        <RefreshCw size={16} />
                        Odśwież klasyfikację
                    </button>

                    <button
                        type="button"
                        onClick={() => downloadPdf()}
                        disabled={!selectedCompetition?.rows?.length || !!downloading}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                        <Download size={16} />
                        {downloading === "all" ? "Generowanie..." : "Pobierz wszystkie dyplomy"}
                    </button>
                </div>

                {events.length === 0 && !loading && (
                    <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                        Brak zakończonych zawodów.
                    </p>
                )}

                {error && (
                    <div className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        <AlertCircle size={17} className="mt-0.5 shrink-0" />
                        {error}
                    </div>
                )}

                {message && (
                    <div className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                        <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                        {message}
                    </div>
                )}
            </section>

            {selectedCompetition && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                        <div>
                            <h3 className="font-semibold text-slate-950">
                                {selectedCompetition.name}
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                                Zawodnicy z przyznanym miejscem: {selectedCompetition.rows.length}
                            </p>
                        </div>
                    </div>

                    {selectedCompetition.rows.length ? (
                        <div className="divide-y divide-slate-100">
                            {selectedCompetition.rows.map(row => (
                                <div
                                    key={row.start_id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-sm font-bold text-amber-800">
                                            {row.place}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-slate-900">
                                                {row.full_name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {row.club || "Brak klubu"}
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => downloadPdf(row.start_id)}
                                        disabled={!!downloading}
                                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                    >
                                        <Download size={15} />
                                        {downloading === String(row.start_id)
                                            ? "Generowanie..."
                                            : "Dyplom PDF"}
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="p-5 text-sm text-slate-500">
                            W tej konkurencji nie ma zawodników z przyznanym miejscem.
                        </p>
                    )}
                </section>
            )}

            {loading && (
                <p className="text-sm text-slate-500">Ładowanie danych...</p>
            )}
        </div>
    );
}