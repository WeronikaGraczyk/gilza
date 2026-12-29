import React, { useCallback, useEffect, useState } from "react";
import {
    Search, Plus, Pencil, RefreshCw, X, CalendarDays,
    MapPin, Trophy, Users, CheckCircle2, Clock,
    Play, Pause, Flag, ChevronDown, ChevronUp
} from "lucide-react";
import useModalEscape from "./hooks/use-modal-escape";

const emptyEvent = {
    name: "",
    location: "",
    start_date: new Date().toISOString().slice(0, 10),
    end_date: "",
    organizer_name: "",
    organizer_address: "",
};

const money = (cents) =>
    `${(Number(cents || 0) / 100).toLocaleString("pl-PL", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} zł`;

const eventStatus = {
    draft: ["Projekt", "bg-slate-100 text-slate-600"],
    in_progress: ["W trakcie", "bg-blue-50 text-blue-700"],
    completed: ["Zakończone", "bg-emerald-50 text-emerald-700"],
};

export default function EventModule({ token, user, onOpenResults, onOpenRegistration }) {
    const isAdmin = user?.role === "admin";
    const [events, setEvents] = useState([]);
    const [competitions, setCompetitions] = useState([]);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

const [showForm, setShowForm] = useState(false);
const [editing, setEditing] = useState(null);
const [loadingEdit, setLoadingEdit] = useState(false);
    const [form, setForm] = useState(emptyEvent);
    useModalEscape(
        showForm,
        () => setShowForm(false),
        !saving
    );
    const [selected, setSelected] = useState({});
    const [referees, setReferees] = useState([]);
    const [refereeFunctions, setRefereeFunctions] = useState([]);
    const [selectedReferees, setSelectedReferees] = useState({});
    const [refereeSearch, setRefereeSearch] = useState("");
    const [loadingReferees, setLoadingReferees] = useState(false);
    const [expanded, setExpanded] = useState(null);
    const [details, setDetails] = useState(null);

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
            const validation = data.errors
                ? Object.values(data.errors).flat()[0]
                : null;
            throw new Error(validation || data.message || "Wystąpił błąd.");
        }

        return data;
    }, [token]);

    const loadRefereeData = useCallback(async () => {
    setLoadingReferees(true);

    try {
        const [refereeResponse, functionResponse] = await Promise.all([
            api("/api/referees?active=true"),
            api("/api/referee-functions?active=true"),
        ]);

        setReferees(refereeResponse.data || []);
        setRefereeFunctions(functionResponse.data || []);
    } catch (err) {
        setError(err.message);
    } finally {
        setLoadingReferees(false);
    }
}, [api]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams({ per_page: "100" });
            if (search.trim()) params.set("q", search.trim());
            if (statusFilter !== "all") params.set("status", statusFilter);

            const [eventData, competitionData] = await Promise.all([
                api(`/api/events?${params}`),
                api("/api/competitions?active=true&per_page=100"),
            ]);

            setEvents(eventData.data || []);
            setCompetitions(competitionData.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, search, statusFilter]);

    useEffect(() => {
        loadData();
    }, [loadData]);

function startCreate() {
    setLoadingEdit(false);
    setSelectedReferees({});
    setRefereeSearch("");
    loadRefereeData();
    setEditing(null);
    setForm({ ...emptyEvent });
    setSelected({});
    setError("");
    setMessage("");
    setShowForm(true);
}

