import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    UserRound, ShieldCheck, Users, Search, Plus, RefreshCw,
    Lock, Unlock, KeyRound, CheckCircle2, AlertCircle, X
} from "lucide-react";

const emptyUser = {
    name: "",
    email: "",
    password: "",
    role: "operator",
};

export default function SettingsModule({ token, user }) {
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState(emptyUser);
    const [saving, setSaving] = useState(false);
    const [resetId, setResetId] = useState(null);
    const [resetPassword, setResetPassword] = useState("");
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [changingPassword, setChangingPassword] = useState(false);

    const isAdmin = user?.role === "admin";

    const api = useCallback(async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers,
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const validation = data.errors
                ? Object.values(data.errors).flat().join(" ")
                : "";
            throw new Error(validation || data.message || "Wystąpił błąd.");
        }

        return data;
    }, [token]);

    const loadUsers = useCallback(async () => {
        if (!isAdmin) return;

        setLoading(true);
        setError("");

        try {
            const data = await api("/api/admin/users");
            setUsers(data.users || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, isAdmin]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    const filteredUsers = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return users;

        return users.filter(item =>
            [item.name, item.email, item.role]
                .some(value => String(value || "").toLowerCase().includes(q))
        );
    }, [users, search]);

    const activeAdmins = users.filter(item =>
        item.role === "admin" && item.is_active
    ).length;

    async function createUser(event) {
        event.preventDefault();
        setSaving(true);
        setError("");
        setSuccess("");

        try {
            await api("/api/admin/users", {
                method: "POST",
                body: JSON.stringify(form),
            });

            setForm(emptyUser);
            setShowCreate(false);
            setSuccess("Konto zostało utworzone. Użytkownik zmieni hasło przy pierwszym logowaniu.");
            await loadUsers();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function toggleActive(item) {
        const next = !item.is_active;

        if (item.id === user?.id) {
            setError("Nie możesz zablokować własnego konta.");
            return;
        }

        if (item.role === "admin" && item.is_active && activeAdmins <= 1) {
            setError("Nie można zablokować ostatniego aktywnego administratora.");
            return;
        }

        const confirmed = window.confirm(
            next
                ? `Czy aktywować konto ${item.name}?`
                : `Czy zablokować konto ${item.name}? Użytkownik zostanie wylogowany.`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");

        try {
            const data = await api(`/api/admin/users/${item.id}/active`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: next }),
            });

            setSuccess(data.message || "Zmieniono status konta.");
            await loadUsers();
        } catch (err) {
            setError(err.message);
        }
    }

    async function resetUserPassword(event) {
        event.preventDefault();
        if (!resetId) return;

        if (resetPassword.length < 10) {
            setError("Hasło musi mieć co najmniej 10 znaków.");
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const data = await api(`/api/admin/users/${resetId}/reset-password`, {
                method: "PUT",
                body: JSON.stringify({ password: resetPassword }),
            });

            setSuccess(data.message || "Hasło zostało zresetowane.");
            setResetId(null);
            setResetPassword("");
            await loadUsers();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function changeOwnPassword(event) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (newPassword.length < 10) {
            setError("Nowe hasło musi mieć co najmniej 10 znaków.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Nowe hasła nie są identyczne.");
            return;
        }

        setChangingPassword(true);

        try {
            const data = await api("/api/change-password", {
                method: "PUT",
                body: JSON.stringify({
                    current_password: currentPassword,
                    password: newPassword,
                    password_confirmation: confirmPassword,
                }),
            });

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setSuccess(data.message || "Hasło zostało zmienione.");
        } catch (err) {
            setError(err.message);
        } finally {
            setChangingPassword(false);
        }
    }

    const date = value => {
        if (!value) return "Nigdy";
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime())
            ? "—"
            : parsed.toLocaleString("pl-PL");
    };

    return (
        <div className="mx-auto max-w-[1400px] space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-950">Ustawienia</h1>
                <p className="mt-1 text-sm text-slate-500">
                    Konto, bezpieczeństwo i zarządzanie dostępem do systemu.
                </p>
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                    <button className="ml-auto" onClick={() => setError("")}><X size={16} /></button>
                </div>
            )}

            {success && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                    {success}
                    <button className="ml-auto" onClick={() => setSuccess("")}><X size={16} /></button>
                </div>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-xl bg-slate-100 p-3"><UserRound size={21} /></div>
                    <div>
                        <h2 className="font-semibold text-slate-950">Moje konto</h2>
                        <p className="text-sm text-slate-500">Informacje o zalogowanym użytkowniku.</p>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <p className="text-xs text-slate-500">Imię i nazwisko</p>
                        <p className="mt-1 font-medium text-slate-900">{user?.name || "—"}</p>
                    </div>
                    <div>
                        <p className="text-xs text-slate-500">Adres e-mail</p>
                        <p className="mt-1 font-medium text-slate-900">{user?.email || "—"}</p>
                    </div>
                    <div>
                        <p className="text-xs text-slate-500">Rola</p>
                        <p className="mt-1 font-medium text-slate-900">
                            {isAdmin ? "Administrator" : "Operator"}
                        </p>
                    </div>
                </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-5 flex items-center gap-3">
                    <div className="rounded-xl bg-slate-100 p-3"><KeyRound size={21} /></div>
                    <div>
                        <h2 className="font-semibold text-slate-950">Zmiana hasła</h2>
                        <p className="text-sm text-slate-500">Ustaw nowe hasło do swojego konta.</p>
                    </div>
                </div>

                <form onSubmit={changeOwnPassword} className="grid gap-4 md:grid-cols-3">
                    <label className="text-sm font-medium text-slate-700">
                        Aktualne hasło
                        <input
                            type="password"
                            autoComplete="current-password"
                            required
                            value={currentPassword}
                            onChange={e => setCurrentPassword(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                        Nowe hasło
                        <input
                            type="password"
                            autoComplete="new-password"
                            minLength={10}
                            required
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                        Powtórz nowe hasło
                        <input
                            type="password"
                            autoComplete="new-password"
                            minLength={10}
                            required
                            value={confirmPassword}
                            onChange={e => setConfirmPassword(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                    </label>
                    <div className="md:col-span-3">
                        <p className="mb-3 text-xs text-slate-500">Hasło musi mieć minimum 10 znaków.</p>
                        <button
                            disabled={changingPassword}
                            className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            {changingPassword ? "Zapisywanie..." : "Zmień hasło"}
                        </button>
                    </div>
                </form>
            </section>

            {isAdmin && (
                <section className="rounded-xl border border-slate-200 bg-white p-6">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-slate-100 p-3"><ShieldCheck size={21} /></div>
                            <div>
                                <h2 className="font-semibold text-slate-950">Zarządzanie użytkownikami</h2>
                                <p className="text-sm text-slate-500">
                                    Konta administratorów i operatorów. Dostęp tylko dla administratora.
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={loadUsers}
                                disabled={loading}
                                className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"
                            >
                                <RefreshCw size={15} /> Odśwież
                            </button>
                            <button
                                onClick={() => { setShowCreate(!showCreate); setError(""); }}
                                className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
                            >
                                <Plus size={16} /> Dodaj konto
                            </button>
                        </div>
                    </div>

                    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Wszystkie konta</p>
                            <p className="mt-1 text-xl font-bold">{users.length}</p>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Aktywne</p>
                            <p className="mt-1 text-xl font-bold">{users.filter(x => x.is_active).length}</p>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Administratorzy</p>
                            <p className="mt-1 text-xl font-bold">{users.filter(x => x.role === "admin").length}</p>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Operatorzy</p>
                            <p className="mt-1 text-xl font-bold">{users.filter(x => x.role === "operator").length}</p>
                        </div>
                    </div>

                    {showCreate && (
                        <form onSubmit={createUser} className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <h3 className="mb-4 font-semibold">Nowe konto użytkownika</h3>
                            <div className="grid gap-3 md:grid-cols-2">
                                <label className="text-sm font-medium">
                                    Imię i nazwisko
                                    <input
                                        required
                                        maxLength={255}
                                        value={form.name}
                                        onChange={e => setForm({ ...form, name: e.target.value })}
                                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                                    />
                                </label>
                                <label className="text-sm font-medium">
                                    E-mail
                                    <input
                                        type="email"
                                        required
                                        value={form.email}
                                        onChange={e => setForm({ ...form, email: e.target.value })}
                                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                                    />
                                </label>
                                <label className="text-sm font-medium">
                                    Hasło początkowe
                                    <input
                                        type="password"
                                        minLength={10}
                                        required
                                        value={form.password}
                                        onChange={e => setForm({ ...form, password: e.target.value })}
                                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                                    />
                                </label>
                                <label className="text-sm font-medium">
                                    Rola
                                    <select
                                        value={form.role}
                                        onChange={e => setForm({ ...form, role: e.target.value })}
                                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                                    >
                                        <option value="operator">Operator</option>
                                        <option value="admin">Administrator</option>
                                    </select>
                                </label>
                            </div>
                            <p className="my-3 text-xs text-slate-500">
                                Nowy użytkownik będzie musiał zmienić hasło przy pierwszym logowaniu.
                            </p>
                            <div className="flex gap-2">
                                <button disabled={saving} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                                    {saving ? "Tworzenie..." : "Utwórz konto"}
                                </button>
                                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    )}

                    {resetId && (
                        <form onSubmit={resetUserPassword} className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                            <h3 className="font-semibold">Reset hasła użytkownika</h3>
                            <p className="my-2 text-sm text-slate-600">
                                Dotychczasowe tokeny użytkownika zostaną unieważnione. Przy kolejnym logowaniu będzie musiał ustawić nowe hasło.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <input
                                    type="password"
                                    required
                                    minLength={10}
                                    value={resetPassword}
                                    onChange={e => setResetPassword(e.target.value)}
                                    placeholder="Nowe hasło, minimum 10 znaków"
                                    className="min-w-[260px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                />
                                <button disabled={saving} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
                                    Ustaw hasło
                                </button>
                                <button type="button" onClick={() => { setResetId(null); setResetPassword(""); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    )}

                    <div className="mb-3 flex items-center gap-2">
                        <div className="relative flex-1">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Szukaj po nazwie, e-mailu lub roli..."
                                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                            />
                        </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Użytkownik</th>
                                    <th className="px-4 py-3">Rola</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Ostatnia aktywność</th>
                                    <th className="px-4 py-3">Hasło</th>
                                    <th className="px-4 py-3 text-right">Akcje</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredUsers.map(item => (
                                    <tr key={item.id} className="hover:bg-slate-50">
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-slate-900">{item.name}</p>
                                            <p className="text-xs text-slate-500">{item.email}</p>
                                            {item.id === user?.id && <span className="text-xs text-blue-600">To Twoje konto</span>}
                                        </td>
                                        <td className="px-4 py-3">{item.role === "admin" ? "Administrator" : "Operator"}</td>
                                        <td className="px-4 py-3">
                                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                                                {item.is_active ? "Aktywne" : "Zablokowane"}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-600">{date(item.last_activity_at)}</td>
                                        <td className="px-4 py-3 text-xs">
                                            {item.must_change_password
                                                ? <span className="text-amber-700">Oczekuje na zmianę</span>
                                                : <span className="text-emerald-700">Ustawione</span>}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    title="Resetuj hasło"
                                                    onClick={() => { setResetId(item.id); setResetPassword(""); setError(""); }}
                                                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                                                >
                                                    <KeyRound size={16} />
                                                </button>
                                                {item.id !== user?.id && (
                                                    <button
                                                        title={item.is_active ? "Zablokuj konto" : "Aktywuj konto"}
                                                        onClick={() => toggleActive(item)}
                                                        className={`rounded-lg border p-2 ${item.is_active ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}
                                                    >
                                                        {item.is_active ? <Lock size={16} /> : <Unlock size={16} />}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {!loading && filteredUsers.length === 0 && (
                                    <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-500">Brak użytkowników do wyświetlenia.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {loading && <p className="mt-3 text-sm text-slate-500">Ładowanie użytkowników...</p>}
                    <p className="mt-3 text-xs text-slate-500">
                        Administratorzy mają pełny dostęp do panelu. Operatorzy korzystają z funkcji operacyjnych bez dostępu do zarządzania kontami.
                    </p>
                </section>
            )}

            {!isAdmin && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                    <div className="flex items-center gap-2 font-medium text-slate-800">
                        <Users size={18} /> Uprawnienia operatora
                    </div>
                    <p className="mt-2">
                        Zarządzanie kontami użytkowników jest dostępne wyłącznie dla administratora systemu.
                    </p>
                </div>
            )}
        </div>
    );
}