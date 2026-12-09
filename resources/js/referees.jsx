import React, { useCallback, useEffect, useState } from "react";
import { Search, Plus, Pencil, RefreshCw, X, Save, UserRound, ClipboardList, Settings, Trash2 } from "lucide-react";

const emptyReferee = {
    first_name: "",
    last_name: "",
    class: "",
};

const emptyFunction = {
    name: "",
    show_on_first_page: false,
};

export default function RefereesModule({ token, user }) {
    const isAdmin = user?.role === "admin";

    const [tab, setTab] = useState("assignments");
    const [referees, setReferees] = useState([]);
    const [functions, setFunctions] = useState([]);
    const [events, setEvents] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [eventId, setEventId] = useState("");
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [search, setSearch] = useState("");

    const [refereeForm, setRefereeForm] = useState(emptyReferee);
    const [editingReferee, setEditingReferee] = useState(null);
    const [showRefereeForm, setShowRefereeForm] = useState(false);

    const [functionForm, setFunctionForm] = useState(emptyFunction);
    const [editingFunction, setEditingFunction] = useState(null);
    const [showFunctionForm, setShowFunctionForm] = useState(false);

    const [assignmentForm, setAssignmentForm] = useState({
        referee_id: "",
        referee_function_id: "",
        show_on_first_page: false,
    });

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
            throw new Error(validationError || data.message || "Wystąpił błąd komunikacji z serwerem.");
        }

        return data;
    }, [token]);

    const loadBaseData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [refereeData, functionData, eventData] = await Promise.all([
                api("/api/referees?active=all"),
                api("/api/referee-functions?active=all"),
                api("/api/events?per_page=100"),
            ]);

            setReferees(refereeData.data || []);
            setFunctions(functionData.data || []);
            setEvents(eventData.data || []);

            if (eventData.data?.length) {
                setEventId(current => current || String(eventData.data[0].id));
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api]);

    const loadAssignments = useCallback(async () => {
        if (!eventId) {
            setAssignments([]);
            return;
        }

        try {
            const data = await api(`/api/events/${eventId}/referee-assignments`);
            setAssignments(data.data || []);
        } catch (err) {
            setError(err.message);
        }
    }, [api]);

    useEffect(() => {
        loadBaseData();
    }, [loadBaseData]);

    useEffect(() => {
        loadAssignments();
    }, [loadAssignments]);

    function notifyError(err) {
        setError(err.message || "Wystąpił błąd.");
        setMessage("");
    }

    function startRefereeCreate() {
        setEditingReferee(null);
        setRefereeForm({ ...emptyReferee });
        setShowRefereeForm(true);
        setError("");
        setMessage("");
    }

    function startRefereeEdit(item) {
        setEditingReferee(item);
        setRefereeForm({
            first_name: item.first_name || "",
            last_name: item.last_name || "",
            class: item.class === "none" ? "" : (item.class || ""),
        });
        setShowRefereeForm(true);
        setError("");
        setMessage("");
    }

    async function saveReferee(event) {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");

        try {
            const url = editingReferee
                ? `/api/referees/${editingReferee.id}`
                : "/api/referees";

            const result = await api(url, {
                method: editingReferee ? "PUT" : "POST",
                body: JSON.stringify({
                    ...refereeForm,
                    class: refereeForm.class.trim() || "none",
                }),
            });

            setMessage(result.message || "Zapisano sędziego.");
            setShowRefereeForm(false);
            setEditingReferee(null);
            await loadBaseData();
        } catch (err) {
            notifyError(err);
        } finally {
            setSaving(false);
        }
    }

    async function toggleReferee(item) {
        const action = item.is_active ? "dezaktywować" : "aktywować";
        if (!window.confirm(`Czy na pewno chcesz ${action} sędziego ${item.first_name} ${item.last_name}?`)) return;

        try {
            const result = await api(`/api/referees/${item.id}/active`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: !item.is_active }),
            });
            setMessage(result.message);
            await loadBaseData();
        } catch (err) {
            notifyError(err);
        }
    }

    function startFunctionCreate() {
        setEditingFunction(null);
        setFunctionForm({ ...emptyFunction });
        setShowFunctionForm(true);
        setError("");
        setMessage("");
    }

    function startFunctionEdit(item) {
        setEditingFunction(item);
        setFunctionForm({
            name: item.name || "",
            show_on_first_page: !!item.show_on_first_page,
        });
        setShowFunctionForm(true);
        setError("");
        setMessage("");
    }

    async function saveFunction(event) {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");

        try {
            const url = editingFunction
                ? `/api/referee-functions/${editingFunction.id}`
                : "/api/referee-functions";

            const result = await api(url, {
                method: editingFunction ? "PUT" : "POST",
                body: JSON.stringify(functionForm),
            });

            setMessage(result.message || "Zapisano funkcję.");
            setShowFunctionForm(false);
            setEditingFunction(null);
            await loadBaseData();
        } catch (err) {
            notifyError(err);
        } finally {
            setSaving(false);
        }
    }

    async function toggleFunction(item) {
        const action = item.is_active ? "dezaktywować" : "aktywować";
        if (!window.confirm(`Czy na pewno chcesz ${action} funkcję „${item.name}”?`)) return;

        try {
            const result = await api(`/api/referee-functions/${item.id}/active`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: !item.is_active }),
            });
            setMessage(result.message);
            await loadBaseData();
        } catch (err) {
            notifyError(err);
        }
    }

    async function addAssignment(event) {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");

        try {
            const result = await api(`/api/events/${eventId}/referee-assignments`, {
                method: "POST",
                body: JSON.stringify({
                    ...assignmentForm,
                    referee_id: Number(assignmentForm.referee_id),
                    referee_function_id: Number(assignmentForm.referee_function_id),
                }),
            });

            setMessage(result.message || "Dodano sędziego do obsady.");
            setAssignmentForm({
                referee_id: "",
                referee_function_id: "",
                show_on_first_page: false,
            });
            await loadAssignments();
        } catch (err) {
            notifyError(err);
        } finally {
            setSaving(false);
        }
    }

    async function updateAssignment(item, changes) {
        try {
            const result = await api(
                `/api/events/${eventId}/referee-assignments/${item.id}`,
                {
                    method: "PUT",
                    body: JSON.stringify({
                        referee_function_id: Number(changes.referee_function_id ?? item.referee_function_id),
                        show_on_first_page: changes.show_on_first_page ?? item.show_on_first_page,
                    }),
                }
            );

            setMessage(result.message || "Zapisano obsadę.");
            await loadAssignments();
        } catch (err) {
            notifyError(err);
        }
    }

    async function removeAssignment(item) {
        const name = `${item.referee?.first_name || ""} ${item.referee?.last_name || ""}`.trim();
        if (!window.confirm(`Usunąć ${name} z obsady tych zawodów?`)) return;

        try {
            const result = await api(
                `/api/events/${eventId}/referee-assignments/${item.id}`,
                { method: "DELETE" }
            );
            setMessage(result.message || "Usunięto przypisanie.");
            await loadAssignments();
        } catch (err) {
            notifyError(err);
        }
    }

    const activeReferees = referees.filter(item => item.is_active);
    const activeFunctions = functions.filter(item => item.is_active);
    const assignedIds = assignments.map(item => String(item.referee_id));
    const visibleReferees = referees.filter(item => {
        const text = `${item.first_name} ${item.last_name} ${item.class}`.toLowerCase();
        return text.includes(search.toLowerCase());
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-950">Sędziowie</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Ewidencja sędziów, funkcje oraz obsada zawodów
                    </p>
                </div>
                <button
                    onClick={loadBaseData}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                    <RefreshCw size={15} /> Odśwież dane
                </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                <button
                    onClick={() => setTab("assignments")}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${tab === "assignments" ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                >
                    <ClipboardList size={16} /> Obsada zawodów
                </button>
                {isAdmin && (
                    <>
                        <button
                            onClick={() => setTab("referees")}
                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${tab === "referees" ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                        >
                            <UserRound size={16} /> Ewidencja sędziów
                        </button>
                        <button
                            onClick={() => setTab("functions")}
                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${tab === "functions" ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                        >
                            <Settings size={16} /> Funkcje sędziowskie
                        </button>
                    </>
                )}
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}
            {message && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    {message}
                </div>
            )}

            {loading && (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                    Ładowanie danych…
                </div>
            )}

            {!loading && tab === "assignments" && (
                <div className="space-y-5">
                    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                        <label className="mb-2 block text-sm font-semibold text-slate-700">Wybierz zawody</label>
                        <select
                            value={eventId}
                            onChange={event => setEventId(event.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                        >
                            <option value="">Wybierz zawody…</option>
                            {events.map(event => (
                                <option key={event.id} value={event.id}>
                                    {event.name} {event.date ? `— ${event.date}` : ""}
                                </option>
                            ))}
                        </select>
                    </section>

                    {eventId && (
                        <>
                            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                                <h2 className="font-semibold text-slate-900">Dodaj sędziego do obsady</h2>
                                <form onSubmit={addAssignment} className="mt-4 grid gap-3 md:grid-cols-2">
                                    <select
                                        required
                                        value={assignmentForm.referee_id}
                                        onChange={event => setAssignmentForm(previous => ({ ...previous, referee_id: event.target.value }))}
                                        className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    >
                                        <option value="">Wybierz sędziego…</option>
                                        {activeReferees.filter(item => !assignedIds.includes(String(item.id))).map(item => (
                                            <option key={item.id} value={item.id}>
                                                {item.last_name} {item.first_name} {item.class && item.class !== "none" ? `(${item.class})` : ""}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        required
                                        value={assignmentForm.referee_function_id}
                                        onChange={event => {
                                            const selected = functions.find(item => String(item.id) === event.target.value);
                                            setAssignmentForm(previous => ({
                                                ...previous,
                                                referee_function_id: event.target.value,
                                                show_on_first_page: !!selected?.show_on_first_page,
                                            }));
                                        }}
                                        className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    >
                                        <option value="">Wybierz funkcję…</option>
                                        {activeFunctions.map(item => (
                                            <option key={item.id} value={item.id}>{item.name}</option>
                                        ))}
                                    </select>
                                    <label className="flex items-center gap-2 text-sm text-slate-600 md:col-span-2">
                                        <input
                                            type="checkbox"
                                            checked={assignmentForm.show_on_first_page}
                                            onChange={event => setAssignmentForm(previous => ({ ...previous, show_on_first_page: event.target.checked }))}
                                            className="h-4 w-4 rounded border-slate-300"
                                        />
                                        Pokaż sędziego na pierwszej stronie komunikatu
                                    </label>
                                    <div className="md:col-span-2">
                                        <button
                                            type="submit"
                                            disabled={saving || !activeReferees.length || !activeFunctions.length}
                                            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                                        >
                                            <Plus size={16} /> Dodaj do obsady
                                        </button>
                                    </div>
                                </form>
                                {(!activeReferees.length || !activeFunctions.length) && (
                                    <p className="mt-3 text-xs text-amber-700">
                                        Aby dodać obsadę, potrzebny jest co najmniej jeden aktywny sędzia i jedna aktywna funkcja.
                                    </p>
                                )}
                            </section>

                            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                <div className="border-b border-slate-100 px-5 py-4">
                                    <h2 className="font-semibold text-slate-900">Aktualna obsada</h2>
                                    <p className="mt-1 text-xs text-slate-500">Liczba przypisanych sędziów: {assignments.length}</p>
                                </div>
                                {assignments.length === 0 ? (
                                    <div className="px-5 py-12 text-center text-sm text-slate-500">
                                        Brak przypisanych sędziów dla wybranych zawodów.
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm">
                                            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                                                <tr>
                                                    <th className="px-5 py-3">Sędzia</th>
                                                    <th className="px-5 py-3">Klasa</th>
                                                    <th className="px-5 py-3">Funkcja</th>
                                                    <th className="px-5 py-3">Pierwsza strona</th>
                                                    <th className="px-5 py-3 text-right">Akcje</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {assignments.map(item => (
                                                    <tr key={item.id}>
                                                        <td className="px-5 py-3 font-medium text-slate-900">
                                                            {item.referee?.first_name} {item.referee?.last_name}
                                                        </td>
                                                        <td className="px-5 py-3 text-slate-600">
                                                            {item.referee?.class && item.referee.class !== "none" ? item.referee.class : "—"}
                                                        </td>
                                                        <td className="px-5 py-3">
                                                            <select
                                                                value={item.referee_function_id}
                                                                onChange={event => updateAssignment(item, { referee_function_id: event.target.value })}
                                                                className="max-w-[220px] rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm"
                                                            >
                                                                {functions.filter(fn => fn.is_active || fn.id === item.referee_function_id).map(fn => (
                                                                    <option key={fn.id} value={fn.id}>{fn.name}</option>
                                                                ))}
                                                            </select>
                                                        </td>
                                                        <td className="px-5 py-3">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!item.show_on_first_page}
                                                                onChange={event => updateAssignment(item, { show_on_first_page: event.target.checked })}
                                                                className="h-4 w-4 rounded border-slate-300"
                                                            />
                                                        </td>
                                                        <td className="px-5 py-3 text-right">
                                                            <button
                                                                onClick={() => removeAssignment(item)}
                                                                title="Usuń z obsady"
                                                                className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                                                            >
                                                                <Trash2 size={15} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        </>
                    )}
                </div>
            )}

            {!loading && isAdmin && tab === "referees" && (
                <div className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <div className="relative flex-1">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={search}
                                onChange={event => setSearch(event.target.value)}
                                placeholder="Szukaj sędziego…"
                                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm"
                            />
                        </div>
                        <button
                            onClick={startRefereeCreate}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"
                        >
                            <Plus size={16} /> Dodaj sędziego
                        </button>
                    </div>

                    {showRefereeForm && (
                        <form onSubmit={saveReferee} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="font-semibold text-slate-900">{editingReferee ? "Edytuj sędziego" : "Nowy sędzia"}</h2>
                                <button type="button" onClick={() => setShowRefereeForm(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                                    <X size={18} />
                                </button>
                            </div>
                            <div className="grid gap-3 md:grid-cols-3">
                                <input
                                    required
                                    value={refereeForm.first_name}
                                    onChange={event => setRefereeForm(previous => ({ ...previous, first_name: event.target.value }))}
                                    placeholder="Imię"
                                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                />
                                <input
                                    required
                                    value={refereeForm.last_name}
                                    onChange={event => setRefereeForm(previous => ({ ...previous, last_name: event.target.value }))}
                                    placeholder="Nazwisko"
                                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                />
                                <input
                                    value={refereeForm.class}
                                    onChange={event => setRefereeForm(previous => ({ ...previous, class: event.target.value }))}
                                    placeholder="Klasa sędziowska, np. I, II, III"
                                    className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                />
                            </div>
                            <div className="mt-4 flex gap-2">
                                <button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                                    <Save size={15} /> Zapisz
                                </button>
                                <button type="button" onClick={() => setShowRefereeForm(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600">
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    )}

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3">Imię i nazwisko</th>
                                        <th className="px-5 py-3">Klasa</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">Akcje</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {visibleReferees.map(item => (
                                        <tr key={item.id}>
                                            <td className="px-5 py-3 font-medium text-slate-900">{item.first_name} {item.last_name}</td>
                                            <td className="px-5 py-3 text-slate-600">{item.class && item.class !== "none" ? item.class : "—"}</td>
                                            <td className="px-5 py-3">
                                                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                                    {item.is_active ? "Aktywny" : "Nieaktywny"}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => startRefereeEdit(item)} title="Edytuj" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                                                        <Pencil size={15} />
                                                    </button>
                                                    <button onClick={() => toggleReferee(item)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                                                        {item.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {visibleReferees.length === 0 && (
                                        <tr><td colSpan="4" className="px-5 py-10 text-center text-slate-500">Brak sędziów do wyświetlenia.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            )}

            {!loading && isAdmin && tab === "functions" && (
                <div className="space-y-4">
                    <div className="flex justify-end">
                        <button
                            onClick={startFunctionCreate}
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"
                        >
                            <Plus size={16} /> Dodaj funkcję
                        </button>
                    </div>

                    {showFunctionForm && (
                        <form onSubmit={saveFunction} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="font-semibold text-slate-900">{editingFunction ? "Edytuj funkcję" : "Nowa funkcja sędziowska"}</h2>
                                <button type="button" onClick={() => setShowFunctionForm(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                                    <X size={18} />
                                </button>
                            </div>
                            <input
                                required
                                value={functionForm.name}
                                onChange={event => setFunctionForm(previous => ({ ...previous, name: event.target.value }))}
                                placeholder="Nazwa funkcji, np. Sędzia główny"
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                            />
                            <label className="mt-4 flex items-center gap-2 text-sm text-slate-600">
                                <input
                                    type="checkbox"
                                    checked={functionForm.show_on_first_page}
                                    onChange={event => setFunctionForm(previous => ({ ...previous, show_on_first_page: event.target.checked }))}
                                    className="h-4 w-4 rounded border-slate-300"
                                />
                                Domyślnie pokazuj tę funkcję na pierwszej stronie komunikatu
                            </label>
                            <div className="mt-4 flex gap-2">
                                <button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                                    <Save size={15} /> Zapisz
                                </button>
                                <button type="button" onClick={() => setShowFunctionForm(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600">
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    )}

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3">Nazwa funkcji</th>
                                        <th className="px-5 py-3">Pierwsza strona</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">Akcje</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {functions.map(item => (
                                        <tr key={item.id}>
                                            <td className="px-5 py-3 font-medium text-slate-900">{item.name}</td>
                                            <td className="px-5 py-3 text-slate-600">{item.show_on_first_page ? "Tak" : "Nie"}</td>
                                            <td className="px-5 py-3">
                                                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                                    {item.is_active ? "Aktywna" : "Nieaktywna"}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => startFunctionEdit(item)} title="Edytuj" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                                                        <Pencil size={15} />
                                                    </button>
                                                    <button onClick={() => toggleFunction(item)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                                                        {item.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {functions.length === 0 && (
                                        <tr><td colSpan="4" className="px-5 py-10 text-center text-slate-500">Brak zdefiniowanych funkcji sędziowskich.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
