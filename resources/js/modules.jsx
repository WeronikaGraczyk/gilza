import EventsPage from "@/events";
import RegistrationModule from "@/registrations";
import ResultsModule from "@/results";
import EventDocumentsModule from "@/event-documents";
import DiplomasModule from "@/diplomas";
import RefereesModule from "@/referees";
import React, { useCallback, useEffect, useState } from "react";
import { Search, Plus, Pencil, RefreshCw, X, Users, Building2, AlertCircle } from "lucide-react";

const emptyAthlete = {
    first_name: "",
    last_name: "",
    license_number: "",
    numeric_license_number: "",
    card_uid: "",
    club_id: "",
    phone: "",
    email: "",
};

const emptyClub = {
    name: "",
    short_name: "",
    pzss_club_id: "",
    city: "",
};

function DataModuleContent({ page, token, user, onBack }) {
    const isAdmin = user?.role === "admin";
    const isClubs = page === "Kluby";

    const [items, setItems] = useState([]);
    const [clubs, setClubs] = useState([]);
    const [search, setSearch] = useState("");
    const [activeFilter, setActiveFilter] = useState("true");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [warnings, setWarnings] = useState([]);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(isClubs ? emptyClub : emptyAthlete);
    const [showForm, setShowForm] = useState(false);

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

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set("q", search.trim());
            if (activeFilter !== "all") params.set("active", activeFilter);

            const url = isClubs
                ? `/api/clubs?${params}`
                : `/api/athletes?${params}`;

            const data = await api(url);
            setItems(data.data || []);

            if (!isClubs) {
                const clubData = await api("/api/clubs?active=true&per_page=100");
                setClubs(clubData.data || []);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, isClubs, search, activeFilter]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    function startCreate() {
        setEditing(null);
        setForm(isClubs ? { ...emptyClub } : { ...emptyAthlete });
        setWarnings([]);
        setError("");
        setMessage("");
        setShowForm(true);
    }

    function startEdit(item) {
        setEditing(item);
        setForm(isClubs
            ? {
                name: item.name || "",
                short_name: item.short_name || "",
                pzss_club_id: item.pzss_club_id || "",
                city: item.city || "",
            }
            : {
                first_name: item.first_name || "",
                last_name: item.last_name || "",
                license_number: item.license_number || "",
                numeric_license_number: item.numeric_license_number || "",
                card_uid: item.card_uid || "",
                club_id: String(item.club_id || ""),
                phone: item.phone || "",
                email: item.email || "",
            }
        );
        setWarnings([]);
        setError("");
        setMessage("");
        setShowForm(true);
    }

    function updateField(event) {
        const { name, value } = event.target;
        setForm(previous => ({ ...previous, [name]: value }));
    }

    async function save(event) {
        event.preventDefault();
        setError("");
        setMessage("");
        setWarnings([]);

        const payload = { ...form };

        if (!isClubs) {
            payload.club_id = Number(payload.club_id);
            for (const key of ["numeric_license_number", "card_uid", "phone", "email"]) {
                if (!payload[key]) payload[key] = null;
            }
        } else {
            for (const key of ["short_name", "pzss_club_id", "city"]) {
                if (!payload[key]) payload[key] = null;
            }
        }

        try {
            const url = isClubs ? "/api/clubs" : "/api/athletes";
            const result = await api(
                editing ? `${url}/${editing.id}` : url,
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify(payload),
                }
            );

            setMessage(result.message || "Zapisano dane.");
            setWarnings(result.warnings || []);
            setShowForm(false);
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    }

    async function toggleActive(item) {
        const action = item.is_active ? "dezaktywować" : "aktywować";
        if (!window.confirm(`Czy na pewno chcesz ${action} ten rekord?`)) return;

        setError("");
        setMessage("");

        try {
            const url = isClubs ? "/api/clubs" : "/api/athletes";
            const result = await api(`${url}/${item.id}/active`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: !item.is_active }),
            });
            setMessage(result.message);
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    }

    const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-100";
    const labelClass = "mb-1.5 block text-xs font-semibold text-slate-600";

    return (
        <div className="min-h-screen bg-slate-50">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs text-slate-400">Gilza / {page}</p>
                    <h2 className="mt-1 text-2xl font-bold text-slate-950">{page}</h2>
                    <p className="mt-1 text-sm text-slate-500">
                        {isClubs ? "Słownik klubów zapisanych w systemie." : "Baza zawodników i ich dane licencyjne."}
                    </p>
                </div>
                <div className="flex gap-2">
                    <button onClick={loadData} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
                        <RefreshCw size={16} /> Odśwież
                    </button>
                    {(!isClubs || isAdmin) && (
                        <button onClick={startCreate} className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
                            <Plus size={17} /> Dodaj {isClubs ? "klub" : "zawodnika"}
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={17} /> {error}
                </div>
            )}
            {message && (
                <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                    {message}
                </div>
            )}
            {warnings.map((warning, index) => (
                <div key={index} className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    {warning}
                </div>
            ))}

            {showForm && (
                <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex items-center justify-between">
                        <h3 className="font-semibold text-slate-950">
                            {editing ? "Edytuj" : "Dodaj"} {isClubs ? "klub" : "zawodnika"}
                        </h3>
                        <button onClick={() => setShowForm(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {isClubs ? (
                            <>
                                <div>
                                    <label className={labelClass}>Pełna nazwa klubu *</label>
                                    <input className={inputClass} name="name" value={form.name} onChange={updateField} required maxLength={180} />
                                </div>
                                <div>
                                    <label className={labelClass}>Nazwa skrócona</label>
                                    <input className={inputClass} name="short_name" value={form.short_name} onChange={updateField} />
                                </div>
                                <div>
                                    <label className={labelClass}>ID klubu PZSS</label>
                                    <input className={inputClass} name="pzss_club_id" value={form.pzss_club_id} onChange={updateField} />
                                </div>
                                <div>
                                    <label className={labelClass}>Miejscowość</label>
                                    <input className={inputClass} name="city" value={form.city} onChange={updateField} />
                                </div>
                            </>
                        ) : (
                            <>
                                <div>
                                    <label className={labelClass}>Imię *</label>
                                    <input className={inputClass} name="first_name" value={form.first_name} onChange={updateField} required />
                                </div>
                                <div>
                                    <label className={labelClass}>Nazwisko *</label>
                                    <input className={inputClass} name="last_name" value={form.last_name} onChange={updateField} required />
                                </div>
                                <div>
                                    <label className={labelClass}>Numer licencji *</label>
                                    <input className={inputClass} name="license_number" value={form.license_number} onChange={updateField} required />
                                </div>
                                <div>
                                    <label className={labelClass}>Numer licencji (numeryczny)</label>
                                    <input className={inputClass} name="numeric_license_number" value={form.numeric_license_number} onChange={updateField} />
                                </div>
                                <div>
                                    <label className={labelClass}>UID karty</label>
                                    <input className={inputClass} name="card_uid" value={form.card_uid} onChange={updateField} />
                                </div>
                                <div>
                                    <label className={labelClass}>Klub *</label>
                                    <select className={inputClass} name="club_id" value={form.club_id} onChange={updateField} required>
                                        <option value="">Wybierz klub</option>
                                        {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>Telefon</label>
                                    <input className={inputClass} name="phone" value={form.phone} onChange={updateField} />
                                </div>
                                <div>
                                    <label className={labelClass}>E-mail</label>
                                    <input className={inputClass} type="email" name="email" value={form.email} onChange={updateField} />
                                </div>
                            </>
                        )}

                        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
                            <button type="submit" className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
                                Zapisz
                            </button>
                            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50">
                                Anuluj
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
                    <div className="relative min-w-[220px] flex-1">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                            onKeyDown={event => event.key === "Enter" && loadData()}
                            placeholder={isClubs ? "Szukaj klubu lub miejscowości..." : "Szukaj nazwiska, licencji, UID lub klubu..."}
                            className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
                        />
                    </div>
                    <select value={activeFilter} onChange={event => setActiveFilter(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700">
                        <option value="true">Aktywne</option>
                        <option value="false">Nieaktywne</option>
                        <option value="all">Wszystkie</option>
                    </select>
                    <button onClick={loadData} className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
                        Szukaj
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {isClubs ? (
                                <tr>
                                    <th className="px-5 py-3">Nazwa klubu</th>
                                    <th className="px-5 py-3">Miejscowość</th>
                                    <th className="px-5 py-3">Zawodnicy</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Akcje</th>
                                </tr>
                            ) : (
                                <tr>
                                    <th className="px-5 py-3">Zawodnik</th>
                                    <th className="px-5 py-3">Numer licencji</th>
                                    <th className="px-5 py-3">Klub</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Akcje</th>
                                </tr>
                            )}
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="5" className="px-5 py-10 text-center text-slate-500">Ładowanie danych...</td></tr>
                            ) : items.length === 0 ? (
                                <tr><td colSpan="5" className="px-5 py-10 text-center text-slate-500">Brak rekordów do wyświetlenia.</td></tr>
                            ) : items.map(item => (
                                <tr key={item.id} className="hover:bg-slate-50/70">
                                    {isClubs ? (
                                        <>
                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-slate-900">{item.name}</p>
                                                {item.short_name && <p className="text-xs text-slate-400">{item.short_name}</p>}
                                            </td>
                                            <td className="px-5 py-4 text-slate-600">{item.city || "—"}</td>
                                            <td className="px-5 py-4 text-slate-600">{item.athletes_count ?? 0}</td>
                                        </>
                                    ) : (
                                        <>
                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-slate-900">{item.first_name} {item.last_name}</p>
                                                <p className="text-xs text-slate-400">{item.email || item.phone || ""}</p>
                                            </td>
                                            <td className="px-5 py-4 font-mono text-slate-600">{item.license_number}</td>
                                            <td className="px-5 py-4 text-slate-600">{item.club?.short_name || item.club?.name || "—"}</td>
                                        </>
                                    )}
                                    <td className="px-5 py-4">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                            {item.is_active ? "Aktywny" : "Nieaktywny"}
                                        </span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <div className="flex justify-end gap-2">
                                            {(!isClubs || isAdmin) && (
                                                <button onClick={() => startEdit(item)} title="Edytuj" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100">
                                                    <Pencil size={15} />
                                                </button>
                                            )}
                                            {(!isClubs || isAdmin) && (
                                                <button onClick={() => toggleActive(item)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">
                                                    {item.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
                    Wyświetlone rekordy: {items.length}
                </div>
            </section>
        </div>
    );
}
// ==========================================
// MODUL KONKURENCJI
// ==========================================

const emptyCompetition = {
    code: "",
    name: "",
    type: "standard",
    discipline: "rifle",
    shots_count: "10",
    scored_shots: "10",
    max_points_per_series: "100",
    max_x10_per_series: "10",
    time_limit_seconds: "",
    price: "0.00",
};

function CompetitionModule({ token, user }) {
    const isAdmin = user?.role === "admin";

    const [items, setItems] = useState([]);
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [activeFilter, setActiveFilter] = useState("true");
    const [form, setForm] = useState(emptyCompetition);
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);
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

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams();

            if (search.trim()) params.set("q", search.trim());
            if (typeFilter !== "all") params.set("type", typeFilter);
            if (activeFilter !== "all") params.set("active", activeFilter);

            params.set("per_page", "100");

            const data = await api(`/api/competitions?${params}`);
            setItems(data.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, search, typeFilter, activeFilter]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const updateField = (field, value) => {
        setForm(current => ({ ...current, [field]: value }));
    };

    const startCreate = () => {
        setEditing(null);
        setForm(emptyCompetition);
        setError("");
        setMessage("");
        setShowForm(true);
    };

    const startEdit = item => {
        setEditing(item.id);
        setForm({
            code: item.code || "",
            name: item.name || "",
            type: item.type || "standard",
            discipline: item.discipline || "rifle",
            shots_count: String(item.shots_count ?? 10),
            scored_shots: String(item.scored_shots ?? 10),
            max_points_per_series: String(item.max_points_per_series ?? 100),
            max_x10_per_series: String(item.max_x10_per_series ?? 10),
            time_limit_seconds: item.time_limit_seconds == null
                ? ""
                : String(item.time_limit_seconds),
            price: ((item.price_cents || 0) / 100).toFixed(2),
        });
        setError("");
        setMessage("");
        setShowForm(true);
    };

    const saveCompetition = async event => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");

        try {
            const payload = {
                code: form.code.trim().toUpperCase(),
                name: form.name.trim(),
                type: form.type,
                discipline: form.discipline,
                shots_count: Number(form.shots_count),
                scored_shots: Number(form.scored_shots),
                max_points_per_series: Number(form.max_points_per_series),
                max_x10_per_series: Number(form.max_x10_per_series),
                time_limit_seconds: form.time_limit_seconds === ""
                    ? null
                    : Number(form.time_limit_seconds),
                price_cents: Math.round(Number(form.price.replace(",", ".")) * 100),
            };

            await api(
                editing
                    ? `/api/competitions/${editing}`
                    : "/api/competitions",
                {
                    method: editing ? "PUT" : "POST",
                    body: JSON.stringify(payload),
                }
            );

            setShowForm(false);
            setEditing(null);
            setForm(emptyCompetition);
            setMessage(editing
                ? "Konkurencja została zaktualizowana."
                : "Konkurencja została dodana."
            );
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const toggleActive = async item => {
        const action = item.is_active ? "dezaktywować" : "aktywować";

        if (!window.confirm(`Czy na pewno chcesz ${action} konkurencję „${item.name}”?`)) {
            return;
        }

        setError("");
        setMessage("");

        try {
            await api(`/api/competitions/${item.id}/active`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: !item.is_active }),
            });

            setMessage(item.is_active
                ? "Konkurencja została dezaktywowana."
                : "Konkurencja została aktywowana."
            );
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    };

    const formatPrice = cents =>
        `${((cents || 0) / 100).toFixed(2).replace(".", ",")} zł`;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                        Słownik konkurencji
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Konfiguracja konkurencji dostępnych podczas organizacji zawodów.
                    </p>
                </div>

                {isAdmin && (
                    <button
                        onClick={startCreate}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                        <Plus size={16} />
                        Dodaj konkurencję
                    </button>
                )}
            </div>

            {message && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    {message}
                </div>
            )}

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {showForm && isAdmin && (
                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div className="mb-5 flex items-center justify-between">
                        <div>
                            <h3 className="text-lg font-semibold text-slate-950">
                                {editing ? "Edytuj konkurencję" : "Nowa konkurencja"}
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                Parametry będą używane jako domyślna konfiguracja nowych zawodów.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={saveCompetition} className="space-y-5">
                        <div className="grid gap-4 md:grid-cols-2">
                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Kod konkurencji</span>
                                <input
                                    required
                                    maxLength={40}
                                    value={form.code}
                                    onChange={e => updateField("code", e.target.value.toUpperCase())}
                                    placeholder="np. PPN10"
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Nazwa konkurencji</span>
                                <input
                                    required
                                    maxLength={180}
                                    value={form.name}
                                    onChange={e => updateField("name", e.target.value)}
                                    placeholder="np. Pistolet pneumatyczny 10 strzałów"
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-900"
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Rodzaj konkurencji</span>
                                <select
                                    value={form.type}
                                    onChange={e => updateField("type", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                                >
                                    <option value="standard">Standardowa – punktowa</option>
                                    <option value="poper">POPER – czasowa</option>
                                </select>
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Dyscyplina</span>
                                <select
                                    required
                                    value={form.discipline}
                                    onChange={e => updateField("discipline", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                                >
                                    <option value="rifle">Karabin</option>
                                    <option value="pistol">Pistolet</option>
                                    <option value="shotgun">Strzelba</option>
                                </select>
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Cena za start (zł)</span>
                                <input
                                    required
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={form.price}
                                    onChange={e => updateField("price", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                />
                            </label>
                        </div>

                        <div className="border-t border-slate-100 pt-5">
                            <h4 className="mb-3 text-sm font-semibold text-slate-900">
                                Parametry konkurencji
                            </h4>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <label className="space-y-1.5">
                                    <span className="text-sm font-medium text-slate-700">Liczba strzałów</span>
                                    <input
                                        required
                                        type="number"
                                        min="1"
                                        max="1000"
                                        value={form.shots_count}
                                        onChange={e => updateField("shots_count", e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>

                                <label className="space-y-1.5">
                                    <span className="text-sm font-medium text-slate-700">Liczba ocenianych strzałów</span>
                                    <input
                                        required
                                        type="number"
                                        min="1"
                                        value={form.scored_shots}
                                        onChange={e => updateField("scored_shots", e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>

                                <label className="space-y-1.5">
                                    <span className="text-sm font-medium text-slate-700">Maks. punktów na serię</span>
                                    <input
                                        required
                                        type="number"
                                        min="1"
                                        value={form.max_points_per_series}
                                        onChange={e => updateField("max_points_per_series", e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>

                                <label className="space-y-1.5">
                                    <span className="text-sm font-medium text-slate-700">Maks. X10 na serię</span>
                                    <input
                                        required
                                        type="number"
                                        min="0"
                                        value={form.max_x10_per_series}
                                        onChange={e => updateField("max_x10_per_series", e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>

                                <label className="space-y-1.5">
                                    <span className="text-sm font-medium text-slate-700">Limit czasu (sekundy)</span>
                                    <input
                                        type="number"
                                        min="1"
                                        value={form.time_limit_seconds}
                                        onChange={e => updateField("time_limit_seconds", e.target.value)}
                                        placeholder="Brak limitu"
                                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                    />
                                </label>
                            </div>

                            {form.type === "poper" && (
                                <p className="mt-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
                                    POPER korzysta z osobnego systemu punktacji czasowej. Szczegółowe kary, bonusy i ustawienia toru dodamy w module obsługi wyników POPER.
                                </p>
                            )}
                        </div>

                        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                            >
                                Anuluj
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                                {saving ? "Zapisywanie..." : "Zapisz konkurencję"}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
                    <div className="relative min-w-[220px] flex-1">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            onKeyDown={e => e.key === "Enter" && loadData()}
                            placeholder="Szukaj kodu lub nazwy konkurencji..."
                            className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-900"
                        />
                    </div>

                    <select
                        value={typeFilter}
                        onChange={e => setTypeFilter(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                    >
                        <option value="all">Wszystkie rodzaje</option>
                        <option value="standard">Standardowe</option>
                        <option value="poper">POPER</option>
                    </select>

                    <select
                        value={activeFilter}
                        onChange={e => setActiveFilter(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                    >
                        <option value="true">Aktywne</option>
                        <option value="false">Nieaktywne</option>
                        <option value="all">Wszystkie statusy</option>
                    </select>

                    <button
                        onClick={loadData}
                        className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                    >
                        Szukaj
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            <tr>
                                <th className="px-5 py-3">Kod / nazwa</th>
                                <th className="px-5 py-3">Rodzaj</th>
                                <th className="px-5 py-3">Dyscyplina</th>
                                <th className="px-5 py-3">Parametry</th>
                                <th className="px-5 py-3">Cena</th>
                                <th className="px-5 py-3">Status</th>
                                {isAdmin && <th className="px-5 py-3 text-right">Akcje</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={isAdmin ? 7 : 6} className="px-5 py-10 text-center text-slate-500">
                                        Ładowanie konkurencji...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={isAdmin ? 7 : 6} className="px-5 py-10 text-center text-slate-500">
                                        Brak konkurencji do wyświetlenia.
                                    </td>
                                </tr>
                            ) : items.map(item => (
                                <tr key={item.id} className="hover:bg-slate-50/70">
                                    <td className="px-5 py-4">
                                        <p className="font-mono text-xs font-semibold text-slate-500">{item.code}</p>
                                        <p className="mt-1 font-semibold text-slate-900">{item.name}</p>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                            item.type === "poper"
                                                ? "bg-amber-50 text-amber-700"
                                                : "bg-blue-50 text-blue-700"
                                        }`}>
                                            {item.type === "poper" ? "POPER" : "Standardowa"}
                                        </span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                                            {{
                                                rifle: "Karabin",
                                                pistol: "Pistolet",
                                                shotgun: "Strzelba",
                                            }[item.discipline] || "Nieprzypisana"}
                                        </span>
                                    </td>
                                    <td className="px-5 py-4 text-slate-600">
                                        {item.type === "poper"
                                            ? `${item.shots_count} strzałów · konkurencja czasowa`
                                            : `${item.scored_shots}/${item.shots_count} strzałów · ${item.max_points_per_series} pkt · ${item.max_x10_per_series} X10`
                                        }
                                    </td>
                                    <td className="px-5 py-4 font-semibold text-slate-800">
                                        {formatPrice(item.price_cents)}
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                            item.is_active
                                                ? "bg-emerald-50 text-emerald-700"
                                                : "bg-slate-100 text-slate-500"
                                        }`}>
                                            {item.is_active ? "Aktywna" : "Nieaktywna"}
                                        </span>
                                    </td>
                                    {isAdmin && (
                                        <td className="px-5 py-4">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => startEdit(item)}
                                                    title="Edytuj"
                                                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                                >
                                                    <Pencil size={15} />
                                                </button>
                                                <button
                                                    onClick={() => toggleActive(item)}
                                                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                                >
                                                    {item.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
                    Wyświetlone rekordy: {items.length}
                </div>
            </section>
        </div>
    );
}


// ==========================================
// MODUL ZAWODOW
// ==========================================

function EventModule({ token, user }) {
    const isAdmin = user?.role === "admin";

    const [events, setEvents] = useState([]);
    const [competitions, setCompetitions] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [selected, setSelected] = useState({});
    const [details, setDetails] = useState(null);

    const emptyForm = {
        name: "",
        location: "",
        start_date: "",
        end_date: "",
        organizer_name: "",
        organizer_address: "",
    };

    const [form, setForm] = useState(emptyForm);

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

    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams({ per_page: "100" });
            if (search.trim()) params.set("q", search.trim());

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
    }, [api, search]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    function updateForm(field, value) {
        setForm(current => ({ ...current, [field]: value }));
    }

    function startCreate() {
        setEditing(null);
        setForm({ ...emptyForm });
        setSelected({});
        setDetails(null);
        setError("");
        setMessage("");
        setShowForm(true);
    }

    async function startEdit(event) {
        setError("");
        setMessage("");

        try {
            const response = await api(`/api/events/${event.id}`);
            const data = response;

            setEditing(data);
            setForm({
                name: data.name || "",
                location: data.location || "",
                start_date: data.start_date?.substring(0, 10) || "",
                end_date: data.end_date?.substring(0, 10) || "",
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
            setDetails(null);
            setShowForm(true);
        } catch (err) {
            setError(err.message);
        }
    }

    function toggleCompetition(id) {
        setSelected(current => {
            const next = { ...current };
            const old = next[id];

            if (old?.checked) {
                if (old.existing) return current;
                delete next[id];
            } else {
                next[id] = {
                    checked: true,
                    series_count: 1,
                    existing: false,
                };
            }

            return next;
        });
    }

    function changeSeries(id, value) {
        setSelected(current => ({
            ...current,
            [id]: {
                ...current[id],
                series_count: Math.max(1, Math.min(100, Number(value) || 1)),
            },
        }));
    }

    async function saveEvent(event) {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");

        try {
            const payload = {
                ...form,
                end_date: form.end_date || null,
                competitions: Object.entries(selected)
                    .filter(([, value]) => value.checked)
                    .map(([id, value]) => ({
                        competition_id: Number(id),
                        series_count: value.series_count,
                    })),
            };

            if (editing) {
                await api(`/api/events/${editing.id}`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                });
                setMessage("Zawody zostały zaktualizowane.");
            } else {
                await api("/api/events", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                setMessage("Zawody zostały utworzone.");
            }

            setShowForm(false);
            setEditing(null);
            setForm({ ...emptyForm });
            setSelected({});
            await loadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function changeEventState(event, endpoint, payload = {}, method = "PATCH") {
        const confirmation = endpoint.includes("complete")
            ? window.confirm("Czy na pewno zakończyć te zawody? Rejestracja zostanie zamknięta.")
            : true;

        if (!confirmation) return;

        setError("");
        setMessage("");

        try {
            await api(`/api/events/${event.id}/${endpoint}`, {
                method,
                body: JSON.stringify(payload),
            });

            setMessage("Status zawodów został zmieniony.");
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    }

    async function showDetails(event) {
        setError("");

        try {
            const data = await api(`/api/events/${event.id}`);
            setDetails(data);
            setShowForm(false);
        } catch (err) {
            setError(err.message);
        }
    }

    function statusLabel(status) {
        const labels = {
            draft: "Projekt",
            in_progress: "W trakcie",
            completed: "Zakończone",
        };
        return labels[status] || status;
    }

    function registrationLabel(status) {
        return status === "open" ? "Otwarta" : "Zamknięta";
    }

    function formatDate(date) {
        if (!date) return "—";
        return new Date(`${date.substring(0, 10)}T12:00:00`).toLocaleDateString("pl-PL");
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                        Zawody
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Twórz zawody, konfiguruj konkurencje i zarządzaj rejestracją.
                    </p>
                </div>

                {isAdmin && (
                    <button
                        onClick={startCreate}
                        className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                        <Plus size={17} />
                        Nowe zawody
                    </button>
                )}
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                </div>
            )}

            {message && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    {message}
                </div>
            )}

            {showForm && (
                <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                        <div>
                            <h3 className="font-semibold text-slate-950">
                                {editing ? "Edycja zawodów" : "Tworzenie nowych zawodów"}
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                                Podstawowe informacje i konfiguracja konkurencji.
                            </p>
                        </div>
                        <button
                            onClick={() => setShowForm(false)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={saveEvent} className="space-y-6 p-6">
                        <div className="grid gap-4 md:grid-cols-2">
                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Nazwa zawodów *</span>
                                <input
                                    required
                                    maxLength={200}
                                    value={form.name}
                                    onChange={e => updateForm("name", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                                    placeholder="np. Zawody o Puchar..."
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Miejsce *</span>
                                <input
                                    required
                                    maxLength={200}
                                    value={form.location}
                                    onChange={e => updateForm("location", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                                    placeholder="Miejscowość / strzelnica"
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Data rozpoczęcia *</span>
                                <input
                                    required
                                    type="date"
                                    value={form.start_date}
                                    onChange={e => updateForm("start_date", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Data zakończenia</span>
                                <input
                                    type="date"
                                    min={form.start_date || undefined}
                                    value={form.end_date}
                                    onChange={e => updateForm("end_date", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Organizator</span>
                                <input
                                    maxLength={200}
                                    value={form.organizer_name}
                                    onChange={e => updateForm("organizer_name", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                                    placeholder="Nazwa organizatora"
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-sm font-medium text-slate-700">Adres organizatora</span>
                                <input
                                    maxLength={255}
                                    value={form.organizer_address}
                                    onChange={e => updateForm("organizer_address", e.target.value)}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500"
                                    placeholder="Adres"
                                />
                            </label>
                        </div>

                        <div className="border-t border-slate-100 pt-5">
                            <div className="mb-4">
                                <h4 className="font-semibold text-slate-900">Konkurencje na zawodach</h4>
                                <p className="mt-1 text-xs text-slate-500">
                                    Zaznacz konkurencje i ustaw liczbę serii. Domyślnie jedna seria.
                                </p>
                            </div>

                            {competitions.length === 0 ? (
                                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                                    Brak aktywnych konkurencji w słowniku. Najpierw dodaj je w module Konkurencje.
                                </p>
                            ) : (
                                <div className="overflow-hidden rounded-xl border border-slate-200">
                                    {competitions.map(competition => {
                                        const choice = selected[competition.id];
                                        const checked = Boolean(choice?.checked);

                                        return (
                                            <div
                                                key={competition.id}
                                                className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 last:border-0 hover:bg-slate-50/70"
                                            >
                                                <label className="flex min-w-0 flex-1 items-center gap-3">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        disabled={Boolean(choice?.existing)}
                                                        onChange={() => toggleCompetition(competition.id)}
                                                        className="h-4 w-4 rounded border-slate-300"
                                                    />
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-semibold text-slate-900">
                                                            {competition.name}
                                                        </span>
                                                        <span className="mt-0.5 block text-xs text-slate-500">
                                                            {competition.code} · {competition.type === "poper" ? "POPER" : "Standardowa"} · {(competition.price_cents / 100).toFixed(2).replace(".", ",")} zł
                                                        </span>
                                                    </span>
                                                </label>

                                                {checked && (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs text-slate-500">Liczba serii</span>
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max="100"
                                                            value={choice.series_count}
                                                            disabled={Boolean(choice.existing)}
                                                            onChange={e => changeSeries(competition.id, e.target.value)}
                                                            className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-center text-sm"
                                                        />
                                                        {choice.existing && (
                                                            <span className="text-xs text-slate-400">Przypisana</span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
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
                </section>
            )}

            {details && (
                <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                        <div>
                            <h3 className="font-semibold text-slate-950">{details.name}</h3>
                            <p className="mt-1 text-sm text-slate-500">
                                {details.location} · {formatDate(details.start_date)}
                            </p>
                        </div>
                        <button
                            onClick={() => setDetails(null)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="grid gap-4 p-6 sm:grid-cols-3">
                        <div className="rounded-xl bg-slate-50 p-4">
                            <p className="text-xs text-slate-500">Status zawodów</p>
                            <p className="mt-1 font-semibold text-slate-900">{statusLabel(details.status)}</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-4">
                            <p className="text-xs text-slate-500">Rejestracja</p>
                            <p className="mt-1 font-semibold text-slate-900">{registrationLabel(details.registration_status)}</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-4">
                            <p className="text-xs text-slate-500">Zarejestrowani zawodnicy</p>
                            <p className="mt-1 font-semibold text-slate-900">{details.registrations_count ?? 0}</p>
                        </div>
                    </div>

                    <div className="px-6 pb-6">
                        <h4 className="mb-3 text-sm font-semibold text-slate-900">Konkurencje</h4>
                        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                            {(details.event_competitions || []).length === 0 ? (
                                <p className="p-4 text-sm text-slate-500">Nie przypisano jeszcze konkurencji.</p>
                            ) : details.event_competitions.map(item => (
                                <div key={item.id} className="flex items-center justify-between gap-3 p-4">
                                    <div>
                                        <p className="text-sm font-medium text-slate-900">
                                            {item.competition?.name || item.configuration_snapshot?.name || "Konkurencja"}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {item.series_count} serii
                                        </p>
                                    </div>
                                    <span className="text-sm font-semibold text-slate-700">
                                        {((item.price_cents || 0) / 100).toFixed(2).replace(".", ",")} zł
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                    <div>
                        <h3 className="font-semibold text-slate-950">Lista zawodów</h3>
                        <p className="mt-1 text-xs text-slate-500">Wszystkie utworzone wydarzenia</p>
                    </div>

                    <div className="flex gap-2">
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Szukaj zawodów..."
                                className="w-56 rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-500"
                            />
                        </div>
                        <button
                            onClick={loadData}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                            title="Odśwież"
                        >
                            <RefreshCw size={17} />
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            <tr>
                                <th className="px-5 py-3">Nazwa zawodów</th>
                                <th className="px-5 py-3">Termin i miejsce</th>
                                <th className="px-5 py-3">Konkurencje</th>
                                <th className="px-5 py-3">Status</th>
                                <th className="px-5 py-3">Rejestracja</th>
                                <th className="px-5 py-3 text-right">Akcje</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="6" className="p-10 text-center text-slate-500">Ładowanie zawodów...</td></tr>
                            ) : events.length === 0 ? (
                                <tr><td colSpan="6" className="p-10 text-center text-slate-500">Brak zawodów do wyświetlenia.</td></tr>
                            ) : events.map(event => (
                                <tr key={event.id} className="hover:bg-slate-50/70">
                                    <td className="px-5 py-4">
                                        <p className="font-semibold text-slate-900">{event.name}</p>
                                        {event.is_active && (
                                            <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                                Aktywne
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-5 py-4 text-slate-600">
                                        <p>{formatDate(event.start_date)}</p>
                                        <p className="mt-1 text-xs text-slate-400">{event.location}</p>
                                    </td>
                                    <td className="px-5 py-4 text-slate-600">
                                        {event.event_competitions_count ?? 0}
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                                            {statusLabel(event.status)}
                                        </span>
                                    </td>
                                    <td className="px-5 py-4 text-slate-600">
                                        {registrationLabel(event.registration_status)}
                                    </td>
                                    <td className="px-5 py-4">
                                        <div className="flex flex-wrap justify-end gap-2">
                                            <button
                                                onClick={() => showDetails(event)}
                                                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                            >
                                                Szczegóły
                                            </button>

                                            {isAdmin && event.status !== "completed" && (
                                                <button
                                                    onClick={() => startEdit(event)}
                                                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                                                    title="Edytuj"
                                                >
                                                    <Pencil size={15} />
                                                </button>
                                            )}

                                            {event.status !== "completed" && (
                                                <>
                                                    <button
                                                        onClick={() => changeEventState(
                                                            event,
                                                            "active",
                                                            { is_active: !event.is_active }
                                                        )}
                                                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                                    >
                                                        {event.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                    </button>

                                                    <button
                                                        onClick={() => changeEventState(
                                                            event,
                                                            "registration",
                                                            { registration_status: event.registration_status === "open" ? "closed" : "open" }
                                                        )}
                                                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                                    >
                                                        {event.registration_status === "open" ? "Zamknij zapisy" : "Otwórz zapisy"}
                                                    </button>

                                                    <button
                                                        onClick={() => changeEventState(event, "complete", {}, "POST")}
                                                        className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                                                    >
                                                        Zakończ
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
                    Wyświetlone zawody: {events.length}
                </div>
            </section>
        </div>
    );
}

// Wspolny punkt wejscia do modulow
export default function DataModule(props) {
    if (props.page === "Dyplomy") {
        return <DiplomasModule token={props.token} />;
    }
    if (props.page === "Komunikaty") {
        return <EventDocumentsModule token={props.token} user={props.user} />;
    }
    if (props.page === "Zawody") {
        return <EventsPage {...props} />;
    }
    if (props.page === "Wyniki") {
        return <ResultsModule token={props.token} user={props.user} eventId={props.selectedEventId} />;
    }
    if (props.page === "Rejestracja") {
        return <RegistrationModule token={props.token} user={props.user} initialEventId={props.selectedEventId} />;
    }
    if (props.page === "Konkurencje") {
        return <CompetitionModule token={props.token} user={props.user} />;
    }
    if (props.page === "Sędziowie") {
        return <RefereesModule token={props.token} user={props.user} />;
    }

    return <DataModuleContent {...props} />;
}



