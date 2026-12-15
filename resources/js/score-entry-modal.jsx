import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    Search, ScanLine, Save, X, UserPlus, CheckCircle2,
    AlertCircle, RefreshCw, Target
} from "lucide-react";
import useModalEscape from "./hooks/use-modal-escape";
const emptyPoper = {
    raw_time_ms: "",
    miss_count: 0,
    procedure_count: 0,
    no_shoot_count: 0,
    bonus_count: 0,
    semi_auto: false,
    notes: "",
};

const money = cents =>
    `${(Number(cents || 0) / 100).toLocaleString("pl-PL", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })} zł`;

export default function ScoreEntryModal({ token, event, onClose, onSaved }) {
    const [details, setDetails] = useState(null);
    const [cards, setCards] = useState([]);
    const [clubs, setClubs] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [code, setCode] = useState("");
    const [search, setSearch] = useState("");
    const [athletes, setAthletes] = useState([]);
    const [searchingAthletes, setSearchingAthletes] = useState(false);
    const [selectedAthlete, setSelectedAthlete] = useState(null);
    const [selectedCompetitions, setSelectedCompetitions] = useState([]);

    const [showNewAthlete, setShowNewAthlete] = useState(false);
    const [newAthlete, setNewAthlete] = useState({
        first_name: "",
        last_name: "",
        license_number: "",
        club_id: "",
    });

    const [card, setCard] = useState(null);
    const [series, setSeries] = useState([]);
    const [poper, setPoper] = useState(emptyPoper);

    const scannerRef = useRef(null);
    const resultInputRef = useRef(null);
    useModalEscape(true, onClose, !saving);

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

    const loadCards = useCallback(async () => {
        const response = await api(`/api/events/${event.id}/scorecards`);
        setCards(response.data || []);
        return response.data || [];
    }, [api, event.id]);

    const loadInitial = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [eventResponse, cardsResponse, clubsResponse] = await Promise.all([
                api(`/api/events/${event.id}`),
                api(`/api/events/${event.id}/scorecards`),
                api("/api/clubs?active=true&per_page=100"),
            ]);

            setDetails(eventResponse.data || eventResponse);
            setCards(cardsResponse.data || []);
            setClubs(clubsResponse.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, event.id]);

    useEffect(() => {
        loadInitial();
    }, [loadInitial]);

    useEffect(() => {
        const timer = setTimeout(() => {
            scannerRef.current?.focus();
        }, 150);

        return () => clearTimeout(timer);
    }, []);

    const competitions = details?.event_competitions || [];

    function prepareCard(data) {
        setCard(data);
        setError("");
        setMessage("");

        const count = Number(data.series_count || 1);
        const oldSeries = data.series || [];

        setSeries(Array.from({ length: count }, (_, index) => ({
            points: oldSeries[index]?.points ?? "",
            x10: oldSeries[index]?.x10 ?? "",
        })));

        const old = data.poper_result || {};

        setPoper({
            raw_time_ms: old.raw_time_ms ?? "",
            miss_count: old.miss_count ?? 0,
            procedure_count: old.procedure_count ?? 0,
            no_shoot_count: old.no_shoot_count ?? 0,
            bonus_count: old.bonus_count ?? 0,
            semi_auto: old.semi_auto ?? false,
            notes: old.notes ?? "",
        });

        setTimeout(() => resultInputRef.current?.focus(), 120);
    }


    async function scanCode(value) {
        const clean = String(value || "").trim();
        if (!clean) return;

        setError("");
        setMessage("");

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        // Nie wysyłamy zwykłego tekstu do endpointu oczekującego UUID.
        if (!uuidPattern.test(clean)) {
            setSearch(clean);
            setCode("");
            setCard(null);
            setMessage("Odczytano zwykły tekst, nie kod QR karty startowej. Użyj wyszukiwarki kart.");
            return;
        }

        setSaving(true);

        try {
            const response = await api(
                `/api/scorecards/${encodeURIComponent(clean)}`
            );

            if (Number(response.data?.event_id) !== Number(event.id)) {
                throw new Error("Ta karta startowa należy do innych zawodów.");
            }

            prepareCard(response.data);
        } catch (err) {
            setError(err.message);
            setCard(null);
            setTimeout(() => scannerRef.current?.focus(), 100);
        } finally {
            setSaving(false);
            setCode("");
        }
}


    function handleScanKey(e) {
        if (e.key === "Enter") {
            e.preventDefault();
            scanCode(code);
        }
    }

    async function searchAthletes() {
        if (search.trim().length < 2) {
            setError("Wpisz przynajmniej dwie litery nazwiska lub numer licencji.");
            return;
        }

        setSearchingAthletes(true);
        setError("");

        try {
            const params = new URLSearchParams({
                q: search.trim(),
                active: "true",
                per_page: "50",
            });

            const response = await api(`/api/athletes?${params}`);
            setAthletes(response.data || []);

            if (!(response.data || []).length) {
                setMessage("Nie znaleziono zawodnika. Możesz dodać nową osobę.");
            } else {
                setMessage("");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSearchingAthletes(false);
        }
    }

    function toggleCompetition(id) {
        setSelectedCompetitions(current =>
            current.includes(Number(id))
                ? current.filter(item => item !== Number(id))
                : [...current, Number(id)]
        );
    }

    function competitionName(item) {
        return item.configuration_snapshot?.name ||
            item.competition?.name ||
            "Konkurencja";
    }


    async function registerSelectedAthlete(athlete) {
        if (!athlete?.id) {
            setError("Wybierz zawodnika.");
            return;
        }

        if (!selectedCompetitions.length) {
            setError("Wybierz przynajmniej jedną konkurencję.");
            return;
        }

        if (event.registration_status !== "open") {
            setError("Rejestracja na te zawody jest zamknięta.");
            return;
        }

        setSaving(true);
        setError("");
        setMessage("");

        try {
            const registrationResponse = await api(
                `/api/events/${event.id}/registrations`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        athlete_id: athlete.id,
                        event_competition_ids: selectedCompetitions,
                    }),
                }
            );

            // Backend zwraca identyfikatory dokładnie utworzonych startów.
            const createdIds = registrationResponse.created_start_ids
                || registrationResponse.data?.created_start_ids
                || [];

            const createdStartIds = new Set(createdIds.map(Number));

            // Odświeżamy karty. Endpoint index uzupełnia również brakujące metryczki.
            const refreshedCards = await loadCards();

            // Wybieramy wyłącznie karty utworzone w tej operacji.
            const newCards = refreshedCards.filter(item =>
                createdStartIds.has(Number(item.start_id))
            );

            setSelectedAthlete(null);
            setSelectedCompetitions([]);
            setAthletes([]);
            setSearch("");
            setShowNewAthlete(false);

            if (newCards.length === 1) {
                const response = await api(
                    `/api/scorecards/${encodeURIComponent(newCards[0].code)}`
                );

                prepareCard(response.data);
                setMessage(
                    "Start został dodany, metryczka utworzona. Możesz wpisać wynik."
                );
            } else if (newCards.length > 1) {
                setCard(null);
                setMessage(
                    `Dodano ${newCards.length} starty i pobrano ich metryczki. Wybierz właściwą kartę z listy.`
                );
            } else {
                setCard(null);
                setMessage(
                    "Rejestracja została zapisana. Nie udało się jednoznacznie odnaleźć nowych kart. Sprawdź listę kart startowych."
                );
            }
    } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }


    async function createAthleteAndRegister(e) {
        e.preventDefault();

        if (!newAthlete.club_id) {
            setError("Wybierz klub zawodnika.");
            return;
        }

        setSaving(true);
        setError("");

        try {
            const response = await api("/api/athletes", {
                method: "POST",
                body: JSON.stringify({
                    ...newAthlete,
                    club_id: Number(newAthlete.club_id),
                }),
            });

            const created = response.athlete || response.data?.athlete;

            if (!created?.id) {
                throw new Error(
                    "Zawodnik został wysłany do zapisu, ale API nie zwróciło jego identyfikatora."
                );
            }

            await registerSelectedAthlete(created);
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function saveStandard(e) {
        e.preventDefault();
        if (!card) return;

        setSaving(true);
        setError("");
        setMessage("");

        try {
            await api(`/api/scorecards/${card.code}/result`, {
                method: "PUT",
                body: JSON.stringify({
                    series: series.map(item => ({
                        points: item.points === "" ? null : Number(item.points),
                        x10: item.x10 === "" ? null : Number(item.x10),
                    })),
                }),
            });

            const response = await api(
                `/api/scorecards/${encodeURIComponent(card.code)}`
            );

            prepareCard(response.data);
            await loadCards();
            setMessage("Wynik został zapisany.");
            onSaved?.("Wynik został zapisany.");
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

            const response = await api(
                `/api/scorecards/${encodeURIComponent(card.code)}`
            );

            prepareCard(response.data);
            await loadCards();
            setMessage("Wynik POPER został zapisany.");
            onSaved?.("Wynik POPER został zapisany.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    const normalizedSearch = search.trim().toLocaleLowerCase("pl");

    const filteredCards = cards.filter(item => {
        const text = [
            item.first_name,
            item.last_name,
            item.license_number,
            item.competition_name,
        ].filter(Boolean).join(" ").toLocaleLowerCase("pl");

        return !normalizedSearch || text.includes(normalizedSearch);
    });

    const poperPenalty =
        Number(poper.miss_count || 0) * 10000 +
        Number(poper.procedure_count || 0) * 10000 +
        Number(poper.no_shoot_count || 0) * 5000 -
        Number(poper.bonus_count || 0) * 5000 +
        (poper.semi_auto ? 3000 : 0);

    const poperFinal = Number(poper.raw_time_ms || 0) + poperPenalty;

    const timeLabel = ms =>
        ms === null || ms === undefined || ms === ""
            ? "—"
            : `${(Number(ms) / 1000).toFixed(3)} s`;

    return (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6">
            <div className="my-auto w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
                    <div>
                        <h2 className="text-xl font-bold text-slate-950">
                            Wpisywanie wyników
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">{event.name}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        title="Zamknij"
                    >
                        <X size={21} />
                    </button>
                </div>

                <div className="max-h-[82vh] space-y-5 overflow-y-auto p-4 sm:p-6">
                    {error && (
                        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                            <AlertCircle size={18} className="mt-0.5 shrink-0" />
                            {error}
                        </div>
                    )}

                    {message && (
                        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                            {message}
                        </div>
                    )}

                    <section className="rounded-xl border border-slate-200 p-4">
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
                            placeholder="Zeskanuj kartę i naciśnij Enter..."
                            className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 font-mono text-base outline-none focus:border-slate-900"
                        />
                        <p className="mt-2 text-xs text-slate-500">
                            Po odczytaniu karty formularz wyniku otworzy się automatycznie.
                        </p>
                    </section>

                    {card && (
                        <section className="rounded-xl border-2 border-slate-300 bg-white">
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4">
                                <div>
                                    <p className="text-xs uppercase tracking-wide text-slate-400">
                                        {card.event_name}
                                    </p>
                                    <h3 className="mt-1 text-lg font-bold text-slate-950">
                                        {card.first_name} {card.last_name}
                                    </h3>
                                    <p className="text-sm text-slate-500">
                                        {card.club_name} · Licencja {card.license_number}
                                    </p>
                                    <p className="mt-2 text-sm font-semibold text-slate-800">
                                        {card.competition_name}
                                    </p>
                                </div>
                                <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
                                    {card.competition_type === "poper" ? "POPER" : "Standardowa"}
                                </span>
                            </div>

                            <div className="p-4">
                                {card.competition_type === "poper" ? (
                                    <form onSubmit={savePoper} className="space-y-4">
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <label className="space-y-1">
                                                <span className="block text-sm font-medium text-slate-700">
                                                    Czas surowy (ms)
                                                </span>
                                                <input
                                                    ref={resultInputRef}
                                                    type="number"
                                                    min="1"
                                                    max="3600000"
                                                    required
                                                    value={poper.raw_time_ms}
                                                    onChange={e => setPoper({
                                                        ...poper,
                                                        raw_time_ms: e.target.value,
                                                    })}
                                                    className="w-full rounded-lg border border-slate-200 px-3 py-3 text-lg"
                                                    placeholder="np. 24500"
                                                />
                                            </label>
                                            <label className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                                                <input
                                                    type="checkbox"
                                                    checked={poper.semi_auto}
                                                    onChange={e => setPoper({
                                                        ...poper,
                                                        semi_auto: e.target.checked,
                                                    })}
                                                />
                                                <span className="text-sm font-medium">
                                                    Strzelba samopowtarzalna (+3 s)
                                                </span>
                                            </label>
                                        </div>

                                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                            {[
                                                ["miss_count", "Pudła (+10 s)"],
                                                ["procedure_count", "Procedura (+10 s)"],
                                                ["no_shoot_count", "No shoot (+5 s)"],
                                                ["bonus_count", "Bonus (-5 s)"],
                                            ].map(([key, label]) => (
                                                <label key={key} className="space-y-1">
                                                    <span className="block text-sm text-slate-600">{label}</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        value={poper[key]}
                                                        onChange={e => setPoper({
                                                            ...poper,
                                                            [key]: e.target.value,
                                                        })}
                                                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5"
                                                    />
                                                </label>
                                            ))}
                                        </div>

                                        <label className="block">
                                            <span className="mb-1 block text-sm text-slate-600">Uwagi</span>
                                            <textarea
                                                rows={2}
                                                value={poper.notes}
                                                onChange={e => setPoper({
                                                    ...poper,
                                                    notes: e.target.value,
                                                })}
                                                className="w-full rounded-lg border border-slate-200 p-3"
                                            />
                                        </label>

                                        <div className="rounded-xl bg-slate-950 p-4 text-white">
                                            <p className="text-sm text-slate-300">Wynik końcowy</p>
                                            <p className="mt-1 text-3xl font-bold">{timeLabel(poperFinal)}</p>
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
                                    <form onSubmit={saveStandard} className="space-y-4">
                                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                            {series.map((item, index) => (
                                                <div key={index} className="rounded-xl border border-slate-200 p-3">
                                                    <h4 className="mb-3 text-sm font-semibold">
                                                        Seria {index + 1}
                                                    </h4>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <label>
                                                            <span className="mb-1 block text-xs text-slate-500">Punkty</span>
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
                                                        <label>
                                                            <span className="mb-1 block text-xs text-slate-500">X10</span>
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

                    <section className="rounded-xl border border-slate-200">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                            <div>
                                <h3 className="font-semibold text-slate-950">
                                    <Target size={17} className="mr-2 inline" />
                                    Karty startowe
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    Wybierz zawodnika, aby otworzyć lub poprawić jego wynik.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={loadCards}
                                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                                title="Odśwież karty"
                            >
                                <RefreshCw size={16} />
                            </button>
                        </div>

                        <div className="border-b border-slate-100 p-3">
                            <input
                                type="search"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Filtruj karty po nazwisku, licencji lub konkurencji..."
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                            />
                        </div>

                        {loading ? (
                            <p className="p-6 text-center text-sm text-slate-500">Ładowanie...</p>
                        ) : filteredCards.length ? (
                            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                                {filteredCards.map(item => (
                                    <button
                                        type="button"
                                        key={item.code}
                                        onClick={async () => {
                                            try {
                                                const response = await api(
                                                    `/api/scorecards/${encodeURIComponent(item.code)}`
                                                );
                                                prepareCard(response.data);
                                            } catch (err) {
                                                setError(err.message);
                                            }
                                        }}
                                        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50"
                                    >
                                        <span>
                                            <span className="block text-sm font-semibold text-slate-900">
                                                {item.first_name} {item.last_name}
                                            </span>
                                            <span className="mt-1 block text-xs text-slate-500">
                                                {item.competition_name} · {item.license_number}
                                            </span>
                                        </span>
                                        <span className="text-xs text-slate-500">
                                            {item.competition_type === "poper" ? "POPER" : "Standardowa"}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="p-6 text-center text-sm text-slate-500">
                                Brak kart startowych pasujących do wyszukiwania.
                            </p>
                        )}
                    </section>

                    <section className="rounded-xl border border-slate-200 p-4">
                        <div className="mb-3">
                            <h3 className="font-semibold text-slate-950">
                                <UserPlus size={17} className="mr-2 inline" />
                                Dodaj zawodnika do zawodów
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                                Wyszukaj osobę w bazie albo utwórz nowy profil.
                            </p>
                        </div>

                        {event.registration_status !== "open" && (
                            <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                                Rejestracja na te zawody jest zamknięta. Wpisywanie wyników dla już zarejestrowanych osób nadal działa.
                            </p>
                        )}

                        <div className="flex flex-wrap gap-2">
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                onKeyDown={e => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        searchAthletes();
                                    }
                                }}
                                placeholder="Nazwisko, imię lub numer licencji..."
                                className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                            />
                            <button
                                type="button"
                                onClick={searchAthletes}
                                disabled={searchingAthletes || event.registration_status !== "open"}
                                className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium disabled:opacity-50"
                            >
                                <Search size={16} />
                                {searchingAthletes ? "Szukam..." : "Szukaj"}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowNewAthlete(value => !value);
                                    setSelectedAthlete(null);
                                    setSelectedCompetitions([]);
                                    setError("");
                                }}
                                disabled={event.registration_status !== "open"}
                                className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                            >
                                <PlusIcon />
                                Nowy zawodnik
                            </button>
                        </div>

                        {!!athletes.length && (
                            <div className="mt-3 max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                                {athletes.map(athlete => (
                                    <button
                                        type="button"
                                        key={athlete.id}
                                        onClick={() => {
                                            setSelectedAthlete(athlete);
                                            setShowNewAthlete(false);
                                            setSelectedCompetitions([]);
                                            setError("");
                                        }}
                                        className={`w-full px-3 py-3 text-left hover:bg-slate-50 ${
                                            selectedAthlete?.id === athlete.id ? "bg-blue-50" : ""
                                        }`}
                                    >
                                        <span className="block text-sm font-semibold">
                                            {athlete.first_name} {athlete.last_name}
                                        </span>
                                        <span className="block text-xs text-slate-500">
                                            {athlete.license_number} · {athlete.club?.name || "Brak klubu"}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}

                        {selectedAthlete && (
                            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50/50 p-4">
                                <p className="font-semibold text-slate-900">
                                    {selectedAthlete.first_name} {selectedAthlete.last_name}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                    Licencja {selectedAthlete.license_number}
                                </p>
                                <CompetitionPicker
                                    competitions={competitions}
                                    selected={selectedCompetitions}
                                    onToggle={toggleCompetition}
                                    name={competitionName}
                                />
                                <button
                                    type="button"
                                    onClick={() => registerSelectedAthlete(selectedAthlete)}
                                    disabled={saving || !selectedCompetitions.length}
                                    className="mt-4 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    {saving ? "Rejestrowanie..." : "Dodaj start i wpisz wynik"}
                                </button>
                            </div>
                        )}

                        {showNewAthlete && (
                            <form
                                onSubmit={createAthleteAndRegister}
                                className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4"
                            >
                                <h4 className="mb-3 font-semibold text-slate-900">
                                    Dane nowego zawodnika
                                </h4>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <label>
                                        <span className="mb-1 block text-xs font-medium text-slate-600">Imię *</span>
                                        <input
                                            required
                                            maxLength={100}
                                            value={newAthlete.first_name}
                                            onChange={e => setNewAthlete({
                                                ...newAthlete,
                                                first_name: e.target.value,
                                            })}
                                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                        />
                                    </label>
                                    <label>
                                        <span className="mb-1 block text-xs font-medium text-slate-600">Nazwisko *</span>
                                        <input
                                            required
                                            maxLength={100}
                                            value={newAthlete.last_name}
                                            onChange={e => setNewAthlete({
                                                ...newAthlete,
                                                last_name: e.target.value,
                                            })}
                                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                        />
                                    </label>
                                    <label>
                                        <span className="mb-1 block text-xs font-medium text-slate-600">Numer licencji *</span>
                                        <input
                                            required
                                            maxLength={100}
                                            value={newAthlete.license_number}
                                            onChange={e => setNewAthlete({
                                                ...newAthlete,
                                                license_number: e.target.value,
                                            })}
                                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                        />
                                    </label>
                                    <label>
                                        <span className="mb-1 block text-xs font-medium text-slate-600">Klub *</span>
                                        <select
                                            required
                                            value={newAthlete.club_id}
                                            onChange={e => setNewAthlete({
                                                ...newAthlete,
                                                club_id: e.target.value,
                                            })}
                                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                        >
                                            <option value="">Wybierz klub</option>
                                            {clubs.map(club => (
                                                <option key={club.id} value={club.id}>
                                                    {club.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                </div>

                                <CompetitionPicker
                                    competitions={competitions}
                                    selected={selectedCompetitions}
                                    onToggle={toggleCompetition}
                                    name={competitionName}
                                />

                                <button
                                    type="submit"
                                    disabled={saving || !selectedCompetitions.length}
                                    className="mt-4 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    {saving ? "Zapisywanie..." : "Dodaj zawodnika, start i wpisz wynik"}
                                </button>
                            </form>
                        )}
                    </section>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4">
                    <span className="text-xs text-slate-500">
                        Karty startowe: {cards.length}
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
                    >
                        Zamknij
                    </button>
                </div>
            </div>
        </div>
    );
}

function CompetitionPicker({ competitions, selected, onToggle, name }) {
    return (
        <div className="mt-4">
            <p className="mb-2 text-sm font-semibold text-slate-700">
                Wybierz konkurencje *
            </p>
            <div className="space-y-2">
                {competitions.map(item => (
                    <label
                        key={item.id}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3"
                    >
                        <span className="flex items-start gap-2">
                            <input
                                type="checkbox"
                                checked={selected.includes(Number(item.id))}
                                onChange={() => onToggle(item.id)}
                                className="mt-1"
                            />
                            <span>
                                <span className="block text-sm font-medium text-slate-800">
                                    {name(item)}
                                </span>
                                <span className="block text-xs text-slate-500">
                                    {item.configuration_snapshot?.type === "poper" ||
                                    item.competition?.type === "poper"
                                        ? "POPER"
                                        : "Standardowa"}
                                    {" · "}
                                    {money(item.price_cents)}
                                </span>
                            </span>
                        </span>
                        <span className="text-xs text-slate-400">
                            {item.series_count || 1} serii
                        </span>
                    </label>
                ))}
                {!competitions.length && (
                    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                        Te zawody nie mają przypisanych konkurencji.
                    </p>
                )}
            </div>
        </div>
    );
}

function PlusIcon() {
    return <span className="text-lg leading-none">+</span>;
}