async function startEdit(event) {
    setError("");
    setMessage("");

    // Otwieramy modal natychmiast.
    setEditing(event);
    setForm({
        name: event.name || "",
        location: event.location || "",
        start_date: event.start_date?.slice(0, 10) || "",
        end_date: event.end_date?.slice(0, 10) || "",
        organizer_name: event.organizer_name || "",
        organizer_address: event.organizer_address || "",
    });

    setSelected({});
    setSelectedReferees({});
    setRefereeSearch("");
    setLoadingEdit(true);
    setShowForm(true);

    try {
        // Wszystkie trzy zapytania wykonujemy równolegle.
        const [eventResponse, assignmentResponse] = await Promise.all([
            api(`/api/events/${event.id}`),
            api(`/api/events/${event.id}/referee-assignments`),
            loadRefereeData(),
        ]);

        const data = eventResponse.data || eventResponse;

        setEditing(data);
        setForm({
            name: data.name || "",
            location: data.location || "",
            start_date: data.start_date?.slice(0, 10) || "",
            end_date: data.end_date?.slice(0, 10) || "",
            organizer_name: data.organizer_name || "",
            organizer_address: data.organizer_address || "",
        });

        const current = {};

        (data.event_competitions || []).forEach(item => {
            current[item.competition_id] = {
                checked: true,
                series_count: item.series_count || 1,
                existing: true,
            };
        });

        setSelected(current);

        const refereeSelection = {};

        (assignmentResponse.data || []).forEach(assignment => {
            refereeSelection[assignment.referee_id] = {
                referee_function_id: assignment.referee_function_id,
                show_on_first_page: assignment.show_on_first_page,
                assignment_id: assignment.id,
            };
        });

        setSelectedReferees(refereeSelection);
    } catch (err) {
        setError(err.message);
    } finally {
        setLoadingEdit(false);
    }
}

    function toggleCompetition(id) {
        setSelected(prev => ({
            ...prev,
            [id]: {
                ...prev[id],
                checked: !prev[id]?.checked,
                series_count: prev[id]?.series_count || 1,
            },
        }));
    }

    function changeSeries(id, value) {
        setSelected(prev => ({
            ...prev,
            [id]: {
                ...prev[id],
                checked: true,
                series_count: Math.max(1, Math.min(100, Number(value) || 1)),
            },
        }));
    }

    function toggleReferee(refereeId) {
        setSelectedReferees(prev => {
            const next = { ...prev };

            if (next[refereeId]) {
                delete next[refereeId];
            } else {
                next[refereeId] = {
                    referee_function_id: "",
                    show_on_first_page: false,
                };
            }

            return next;
        });
    }

    function updateRefereeSelection(refereeId, field, value) {
        setSelectedReferees(prev => ({
            ...prev,
            [refereeId]: {
                ...prev[refereeId],
                [field]: value,
            },
        }));
    }

    async function saveEvent(e) {
        e.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");

        try {
            const competitionsPayload = Object.entries(selected)
                .filter(([, value]) => value.checked)
                .map(([id, value]) => ({
                    competition_id: Number(id),
                    series_count: Number(value.series_count || 1),
                }));

            const payload = {
                ...form,
                end_date: form.end_date || null,
                competitions: competitionsPayload,
            };

            for (const [refereeId, config] of Object.entries(selectedReferees)) {
                if (!config.referee_function_id) {
                    throw new Error(
                        "Wybierz funkcję dla każdego zaznaczonego sędziego."
                    );
                }
            }

            const eventResponse = editing
                ? await api(`/api/events/${editing.id}`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                })
                : await api("/api/events", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });

            const savedEvent = eventResponse.data || eventResponse;

            if (!savedEvent.id) {
                throw new Error(
                    "Zawody zostały zapisane, ale API nie zwróciło ich identyfikatora. Obsada nie została zsynchronizowana."
                );
            }

            const assignmentResponse = await api(
                `/api/events/${savedEvent.id}/referee-assignments`
            );

            const existingAssignments = assignmentResponse.data || [];
            const desiredEntries = Object.entries(selectedReferees);
            const desiredIds = desiredEntries.map(([id]) => Number(id));

            // Usunięcie sędziów odznaczonych w formularzu.
            for (const assignment of existingAssignments) {
                if (!desiredIds.includes(Number(assignment.referee_id))) {
                    await api(
                        `/api/events/${savedEvent.id}/referee-assignments/${assignment.id}`,
                        { method: "DELETE" }
                    );
                }
            }

            // Dodanie nowych sędziów lub aktualizacja istniejących.
            for (const [refereeId, config] of desiredEntries) {
                const existing = existingAssignments.find(
                    item => Number(item.referee_id) === Number(refereeId)
                );

                const assignmentPayload = {
                    referee_id: Number(refereeId),
                    referee_function_id: Number(config.referee_function_id),
                    show_on_first_page: !!config.show_on_first_page,
                };

                if (existing) {
                    await api(
                        `/api/events/${savedEvent.id}/referee-assignments/${existing.id}`,
                        {
                            method: "PUT",
                            body: JSON.stringify({
                                referee_function_id: assignmentPayload.referee_function_id,
                                show_on_first_page: assignmentPayload.show_on_first_page,
                            }),
                        }
                    );
                } else {
                    await api(
                        `/api/events/${savedEvent.id}/referee-assignments`,
                        {
                            method: "POST",
                            body: JSON.stringify(assignmentPayload),
                        }
                    );
                }
            }

            setShowForm(false);
            setEditing(null);
            setSelectedReferees({});
            setMessage(editing
                ? "Zawody i obsada sędziowska zostały zaktualizowane."
                : "Zawody i obsada sędziowska zostały utworzone."
            );
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function changeActive(event, active) {
        if (active && !window.confirm(
            `Ustawić „${event.name}” jako aktywne zawody? Poprzednie aktywne zawody zostaną dezaktywowane.`
        )) return;

        try {
            await api(`/api/events/${event.id}/active`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: active }),
            });
            setMessage(active ? "Zmieniono aktywne zawody." : "Zawody dezaktywowano.");
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    }

    async function changeRegistration(event, status) {
        const label = status === "open" ? "otworzyć" : "zamknąć";

        if (!window.confirm(`Czy na pewno ${label} rejestrację na „${event.name}”?`)) {
            return;
        }

        try {
            await api(`/api/events/${event.id}/registration`, {
                method: "PATCH",
                body: JSON.stringify({ registration_status: status }),
            });
            setMessage(status === "open"
                ? "Rejestracja została otwarta."
                : "Rejestracja została zamknięta."
            );
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    }

    async function completeEvent(event) {
        if (!window.confirm(
            `Zakończyć zawody „${event.name}”? Rejestracja zostanie zamknięta, a zawody przestaną być aktywne.`
        )) return;

        try {
            await api(`/api/events/${event.id}/complete`, { method: "POST" });
            setMessage("Zawody zostały zakończone.");
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    }

    async function toggleDetails(event) {
        if (expanded === event.id) {
            setExpanded(null);
            setDetails(null);
            return;
        }

        setExpanded(event.id);

        try {
            const response = await api(`/api/events/${event.id}`);
            setDetails(response.data || response);
        } catch (err) {
            setError(err.message);
        }
    }

    const selectedCount = Object.values(selected).filter(x => x.checked).length;

    return (
        <div className="gilza-events space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                        Zawody
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Tworzenie, konfiguracja i obsługa zawodów strzeleckich.
                    </p>
                </div>

                <button
                    onClick={startCreate}
                    className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                    <Plus size={17} /> Nowe zawody
                </button>
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <X size={18} className="shrink-0" /> {error}
                </div>
            )}

            {message && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={18} /> {message}
                    <button className="ml-auto" onClick={() => setMessage("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Trophy size={17} /> Wszystkie zawody
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-950">{events.length}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Play size={17} /> Aktywne zawody
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-950">
                        {events.filter(x => x.is_active).length}
                    </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Users size={17} /> Łączna liczba rejestracji
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-950">
                        {events.reduce((sum, x) => sum + Number(x.registrations_count || 0), 0)}
                    </p>
                </div>
            </div>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
                    <div className="relative min-w-[220px] flex-1">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Szukaj zawodów lub miejscowości..."
                            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-slate-400"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                    >
                        <option value="all">Wszystkie statusy</option>
                        <option value="draft">Projekt</option>
                        <option value="in_progress">W trakcie</option>
                        <option value="completed">Zakończone</option>
                    </select>

                    <button
                        onClick={loadData}
                        className="rounded-lg border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50"
                        title="Odśwież"
                    >
                        <RefreshCw size={17} />
                    </button>
                </div>

                <div className="divide-y divide-slate-100">
                    {loading ? (
                        <div className="p-12 text-center text-sm text-slate-500">
                            Ładowanie zawodów...
                        </div>
                    ) : events.length === 0 ? (
                        <div className="p-12 text-center">
                            <Trophy size={35} className="mx-auto text-slate-300" />
                            <p className="mt-3 font-semibold text-slate-800">
                                Brak zawodów
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                Utwórz pierwsze zawody, aby rozpocząć konfigurację.
                            </p>
                        </div>
                    ) : events.map(event => {
                        const [statusLabel, statusClass] =
                            eventStatus[event.status] || eventStatus.draft;

                        return (
                            <div key={event.id}>
                                <div className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-slate-50/60">
                                    <div className="min-w-[220px] flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="font-semibold text-slate-950">
                                                {event.name}
                                            </h3>
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}>
                                                {statusLabel}
                                            </span>
                                            {event.is_active && (
                                                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                                    Aktywne
                                                </span>
                                            )}
                                        </div>

                                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                                            <span className="flex items-center gap-1">
                                                <CalendarDays size={14} />
                                                {event.start_date?.slice(0, 10)}
                                                {event.end_date && ` – ${event.end_date.slice(0, 10)}`}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <MapPin size={14} /> {event.location}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Users size={14} /> {event.registrations_count || 0} zawodników
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Trophy size={14} /> {event.event_competitions_count || 0} konkurencji
                                            </span>
                                        </div>

                                        <div className="mt-2">
                                            <span className={`text-xs font-medium ${event.registration_status === "open"
                                                    ? "text-emerald-700"
                                                    : "text-slate-500"
                                                }`}>
                                                Rejestracja: {event.registration_status === "open" ? "OTWARTA" : "ZAMKNIĘTA"}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {event.status !== "completed" && (
                                            <>
<button
                                                onClick={() => onOpenResults?.(event)}
                                                className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                                            >
                                                Wpisz wyniki
                                            </button>
<button type="button" onClick={() => onOpenRegistration?.(event)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Rejestracja</button>
</>
                                        )}

                                        <button
                                            onClick={() => toggleDetails(event)}
                                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                        >
                                            Szczegóły
                                            {expanded === event.id
                                                ? <ChevronUp size={14} className="ml-1 inline" />
                                                : <ChevronDown size={14} className="ml-1 inline" />
                                            }
                                        </button>

                                        {event.status !== "completed" && (
                                            <>
                                                <button
                                                    onClick={() => startEdit(event)}
                                                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                                    title="Edytuj"
                                                >
                                                    <Pencil size={15} />
                                                </button>

                                                <button
                                                    onClick={() => changeActive(event, !event.is_active)}
                                                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                                >
                                                    {event.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                </button>

                                                <button
                                                    onClick={() => changeRegistration(
                                                        event,
                                                        event.registration_status === "open" ? "closed" : "open"
                                                    )}
                                                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                                >
                                                    {event.registration_status === "open"
                                                        ? "Zamknij zapisy"
                                                        : "Otwórz zapisy"}
                                                </button>

                                                <button
                                                    onClick={() => completeEvent(event)}
                                                    className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                                                >
                                                    Zakończ
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {expanded === event.id && (
                                    <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4">
                                        {details?.id === event.id ? (
                                            <>
                                                <div className="grid gap-4 sm:grid-cols-2">
                                                    <div>
                                                        <p className="text-xs font-semibold uppercase text-slate-400">
                                                            Organizator
                                                        </p>
                                                        <p className="mt-1 text-sm text-slate-800">
                                                            {details.organizer_name || "Nie podano"}
                                                        </p>
                                                        <p className="text-sm text-slate-500">
                                                            {details.organizer_address || ""}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-semibold uppercase text-slate-400">
                                                            Konkurencje
                                                        </p>
                                                        <div className="mt-2 space-y-2">
                                                            {(details.event_competitions || []).map(item => (
                                                                <div key={item.id} className="flex justify-between gap-3 text-sm">
                                                                    <span className="font-medium text-slate-800">
                                                                        {item.configuration_snapshot?.name || item.competition?.name || "Konkurencja"}
                                                                    </span>
                                                                    <span className="text-slate-500">
                                                                        {item.series_count} serii · {money(item.price_cents)}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                            {!(details.event_competitions || []).length && (
                                                                <p className="text-sm text-slate-500">Nie dodano konkurencji.</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </>
                                        ) : (
                                            <p className="text-sm text-slate-500">Ładowanie szczegółów...</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
                    Wyświetlone zawody: {events.length}
                </div>
            </section>

            {showForm && (
                <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 sm:p-8">
                    <div className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                            <div>
                                <h2 className="text-xl font-bold text-slate-950">
                                    {editing ? "Edycja zawodów" : "Tworzenie zawodów"}
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Dane wydarzenia i konfiguracja konkurencji.
                                </p>
                            </div>
                            <button
                                onClick={() => setShowForm(false)}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={saveEvent} className="relative">
                            {loadingEdit && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/95">
                                    <div className="flex flex-col items-center gap-3">
                                        <RefreshCw size={30} className="animate-spin text-orange-500" />
                                        <p className="text-sm font-semibold text-slate-700">
                                            Pobieranie danych zawodów...
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="max-h-[70vh] space-y-6 overflow-y-auto p-6">
                                <section>
                                    <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
                                        Podstawowe informacje
                                    </h3>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <label className="sm:col-span-2">
                                            <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                                Nazwa zawodów *
                                            </span>
                                            <input
                                                required
                                                maxLength={200}
                                                value={form.name}
                                                onChange={e => setForm({ ...form, name: e.target.value })}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                                                placeholder="Np. Zawody o Puchar..."
                                            />
                                        </label>

                                        <label>
                                            <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                                Miejscowość / miejsce *
                                            </span>
                                            <input
                                                required
                                                maxLength={200}
                                                value={form.location}
                                                onChange={e => setForm({ ...form, location: e.target.value })}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                                placeholder="Np. Pleszew"
                                            />
                                        </label>

                                        <label>
                                            <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                                Data rozpoczęcia *
                                            </span>
                                            <input
                                                required
                                                type="date"
                                                value={form.start_date}
                                                onChange={e => setForm({ ...form, start_date: e.target.value })}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                            />
                                        </label>

                                        <label>
                                            <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                                Data zakończenia
                                            </span>
                                            <input
                                                type="date"
                                                min={form.start_date}
                                                value={form.end_date}
                                                onChange={e => setForm({ ...form, end_date: e.target.value })}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                            />
                                        </label>

                                        <label>
                                            <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                                Organizator
                                            </span>
                                            <input
                                                maxLength={200}
                                                value={form.organizer_name}
                                                onChange={e => setForm({ ...form, organizer_name: e.target.value })}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                                placeholder="Nazwa organizatora"
                                            />
                                        </label>

                                        <label className="sm:col-span-2">
                                            <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                                Adres organizatora
                                            </span>
                                            <input
                                                maxLength={255}
                                                value={form.organizer_address}
                                                onChange={e => setForm({ ...form, organizer_address: e.target.value })}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                                placeholder="Adres organizatora"
                                            />
                                        </label>
                                    </div>
                                </section>

                                <section className="border-t border-slate-100 pt-6">
                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                                                Konkurencje
                                            </h3>
                                            <p className="mt-1 text-xs text-slate-500">
                                                Zaznacz konkurencje rozgrywane podczas tych zawodów.
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                            Wybrano: {selectedCount}
                                        </span>
                                    </div>

                                    {competitions.length === 0 ? (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                                            Brak aktywnych konkurencji w słowniku. Najpierw dodaj je w module Konkurencje.
                                        </div>
                                    ) : (
                                        <div className="overflow-hidden rounded-xl border border-slate-200">
                                            {competitions.map(competition => {
                                                const checked = !!selected[competition.id]?.checked;
                                                const existing = !!selected[competition.id]?.existing;

                                                return (
                                                    <div
                                                        key={competition.id}
                                                        className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 last:border-b-0 ${checked ? "bg-blue-50/40" : "bg-white"
                                                            }`}
                                                    >
                                                        <label className="flex min-w-[220px] flex-1 cursor-pointer items-start gap-3">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                disabled={existing}
                                                                onChange={() => toggleCompetition(competition.id)}
                                                                className="mt-1 h-4 w-4 accent-slate-900"
                                                            />
                                                            <span>
                                                                <span className="block text-sm font-semibold text-slate-900">
                                                                    {competition.name}
                                                                </span>
                                                                <span className="mt-1 block text-xs text-slate-500">
                                                                    {competition.code} · {competition.type === "poper" ? "POPER" : "Standardowa"} · {money(competition.price_cents)}
                                                                </span>
                                                                {existing && (
                                                                    <span className="mt-1 block text-xs font-medium text-blue-700">
                                                                        Już przypisana do zawodów
                                                                    </span>
                                                                )}
                                                            </span>
                                                        </label>

                                                        {checked && (
                                                            <label className="flex items-center gap-2 text-sm text-slate-600">
                                                                Liczba serii
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    max="100"
                                                                    value={selected[competition.id]?.series_count || 1}
                                                                    disabled={existing}
                                                                    onChange={e => changeSeries(competition.id, e.target.value)}
                                                                    className="w-20 rounded-lg border border-slate-200 px-2 py-2 text-center text-sm"
                                                                />
                                                            </label>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {editing && (
                                        <p className="mt-3 text-xs text-slate-500">
                                            Konkurencje już przypisane do zawodów są chronione przed usunięciem. Możesz dopisać kolejne.
                                        </p>
                                    )}
                                </section>
                                <section className="border-t border-slate-100 pt-6">
                                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                                                Obsada sędziowska
                                            </h3>
                                            <p className="mt-1 text-xs text-slate-500">
                                                Wybierz sędziów i przypisz każdemu funkcję.
                                            </p>
                                        </div>

                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                            Wybrano: {Object.keys(selectedReferees).length}
                                        </span>
                                    </div>

                                    <input
                                        value={refereeSearch}
                                        onChange={e => setRefereeSearch(e.target.value)}
                                        placeholder="Szukaj sędziego..."
                                        className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />

                                    {loadingReferees ? (
                                        <p className="p-4 text-sm text-slate-500">
                                            Ładowanie sędziów...
                                        </p>
                                    ) : referees.length === 0 ? (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                                            Brak aktywnych sędziów w ewidencji.
                                        </div>
                                    ) : refereeFunctions.length === 0 ? (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                                            Brak aktywnych funkcji sędziowskich. Dodaj je w module Sędziowie.
                                        </div>
                                    ) : (
                                        <div className="overflow-hidden rounded-xl border border-slate-200">
                                            {referees
                                                .filter(referee =>
                                                    `${referee.first_name} ${referee.last_name} ${referee.class || ""}`
                                                        .toLowerCase()
                                                        .includes(refereeSearch.toLowerCase())
                                                )
                                                .map(referee => {
                                                    const config = selectedReferees[referee.id];
                                                    const checked = !!config;

                                                    return (
                                                        <div
                                                            key={referee.id}
                                                            className={`border-b border-slate-100 p-4 last:border-b-0 ${
                                                                checked ? "bg-blue-50/40" : "bg-white"
                                                            }`}
                                                        >
                                                            <div className="flex items-start gap-3">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checked}
                                                                    onChange={() => toggleReferee(referee.id)}
                                                                    className="mt-1 h-4 w-4 accent-slate-900"
                                                                />

                                                                <div className="min-w-0 flex-1">
                                                                    <p className="text-sm font-semibold text-slate-900">
                                                                        {referee.first_name} {referee.last_name}
                                                                    </p>
                                                                    <p className="mt-1 text-xs text-slate-500">
                                                                        Klasa: {referee.class || "Nie określono"}
                                                                    </p>

                                                                    {checked && (
                                                                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                                                            <label>
                                                                                <span className="mb-1 block text-xs font-medium text-slate-600">
                                                                                    Funkcja sędziowska *
                                                                                </span>
                                                                                <select
                                                                                    required
                                                                                    value={config.referee_function_id}
                                                                                    onChange={e =>
                                                                                        updateRefereeSelection(
                                                                                            referee.id,
                                                                                            "referee_function_id",
                                                                                            e.target.value
                                                                                        )
                                                                                    }
                                                                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                                                                                >
                                                                                    <option value="">
                                                                                        Wybierz funkcję
                                                                                    </option>
                                                                                    {refereeFunctions.map(fn => (
                                                                                        <option key={fn.id} value={fn.id}>
                                                                                            {fn.name}
                                                                                        </option>
                                                                                    ))}
                                                                                </select>
                                                                            </label>

                                                                            <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-600">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={!!config.show_on_first_page}
                                                                                    onChange={e =>
                                                                                        updateRefereeSelection(
                                                                                            referee.id,
                                                                                            "show_on_first_page",
                                                                                            e.target.checked
                                                                                        )
                                                                                    }
                                                                                    className="h-4 w-4 accent-slate-900"
                                                                                />
                                                                                Pokaż na pierwszej stronie dokumentów
                                                                            </label>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    )}
                                </section>
                            </div>

                            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
                                >
                                    Anuluj
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                                >
                                    {saving ? "Zapisywanie..." : editing ? "Zapisz zmiany" : "Utwórz zawody"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}



