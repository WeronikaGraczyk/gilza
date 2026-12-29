import React, { useEffect, useState } from "react";
import {
    LayoutDashboard,
    Trophy,
    Users,
    Building2,
    CalendarDays,
    ClipboardList,
    CreditCard,
    Target,
    FileText,
    Award,
    UserRound,
    Settings,
    Search,
    Bell,
    Plus,
    ChevronDown,
    Activity,
    BarChart3,
    ArrowUpRight,
    LogOut,
    LockKeyhole,
    Pencil,
    UserPlus,
    Save,
    X,
    RefreshCw,
    Wallet,
    Menu,
    CheckCircle2,
    AlertCircle,
    CalendarClock,
    MapPin,
    Clock,
    UserCircle,
} from "lucide-react";
import { createRoot } from "react-dom/client";

import EventDocumentsModule from "@/event-documents";
import { TooltipProvider } from "@/components/ui/tooltip";
import DataModule from "@/modules";
import ClubFeesModule from "@/club-fees";
import AthleteImportModule from "@/athlete-import";
import RefereesModule from "@/referees";
import DiplomasModule from "@/diplomas";
import DiplomaTemplatesModule from "@/diploma-templates";
import PaymentsModule from "@/payments";
import ReportsModule from "@/reports";
import SettingsModule from "@/settings";
import ClosureModule from "@/closure";
import useModalEscape from "./hooks/use-modal-escape";

const navigation = [
    {
        title: "MENU GŁÓWNE",
        items: [
            { label: "Pulpit", icon: LayoutDashboard, active: true },
            { label: "Zawody", icon: Trophy },
            { label: "Zawodnicy", icon: Users },
            { label: "Kluby", icon: Building2 },
            { label: "Konkurencje", icon: Target },
        ],
    },
    {
        title: "OBSŁUGA ZAWODÓW",
        items: [
            { label: "Rejestracja", icon: ClipboardList },
            { label: "Płatności", icon: CreditCard },
            { label: "Wyniki", icon: Activity },
            { label: "Raporty", icon: BarChart3 },

            { label: "Dyplomy", icon: Award },
            { label: "Szablony dyplomów", icon: Award, adminOnly: true },
            { label: "Komunikaty", icon: FileText, adminOnly: true },
        ],
    },
    {
        title: "ADMINISTRACJA",
        items: [
            { label: "Sędziowie", icon: UserRound },
            { label: "Ustawienia", icon: Settings },
{ label: "Opłaty klubowe", icon: Wallet, adminOnly: true },
            { label: "Import zawodników", icon: Users, adminOnly: true },
            { label: "Zamykanie zawodów", icon: LockKeyhole, adminOnly: true },
        ],
    },
];



