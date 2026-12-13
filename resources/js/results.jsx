import React, { useCallback, useEffect, useRef, useState } from "react";
import ScorecardPrintButton from "@/scorecard-print";
import {
    ScanLine, Search, Save, RefreshCw, AlertCircle,
    CheckCircle2, Clock, Target
} from "lucide-react";

export default function ResultsModule({ token }) {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [cards, setCards] = useState([]);
    const [code, setCode] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [card, setCard] = useState(null);
    const [series, setSeries] = useState([]);
    const [poper, setPoper] = useState({
        raw_time_ms: "",
        miss_count: 0,
        procedure_count: 0,
        no_shoot_count: 0,
        bonus_count: 0,
        semi_auto: false,
        notes: "",
    });
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const scannerRef = useRef(null);
    const resultInputRef = useRef(null);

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

    const loadEvents = useCallback(async () => {
        try {
            const response = await api("/api/events?per_page=100");
            const list = (response.data || []).filter(
                event => event.status !== "completed"
            );
            setEvents(list);
            if (!eventId && list.length) setEventId(String(list[0].id));
        } catch (err) {
            setError(err.message);
        }
    }, [api, eventId]);

    const loadCards = useCallback(async () => {
        if (!eventId) return;

        setLoading(true);
        try {
            const response = await api(`/api/events/${eventId}/scorecards`);
            setCards(response.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);

    useEffect(() => { loadEvents(); }, [loadEvents]);
    useEffect(() => { loadCards(); }, [loadCards]);

    function prepareCard(data, focusResult = true) {
        setCard(data);
        setError("");
        setMessage("");

        const count = Number(data.series_count || 1);
        const existing = data.series || [];

        setSeries(Array.from({ length: count }, (_, index) => {
            const old = existing[index];
            return {
                points: old?.points ?? "",
                x10: old?.x10 ?? "",
            };
        }));

        const oldPoper = data.poper_result || {};

        setPoper({
            raw_time_ms: oldPoper.raw_time_ms ?? "",
            miss_count: oldPoper.miss_count ?? 0,
            procedure_count: oldPoper.procedure_count ?? 0,
            no_shoot_count: oldPoper.no_shoot_count ?? 0,
            bonus_count: oldPoper.bonus_count ?? 0,
            semi_auto: oldPoper.semi_auto ?? false,
            notes: oldPoper.notes ?? "",
        });

        if (focusResult) {
            setTimeout(() => resultInputRef.current?.focus(), 100);
        }
    }

    async function scanCode(value) {
        const clean = value.trim();
        if (!clean) return;

        setCode(clean);
        setError("");
        setMessage("");
        setLoading(true);

        try {
            const response = await api(`/api/scorecards/${encodeURIComponent(clean)}`);
            prepareCard(response.data);
        } catch (err) {
            setCard(null);
            setError(err.message);
            setTimeout(() => scannerRef.current?.focus(), 50);
        } finally {
            setLoading(false);
            setCode("");
        }
    }

    function handleScanKey(e) {
        if (e.key === "Enter") {
            e.preventDefault();
            scanCode(code);
        }
    }

    async function saveStandard(e) {
        e.preventDefault();
        if (!card) return;

        setSaving(true);
        setError("");
        setMessage("");

        try {
            const payload = {
                series: series.map(item => ({
                    points: item.points === "" ? null : Number(item.points),
                    x10: item.x10 === "" ? null : Number(item.x10),
                })),
            };

            await api(`/api/scorecards/${card.code}/result`, {
                method: "PUT",
                body: JSON.stringify(payload),
            });

            setMessage("Wynik został zapisany.");
            await loadCards();
            const refreshed = await api(`/api/scorecards/${card.code}`);
            prepareCard(refreshed.data, false);
            scannerRef.current?.focus();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function savePoper(e) {
        e.preventDefault();
        if (!card) return;

        setSaving(true);
        setError("");
        setMessage("");

        try {
            await api(`/api/scorecards/${card.code}/poper-result`, {
                method: "PUT",
                body: JSON.stringify({
                    ...poper,
                    raw_time_ms: Number(poper.raw_time_ms),
                    miss_count: Number(poper.miss_count),
                    procedure_count: Number(poper.procedure_count),
                    no_shoot_count: Number(poper.no_shoot_count),
                    bonus_count: Number(poper.bonus_count),
                }),
            });

            setMessage("Wynik POPER został zapisany.");
            const refreshed = await api(`/api/scorecards/${card.code}`);
            prepareCard(refreshed.data, false);
            await loadCards();
            scannerRef.current?.focus();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    const moneyTime = ms => {
        if (ms === null || ms === undefined || ms === "") return "—";
        return `${(Number(ms) / 1000).toFixed(3)} s`;
    };

    const poperPenalty =
        Number(poper.miss_count || 0) * 10000 +
        Number(poper.procedure_count || 0) * 10000 +
        Number(poper.no_shoot_count || 0) * 5000 -
        Number(poper.bonus_count || 0) * 5000 +
        (poper.semi_auto ? 3000 : 0);

    const poperFinal = Number(poper.raw_time_ms || 0) + poperPenalty;

    const normalizedSearch = searchQuery.trim().toLocaleLowerCase("pl");
    const filteredCards = cards.filter(item => {
        const searchable = [
            item.first_name,
            item.last_name,
            item.license_number,
            item.competition_name,
        ].filter(Boolean).join(" ").toLocaleLowerCase("pl");

        return searchable.includes(normalizedSearch);
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-950">
                        Wyniki i skanowanie
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Zeskanuj kod karty startowej, aby otworzyć wynik zawodnika.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <ScorecardPrintButton cards={cards} token={token} />
                    <button
                        onClick={loadCards}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm hover:bg-slate-50"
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

            {message && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={18} /> {message}
                </div>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Zawody
                </label>

                <select
                    value={eventId}
                    onChange={e => {
                        setEventId(e.target.value);
                        setCard(null);
                    }}
                    className="mb-5 w-full max-w-xl rounded-lg border border-slate-200 px-3 py-3 text-sm"
                >
                    <option value="">Wybierz zawody</option>
                    {events.map(event => (
                        <option key={event.id} value={event.id}>{event.name}</option>
                    ))}
                </select>

                <div className="max-w-2xl">
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                        <ScanLine size={17} className="mr-2 inline" />
                        Skanuj kod karty startowej
                    </label>
                    <input
                        ref={scannerRef}
                        value={code}
                        onChange={e => setCode(e.target.value)}
                        onKeyDown={handleScanKey}
                        autoComplete="off"
                        autoFocus
                        placeholder="Kliknij tutaj i zeskanuj kod, następnie Enter..."
                        className="w-full rounded-xl border-2 border-slate-300 px-4 py-4 font-mono text-base outline-none focus:border-slate-900"
                    />
                    <p className="mt-2 text-xs text-slate-500">
                        Skaner USB powinien działać jako klawiatura i wysyłać Enter po odczycie.
                    </p>

                    <div className="mt-5">
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                            <Search size={17} className="mr-2 inline" />
                            Nie masz skanera? Wyszukaj zawodnika
                        </label>
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            autoComplete="off"
                            placeholder="Wpisz nazwisko, imię lub numer licencji..."
                            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-slate-900"
                        />
                        <p className="mt-2 text-xs text-slate-500">
                            Wybierz zawodnika z listy kart startowych poniżej.
                        </p>
                    </div>
                </div>
            </section>

            {card && (
                <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                    {card.event_name}
                                </p>
                                <h3 className="mt-1 text-xl font-bold text-slate-950">
                                    {card.first_name} {card.last_name}
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    {card.club_name} · Licencja {card.license_number}
                                </p>
                                <p className="mt-3 text-sm font-semibold text-slate-800">
                                    {card.competition_name}
                                </p>
                            </div>
                            <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
                                {card.competition_type === "poper" ? "POPER" : "Punktowa"}
                            </span>
                        </div>
                    </div>

                    <div className="p-5">
                        {card.competition_type === "poper" ? (
                            <form onSubmit={savePoper} className="space-y-5">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className="space-y-1.5">
                                        <span className="block text-sm font-medium text-slate-700">
                                            Czas surowy (ms)
                                        </span>
                                        <input
                                            ref={resultInputRef}
                                            type="number"
                                            min="1"
                                            required
                                            value={poper.raw_time_ms}
                                            onChange={e => setPoper({
                                                ...poper, raw_time_ms: e.target.value
                                            })}
                                            placeholder="np. 24500"
                                            className="w-full rounded-lg border border-slate-200 px-3 py-3"
                                        />
                                    </label>

                                    <label className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                                        <input
                                            type="checkbox"
                                            checked={poper.semi_auto}
                                            onChange={e => setPoper({
                                                ...poper, semi_auto: e.target.checked
                                            })}
                                        />
                                        <span className="text-sm font-medium">Strzelba samopowtarzalna (+3 s)</span>
                                    </label>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    {[
                                        ["miss_count", "Pudła (+10 s)"],
                                        ["procedure_count", "Procedura (+10 s)"],
                                        ["no_shoot_count", "No shoot (+5 s)"],
                                        ["bonus_count", "Bonus (-5 s)"],
                                    ].map(([key, label]) => (
                                        <label key={key} className="space-y-1.5">
                                            <span className="block text-sm font-medium text-slate-700">{label}</span>
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                value={poper[key]}
                                                onChange={e => setPoper({
                                                    ...poper, [key]: e.target.value
                                                })}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-3"
                                            />
                                        </label>
                                    ))}
                                </div>

                                <label className="block space-y-1.5">
                                    <span className="block text-sm font-medium text-slate-700">Uwagi</span>
                                    <textarea
                                        value={poper.notes}
                                        onChange={e => setPoper({
                                            ...poper, notes: e.target.value
                                        })}
                                        className="w-full rounded-lg border border-slate-200 p-3"
                                        rows={2}
                                    />
                                </label>

                                <div className="rounded-xl bg-slate-950 p-5 text-white">
                                    <p className="text-sm text-slate-300">Wynik końcowy</p>
                                    <p className="mt-1 text-3xl font-bold">
                                        {moneyTime(poperFinal)}
                                    </p>
                                    <p className="mt-2 text-xs text-slate-300">
                                        Czas surowy {moneyTime(poper.raw_time_ms)} ·
                                        Korekty {poperPenalty >= 0 ? "+" : ""}
                                        {moneyTime(poperPenalty)}
                                    </p>
                                </div>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    <Save size={17} />
                                    {saving ? "Zapisywanie..." : "Zapisz wynik POPER"}
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={saveStandard} className="space-y-5">
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                    {series.map((item, index) => (
                                        <div key={index} className="rounded-xl border border-slate-200 p-4">
                                            <h4 className="mb-3 text-sm font-semibold text-slate-800">
                                                Seria {index + 1}
                                            </h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <label className="space-y-1">
                                                    <span className="block text-xs text-slate-500">Punkty</span>
                                                    <input
                                                        ref={index === 0 ? resultInputRef : null}
                                                        type="number"
                                                        min="0"
                                                        max={card.max_points_per_series}
                                                        value={item.points}
                                                        onChange={e => setSeries(current =>
                                                            current.map((s, i) => i === index
                                                                ? { ...s, points: e.target.value }
                                                                : s
                                                            )
                                                        )}
                                                        className="w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-semibold"
                                                    />
                                                </label>
                                                <label className="space-y-1">
                                                    <span className="block text-xs text-slate-500">X10</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={card.max_x10_per_series}
                                                        value={item.x10}
                                                        onChange={e => setSeries(current =>
                                                            current.map((s, i) => i === index
                                                                ? { ...s, x10: e.target.value }
                                                                : s
                                                            )
                                                        )}
                                                        className="w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-semibold"
                                                    />
                                                </label>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-sm text-slate-500">Suma wpisanych serii</p>
                                    <p className="mt-1 text-2xl font-bold text-slate-950">
                                        {series.reduce((sum, item) =>
                                            sum + (item.points === "" ? 0 : Number(item.points)), 0
                                        )} pkt
                                        <span className="ml-3 text-base font-medium text-slate-500">
                                            X10: {series.reduce((sum, item) =>
                                                sum + (item.x10 === "" ? 0 : Number(item.x10)), 0
                                            )}
                                        </span>
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        Puste pole pozostaje nieuzupełnione, nie jest zamieniane na zero.
                                    </p>
                                </div>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    <Save size={17} />
                                    {saving ? "Zapisywanie..." : "Zapisz wynik"}
                                </button>
                            </form>
                        )}
                    </div>
                </section>
            )}

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 p-5">
                    <div>
                        <h3 className="font-semibold text-slate-950">
                            <Target size={17} className="mr-2 inline" />
                            Karty startowe
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                            Aktywne starty zawodników w wybranych zawodach.
                        </p>
                    </div>
                    <span className="text-sm text-slate-500">
                        {filteredCards.length} z {cards.length} kart
                    </span>
                </div>

                {loading ? (
                    <p className="p-8 text-center text-sm text-slate-500">Ładowanie...</p>
                ) : filteredCards.length === 0 ? (
                    <p className="p-8 text-center text-sm text-slate-500">
                        {normalizedSearch
                            ? "Nie znaleziono zawodnika pasującego do wyszukiwania."
                            : "Brak aktywnych startów w tych zawodach."}
                    </p>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {filteredCards.map(item => (
                            <button
                                key={item.code}
                                onClick={() => prepareCard(item)}
                                className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50"
                            >
                                <span>
                                    <span className="block text-sm font-semibold text-slate-900">
                                        {item.first_name} {item.last_name}
                                    </span>
                                    <span className="mt-1 block text-xs text-slate-500">
                                        {item.competition_name} · {item.license_number}
                                    </span>
                                </span>
                                <span className="flex items-center gap-2 text-xs text-slate-500">
                                    {item.competition_type === "poper" ? "POPER" : "Punktowa"}
                                    {item.is_printed ? " · Drukowana" : " · Nie drukowano"}
                                    <Search size={15} />
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
