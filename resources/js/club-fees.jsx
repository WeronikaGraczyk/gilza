import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    Search, RefreshCw, Plus, X, Wallet, Users,
    CalendarDays, AlertCircle, CheckCircle2, Settings, Pencil
} from "lucide-react";
import useModalEscape from "./hooks/use-modal-escape";

const money = (cents) =>
    new Intl.NumberFormat("pl-PL", {
        style: "currency",
        currency: "PLN"
    }).format((Number(cents) || 0) / 100);

const today = () => {
    const date = new Date();
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
};

const currentYear = new Date().getFullYear();

const statusLabel = (status) => ({
    paid: "Opłacono",
    partial: "Częściowo opłacono",
    unpaid: "Nieopłacona",
    no_price: "Brak cennika"
}[status] || "—");

export default function ClubFeesModule({ token, user }) {
    const [members, setMembers] = useState([]);
    const [feeTypes, setFeeTypes] = useState([]);
    const [summary, setSummary] = useState({});
    const [clubName, setClubName] = useState("Gilza Pleszew");
    const [search, setSearch] = useState("");
    const [year, setYear] = useState(currentYear);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [selected, setSelected] = useState(null);
    const [showPayment, setShowPayment] = useState(false);
    useModalEscape(
    Boolean(selected && !showPayment),
    () => setSelected(null)
);

useModalEscape(
    Boolean(showPayment && selected),
    () => setShowPayment(false)
);
    const [feeTypeId, setFeeTypeId] = useState("");
    const [amount, setAmount] = useState("");
    const [paidAt, setPaidAt] = useState(today());
    const [feeYear, setFeeYear] = useState(currentYear);
    const [description, setDescription] = useState("");
    const [saving, setSaving] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [newTypeName, setNewTypeName] = useState("");
    const [priceTypeId, setPriceTypeId] = useState("");
    const [priceYear, setPriceYear] = useState(currentYear);
    const [priceAmount, setPriceAmount] = useState("");
    const [savingSettings, setSavingSettings] = useState(false);

    const api = useCallback(async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
                ...options.headers
            }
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

    const load = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const params = new URLSearchParams();
            if (search.trim()) params.set("q", search.trim());
            params.set("year", String(year));

            const data = await api(`/api/admin/club-membership-fees?${params.toString()}`);
            setMembers(data.members || []);
            setFeeTypes(data.fee_types || []);
            setSummary(data.summary || {});
            setClubName(data.club?.name || "Gilza Pleszew");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, search, year]);

    useEffect(() => {
        if (user?.role === "admin") load();
    }, [load, user]);

    const activeTypes = useMemo(
        () => feeTypes.filter((type) => type.is_active),
        [feeTypes]
    );

    const selectedSummary = (member, typeId, selectedYear = feeYear) => {
        if (!member) return null;
        if (Number(selectedYear) === Number(year)) {
            return member.fee_summaries?.find(
                (item) => Number(item.fee_type_id) === Number(typeId)
            ) || null;
        }
        return null;
    };

    const openPayment = (member) => {
        const firstType = activeTypes[0];
        setSelected(member);
        setFeeTypeId(firstType ? String(firstType.id) : "");
        setFeeYear(year);
        setAmount("");
        setPaidAt(today());
        setDescription("");
        setShowPayment(true);
        setMessage("");
        setError("");

        if (firstType) {
            const item = selectedSummary(member, firstType.id, year);
            const remaining = item?.remaining_cents ?? firstType.price_cents;
            setAmount(remaining == null ? "" : (remaining / 100).toFixed(2));
        }
    };

    const changePaymentType = (value) => {
        setFeeTypeId(value);
        const item = selectedSummary(selected, value, feeYear);
        const type = activeTypes.find((entry) => Number(entry.id) === Number(value));
        const remaining = item?.remaining_cents ?? type?.price_cents;
        setAmount(remaining == null ? "" : (remaining / 100).toFixed(2));
    };

    const savePayment = async (event) => {
        event.preventDefault();

        const normalized = amount.trim().replace(",", ".");
        const value = Number(normalized);
        if (!Number.isFinite(value) || value <= 0) {
            setError("Podaj prawidłową kwotę wpłaty.");
            return;
        }

        const amountCents = Math.round(value * 100);
        setSaving(true);
        setError("");

        try {
            await api(`/api/admin/club-membership-fees/${selected.id}/payments`, {
                method: "POST",
                body: JSON.stringify({
                    amount_cents: amountCents,
                    paid_at: paidAt,
                    fee_type_id: Number(feeTypeId),
                    fee_year: Number(feeYear),
                    description: description.trim() || null
                })
            });

            setShowPayment(false);
            setSelected(null);
            setMessage("Wpłata została zapisana.");
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const addType = async (event) => {
        event.preventDefault();
        setSavingSettings(true);
        setError("");

        try {
            await api("/api/admin/club-fee-types", {
                method: "POST",
                body: JSON.stringify({ name: newTypeName.trim() })
            });
            setNewTypeName("");
            setMessage("Dodano nowy rodzaj opłaty. Teraz ustaw dla niego cenę.");
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingSettings(false);
        }
    };

    const savePrice = async (event) => {
        event.preventDefault();
        const value = Number(String(priceAmount).trim().replace(",", "."));

        if (!Number.isFinite(value) || value <= 0) {
            setError("Podaj prawidłową cenę.");
            return;
        }

        setSavingSettings(true);
        setError("");

        try {
            await api(`/api/admin/club-fee-types/${priceTypeId}/prices/${priceYear}`, {
                method: "PUT",
                body: JSON.stringify({ amount_cents: Math.round(value * 100) })
            });
            setMessage(`Zapisano cenę na rok ${priceYear}.`);
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingSettings(false);
        }
    };

    const toggleType = async (type) => {
        setError("");
        try {
            await api(`/api/admin/club-fee-types/${type.id}`, {
                method: "PATCH",
                body: JSON.stringify({ is_active: !type.is_active })
            });
            setMessage(type.is_active ? "Rodzaj opłaty dezaktywowano." : "Rodzaj opłaty aktywowano.");
            await load();
        } catch (err) {
            setError(err.message);
        }
    };

    if (user?.role !== "admin") {
        return (
            <div className="rounded-xl border border-red-200 bg-white p-8">
                <h2 className="font-semibold text-red-700">Brak dostępu</h2>
                <p className="mt-2 text-sm text-slate-500">
                    Ten moduł jest dostępny wyłącznie dla administratora.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="text-sm text-slate-400">Administracja / Rozliczenia klubowe</div>
                    <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
                        Opłaty klubowe
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Rodzaje opłat, cennik roczny i częściowe wpłaty — {clubName}.
                    </p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setShowSettings(!showSettings)}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Settings size={16} /> Rodzaje opłat i cennik
                    </button>
                    <button
                        onClick={load}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                        Odśwież
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                </div>
            )}
            {message && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={18} /> {message}
                </div>
            )}

            {showSettings && (
                <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
                    <div>
                        <h3 className="font-semibold text-slate-950">Rodzaje opłat</h3>
                        <p className="mt-1 text-sm text-slate-500">
                            Dodawaj własne pozycje. Zamiast usuwać używany rodzaj opłaty, możesz go dezaktywować.
                        </p>
                    </div>

                    <form onSubmit={addType} className="flex flex-wrap gap-2">
                        <input
                            required
                            maxLength={120}
                            value={newTypeName}
                            onChange={(event) => setNewTypeName(event.target.value)}
                            placeholder="Nazwa nowej opłaty, np. Badania lekarskie"
                            className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                        />
                        <button
                            disabled={savingSettings}
                            className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            <Plus size={16} /> Dodaj rodzaj
                        </button>
                    </form>

                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                        {feeTypes.map((type) => (
                            <div key={type.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                                <div>
                                    <div className="font-medium text-slate-900">{type.name}</div>
                                    <div className="mt-1 text-xs text-slate-500">
                                        Cena w {year}: {type.price_cents == null ? "nieustawiona" : money(type.price_cents)}
                                        {!type.is_active && " · nieaktywna"}
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        onClick={() => {
                                            setPriceTypeId(String(type.id));
                                            setPriceYear(year);
                                            setPriceAmount(type.price_cents == null ? "" : (type.price_cents / 100).toFixed(2));
                                        }}
                                        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                        <Pencil size={13} /> Ustaw cenę
                                    </button>
                                    <button
                                        onClick={() => toggleType(type)}
                                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                    >
                                        {type.is_active ? "Dezaktywuj" : "Aktywuj"}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    {priceTypeId && (
                        <form onSubmit={savePrice} className="grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-3">
                            <div className="sm:col-span-3 font-semibold text-sm text-slate-800">
                                Ustawienie ceny: {feeTypes.find((type) => String(type.id) === priceTypeId)?.name}
                            </div>
                            <label className="text-xs text-slate-600">
                                Rok
                                <input
                                    type="number"
                                    min="2000"
                                    max="2100"
                                    required
                                    value={priceYear}
                                    onChange={(event) => setPriceYear(event.target.value)}
                                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                                />
                            </label>
                            <label className="text-xs text-slate-600">
                                Cena (zł)
                                <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    required
                                    value={priceAmount}
                                    onChange={(event) => setPriceAmount(event.target.value)}
                                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                                />
                            </label>
                            <div className="flex items-end gap-2">
                                <button
                                    disabled={savingSettings}
                                    className="rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    Zapisz cenę
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPriceTypeId("")}
                                    className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm"
                                >
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            )}

            <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs font-medium text-slate-500">
                    Rok rozliczeniowy
                    <input
                        type="number"
                        min="2000"
                        max="2100"
                        value={year}
                        onChange={(event) => setYear(Number(event.target.value))}
                        className="mt-1 block w-36 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                    />
                </label>
                <div className="text-xs text-slate-500">
                    Zestawienie wpłat za rok {year}
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-500">Aktywni członkowie</span>
                        <Users size={19} className="text-slate-400" />
                    </div>
                    <div className="mt-3 text-2xl font-bold text-slate-950">
                        {summary.members_count || 0}
                    </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-500">Łącznie wpłacono</span>
                        <Wallet size={19} className="text-slate-400" />
                    </div>
                    <div className="mt-3 text-2xl font-bold text-slate-950">
                        {money(summary.total_paid_cents)}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                        {summary.payments_count || 0} wpłat w {year} r.
                    </div>
                </div>
            </div>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                    <div>
                        <h3 className="font-semibold text-slate-950">Członkowie klubu</h3>
                        <p className="mt-1 text-xs text-slate-500">
                            Każda opłata ma osobny status i saldo pozostałe do zapłaty.
                        </p>
                    </div>
                    <div className="relative w-full sm:w-72">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Szukaj osoby lub licencji..."
                            className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm"
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="p-10 text-center text-sm text-slate-400">Ładowanie członków...</div>
                ) : members.length === 0 ? (
                    <div className="p-10 text-center">
                        <Users size={30} className="mx-auto text-slate-300" />
                        <p className="mt-3 text-sm font-medium text-slate-600">Brak członków do wyświetlenia</p>
                        <p className="mt-1 text-xs text-slate-400">
                            Sprawdź, czy klub Gilza Pleszew ma przypisanych aktywnych zawodników.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">Członek</th>
                                    <th className="px-5 py-3 font-semibold">Numer licencji</th>
                                    {activeTypes.map((type) => (
                                        <th key={type.id} className="min-w-44 px-5 py-3 font-semibold">
                                            {type.name}
                                        </th>
                                    ))}
                                    <th className="px-5 py-3 text-right font-semibold">Akcje</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {members.map((member) => (
                                    <tr key={member.id} className="hover:bg-slate-50/70">
                                        <td className="px-5 py-4">
                                            <div className="font-semibold text-slate-900">
                                                {member.athlete.first_name} {member.athlete.last_name}
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-slate-600">
                                            {member.athlete.license_number || "—"}
                                        </td>
                                        {activeTypes.map((type) => {
                                            const item = member.fee_summaries?.find(
                                                (entry) => Number(entry.fee_type_id) === Number(type.id)
                                            );
                                            return (
                                                <td key={type.id} className="px-5 py-4">
                                                    {item?.required_cents == null ? (
                                                        <div className="text-xs text-amber-700">Brak cennika</div>
                                                    ) : (
                                                        <>
                                                            <div className="font-semibold text-slate-900">
                                                                {money(item.paid_cents)} / {money(item.required_cents)}
                                                            </div>
                                                            <div className={`mt-1 text-xs ${
                                                                item.status === "paid" ? "text-emerald-700" :
                                                                item.status === "partial" ? "text-amber-700" :
                                                                "text-slate-500"
                                                            }`}>
                                                                {statusLabel(item.status)}
                                                                {item.remaining_cents > 0 && ` · pozostało ${money(item.remaining_cents)}`}
                                                            </div>
                                                        </>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td className="px-5 py-4">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => setSelected(member)}
                                                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                                >
                                                    Historia
                                                </button>
                                                <button
                                                    onClick={() => openPayment(member)}
                                                    disabled={activeTypes.length === 0}
                                                    className="flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                                                >
                                                    <Plus size={14} /> Wpłata
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
                    Wyświetlonych członków: {members.length}
                </div>
            </section>

            {selected && !showPayment && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 p-5">
                            <div>
                                <h3 className="font-semibold text-slate-950">Historia wpłat</h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    {selected.athlete.first_name} {selected.athlete.last_name}
                                </p>
                            </div>
                            <button onClick={() => setSelected(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                                <X size={19} />
                            </button>
                        </div>
                        <div className="space-y-3 p-5">
                            {selected.payments.length === 0 ? (
                                <p className="py-8 text-center text-sm text-slate-400">Brak zarejestrowanych wpłat.</p>
                            ) : selected.payments.map((payment) => (
                                <div key={payment.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 p-4">
                                    <div>
                                        <div className="font-semibold text-slate-900">
                                            {payment.fee_type_name} · {payment.fee_year}
                                        </div>
                                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                                            <CalendarDays size={13} /> {payment.paid_at || "Brak daty"}
                                        </div>
                                        {payment.description && (
                                            <p className="mt-2 text-sm text-slate-600">{payment.description}</p>
                                        )}
                                        {payment.recorded_by && (
                                            <p className="mt-1 text-xs text-slate-400">Zarejestrował: {payment.recorded_by}</p>
                                        )}
                                    </div>
                                    <div className="font-bold text-slate-900">{money(payment.amount_cents)}</div>
                                </div>
                            ))}
                        </div>
                        <div className="flex justify-end border-t border-slate-100 p-5">
                            <button
                                onClick={() => openPayment(selected)}
                                className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"
                            >
                                <Plus size={16} /> Dodaj wpłatę
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showPayment && selected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
                    <form onSubmit={savePayment} className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 p-5">
                            <div>
                                <h3 className="font-semibold text-slate-950">Nowa wpłata</h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    {selected.athlete.first_name} {selected.athlete.last_name}
                                </p>
                            </div>
                            <button type="button" onClick={() => setShowPayment(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                                <X size={19} />
                            </button>
                        </div>

                        <div className="space-y-4 p-5">
                            <label className="block text-sm font-medium text-slate-700">
                                Rodzaj opłaty *
                                <select
                                    required
                                    value={feeTypeId}
                                    onChange={(event) => changePaymentType(event.target.value)}
                                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-3 text-sm"
                                >
                                    <option value="">Wybierz rodzaj opłaty</option>
                                    {activeTypes.map((type) => (
                                        <option key={type.id} value={type.id}>
                                            {type.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            {(() => {
                                const item = selectedSummary(selected, feeTypeId, feeYear);
                                const type = activeTypes.find((entry) => Number(entry.id) === Number(feeTypeId));
                                const required = item?.required_cents ?? type?.price_cents;
                                const paid = item?.paid_cents ?? 0;
                                const remaining = required == null ? null : Math.max(0, required - paid);
                                return (
                                    <div className="rounded-lg bg-slate-50 p-3 text-sm">
                                        {required == null ? (
                                            <span className="text-amber-700">
                                                Brak ceny dla wybranego roku. Najpierw ustaw ją w cenniku.
                                            </span>
                                        ) : (
                                            <div className="grid grid-cols-3 gap-2">
                                                <div>
                                                    <div className="text-xs text-slate-500">Należność</div>
                                                    <div className="mt-1 font-semibold">{money(required)}</div>
                                                </div>
                                                <div>
                                                    <div className="text-xs text-slate-500">Wpłacono</div>
                                                    <div className="mt-1 font-semibold">{money(paid)}</div>
                                                </div>
                                                <div>
                                                    <div className="text-xs text-slate-500">Pozostało</div>
                                                    <div className="mt-1 font-semibold">{money(remaining)}</div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            <label className="block text-sm font-medium text-slate-700">
                                Kwota wpłaty (zł) *
                                <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    required
                                    value={amount}
                                    onChange={(event) => setAmount(event.target.value)}
                                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-semibold"
                                />
                            </label>

                            <label className="block text-sm font-medium text-slate-700">
                                Rok, którego dotyczy opłata *
                                <input
                                    type="number"
                                    min="2000"
                                    max="2100"
                                    required
                                    value={feeYear}
                                    onChange={(event) => {
                                        setFeeYear(event.target.value);
                                        setAmount("");
                                    }}
                                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                />
                            </label>

                            <label className="block text-sm font-medium text-slate-700">
                                Data wpłaty *
                                <input
                                    type="date"
                                    required
                                    value={paidAt}
                                    onChange={(event) => setPaidAt(event.target.value)}
                                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                />
                            </label>

                            <label className="block text-sm font-medium text-slate-700">
                                Opis (opcjonalnie)
                                <input
                                    value={description}
                                    onChange={(event) => setDescription(event.target.value)}
                                    maxLength={255}
                                    placeholder="Dodatkowe informacje"
                                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                />
                            </label>
                        </div>

                        <div className="flex justify-end gap-2 border-t border-slate-100 p-5">
                            <button
                                type="button"
                                onClick={() => setShowPayment(false)}
                                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600"
                            >
                                Anuluj
                            </button>
                            <button
                                type="submit"
                                disabled={saving || !feeTypeId}
                                className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                            >
                                {saving ? "Zapisywanie..." : "Zapisz wpłatę"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}