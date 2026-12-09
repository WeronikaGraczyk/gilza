import React, { useEffect, useState } from "react";
import {
    ShieldCheck, Lock, Unlock, RefreshCw, AlertTriangle,
    CheckCircle2, Clock
} from "lucide-react";

export default function ClosureModule({ token, user }) {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const headers = {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
    };

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: { ...headers, ...(options.headers || {}) },
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            const validation = result.errors
                ? Object.values(result.errors).flat()[0]
                : null;
            throw new Error(validation || result.message || "Błąd komunikacji z serwerem.");
        }
        return result;
    }

    async function loadEvents() {
        try {
            const result = await request("/api/events?per_page=100");
            setEvents(result.data || []);
        } catch (err) {
            setError(err.message);
        }
    }

    async function loadCheck(id = eventId) {
        if (!id) return;
        setLoading(true);
        setError("");
        setSuccess("");

        try {
            const result = await request(`/api/events/${id}/closure-check`);
            setData(result);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadEvents();
    }, []);

    async function perform(action, confirmation) {
        if (!eventId || !window.confirm(confirmation)) return;
        setError("");
        setSuccess("");

        try {
            const result = await request(`/api/events/${eventId}/${action}`, {
                method: "POST",
            });
            setSuccess(result.message || "Operacja wykonana.");
            await loadCheck();
            await loadEvents();
        } catch (err) {
            setError(err.message);
        }
    }

    const checks = data?.checks;
    const completed = data?.event?.status === "completed";

    const actionLabels = {
        results_approved: "Zatwierdzenie wyników",
        event_closed: "Zamknięcie zawodów",
        event_reopened: "Ponowne otwarcie zawodów",
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-slate-950">Zamykanie zawodów</h2>
                <p className="mt-1 text-sm text-slate-500">
                    Kontrola kompletności wyników, zatwierdzanie i zamykanie zawodów.
                </p>
            </div>

            {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
            {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div>}

            <section className="rounded-xl border border-slate-200 bg-white p-5">
                <label className="block text-sm font-medium text-slate-700">
                    Wybierz zawody
                    <select
                        value={eventId}
                        onChange={e => {
                            const id = e.target.value;
                            setEventId(id);
                            setData(null);
                            if (id) loadCheck(id);
                        }}
                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3"
                    >
                        <option value="">Wybierz zawody...</option>
                        {events.map(event => (
                            <option key={event.id} value={event.id}>
                                {event.name} {event.status === "completed" ? "(zamknięte)" : ""}
                            </option>
                        ))}
                    </select>
                </label>

                <button
                    onClick={() => loadCheck()}
                    disabled={!eventId || loading}
                    className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium disabled:opacity-50"
                >
                    <RefreshCw size={16} /> Odśwież kontrolę
                </button>
            </section>

            {loading && <p className="text-sm text-slate-500">Sprawdzanie zawodów...</p>}

            {checks && (
                <>
                    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {[
                            ["Aktywne starty", checks.active_starts],
                            ["Brakujące wyniki", checks.missing_results],
                            ["Starty przeniesione", checks.transferred_starts],
                            ["Starty wycofane", checks.withdrawn_starts],
                        ].map(([label, value]) => (
                            <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                                <p className="text-sm text-slate-500">{label}</p>
                                <p className="mt-2 text-3xl font-bold text-slate-950">{value}</p>
                            </div>
                        ))}
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center gap-2">
                            {checks.results_complete
                                ? <CheckCircle2 className="text-emerald-600" />
                                : <AlertTriangle className="text-amber-600" />}
                            <h3 className="font-semibold text-slate-900">Kontrola wyników</h3>
                        </div>

                        {checks.results_complete ? (
                            <p className="mt-3 text-sm text-emerald-700">
                                Wszystkie aktywne starty mają zapisany wynik.
                            </p>
                        ) : (
                            <>
                                <p className="mt-3 text-sm text-amber-700">
                                    Brak wyników dla następujących startów:
                                </p>
                                <div className="mt-3 overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-50 text-xs text-slate-500">
                                            <tr>
                                                <th className="p-3">ID startu</th>
                                                <th className="p-3">ID rejestracji</th>
                                                <th className="p-3">ID konkurencji</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(data.missing || []).map(item => (
                                                <tr key={item.start_id} className="border-t border-slate-100">
                                                    <td className="p-3">{item.start_id}</td>
                                                    <td className="p-3">{item.registration_id || "—"}</td>
                                                    <td className="p-3">{item.event_competition_id}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}
                    </section>

                    <section className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-5">
                        {!completed ? (
                            <>
                                <button
                                    onClick={() => perform("complete", "Zamknąć zawody?")}
                                    disabled={!checks.results_complete}
                                    className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
                                >
                                    <Lock size={17} /> Zamknij zawody
                                </button>
                            </>
                        ) : (
                            <div className="space-y-3">
                                <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                                    <Lock size={17} /> Zawody są zamknięte.
                                </p>
                                {user?.role === "admin" && (
                                    <button
                                        onClick={() => perform("reopen", "Ponownie otworzyć zawody?")}
                                        className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700"
                                    >
                                        <Unlock size={17} /> Otwórz ponownie
                                    </button>
                                )}
                            </div>
                        )}
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                            <Clock size={18} /> Historia operacji
                        </h3>
                        <div className="mt-4 space-y-3">
                            {(data.history || []).length === 0 ? (
                                <p className="text-sm text-slate-500">Brak zapisanej historii.</p>
                            ) : data.history.map(item => (
                                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-sm">
                                    <div>
                                        <p className="font-medium text-slate-800">
                                            {actionLabels[item.action] || item.action}
                                        </p>
                                        <p className="text-xs text-slate-500">{item.user_name || "Użytkownik usunięty"}</p>
                                    </div>
                                    <span className="text-xs text-slate-500">
                                        {item.created_at ? new Date(item.created_at).toLocaleString("pl-PL") : ""}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}