function Sidebar({ user, page, setPage, onLogout, mobileOpen = false, onClose }) {
    return (
        <>
            {mobileOpen && (
                <button
                    type="button"
                    className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] md:hidden"
                    onClick={onClose}
                    aria-label="Zamknij menu"
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-[#2d416e] bg-[#172554] text-white shadow-xl shadow-[#172554]/10 transition-transform duration-200 ${
                    mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
                }`}
            >
                {/* Logo */}
                <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-[#2d416e] px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F97316] text-white shadow-md shadow-orange-950/20">
                            <Target size={23} strokeWidth={2} />
                        </div>

                        <div>
                            <div className="text-xl font-bold tracking-tight text-white">
                                GILZA
                            </div>
                            <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-blue-100/70">
                                System zawodów
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Zamknij menu"
                        className="rounded-lg p-2 text-blue-100 transition hover:bg-[#253b70] hover:text-white md:hidden"
                    >
                        <X size={19} />
                    </button>
                </div>

                {/* Nawigacja */}
                <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
                    {navigation.map(group => {
                        const visibleItems = group.items.filter(
                            item => !item.adminOnly || user?.role === "admin"
                        );

                        if (!visibleItems.length) return null;

                        return (
                            <div key={group.title}>
                                <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.17em] text-blue-200/50">
                                    {group.title}
                                </p>

                                <div className="space-y-1">
                                    {visibleItems.map(item => {
                                        const selected = page === item.label;
                                        const Icon = item.icon;

                                        return (
                                            <button
                                                key={item.label}
                                                type="button"
                                                onClick={() => {
                                                    setPage(item.label);
                                                    onClose?.();
                                                }}
                                                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-all duration-150 ${
                                                    selected
                                                        ? "bg-[#F97316] text-white shadow-md shadow-orange-950/20"
                                                        : "text-blue-100 hover:bg-[#253b70] hover:text-white"
                                                }`}
                                            >
                                                <Icon
                                                    size={17}
                                                    strokeWidth={selected ? 2.2 : 1.8}
                                                    className={
                                                        selected
                                                            ? "text-white"
                                                            : "text-blue-200/70 group-hover:text-white"
                                                    }
                                                />

                                                <span className="flex-1">
                                                    {item.label}
                                                </span>

                                                {selected && (
                                                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </nav>

                {/* Użytkownik i wylogowanie */}
                <div className="shrink-0 border-t border-[#2d416e] p-4">
                    <div className="mb-3 flex items-center gap-3 rounded-xl border border-white/5 bg-[#253b70] p-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-sm font-bold text-white shadow-sm">
                            {(user?.name || "U").charAt(0).toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">
                                {user?.name || "Użytkownik"}
                            </p>
                            <p className="text-xs text-blue-100/65">
                                {user?.role === "admin" ? "Administrator" : "Operator"}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-blue-100 transition hover:bg-[#253b70] hover:text-white"
                    >
                        <LogOut size={17} />
                        Wyloguj się
                    </button>
                </div>
            </aside>
        </>
    );
}


function StatCard({ title, value, description, icon: Icon }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">{title}</p>
                <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                    <Icon size={19} />
                </div>
            </div>
            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
                {value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
    );
}


// Wspolna komunikacja z API
async function apiRequest(url, token, options = {}) {
    const headers = {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
    };

    const response = await fetch(url, {
        ...options,
        headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const validationError = data.errors
            ? Object.values(data.errors).flat()[0]
            : null;

        throw new Error(validationError || data.message || "Wystąpił błąd komunikacji z serwerem.");
    }

    return data;
}

function EmptyState({ title, description }) {
    return (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <Users size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold text-slate-800">{title}</p>
            <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
    );
}

function AthletesPage({ token }) {
    const [athletes, setAthletes] = useState([]);
    const [clubs, setClubs] = useState([]);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("true");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [warnings, setWarnings] = useState([]);
    const [modal, setModal] = useState(false);
    useModalEscape(modal, () => setModal(false));
    const [editingId, setEditingId] = useState(null);
    const [historyAthlete, setHistoryAthlete] = useState(null);
    const [membershipHistory, setMembershipHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");

const [hasPublicAnnouncements, setHasPublicAnnouncements] = useState(false);

useEffect(() => {
    let cancelled = false;

    fetch("/api/public/announcements", {
        headers: { Accept: "application/json" },
    })
        .then(response => {
            if (!response.ok) throw new Error("Nie udało się pobrać komunikatów");
            return response.json();
        })
        .then(data => {
            if (!cancelled) {
                setHasPublicAnnouncements(
                    Array.isArray(data.data) && data.data.length > 0
                );
            }
        })
        .catch(() => {
            if (!cancelled) setHasPublicAnnouncements(false);
        });

    return () => {
        cancelled = true;
    };
}, []);

    const emptyForm = {
        first_name: "",
        last_name: "",
        club_id: "",
        license_number: "",
        numeric_license_number: "",
        card_uid: "",
        phone: "",
        email: "",
    };

    const [form, setForm] = useState(emptyForm);

    async function loadAthletes() {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams({
                q: search,
                active: filter,
                per_page: "100",
            });

            const data = await apiRequest(`/api/athletes?${params}`, token);
            setAthletes(data.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function loadClubs() {
        try {
            const data = await apiRequest("/api/clubs?active=true&per_page=100", token);
            setClubs(data.data || []);
        } catch (err) {
            setError(err.message);
        }
    }

    useEffect(() => {
        loadAthletes();
        loadClubs();
    }, []);

    function openNew() {
        setEditingId(null);
        setForm(emptyForm);
        setWarnings([]);
        setError("");
        setSuccess("");
        setModal(true);
    }

    function openEdit(athlete) {
        setEditingId(athlete.id);
        setForm({
            first_name: athlete.first_name || "",
            last_name: athlete.last_name || "",
            club_id: String(athlete.club_id || ""),
            license_number: athlete.license_number || "",
            numeric_license_number: athlete.numeric_license_number || "",
            card_uid: athlete.card_uid || "",
            phone: athlete.phone || "",
            email: athlete.email || "",
        });
        setWarnings([]);
        setError("");
        setSuccess("");
        setModal(true);
    }

    function updateField(event) {
        const { name, value } = event.target;
        setForm(previous => ({ ...previous, [name]: value }));
    }

    async function submitForm(event) {
        event.preventDefault();
        setError("");
        setSuccess("");
        setWarnings([]);

        try {
            const payload = {
                ...form,
                club_id: Number(form.club_id),
                numeric_license_number: form.numeric_license_number || null,
                card_uid: form.card_uid || null,
                phone: form.phone || null,
                email: form.email || null,
            };

            const data = await apiRequest(
                editingId ? `/api/athletes/${editingId}` : "/api/athletes",
                token,
                {
                    method: editingId ? "PUT" : "POST",
                    body: JSON.stringify(payload),
                }
            );

            setWarnings(data.warnings || []);
            setSuccess(data.message || "Zapisano zawodnika.");
            setModal(false);
            await loadAthletes();
        } catch (err) {
            setError(err.message);
        }
    }

    async function toggleActive(athlete) {
        const next = !athlete.is_active;
        const question = next
            ? `Czy aktywować zawodnika ${athlete.first_name} ${athlete.last_name}?`
            : `Czy dezaktywować zawodnika ${athlete.first_name} ${athlete.last_name}?`;

        if (!window.confirm(question)) return;

        try {
            await apiRequest(`/api/athletes/${athlete.id}/active`, token, {
                method: "PATCH",
                body: JSON.stringify({ is_active: next }),
            });
            setSuccess(next ? "Zawodnik aktywowany." : "Zawodnik dezaktywowany.");
            await loadAthletes();
        } catch (err) {
            setError(err.message);
        }
    }


    async function openMembershipHistory(athlete) {
        setHistoryAthlete(athlete);
        setMembershipHistory([]);
        setHistoryError("");
        setHistoryLoading(true);

        try {
            const data = await apiRequest(
                `/api/athletes/${athlete.id}/memberships`,
                token
            );

            setMembershipHistory(data.memberships || []);
        } catch (err) {
            setHistoryError(err.message);
        } finally {
            setHistoryLoading(false);
        }
    }

    function formatHistoryDate(value) {
        if (!value) return "—";

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;

        return date.toLocaleDateString("pl-PL");
    }

    function formatHistoryMoney(value) {
        return (
            (Number(value || 0) / 100).toLocaleString("pl-PL", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            }) + " zł"
        );
    }
    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-950">Zawodnicy</h2>
                    <p className="mt-1 text-sm text-slate-500">Baza zawodników zarejestrowanych w systemie.</p>
                </div>
                <button onClick={openNew} className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
                    <UserPlus size={17} /> Dodaj zawodnika
                </button>
            </div>

            {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}
            {warnings.map((warning, index) => (
                <div key={index} className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{warning}</div>
            ))}

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <form onSubmit={(event) => { event.preventDefault(); loadAthletes(); }} className="flex flex-wrap gap-3">
                    <div className="relative min-w-[220px] flex-1">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                            placeholder="Szukaj: nazwisko, licencja, klub..."
                            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-slate-500"
                        />
                    </div>
                    <select value={filter} onChange={event => setFilter(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
                        <option value="true">Aktywni</option>
                        <option value="false">Nieaktywni</option>
                    </select>
                    <button type="submit" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">Szukaj</button>
                    <button type="button" onClick={() => { setSearch(""); setFilter("true"); }} className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100" title="Wyczyść filtry">
                        <RefreshCw size={17} />
                    </button>
                </form>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <p className="text-sm font-semibold text-slate-800">Lista zawodników</p>
                    <span className="text-xs text-slate-500">{athletes.length} wyników</span>
                </div>

                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-500">Ładowanie zawodników...</div>
                ) : athletes.length === 0 ? (
                    <div className="p-5">
                        <EmptyState title="Brak zawodników" description="Zmień kryteria wyszukiwania lub dodaj pierwszego zawodnika." />
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">Zawodnik</th>
                                    <th className="px-5 py-3 font-semibold">Klub</th>
                                    <th className="px-5 py-3 font-semibold">Numer licencji</th>
                                    <th className="px-5 py-3 font-semibold">Status</th>
                                    <th className="px-5 py-3 text-right font-semibold">Akcje</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {athletes.map(athlete => (
                                    <tr key={athlete.id} className="hover:bg-slate-50/70">
                                        <td className="px-5 py-3.5">
                                            <p className="font-semibold text-slate-900">{athlete.first_name} {athlete.last_name}</p>
                                            <p className="mt-0.5 text-xs text-slate-400">{athlete.email || athlete.phone || "—"}</p>
                                        </td>
                                        <td className="px-5 py-3.5 text-slate-600">{athlete.club?.short_name || athlete.club?.name || "—"}</td>
                                        <td className="px-5 py-3.5 font-mono text-xs text-slate-700">{athlete.license_number}</td>
                                        <td className="px-5 py-3.5">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${athlete.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                                {athlete.is_active ? "Aktywny" : "Nieaktywny"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => openEdit(athlete)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100" title="Edytuj">
                                                    <Pencil size={15} />
                                                </button>
                                                <button onClick={() => toggleActive(athlete)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">
                                                    {athlete.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>


            {modal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
                    <div className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <h3 className="font-bold text-slate-950">{editingId ? "Edytuj zawodnika" : "Dodaj zawodnika"}</h3>
                                <p className="mt-1 text-xs text-slate-500">Pola oznaczone * są wymagane.</p>
                            </div>
                            <button onClick={() => setModal(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={19} /></button>
                        </div>

                        <form onSubmit={submitForm} className="space-y-5 p-6">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="text-sm font-medium text-slate-700">Imię *
                                    <input required name="first_name" value={form.first_name} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                                </label>
                                <label className="text-sm font-medium text-slate-700">Nazwisko *
                                    <input required name="last_name" value={form.last_name} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                                </label>
                                <label className="text-sm font-medium text-slate-700 sm:col-span-2">Klub *
                                    <select required name="club_id" value={form.club_id} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500">
                                        <option value="">Wybierz klub</option>
                                        {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
                                    </select>
                                    {clubs.length === 0 && <span className="mt-1 block text-xs text-amber-700">Najpierw dodaj aktywny klub.</span>}
                                </label>
                                <label className="text-sm font-medium text-slate-700">Numer licencji *
                                    <input required name="license_number" value={form.license_number} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                                </label>
                                <label className="text-sm font-medium text-slate-700">Numer licencji (cyfrowy)
                                    <input name="numeric_license_number" value={form.numeric_license_number} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                                </label>
                                <label className="text-sm font-medium text-slate-700">UID karty
                                    <input name="card_uid" value={form.card_uid} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                                </label>
                                <label className="text-sm font-medium text-slate-700">Telefon
                                    <input name="phone" value={form.phone} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                                </label>
                                <label className="text-sm font-medium text-slate-700 sm:col-span-2">E-mail
                                    <input type="email" name="email" value={form.email} onChange={updateField} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                                </label>
                            </div>

                            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                <button type="button" onClick={() => setModal(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600">Anuluj</button>
                                <button type="submit" className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
                                    <Save size={16} /> Zapisz zawodnika
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function ClubsPage({ token, user }) {
    const [clubs, setClubs] = useState([]);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("true");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [modal, setModal] = useState(false);
    useModalEscape(modal, () => setModal(false));
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState({
        name: "",
        short_name: "",
        pzss_club_id: "",
        city: "",
    });

    const isAdmin = user?.role === "admin";

    async function loadClubs() {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams({
                q: search,
                active: filter,
                per_page: "100",
            });

            const data = await apiRequest(`/api/clubs?${params}`, token);
            setClubs(data.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadClubs();
    }, []);

    function openNew() {
        setEditingId(null);
        setForm({ name: "", short_name: "", pzss_club_id: "", city: "" });
        setError("");
        setModal(true);
    }

    function openEdit(club) {
        setEditingId(club.id);
        setForm({
            name: club.name || "",
            short_name: club.short_name || "",
            pzss_club_id: club.pzss_club_id || "",
            city: club.city || "",
        });
        setError("");
        setModal(true);
    }

    async function submitForm(event) {
        event.preventDefault();
        setError("");
        setSuccess("");

        try {
            const data = await apiRequest(
                editingId ? `/api/clubs/${editingId}` : "/api/clubs",
                token,
                {
                    method: editingId ? "PUT" : "POST",
                    body: JSON.stringify({
                        ...form,
                        short_name: form.short_name || null,
                        pzss_club_id: form.pzss_club_id || null,
                        city: form.city || null,
                    }),
                }
            );

            setSuccess(data.message || "Zapisano klub.");
            setModal(false);
            await loadClubs();
        } catch (err) {
            setError(err.message);
        }
    }

    async function toggleActive(club) {
        const next = !club.is_active;

        if (!window.confirm(`${next ? "Aktywować" : "Dezaktywować"} klub ${club.name}?`)) return;

        try {
            const data = await apiRequest(`/api/clubs/${club.id}/active`, token, {
                method: "PATCH",
                body: JSON.stringify({ is_active: next }),
            });
            setSuccess(data.message);
            await loadClubs();
        } catch (err) {
            setError(err.message);
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-950">Kluby</h2>
                    <p className="mt-1 text-sm text-slate-500">Słownik klubów wykorzystywany w bazie zawodników.</p>
                </div>
                {isAdmin && (
                    <button onClick={openNew} className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
                        <Plus size={17} /> Dodaj klub
                    </button>
                )}
            </div>

            {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <form onSubmit={(event) => { event.preventDefault(); loadClubs(); }} className="flex flex-wrap gap-3">
                    <div className="relative min-w-[220px] flex-1">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Szukaj klubu lub miejscowości..." className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-slate-500" />
                    </div>
                    <select value={filter} onChange={event => setFilter(event.target.value)} className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
                        <option value="true">Aktywne</option>
                        <option value="false">Nieaktywne</option>
                    </select>
                    <button type="submit" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">Szukaj</button>
                </form>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <p className="text-sm font-semibold text-slate-800">Lista klubów</p>
                    <span className="text-xs text-slate-500">{clubs.length} wyników</span>
                </div>

                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-500">Ładowanie klubów...</div>
                ) : clubs.length === 0 ? (
                    <div className="p-5"><EmptyState title="Brak klubów" description="Nie znaleziono klubów dla wybranych kryteriów." /></div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">Nazwa klubu</th>
                                    <th className="px-5 py-3 font-semibold">Skrót</th>
                                    <th className="px-5 py-3 font-semibold">Miejscowość</th>
                                    <th className="px-5 py-3 font-semibold">Zawodnicy</th>
                                    <th className="px-5 py-3 font-semibold">Status</th>
                                    {isAdmin && <th className="px-5 py-3 text-right font-semibold">Akcje</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {clubs.map(club => (
                                    <tr key={club.id} className="hover:bg-slate-50/70">
                                        <td className="px-5 py-3.5 font-semibold text-slate-900">{club.name}</td>
                                        <td className="px-5 py-3.5 text-slate-600">{club.short_name || "—"}</td>
                                        <td className="px-5 py-3.5 text-slate-600">{club.city || "—"}</td>
                                        <td className="px-5 py-3.5 text-slate-600">{club.athletes_count ?? 0}</td>
                                        <td className="px-5 py-3.5">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${club.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                                {club.is_active ? "Aktywny" : "Nieaktywny"}
                                            </span>
                                        </td>
                                        {isAdmin && (
                                            <td className="px-5 py-3.5">
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => openEdit(club)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100" title="Edytuj">
                                                        <Pencil size={15} />
                                                    </button>
                                                    <button onClick={() => toggleActive(club)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">
                                                        {club.is_active ? "Dezaktywuj" : "Aktywuj"}
                                                    </button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {modal && isAdmin && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="font-bold text-slate-950">{editingId ? "Edytuj klub" : "Dodaj klub"}</h3>
                            <button onClick={() => setModal(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={19} /></button>
                        </div>
                        <form onSubmit={submitForm} className="space-y-4 p-6">
                            <label className="block text-sm font-medium text-slate-700">Nazwa klubu *
                                <input required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                            </label>
                            <label className="block text-sm font-medium text-slate-700">Skrót klubu
                                <input value={form.short_name} onChange={event => setForm({ ...form, short_name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                            </label>
                            <label className="block text-sm font-medium text-slate-700">ID klubu PZSS
                                <input value={form.pzss_club_id} onChange={event => setForm({ ...form, pzss_club_id: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                            </label>
                            <label className="block text-sm font-medium text-slate-700">Miejscowość
                                <input value={form.city} onChange={event => setForm({ ...form, city: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-slate-500" />
                            </label>
                            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                <button type="button" onClick={() => setModal(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600">Anuluj</button>
                                <button type="submit" className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"><Save size={16} /> Zapisz klub</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function Dashboard({ user, onLogout, page, onNavigate, token }) {
    const [selectedEventId, setSelectedEventId] = useState("");
    const [dashboardData, setDashboardData] = useState(null);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);

    const [mobileOpen, setMobileOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);

    const [dismissingKey, setDismissingKey] = useState(null);

    const loadDashboard = async () => {
        setDashboardLoading(true);
        setDashboardError("");

        try {
            const data = await apiRequest("/api/dashboard", token);
            setDashboardData(data);
        } catch (error) {
            setDashboardError(error.message || "Nie udało się pobrać danych pulpitu.");
        } finally {
            setDashboardLoading(false);
        }
    };

    useEffect(() => {
        if (page === "Pulpit") {
            loadDashboard();
        }
    }, [page, token, refreshKey]);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setSearchResults([]);
            setSearchLoading(false);
            return;
        }

        const timeout = setTimeout(async () => {
            setSearchLoading(true);

            try {
                const data = await apiRequest(
                    `/api/dashboard/search?q=${encodeURIComponent(searchQuery.trim())}`,
                    token
                );

                setSearchResults(data.results || []);
            } catch {
                setSearchResults([]);
            } finally {
                setSearchLoading(false);
            }
        }, 300);

        return () => clearTimeout(timeout);
    }, [searchQuery, token]);

    const formatDate = (value) => {
        if (!value) return "—";

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "—";

        return date.toLocaleDateString("pl-PL", {
            day: "2-digit",
            month: "long",
            year: "numeric",
        });
    };

    const formatDateTime = (value) => {
        if (!value) return "";

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";

        return date.toLocaleString("pl-PL", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const formatMoney = (cents) => {
        return new Intl.NumberFormat("pl-PL", {
            style: "currency",
            currency: "PLN",
        }).format((Number(cents) || 0) / 100);
    };

    const statusLabel = (status) => {
        const labels = {
            draft: "Szkic",
            planned: "Zaplanowane",
            active: "Aktywne",
            completed: "Zakończone",
            cancelled: "Anulowane",
            open: "Otwarte",
            closed: "Zamknięte",
        };

        return labels[status] || status || "—";
    };

    const handleDismissNotification = async (notification) => {
        const key = notification.key;

        if (!key) return;

        setDismissingKey(key);

        try {
            await apiRequest(
                `/api/dashboard/notifications/${encodeURIComponent(key)}/dismiss`,
                token,
                { method: "POST" }
            );

            setDashboardData((current) => ({
                ...current,
                notifications: (current?.notifications || []).filter(
                    (item) => item.key !== key
                ),
            }));
        } catch (error) {
            alert(error.message || "Nie udało się ukryć powiadomienia.");
        } finally {
            setDismissingKey(null);
        }
    };

    const openSearchResult = (result) => {
        if (result.page) {
            onNavigate(result.page);
        }

        setSearchQuery("");
        setSearchResults([]);
        setSearchOpen(false);
    };

    const activeEvent = dashboardData?.active_event;
    const stats = dashboardData?.stats || {};
    const notifications = dashboardData?.notifications || [];
    const activity = dashboardData?.activity || [];

    const statCards = [
        {
            title: "Zawodnicy",
            value: stats.athletes ?? "—",
            description: "W bazie zawodników",
            icon: Users,
        },
        {
            title: "Kluby",
            value: stats.clubs ?? "—",
            description: "Zarejestrowane kluby",
            icon: Building2,
        },
        {
            title: "Zawody",
            value: stats.events ?? "—",
            description: "Utworzone wydarzenia",
            icon: Trophy,
        },
        {
            title: "Konkurencje",
            value: stats.competitions ?? "—",
            description: "W słowniku konkurencji",
            icon: Target,
        },
    ];

    return (
        <div className="gilza-dashboard min-h-screen bg-neutral-100">
            <Sidebar
                user={user}
                page={page}
                setPage={onNavigate}
                onLogout={onLogout}
                mobileOpen={mobileOpen}
                onClose={() => setMobileOpen(false)}
            />

            <div className="min-h-screen md:pl-[260px]">
                <header className="sticky top-0 z-30 flex min-h-[72px] items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
                            aria-label="Otwórz menu"
                        >
                            ☰
                        </button>

                        <div className="min-w-0">
                            <p className="text-xs text-slate-400">GILZA / {page}</p>
                            <h1 className="truncate text-lg font-semibold text-slate-950">
                                {page}
                            </h1>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="relative hidden w-56 lg:block">
                            <Search
                                size={17}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                                value={searchQuery}
                                onChange={(event) => {
                                    setSearchQuery(event.target.value);
                                    setSearchOpen(true);
                                }}
                                onFocus={() => setSearchOpen(true)}
                                placeholder="Szukaj w systemie..."
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
                            />

                            {searchOpen && searchQuery.trim() && (
                                <div className="absolute right-0 top-full z-50 mt-2 max-h-80 w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                                    {searchLoading ? (
                                        <p className="p-3 text-sm text-slate-500">
                                            Wyszukiwanie...
                                        </p>
                                    ) : searchResults.length ? (
                                        searchResults.map((result) => (
                                            <button
                                                key={`${result.type}-${result.id}`}
                                                type="button"
                                                onClick={() => openSearchResult(result)}
                                                className="block w-full rounded-lg p-3 text-left transition hover:bg-slate-50"
                                            >
                                                <p className="text-sm font-semibold text-slate-800">
                                                    {result.title}
                                                </p>
                                                <p className="mt-1 text-xs text-slate-500">
                                                    {result.description || result.type}
                                                </p>
                                            </button>
                                        ))
                                    ) : (
                                        <p className="p-3 text-sm text-slate-500">
                                            Brak wyników.
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setNotificationsOpen(!notificationsOpen);
                                    setUserMenuOpen(false);
                                }}
                                className="relative rounded-lg p-2 text-slate-600 transition hover:bg-slate-100"
                                aria-label="Powiadomienia"
                            >
                                <Bell size={20} />
                                {notifications.length > 0 && (
                                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                                        {notifications.length}
                                    </span>
                                )}
                            </button>

                            {notificationsOpen && (
                                <div className="absolute right-0 top-full z-50 mt-3 w-[min(90vw,380px)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                                    <div className="mb-3 flex items-center justify-between">
                                        <h3 className="font-semibold text-slate-900">
                                            Powiadomienia
                                        </h3>
                                        <button
                                            type="button"
                                            onClick={() => setNotificationsOpen(false)}
                                            className="text-xs text-slate-500 hover:text-slate-900"
                                        >
                                            Zamknij
                                        </button>
                                    </div>

                                    {notifications.length === 0 ? (
                                        <p className="py-6 text-center text-sm text-slate-500">
                                            Brak nowych powiadomień.
                                        </p>
                                    ) : (
                                        <div className="max-h-96 space-y-3 overflow-y-auto">
                                            {notifications.map((notification) => (
                                                <div
                                                    key={notification.key}
                                                    className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                                                >
                                                    <p className="text-sm font-semibold text-slate-800">
                                                        {notification.title || "Powiadomienie"}
                                                    </p>
                                                    <p className="mt-1 text-sm text-slate-600">
                                                        {notification.message || notification.description || ""}
                                                    </p>

                                                    <div className="mt-3 flex justify-end">
                                                        <button
                                                            type="button"
                                                            disabled={dismissingKey === notification.key}
                                                            onClick={() => handleDismissNotification(notification)}
                                                            className="text-xs font-medium text-slate-500 hover:text-slate-900 disabled:opacity-50"
                                                        >
                                                            {dismissingKey === notification.key
                                                                ? "Ukrywanie..."
                                                                : "Ukryj"}
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="mx-1 h-8 w-px bg-slate-200" />

                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setUserMenuOpen(!userMenuOpen);
                                    setNotificationsOpen(false);
                                }}
                                className="flex items-center gap-2 rounded-lg px-2 py-2 transition hover:bg-slate-100"
                            >
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                                    {(user?.name || "U").slice(0, 1).toUpperCase()}
                                </div>
                                <span className="hidden max-w-32 truncate text-sm font-medium text-slate-700 sm:block">
                                    {user?.name || "Użytkownik"}
                                </span>
                                <ChevronDown size={15} className="text-slate-400" />
                            </button>

                            {userMenuOpen && (
                                <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                                    <div className="border-b border-slate-100 px-3 py-3">
                                        <p className="truncate text-sm font-semibold text-slate-900">
                                            {user?.name || "Użytkownik"}
                                        </p>
                                        <p className="mt-1 truncate text-xs text-slate-500">
                                            {user?.email || ""}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setUserMenuOpen(false);
                                            onLogout();
                                        }}
                                        className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                                    >
                                        <LogOut size={17} />
                                        Wyloguj się
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {page === "Pulpit" ? (
                    <main className="mx-auto max-w-[1600px] space-y-7 p-4 sm:p-6 lg:p-8">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                                    Witaj, {user?.name || "w Gilzie"}!
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Centrum zarządzania zawodami strzeleckimi.
                                </p>
                            </div>

                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setRefreshKey((value) => value + 1)}
                                    disabled={dashboardLoading}
                                    className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                                >
                                    {dashboardLoading ? "Odświeżanie..." : "Odśwież"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => onNavigate("Zawody")}
                                    className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                                >
                                    <Plus size={17} />
                                    Nowe zawody
                                </button>
                            </div>
                        </div>

                        {dashboardError && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                                <span>{dashboardError}</span>
                                <button
                                    type="button"
                                    onClick={() => setRefreshKey((value) => value + 1)}
                                    className="font-semibold underline"
                                >
                                    Spróbuj ponownie
                                </button>
                            </div>
                        )}

                        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className={`h-2 w-2 rounded-full ${activeEvent ? "bg-emerald-500" : "bg-slate-300"}`} />
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                            Aktywne zawody
                                        </p>
                                    </div>

                                    <h3 className="mt-2 text-xl font-semibold text-slate-950">
                                        {dashboardLoading
                                            ? "Pobieranie danych..."
                                            : activeEvent?.name || "Brak aktywnych zawodów"}
                                    </h3>

                                    <p className="mt-1 text-sm text-slate-500">
                                        {activeEvent
                                            ? "Bieżące wydarzenie obsługiwane w systemie."
                                            : "Utwórz zawody, aby rozpocząć obsługę zapisów i wyników."}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => onNavigate("Zawody")}
                                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                >
                                    {activeEvent ? "Otwórz zawody" : "Utwórz zawody"}
                                    <ArrowUpRight size={16} />
                                </button>
                            </div>

                            <div className="grid gap-5 bg-slate-50/70 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
                                <div>
                                    <p className="text-xs text-slate-400">Status</p>
                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {activeEvent ? statusLabel(activeEvent.status) : "Brak wydarzenia"}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-400">Termin</p>
                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {activeEvent
                                            ? `${formatDate(activeEvent.start_date)}${activeEvent.end_date && activeEvent.end_date !== activeEvent.start_date ? ` – ${formatDate(activeEvent.end_date)}` : ""}`
                                            : "—"}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-400">Lokalizacja</p>
                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {activeEvent?.location || "—"}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-400">Zapisy</p>
                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {activeEvent ? statusLabel(activeEvent.registration_status) : "—"}
                                    </p>
                                </div>
                            </div>

                            {activeEvent && (
                                <div className="grid grid-cols-2 gap-4 border-t border-slate-100 p-5 sm:grid-cols-4 sm:px-6">
                                    <div>
                                        <p className="text-xs text-slate-400">Rejestracje</p>
                                        <p className="mt-1 text-xl font-bold text-slate-900">
                                            {activeEvent.registrations_count ?? 0}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-400">Aktywne starty</p>
                                        <p className="mt-1 text-xl font-bold text-emerald-700">
                                            {activeEvent.active_starts ?? 0}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-400">Wycofane starty</p>
                                        <p className="mt-1 text-xl font-bold text-slate-700">
                                            {activeEvent.withdrawn_starts ?? 0}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-400">Wpłaty</p>
                                        <p className="mt-1 text-xl font-bold text-slate-900">
                                            {formatMoney(activeEvent.payments_total_cents)}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </section>

                        <section>
                            <div className="mb-4">
                                <h3 className="text-base font-semibold text-slate-950">
                                    Przegląd systemu
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Najważniejsze informacje w jednym miejscu.
                                </p>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                {statCards.map((card) => {
                                    const Icon = card.icon;

                                    return (
                                        <div
                                            key={card.title}
                                            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
                                        >
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-medium text-slate-500">
                                                    {card.title}
                                                </p>
                                                <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                                                    <Icon size={19} />
                                                </div>
                                            </div>

                                            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
                                                {dashboardLoading ? "—" : card.value}
                                            </p>

                                            <p className="mt-1 text-xs text-slate-400">
                                                {card.description}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        <section className="grid gap-5 lg:grid-cols-2">
                            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                                <h3 className="font-semibold text-slate-950">
                                    Szybki dostęp
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Najczęściej używane moduły systemu.
                                </p>

                                <div className="mt-5 grid grid-cols-2 gap-3">
                                    {[
                                        ["Zawodnicy", Users],
                                        ["Zawody", Trophy],
                                        ["Wyniki", Activity],
                                        ["Rejestracja", CreditCard],
                                    ].map(([label, Icon]) => (
                                        <button
                                            key={label}
                                            type="button"
                                            onClick={() => onNavigate(label)}
                                            className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-left text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                                        >
                                            <Icon size={18} className="shrink-0 text-slate-500" />
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-semibold text-slate-950">
                                            Ostatnia aktywność
                                        </h3>
                                        <p className="mt-1 text-sm text-slate-500">
                                            Ostatnie operacje wykonane w systemie.
                                        </p>
                                    </div>
                                    <Activity size={20} className="text-slate-400" />
                                </div>

                                {dashboardLoading ? (
                                    <p className="py-8 text-center text-sm text-slate-500">
                                        Ładowanie aktywności...
                                    </p>
                                ) : activity.length > 0 ? (
                                    <div className="mt-5 divide-y divide-slate-100">
                                        {activity.map((item, index) => (
                                            <div
                                                key={item.id || `${item.type}-${index}`}
                                                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-slate-800">
                                                        {item.title || item.description || "Operacja w systemie"}
                                                    </p>
                                                    {item.description && item.title && (
                                                        <p className="mt-1 text-xs text-slate-500">
                                                            {item.description}
                                                        </p>
                                                    )}
                                                </div>
                                                <span className="shrink-0 text-xs text-slate-400">
                                                    {formatDateTime(item.created_at || item.date)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex min-h-32 flex-col items-center justify-center text-center">
                                        <Activity size={25} className="text-slate-300" />
                                        <p className="mt-2 text-sm font-medium text-slate-500">
                                            Brak zarejestrowanej aktywności
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>

                        <footer className="border-t border-slate-200 pt-5 text-xs text-slate-400">
                            GILZA · System obsługi zawodów strzeleckich
                            {dashboardData?.generated_at && (
                                <span className="ml-2">
                                    · Ostatnia aktualizacja: {formatDateTime(dashboardData.generated_at)}
                                </span>
                            )}
                        </footer>
                    </main>
                ) : page === "Raporty" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <ReportsModule token={token} />
                    </main>
                ) : page === "Płatności" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <PaymentsModule token={token} />
                    </main>
                ) : page === "Dyplomy" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <DiplomasModule token={token} />
                    </main>
                ) : page === "Szablony dyplomów" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        {user?.role === "admin" ? (
                            <DiplomaTemplatesModule token={token} />
                        ) : (
                            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                                Brak uprawnień do edycji szablonów dyplomów.
                            </div>
                        )}
                    </main>
                ) : (
                    page === "Zawody" ||
                    page === "Rejestracja" ||
                    page === "Wyniki" ||
                    page === "Kluby" ||
                    page === "Zawodnicy" ||
                    page === "Konkurencje"
                ) ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <DataModule
                            page={page}
                            token={token}
                            user={user}
                            selectedEventId={selectedEventId}
                            onOpenResults={(event) => {
                                setSelectedEventId(String(event.id));
                                onNavigate("Wyniki");
                            }}
                            onOpenRegistration={(event) => {
                                setSelectedEventId(String(event.id));
                                onNavigate("Rejestracja");
                            }}
                            onBack={() => onNavigate("Pulpit")}
                        />
                    </main>
                ) : page === "Komunikaty" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <EventDocumentsModule token={token} user={user} />
                    </main>
                ) : page === "Sędziowie" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <RefereesModule token={token} user={user} />
                    </main>
                ) : page === "Ustawienia" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <SettingsModule token={token} user={user} />
                    </main>
                ) : page === "Zamykanie zawodów" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <ClosureModule token={token} user={user} />
                    </main>
                ) : page === "Import zawodników" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        {user?.role === "admin" ? (
                            <AthleteImportModule token={token} />
                        ) : (
                            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                                Brak uprawnień do importowania zawodników.
                            </div>
                        )}
                    </main>
                ) : page === "Opłaty klubowe" ? (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <ClubFeesModule token={token} user={user} />
                    </main>
                ) : (
                    <main className="mx-auto max-w-[1600px] p-4 sm:p-8">
                        <div className="rounded-xl border border-slate-200 bg-white p-8">
                            <h2 className="text-xl font-semibold text-slate-900">
                                {page}
                            </h2>
                            <p className="mt-2 text-sm text-slate-500">
                                Ten moduł zostanie dodany w kolejnym etapie budowy Gilzy.
                            </p>
                        </div>
                    </main>
                )}
            </div>
        </div>
    );
}


function LoginScreen({ onLogin, error, loading }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [hasPublicAnnouncements, setHasPublicAnnouncements] = useState(false);

useEffect(() => {
    let cancelled = false;

    fetch("/api/public/announcements", {
        headers: { Accept: "application/json" },
    })
        .then(response => {
            if (!response.ok) throw new Error("Nie udało się pobrać komunikatów");
            return response.json();
        })
        .then(data => {
            if (!cancelled) {
                setHasPublicAnnouncements(
                    Array.isArray(data.data) && data.data.length > 0
                );
            }
        })
        .catch(() => {
            if (!cancelled) setHasPublicAnnouncements(false);
        });

    return () => {
        cancelled = true;
    };
}, []);
    function submit(event) {
        event.preventDefault();
        onLogin(email, password);
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-8 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-950 text-white">
                        <Target size={29} />
                    </div>
                    <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-950">GILZA</h1>
                    
{hasPublicAnnouncements && (
    <div className="mt-6 text-center">
        <a
            href="/komunikaty"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
        >
            Komunikaty zawodów
            <span aria-hidden="true">→</span>
        </a>
    </div>
)}

                    <p className="mt-1 text-sm text-slate-500">System obsługi zawodów strzeleckich</p>
                </div>

                <form onSubmit={submit} className="space-y-5">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">Adres e-mail</label>
                        <input
                            type="email"
                            required
                            autoComplete="username"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200"
                            placeholder="adres@email.pl"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">Hasło</label>
                        <input
                            type="password"
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200"
                            placeholder="Wpisz hasło"
                        />
                    </div>

                    {error && (
                        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? "Logowanie..." : "Zaloguj się"}
                    </button>
                </form>

                <p className="mt-8 text-center text-xs text-slate-400">
                    Gilza · System obsługi zawodów strzeleckich
                </p>
            </div>
        </div>
    );
}

function PasswordChangeScreen({ user, token, onChanged, onLogout }) {
    const [currentPassword, setCurrentPassword] = useState("");
    const [password, setPassword] = useState("");
    const [confirmation, setConfirmation] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function submit(event) {
        event.preventDefault();
        setError("");

        if (password.length < 10) {
            setError("Nowe hasło musi mieć minimum 10 znaków.");
            return;
        }

        if (password !== confirmation) {
            setError("Hasła nie są identyczne.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/change-password", {
                method: "PUT",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({
                    current_password: currentPassword,
                    password,
                    password_confirmation: confirmation,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.errors?.current_password?.[0] || data.errors?.password?.[0] || data.message || "Nie udało się zmienić hasła.");
            }

            onChanged();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <LockKeyhole size={24} />
                </div>
                <h1 className="text-xl font-bold text-slate-950">Zmień hasło</h1>
                <p className="mt-2 text-sm text-slate-500">
                    Witaj, {user.name}. Administrator wymaga zmiany hasła przed rozpoczęciem pracy.
                </p>

                <form onSubmit={submit} className="mt-6 space-y-4">
                    <input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Aktualne hasło"
                        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-950"
                    />
                    <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nowe hasło (min. 10 znaków)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-950"
                    />
                    <input
                        type="password"
                        required
                        autoComplete="new-password"
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        placeholder="Powtórz nowe hasło"
                        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-950"
                    />

                    {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

                    <button disabled={loading} className="w-full rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                        {loading ? "Zapisywanie..." : "Zapisz nowe hasło"}
                    </button>
                </form>

                <button onClick={onLogout} className="mt-4 w-full text-sm text-slate-500 hover:text-slate-900">
                    Wyloguj się
                </button>
            </div>
        </div>
    );
}

export default function App() {
        const [page, setPage] = useState("Pulpit");
const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => sessionStorage.getItem("gilza_token"));
    const [checking, setChecking] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function restoreSession() {
            if (!token) {
                setChecking(false);
                return;
            }

            try {
                const response = await fetch("/api/me", {
                    headers: {
                        "Accept": "application/json",
                        "Authorization": `Bearer ${token}`,
                    },
                });

                if (!response.ok) {
                    throw new Error("Sesja wygasła.");
                }

                const data = await response.json();

                if (!cancelled) {
                    setUser(data.user);
                }
            } catch {
                sessionStorage.removeItem("gilza_token");
                if (!cancelled) {
                    setToken(null);
                    setUser(null);
                }
            } finally {
                if (!cancelled) setChecking(false);
            }
        }

        restoreSession();

        return () => {
            cancelled = true;
        };
    }, []);

    async function handleLogin(email, password) {
        setError("");
        setLoading(true);

        try {
            const response = await fetch("/api/login", {
                method: "POST",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.errors?.email?.[0] || data.message || "Nie udało się zalogować.");
            }

            sessionStorage.setItem("gilza_token", data.token);
            setToken(data.token);
            setUser(data.user);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleLogout() {
        const activeToken = token;

        sessionStorage.removeItem("gilza_token");
        setToken(null);
        setUser(null);
        setError("");

        if (activeToken) {
            try {
                await fetch("/api/logout", {
                    method: "POST",
                    headers: {
                        "Accept": "application/json",
                        "Authorization": `Bearer ${activeToken}`,
                    },
                });
            } catch {
                // Lokalna sesja została już zakończona.
            }
        }
    }

    if (checking) {
        return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">Sprawdzanie sesji...</div>;
    }

    if (!user || !token) {
        return <LoginScreen onLogin={handleLogin} error={error} loading={loading} />;
    }

    if (user.must_change_password) {
        return (
            <PasswordChangeScreen
                user={user}
                token={token}
                onLogout={handleLogout}
                onChanged={() => setUser({ ...user, must_change_password: false })}
            />
        );
    }

    return <Dashboard user={user} onLogout={handleLogout} page={page} onNavigate={setPage} token={token} />;
}

const root = window.__gilzaRoot || createRoot(document.getElementById("app"));
window.__gilzaRoot = root;
root.render(
    <TooltipProvider>
        <App />
    </TooltipProvider>
);




