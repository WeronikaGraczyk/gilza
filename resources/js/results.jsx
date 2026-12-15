
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ScanLine, Search, Save, RefreshCw, AlertCircle,
    CheckCircle2, Clock, Target, X, Trophy, Medal,
    Printer, Crosshair, ChevronRight, ChevronUp, ChevronDown
} from "lucide-react";
import useModalEscape from "./hooks/use-modal-escape";

export default function ResultsModule({ token, eventId: initialEventId }) {
    const [eventId, setEventId] = useState(initialEventId ? String(initialEventId) : "");
    const [cards, setCards] = useState([]);
    const [code, setCode] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCompetition, setSelectedCompetition] = useState("");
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
    const [tieGroups, setTieGroups] = useState([]);
    const [tieOrders, setTieOrders] = useState({});
    const [savingTie, setSavingTie] = useState("");
    const [diplomaCompetitions, setDiplomaCompetitions] = useState([]);
    const [printingDiplomas, setPrintingDiplomas] = useState(false);

    const [manualOpen, setManualOpen] = useState(false);
    const [manualOptions, setManualOptions] = useState({
        competitions: [],
        clubs: [],
    });
    const [manualOptionsLoading, setManualOptionsLoading] = useState(false);
    const [manualSaving, setManualSaving] = useState(false);
    const [manualMode, setManualMode] = useState("existing");
    const [manualAthleteQuery, setManualAthleteQuery] = useState("");
    const [manualAthletes, setManualAthletes] = useState([]);
    const [manualAthletesLoading, setManualAthletesLoading] = useState(false);
    const [manualSelectedAthlete, setManualSelectedAthlete] = useState(null);
    const [manualCompetitionId, setManualCompetitionId] = useState("");
    const [manualAthleteForm, setManualAthleteForm] = useState({
        first_name: "",
        last_name: "",
        license_number: "",
        club_id: "",
    });

    const scannerRef = useRef(null);
    const resultInputRef = useRef(null);
        useModalEscape(
        manualOpen,
        () => setManualOpen(false),
        !manualSaving
    );

    useModalEscape(
        Boolean(card),
        () => {
            setCard(null);
            setError("");
            setTimeout(() => scannerRef.current?.focus(), 50);
        },
        !saving
    );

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

    const loadCards = useCallback(async () => {
        if (!eventId) return;

        setLoading(true);
        setError("");

        try {
            const response = await api(`/api/events/${eventId}/scorecards`);
            setCards(response.data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);


const openManualEntry = async () => {
    if (!eventId) {
        setError("Najpierw wybierz zawody.");
        return;
    }

    setError("");
    setMessage("");
    setManualOpen(true);
    setManualOptionsLoading(true);
    setManualMode("existing");
    setManualSelectedAthlete(null);
    setManualAthleteQuery("");
    setManualAthletes([]);
    setManualCompetitionId("");

    try {
        const response = await api(
            `/api/events/${eventId}/manual-entry-options`
        );

        const competitions = response.competitions || [];

        setManualOptions({
            competitions,
            clubs: response.clubs || [],
        });

        // Jeśli wybrana jest konkretna konkurencja,
        // automatycznie ustaw ją w formularzu.
        if (selectedCompetition) {
            const matchingCompetition = competitions.find(
                item => item.name === selectedCompetition
            );

            if (matchingCompetition) {
                setManualCompetitionId(String(matchingCompetition.id));
            }
        }
    } catch (err) {
        setError(err.message);
        setManualOpen(false);
    } finally {
        setManualOptionsLoading(false);
    }
};

    const loadTieGroups = useCallback(async () => {
        if (!eventId) {
            setTieGroups([]);
            setTieOrders({});
            return;
        }

        try {
            const response = await api(`/api/events/${eventId}/results/tie-groups`);
            const groups = response.groups || [];

            setTieGroups(groups);
            setTieOrders(Object.fromEntries(
                groups
                    .filter(group => !group.resolved)
                    .map(group => [
                        group.tie_key,
                        group.rows.map(row => Number(row.start_id))
                    ])
            ));
        } catch (err) {
            setError(err.message);
        }
    }, [api, eventId]);

    function moveTieRow(group, index, direction) {
        const current = tieOrders[group.tie_key]
            || group.rows.map(row => Number(row.start_id));

        const nextIndex = index + direction;
        if (nextIndex < 0 || nextIndex >= current.length) return;

        const next = [...current];
        [next[index], next[nextIndex]] = [next[nextIndex], next[index]];

        setTieOrders(previous => ({
            ...previous,
            [group.tie_key]: next,
        }));
    }

    async function saveTieOrder(group) {
        const order = tieOrders[group.tie_key]
            || group.rows.map(row => Number(row.start_id));

        setSavingTie(group.tie_key);
        setError("");
        setMessage("");

        try {
            const response = await api(`/api/events/${eventId}/results/tie-order`, {
                method: "PUT",
                body: JSON.stringify({
                    competition_id: group.competition_id,
                    start_ids: order,
                }),
            });

            setMessage(response.message || "Kolejność remisu została zapisana.");
            await Promise.all([loadCards(), loadTieGroups()]);
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingTie("");
        }
    }
    async function printCompetitionDiplomas() {
        const competition = diplomaCompetitions.find(
            item => item.name === selectedCompetition
        );

        if (!competition || !competition.ready_for_diplomas) {
            setError("Ta konkurencja nie jest jeszcze gotowa do wydruku dyplomów.");
            return;
        }

        setPrintingDiplomas(true);
        setError("");
        setMessage("");

        try {
            const response = await fetch(
                `/api/events/${eventId}/diplomas/pdf?competition_id=${competition.id}`,
                {
                    headers: {
                        Accept: "application/pdf",
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Nie udało się wygenerować dyplomów.");
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = `dyplomy-${competition.id}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            setMessage(`Rozpoczęto pobieranie dyplomów: ${competition.name}.`);
        } catch (err) {
            setError(err.message);
        } finally {
            setPrintingDiplomas(false);
        }
    }
    useEffect(() => {
        if (initialEventId) {
            setEventId(String(initialEventId));
            setSelectedCompetition("");
            setCard(null);
        }
    }, [initialEventId]);

    useEffect(() => {
        loadCards();
    }, [loadCards]);

    useEffect(() => {
        loadTieGroups();
    }, [loadTieGroups]);

    useEffect(() => {
        if (
            !manualOpen ||
            manualMode !== "existing" ||
            manualAthleteQuery.trim().length < 2
        ) {
            setManualAthletes([]);
            return;
        }

        let cancelled = false;

        const timer = setTimeout(async () => {
            setManualAthletesLoading(true);

            try {
                const response = await api(
                    `/api/athletes?q=${encodeURIComponent(
                        manualAthleteQuery.trim()
                    )}&active=true&per_page=10`
                );

                if (!cancelled) {
                    setManualAthletes(response.data || []);
                }
            } catch (err) {
                if (!cancelled) setError(err.message);
            } finally {
                if (!cancelled) setManualAthletesLoading(false);
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [api, manualOpen, manualMode, manualAthleteQuery]);

    useEffect(() => {
        if (!eventId) {
            setDiplomaCompetitions([]);
            return;
        }

        let cancelled = false;

        api(`/api/events/${eventId}/diplomas`)
            .then(response => {
                if (!cancelled) {
                    setDiplomaCompetitions(response.competitions || []);
                }
            })
            .catch(err => {
                if (!cancelled) setError(err.message);
            });

        return () => {
            cancelled = true;
        };
    }, [api, eventId, cards, tieGroups]);

    async function saveManualEntry(e) {
        e.preventDefault();

        if (!manualCompetitionId) {
            setError("Wybierz konkurencję.");
            return;
        }

        if (manualMode === "existing" && !manualSelectedAthlete) {
            setError("Wybierz zawodnika z listy.");
            return;
        }

        if (
            manualMode === "new" &&
            !manualAthleteForm.club_id
        ) {
            setError("Wybierz klub zawodnika.");
            return;
        }

        setManualSaving(true);
        setError("");
        setMessage("");

        try {
            const payload = {
                event_competition_id: Number(manualCompetitionId),
            };

            if (manualMode === "existing") {
                payload.athlete_id = Number(manualSelectedAthlete.id);
            } else {
                payload.athlete = {
                    ...manualAthleteForm,
                    club_id: Number(manualAthleteForm.club_id),
                };
            }

            const response = await api(
                `/api/events/${eventId}/manual-entries`,
                {
                    method: "POST",
                    body: JSON.stringify(payload),
                }
            );

            const cardResponse = await api(
                `/api/scorecards/${encodeURIComponent(response.card_code)}`
            );

            setManualOpen(false);

            await Promise.all([
                loadCards(),
                loadTieGroups(),
            ]);

            prepareCard(cardResponse.data);

            setMessage(
                response.message ||
                "Start został dodany. Wpisz wynik."
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setManualSaving(false);
        }
    }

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

        setError("");
        setMessage("");

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidPattern.test(clean)) {
            setSearchQuery(clean);
            setCard(null);
            setCode("");
            return;
        }

        setCode(clean);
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
            await Promise.all([loadCards(), loadTieGroups()]);
            setCard(null);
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
            await Promise.all([loadCards(), loadTieGroups()]);
            setCard(null);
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

    // Odczyt wyniku obsługuje zarówno nazwy pól z listy,
    // jak i nazwy pól używane w klasyfikacji dokumentów.
    function getScore(item) {
        if (item.competition_type === "poper") {
            const time = item.poper_result?.final_time_ms;
            if (time === null || time === undefined) return null;

            return {
                primary: Number(time),
                secondary: 0,
                label: moneyTime(time),
                manualOrder: item.poper_result?.manual_order ?? null,
            };
        }

        const result = item.result;
        if (!result) return null;

        const points = result.points ?? result.total_points;
        const x10 = result.x10 ?? result.total_x10;

        if (points === null || points === undefined) return null;

        return {
            primary: Number(points),
            secondary: Number(x10 ?? 0),
            label: `${points} pkt · X10: ${x10 ?? 0}`,
            manualOrder: result.manual_order ?? null,
        };
    }

    // Ranking liczony jest na wszystkich kartach konkurencji,
    // niezależnie od aktualnego wyszukiwania i filtrów.
    const rankedCards = useMemo(() => {
        const competitions = new Map();

        for (const item of cards) {
            const key = item.competition_name || "Bez nazwy konkurencji";
            if (!competitions.has(key)) competitions.set(key, []);
            competitions.get(key).push(item);
        }

        const rankByCode = new Map();

        for (const [, competitionCards] of competitions) {
            const rows = competitionCards
                .map(item => ({ item, score: getScore(item) }))
                .filter(row => row.score !== null);

            rows.sort((a, b) => {
                const isPoper = a.item.competition_type === "poper";

                const primaryCompare = isPoper
                    ? a.score.primary - b.score.primary
                    : b.score.primary - a.score.primary;

                if (primaryCompare !== 0) return primaryCompare;

                if (!isPoper && a.score.secondary !== b.score.secondary) {
                    return b.score.secondary - a.score.secondary;
                }

                const aOrder = Number(a.score.manualOrder);
                const bOrder = Number(b.score.manualOrder);

                if (
                    a.score.manualOrder !== null &&
                    a.score.manualOrder !== undefined &&
                    b.score.manualOrder !== null &&
                    b.score.manualOrder !== undefined &&
                    Number.isFinite(aOrder) &&
                    Number.isFinite(bOrder) &&
                    aOrder !== bOrder
                ) {
                    return aOrder - bOrder;
                }

                return `${a.item.last_name || ""} ${a.item.first_name || ""}`
                    .localeCompare(
                        `${b.item.last_name || ""} ${b.item.first_name || ""}`,
                        "pl"
                    );
            });

            let place = 0;
            let previousScore = null;
            let previousManualOrder = null;
            let previousWasResolved = false;

            rows.forEach((row, index) => {
                const current = row.score;
                const sameScore = previousScore &&
                    current.primary === previousScore.primary &&
                    current.secondary === previousScore.secondary;

                const currentManual = current.manualOrder;
                const hasDistinctManualOrder =
                    sameScore &&
                    currentManual !== null &&
                    currentManual !== undefined &&
                    previousManualOrder !== null &&
                    previousManualOrder !== undefined &&
                    Number(currentManual) !== Number(previousManualOrder);

                if (!sameScore) {
                    place = index + 1;
                } else if (hasDistinctManualOrder) {
                    place = index + 1;
                }

                rankByCode.set(row.item.code, {
                    place,
                    tied: Boolean(sameScore && !hasDistinctManualOrder && place <= 6),
                    score: current.label,
                });

                previousScore = current;
                previousManualOrder = currentManual;
                previousWasResolved = hasDistinctManualOrder;
            });
        }

        return rankByCode;
    }, [cards]);

    const normalizedSearch = searchQuery.trim().toLocaleLowerCase("pl");

    const competitionNames = [
        ...new Set(cards.map(item => item.competition_name).filter(Boolean))
    ].sort((a, b) => a.localeCompare(b, "pl"));

    const competitionStats = competitionNames.map(name => {
        const competitionCards = cards.filter(
            item => item.competition_name === name
        );
        const completed = competitionCards.filter(
            item => getScore(item) !== null
        ).length;

        return {
            name,
            total: competitionCards.length,
            completed,
            missing: competitionCards.length - completed,
            percentage: competitionCards.length
                ? Math.round(completed / competitionCards.length * 100)
                : 0,
        };
    });
    const filteredCards = cards.filter(item => {
        if (selectedCompetition && item.competition_name !== selectedCompetition) {
            return false;
        }

        const searchable = [
            item.first_name,
            item.last_name,
            item.license_number,
            item.competition_name,
            item.club_name,
        ].filter(Boolean).join(" ").toLocaleLowerCase("pl");

        return searchable.includes(normalizedSearch);
    });

    const completedCount = cards.filter(item => getScore(item) !== null).length;
    const missingCount = cards.length - completedCount;
    const competitionCount = competitionNames.length;

    return (
        <div className="space-y-6 pb-8">
            {/* Nagłówek */}
            <div className="overflow-hidden rounded-3xl bg-slate-950 text-white shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8">
                    <div>
                        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-300">
                            <Crosshair size={17} />
                            PANEL SĘDZIOWSKI
                        </div>
                        <h2 className="text-3xl font-bold tracking-tight">
                            Wyniki zawodów
                        </h2>
                        <p className="mt-2 max-w-xl text-sm text-slate-300">
                            Wprowadzanie rezultatów, skanowanie kart i kontrola klasyfikacji.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={openManualEntry}
                            className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-600"
                        >
                            <Target size={17} />
                            Dodaj zawodnika z wynikiem
                        </button>

                        <button
                            type="button"
                            onClick={loadCards}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                    >
                        <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
                        Odśwież dane
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-2 divide-x divide-white/10 border-t border-white/10 sm:grid-cols-4">
                    <div className="p-4 sm:px-8">
                        <p className="text-xs text-slate-400">Wszystkie starty</p>
                        <p className="mt-1 text-2xl font-bold tabular-nums">{cards.length}</p>
                    </div>
                    <div className="p-4 sm:px-8">
                        <p className="text-xs text-slate-400">Wpisane wyniki</p>
                        <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-400">{completedCount}</p>
                    </div>
                    <div className="p-4 sm:px-8">
                        <p className="text-xs text-slate-400">Brak wyniku</p>
                        <p className="mt-1 text-2xl font-bold tabular-nums text-amber-300">{missingCount}</p>
                    </div>
                    <div className="p-4 sm:px-8">
                        <p className="text-xs text-slate-400">Konkurencje</p>
                        <p className="mt-1 text-2xl font-bold tabular-nums">{competitionCount}</p>
                    </div>
                </div>
            </div>

            {error && (
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                    <button type="button" onClick={() => setError("")} className="ml-auto">
                        <X size={17} />
                    </button>
                </div>
            )}

            {message && (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                    <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                    <span>{message}</span>
                    <button type="button" onClick={() => setMessage("")} className="ml-auto">
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Skaner i wyszukiwarka */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                        <ScanLine size={22} />
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-950">Otwórz kartę zawodnika</h3>
                        <p className="text-sm text-slate-500">Zeskanuj QR albo wyszukaj zawodnika ręcznie.</p>
                    </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                            Skanowanie kodu QR
                        </label>
                        <div className="relative">
                            <ScanLine className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                            <input
                                ref={scannerRef}
                                value={code}
                                onChange={e => setCode(e.target.value)}
                                onKeyDown={handleScanKey}
                                autoComplete="off"
                                autoFocus
                                placeholder="Zeskanuj kod karty i naciśnij Enter"
                                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3.5 pl-12 pr-4 font-mono text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                        </div>
                        <p className="mt-2 text-xs text-slate-400">
                            Skaner USB powinien wysyłać Enter po odczycie kodu.
                        </p>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                            Wyszukiwanie zawodnika
                        </label>
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                autoComplete="off"
                                placeholder="Nazwisko, imię, licencja lub klub..."
                                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3.5 pl-12 pr-4 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                        </div>
                        <p className="mt-2 text-xs text-slate-400">
                            Lista poniżej zostanie automatycznie przefiltrowana.
                        </p>
                    </div>
                </div>
            </section>

            {/* Lista wyników i boczny panel konkurencji */}
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
                    <div>
                        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-950">
                            <Target size={20} className="text-blue-700" />
                            Wyniki i klasyfikacja
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                            Wybierz konkurencję z panelu, aby zobaczyć jej zawodników.
                        </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                        {filteredCards.length} / {selectedCompetition
                            ? competitionStats.find(item => item.name === selectedCompetition)?.total || 0
                            : cards.length} startów
                    </span>
                </div>

                <div className="grid min-w-0 lg:grid-cols-[270px_minmax(0,1fr)]">
                    {/* Panel konkurencji */}
                    <aside className="border-b border-slate-200 bg-slate-50/80 p-4 lg:border-b-0 lg:border-r">
                        <div className="mb-3 flex items-center justify-between gap-2 px-1">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                                Konkurencje
                            </h4>
                            <span className="rounded-full bg-white px-2 py-1 text-xs font-bold text-slate-500 ring-1 ring-slate-200">
                                {competitionStats.length}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                            <button
                                type="button"
                                onClick={() => setSelectedCompetition("")}
                                className={`w-full rounded-2xl border p-3 text-left transition ${
                                    !selectedCompetition
                                        ? "border-slate-900 bg-slate-900 text-white shadow-md"
                                        : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-bold">Wszystkie konkurencje</span>
                                    <span className={`text-sm font-extrabold tabular-nums ${
                                        !selectedCompetition ? "text-white" : "text-slate-900"
                                    }`}>
                                        {completedCount}/{cards.length}
                                    </span>
                                </div>
                                <div className={`mt-2 h-1.5 overflow-hidden rounded-full ${
                                    !selectedCompetition ? "bg-white/20" : "bg-slate-100"
                                }`}>
                                    <div
                                        className={`h-full rounded-full ${
                                            !selectedCompetition ? "bg-emerald-400" : "bg-emerald-500"
                                        }`}
                                        style={{
                                            width: `${cards.length ? completedCount / cards.length * 100 : 0}%`
                                        }}
                                    />
                                </div>
                                <p className={`mt-1.5 text-[11px] ${
                                    !selectedCompetition ? "text-slate-300" : "text-slate-400"
                                }`}>
                                    Wszystkie starty w zawodach
                                </p>
                            </button>

                            {competitionStats.map(item => {
                                const active = selectedCompetition === item.name;

                                return (
                                    <button
                                        key={item.name}
                                        type="button"
                                        onClick={() => setSelectedCompetition(item.name)}
                                        className={`w-full min-w-0 rounded-2xl border p-3 text-left transition ${
                                            active
                                                ? "border-blue-600 bg-blue-700 text-white shadow-md shadow-blue-900/10"
                                                : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <span className="min-w-0 text-sm font-bold leading-snug">
                                                {item.name}
                                            </span>
                                            <span className={`shrink-0 text-sm font-extrabold tabular-nums ${
                                                active ? "text-white" : "text-slate-900"
                                            }`}>
                                                {item.completed}/{item.total}
                                            </span>
                                        </div>

                                        <div className={`mt-2 h-1.5 overflow-hidden rounded-full ${
                                            active ? "bg-white/20" : "bg-slate-100"
                                        }`}>
                                            <div
                                                className={`h-full rounded-full ${
                                                    active ? "bg-emerald-300" : "bg-emerald-500"
                                                }`}
                                                style={{ width: `${item.percentage}%` }}
                                            />
                                        </div>

                                        <div className="mt-1.5 flex items-center justify-between gap-2">
                                            <span className={`text-[11px] ${
                                                active ? "text-blue-100" : "text-slate-400"
                                            }`}>
                                                {item.missing > 0
                                                    ? `Brak wyników: ${item.missing}`
                                                    : "Wszystkie wyniki wpisane"}
                                            </span>
                                            <span className={`text-[11px] font-bold ${
                                                active ? "text-white" : "text-slate-500"
                                            }`}>
                                                {item.percentage}%
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </aside>

                    {/* Lista zawodników */}
                    <div className="min-w-0">
                        <div className="border-b border-slate-100 bg-white p-4 sm:p-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <h4 className="truncate font-bold text-slate-950">
                                        {selectedCompetition || "Wszystkie konkurencje"}
                                    </h4>
                                    <p className="mt-1 text-xs text-slate-500">
                                        {selectedCompetition
                                            ? (() => {
                                                const stat = competitionStats.find(
                                                    item => item.name === selectedCompetition
                                                );
                                                return stat
                                                    ? `${stat.completed} z ${stat.total} zawodników ma wpisany wynik`
                                                    : "";
                                            })()
                                            : `${completedCount} z ${cards.length} startów ma wpisany wynik`}
                                    </p>
                                </div>
                                {selectedCompetition && (() => {
                                    const diplomaCompetition = diplomaCompetitions.find(
                                        item => item.name === selectedCompetition
                                    );

                                    return (
                                        <button
                                            type="button"
                                            onClick={printCompetitionDiplomas}
                                            disabled={
                                                printingDiplomas ||
                                                !diplomaCompetition ||
                                                !diplomaCompetition.ready_for_diplomas
                                            }
                                            title={
                                                !diplomaCompetition?.results_complete
                                                    ? "Najpierw wpisz wyniki wszystkim zawodnikom."
                                                    : diplomaCompetition?.unresolved_podium_tie
                                                        ? "Najpierw rozstrzygnij remisy na podium."
                                                        : "Pobierz dyplomy tej konkurencji"
                                            }
                                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                                        >
                                            <Printer size={15} />
                                            {printingDiplomas ? "Generowanie..." : "Drukuj dyplomy"}
                                        </button>
                                    );
                                })()}
                                {selectedCompetition && (
                                    <button
                                        type="button"
                                        onClick={() => setSelectedCompetition("")}
                                        className="rounded-lg px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
                                    >
                                        Pokaż wszystkie
                                    </button>
                                )}
                            </div>
                        </div>
                        {tieGroups.filter(group =>
                            !group.resolved &&
                            (!selectedCompetition || group.competition_name === selectedCompetition)
                        ).length > 0 && (
                            <div className="mx-4 my-4 space-y-3 sm:mx-5">
                                {tieGroups
                                    .filter(group =>
                                        !group.resolved &&
                                        (!selectedCompetition || group.competition_name === selectedCompetition)
                                    )
                                    .map(group => {
                                        const order = tieOrders[group.tie_key]
                                            || group.rows.map(row => Number(row.start_id));

                                        const rowsById = new Map(
                                            group.rows.map(row => [
                                                Number(row.start_id),
                                                row
                                            ])
                                        );

                                        return (
                                            <div
                                                key={group.tie_key}
                                                className="overflow-hidden rounded-2xl border border-amber-300 bg-amber-50"
                                            >
                                                <div className="flex items-start gap-3 border-b border-amber-200 p-4">
                                                    <AlertCircle size={21} className="mt-0.5 shrink-0 text-amber-700" />
                                                    <div>
                                                        <p className="font-bold text-amber-950">
                                                            Remis wymagający rozstrzygnięcia – miejsce {group.place}
                                                        </p>
                                                        <p className="mt-1 text-xs text-amber-800">
                                                            Identyczny wynik zawodników wpływa na pierwszą szóstkę.
                                                            Ustal kolejność, a następnie zapisz.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="space-y-2 p-3">
                                                    {order.map((startId, index) => {
                                                        const row = rowsById.get(Number(startId));
                                                        if (!row) return null;

                                                        return (
                                                            <div
                                                                key={startId}
                                                                className="flex items-center gap-2 rounded-xl border border-amber-200 bg-white p-3"
                                                            >
                                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-sm font-extrabold text-amber-900">
                                                                    {index + 1}.
                                                                </span>

                                                                <div className="min-w-0 flex-1">
                                                                    <p className="truncate text-sm font-bold text-slate-900">
                                                                        {row.full_name}
                                                                    </p>
                                                                    <p className="text-xs text-slate-500">
                                                                        {row.score_label}
                                                                    </p>
                                                                </div>

                                                                <div className="flex shrink-0 gap-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => moveTieRow(group, index, -1)}
                                                                        disabled={index === 0 || !!savingTie}
                                                                        title="Przesuń wyżej"
                                                                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                                                    >
                                                                        <ChevronUp size={17} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => moveTieRow(group, index, 1)}
                                                                        disabled={index === order.length - 1 || !!savingTie}
                                                                        title="Przesuń niżej"
                                                                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                                                    >
                                                                        <ChevronDown size={17} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                <div className="flex justify-end border-t border-amber-200 p-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => saveTieOrder(group)}
                                                        disabled={!!savingTie}
                                                        className="rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-amber-800 disabled:opacity-50"
                                                    >
                                                        {savingTie === group.tie_key
                                                            ? "Zapisywanie..."
                                                            : "Zapisz kolejność"}
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                            </div>
                        )}

                        {loading ? (
                            <div className="p-12 text-center">
                                <RefreshCw className="mx-auto animate-spin text-slate-400" size={26} />
                                <p className="mt-3 text-sm text-slate-500">
                                    Ładowanie kart startowych...
                                </p>
                            </div>
                        ) : filteredCards.length === 0 ? (
                            <div className="p-10 text-center sm:p-12">
                                <Target className="mx-auto text-slate-300" size={34} />
                                <p className="mt-3 font-semibold text-slate-700">
                                    Brak pasujących kart
                                </p>
                                <p className="mt-1 text-sm text-slate-500">
                                    {normalizedSearch
                                        ? "Nie znaleziono zawodnika pasującego do wyszukiwania."
                                        : "Brak aktywnych startów w tej konkurencji."}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3 p-3 sm:p-5">
{[...filteredCards].sort((a, b) => {
    const rankA = rankedCards.get(a.code);
    const rankB = rankedCards.get(b.code);

    // Zawodnicy bez wyniku na końcu.
    if (!rankA && !rankB) return 0;
    if (!rankA) return 1;
    if (!rankB) return -1;

    // Najpierw miejsce w klasyfikacji.
    if (rankA.place !== rankB.place) {
        return rankA.place - rankB.place;
    }

    // Przy równym miejscu kolejność alfabetyczna.
    return `${a.last_name || ""} ${a.first_name || ""}`
        .localeCompare(
            `${b.last_name || ""} ${b.first_name || ""}`,
            "pl"
        );
}).map(item => {
                                    const rank = rankedCards.get(item.code);
                                    const hasResult = getScore(item) !== null;
                                    const isPoper = item.competition_type === "poper";

                                    return (
                                        <button
                                            key={item.code}
                                            type="button"
                                            onClick={() => prepareCard(item)}
                                            className="group flex w-full min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/30 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-blue-100 sm:gap-4 sm:p-4"
                                        >
                                            <div className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl ${
                                                rank
                                                    ? rank.tied
                                                        ? "bg-amber-100 text-amber-800"
                                                        : "bg-blue-50 text-blue-800"
                                                    : "bg-slate-100 text-slate-400"
                                            }`}>
                                                {rank ? (
                                                    <>
                                                        <Trophy size={15} />
                                                        <span className="mt-0.5 text-base font-extrabold leading-none">
                                                            {rank.place}.
                                                        </span>
                                                    </>
                                                ) : (
                                                    <Medal size={21} />
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="truncate text-sm font-bold text-slate-950 sm:text-base">
                                                        {item.first_name} {item.last_name}
                                                    </p>
                                                    {rank?.tied && (
                                                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                                            REMIS
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-1 truncate text-xs text-slate-500">
                                                    {item.competition_name}
                                                </p>
                                                <p className="mt-1 truncate text-[11px] text-slate-400">
                                                    {item.club_name || "Brak klubu"} · Lic. {item.license_number || "—"}
                                                </p>
                                            </div>

                                            <div className="flex shrink-0 flex-col items-end gap-1">
                                                <span className={`text-sm font-extrabold tabular-nums sm:text-base ${
                                                    hasResult ? "text-slate-950" : "text-amber-600"
                                                }`}>
                                                    {hasResult ? rank.score : "Brak wyniku"}
                                                </span>
                                                <span className="text-[10px] text-slate-400">
                                                    {isPoper ? "POPER" : "Punktowa"}
                                                </span>
                                                <span className={`text-[10px] font-semibold ${
                                                    hasResult ? "text-emerald-700" : "text-blue-700"
                                                }`}>
                                                    {hasResult ? "Edytuj wynik" : "Wpisz wynik"}
                                                </span>
                                            </div>

                                            <ChevronRight
                                                size={18}
                                                className="shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-600"
                                            />
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </section>
            {/* Modal ręcznego dodawania zawodnika */}
            {manualOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-6">
                    <section className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
                        <div className="border-b border-slate-100 p-5 sm:p-6">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-xl font-extrabold text-slate-950">
                                        Dodaj zawodnika z wynikiem
                                    </h3>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Ręczny start bez rozliczenia finansowego.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => !manualSaving && setManualOpen(false)}
                                    disabled={manualSaving}
                                    className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <form onSubmit={saveManualEntry} className="space-y-5 p-5 sm:p-6">
                            {manualOptionsLoading ? (
                                <div className="py-8 text-center text-sm text-slate-500">
                                    Ładowanie konkurencji i klubów...
                                </div>
                            ) : (
                                <>
                                    <div>
                                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                                            Konkurencja
                                        </label>

                                        <select
                                            required
                                            value={manualCompetitionId}
                                            onChange={e => setManualCompetitionId(e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                        >
                                            <option value="">Wybierz konkurencję</option>
                                            {manualOptions.competitions.map(item => (
                                                <option key={item.id} value={item.id}>
                                                    {item.name} {item.type === "poper" ? "(POPER)" : ""}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setManualMode("existing");
                                                setManualSelectedAthlete(null);
                                            }}
                                            className={`rounded-lg px-3 py-2.5 text-sm font-bold ${
                                                manualMode === "existing"
                                                    ? "bg-white text-slate-950 shadow-sm"
                                                    : "text-slate-500"
                                            }`}
                                        >
                                            Istniejący zawodnik
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setManualMode("new");
                                                setManualSelectedAthlete(null);
                                            }}
                                            className={`rounded-lg px-3 py-2.5 text-sm font-bold ${
                                                manualMode === "new"
                                                    ? "bg-white text-slate-950 shadow-sm"
                                                    : "text-slate-500"
                                            }`}
                                        >
                                            Nowy zawodnik
                                        </button>
                                    </div>

                                    {manualMode === "existing" ? (
                                        <div className="space-y-3">
                                            {manualSelectedAthlete ? (
                                                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div>
                                                            <p className="font-bold text-slate-900">
                                                                {manualSelectedAthlete.first_name} {manualSelectedAthlete.last_name}
                                                            </p>
                                                            <p className="mt-1 text-xs text-slate-600">
                                                                Licencja: {manualSelectedAthlete.license_number}
                                                            </p>
                                                            <p className="text-xs text-slate-600">
                                                                {manualSelectedAthlete.club?.name || "Brak klubu"}
                                                            </p>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => setManualSelectedAthlete(null)}
                                                            className="text-sm font-semibold text-blue-700"
                                                        >
                                                            Zmień
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <label className="block">
                                                        <span className="mb-2 block text-sm font-semibold text-slate-700">
                                                            Wyszukaj zawodnika
                                                        </span>
                                                        <input
                                                            type="search"
                                                            value={manualAthleteQuery}
                                                            onChange={e => setManualAthleteQuery(e.target.value)}
                                                            placeholder="Imię, nazwisko lub numer licencji..."
                                                            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                                        />
                                                    </label>

                                                    {manualAthletesLoading && (
                                                        <p className="text-sm text-slate-500">
                                                            Wyszukiwanie...
                                                        </p>
                                                    )}

                                                    {manualAthletes.length > 0 && (
                                                        <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-2">
                                                            {manualAthletes.map(athlete => (
                                                                <button
                                                                    key={athlete.id}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setManualSelectedAthlete(athlete);
                                                                        setManualAthletes([]);
                                                                    }}
                                                                    className="w-full rounded-lg p-3 text-left transition hover:bg-blue-50"
                                                                >
                                                                    <p className="text-sm font-bold text-slate-900">
                                                                        {athlete.first_name} {athlete.last_name}
                                                                    </p>
                                                                    <p className="mt-1 text-xs text-slate-500">
                                                                        Lic. {athlete.license_number} · {athlete.club?.name || "Brak klubu"}
                                                                    </p>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {manualAthleteQuery.trim().length >= 2 &&
                                                        !manualAthletesLoading &&
                                                        manualAthletes.length === 0 && (
                                                            <p className="text-sm text-slate-500">
                                                                Nie znaleziono zawodnika. Możesz utworzyć nowy profil.
                                                            </p>
                                                        )}
                                                </>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <label className="space-y-1">
                                                <span className="text-sm font-semibold text-slate-700">Imię</span>
                                                <input
                                                    required
                                                    maxLength={120}
                                                    value={manualAthleteForm.first_name}
                                                    onChange={e => setManualAthleteForm({
                                                        ...manualAthleteForm,
                                                        first_name: e.target.value,
                                                    })}
                                                    className="w-full rounded-xl border border-slate-300 px-3 py-3 outline-none focus:border-blue-500"
                                                />
                                            </label>

                                            <label className="space-y-1">
                                                <span className="text-sm font-semibold text-slate-700">Nazwisko</span>
                                                <input
                                                    required
                                                    maxLength={120}
                                                    value={manualAthleteForm.last_name}
                                                    onChange={e => setManualAthleteForm({
                                                        ...manualAthleteForm,
                                                        last_name: e.target.value,
                                                    })}
                                                    className="w-full rounded-xl border border-slate-300 px-3 py-3 outline-none focus:border-blue-500"
                                                />
                                            </label>

                                            <label className="space-y-1">
                                                <span className="text-sm font-semibold text-slate-700">Numer licencji</span>
                                                <input
                                                    required
                                                    maxLength={80}
                                                    pattern="[A-Za-z0-9]+"
                                                    value={manualAthleteForm.license_number}
                                                    onChange={e => setManualAthleteForm({
                                                        ...manualAthleteForm,
                                                        license_number: e.target.value,
                                                    })}
                                                    className="w-full rounded-xl border border-slate-300 px-3 py-3 outline-none focus:border-blue-500"
                                                />
                                            </label>

                                            <label className="space-y-1">
                                                <span className="text-sm font-semibold text-slate-700">Klub</span>
                                                <select
                                                    required
                                                    value={manualAthleteForm.club_id}
                                                    onChange={e => setManualAthleteForm({
                                                        ...manualAthleteForm,
                                                        club_id: e.target.value,
                                                    })}
                                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 outline-none focus:border-blue-500"
                                                >
                                                    <option value="">Wybierz klub</option>
                                                    {manualOptions.clubs.map(club => (
                                                        <option key={club.id} value={club.id}>
                                                            {club.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        </div>
                                    )}

                                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                                        Start zostanie zapisany bez płatności i bez alokacji. Po utworzeniu otworzy się formularz wpisywania wyniku.
                                    </div>

                                    <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                                        <button
                                            type="button"
                                            onClick={() => setManualOpen(false)}
                                            disabled={manualSaving}
                                            className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            Anuluj
                                        </button>

                                        <button
                                            type="submit"
                                            disabled={
                                                manualSaving ||
                                                !manualCompetitionId ||
                                                (manualMode === "existing" && !manualSelectedAthlete)
                                            }
                                            className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                        >
                                            {manualSaving ? "Dodawanie..." : "Dodaj i wpisz wynik"}
                                        </button>
                                    </div>
                                </>
                            )}
                        </form>
                    </section>
                </div>
            )}

            {/* Modal edycji wyniku */}
            {card && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-6"
                    onMouseDown={e => {
                        if (e.target === e.currentTarget && !saving) setCard(null);
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="result-modal-title"
                        className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
                    >
                        <div className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 p-5 backdrop-blur sm:p-6">
                            <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                                            {card.competition_type === "poper" ? "POPER" : "KONKURENCJA PUNKTOWA"}
                                        </span>
                                        {card.is_printed && (
                                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                                Karta wydrukowana
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs font-medium text-slate-400">{card.event_name}</p>
                                    <h3 id="result-modal-title" className="mt-1 text-xl font-extrabold text-slate-950 sm:text-2xl">
                                        {card.first_name} {card.last_name}
                                    </h3>
                                    <p className="mt-1 text-sm text-slate-500">
                                        {card.club_name || "Brak klubu"} · Licencja {card.license_number || "—"}
                                    </p>
                                    <p className="mt-2 text-sm font-semibold text-slate-800">
                                        {card.competition_name}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => !saving && setCard(null)}
                                    disabled={saving}
                                    className="shrink-0 rounded-xl border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-950 disabled:opacity-40"
                                    aria-label="Zamknij formularz wyniku"
                                    title="Zamknij (Esc)"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="p-5 sm:p-6">
                            {card.competition_type === "poper" ? (
                                <form onSubmit={savePoper} className="space-y-6">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <label className="space-y-2">
                                            <span className="block text-sm font-semibold text-slate-700">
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
                                                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-semibold outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                            />
                                        </label>

                                        <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                                            <input
                                                type="checkbox"
                                                checked={poper.semi_auto}
                                                onChange={e => setPoper({
                                                    ...poper, semi_auto: e.target.checked
                                                })}
                                                className="h-5 w-5 rounded border-slate-300"
                                            />
                                            <span className="text-sm font-semibold text-slate-800">
                                                Strzelba samopowtarzalna (+3 s)
                                            </span>
                                        </label>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                        {[
                                            ["miss_count", "Pudła", "+10 s"],
                                            ["procedure_count", "Procedura", "+10 s"],
                                            ["no_shoot_count", "No shoot", "+5 s"],
                                            ["bonus_count", "Bonus", "−5 s"],
                                        ].map(([key, label, hint]) => (
                                            <label key={key} className="rounded-xl border border-slate-200 p-3">
                                                <span className="block text-sm font-semibold text-slate-700">{label}</span>
                                                <span className="mb-2 block text-xs text-slate-400">{hint}</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    value={poper[key]}
                                                    onChange={e => setPoper({
                                                        ...poper, [key]: e.target.value
                                                    })}
                                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-base font-semibold outline-none focus:border-blue-500"
                                                />
                                            </label>
                                        ))}
                                    </div>

                                    <label className="block space-y-2">
                                        <span className="text-sm font-semibold text-slate-700">Uwagi</span>
                                        <textarea
                                            value={poper.notes}
                                            onChange={e => setPoper({
                                                ...poper, notes: e.target.value
                                            })}
                                            className="w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                            rows={3}
                                        />
                                    </label>

                                    <div className="rounded-2xl bg-slate-950 p-5 text-white">
                                        <p className="text-sm font-medium text-slate-400">Wynik końcowy</p>
                                        <p className="mt-1 text-3xl font-extrabold tabular-nums">
                                            {moneyTime(poperFinal)}
                                        </p>
                                        <p className="mt-2 text-xs text-slate-400">
                                            Czas surowy: {moneyTime(poper.raw_time_ms)} ·
                                            Korekty: {poperPenalty >= 0 ? "+" : ""}
                                            {moneyTime(poperPenalty)}
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                                        <button
                                            type="button"
                                            onClick={() => setCard(null)}
                                            disabled={saving}
                                            className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            Anuluj
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={saving}
                                            className="flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50"
                                        >
                                            <Save size={17} />
                                            {saving ? "Zapisywanie..." : "Zapisz wynik POPER"}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={saveStandard} className="space-y-6">
                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {series.map((item, index) => (
                                            <div key={index} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                                <h4 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800">
                                                    <Target size={16} className="text-blue-700" />
                                                    Seria {index + 1}
                                                </h4>
                                                <div className="grid grid-cols-2 gap-3">
                                                    <label className="space-y-1.5">
                                                        <span className="block text-xs font-semibold text-slate-500">Punkty</span>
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
                                                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-xl font-bold outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                                        />
                                                    </label>
                                                    <label className="space-y-1.5">
                                                        <span className="block text-xs font-semibold text-slate-500">X10</span>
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
                                                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-xl font-bold outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                                                        />
                                                    </label>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="rounded-2xl bg-slate-950 p-5 text-white">
                                        <p className="text-sm font-medium text-slate-400">Suma wpisanych serii</p>
                                        <p className="mt-1 text-3xl font-extrabold tabular-nums">
                                            {series.reduce((sum, item) =>
                                                sum + (item.points === "" ? 0 : Number(item.points)), 0
                                            )} pkt
                                        </p>
                                        <p className="mt-1 text-sm text-slate-400">
                                            X10: {series.reduce((sum, item) =>
                                                sum + (item.x10 === "" ? 0 : Number(item.x10)), 0
                                            )}
                                        </p>
                                        <p className="mt-3 text-xs text-slate-500">
                                            Puste pole pozostaje nieuzupełnione, nie jest zamieniane na zero.
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                                        <button
                                            type="button"
                                            onClick={() => setCard(null)}
                                            disabled={saving}
                                            className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            Anuluj
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={saving}
                                            className="flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50"
                                        >
                                            <Save size={17} />
                                            {saving ? "Zapisywanie..." : "Zapisz wynik"}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}


