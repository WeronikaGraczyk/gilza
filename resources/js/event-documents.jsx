import React, { useEffect, useState } from "react";
import {
    FileText,
    RefreshCw,
    Eye,
    Upload,
    ExternalLink,
    Save,
    Clock,
    AlertCircle,
    CheckCircle2,
    Download,
    Radio,
    ArrowLeft,
} from "lucide-react";

export default function EventDocumentsModule({ token }) {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [showEventList, setShowEventList] = useState(true);
    const [versions, setVersions] = useState([]);
    const [validation, setValidation] = useState(null);
    const [classificationGroups, setClassificationGroups] = useState([]);
    const [settings, setSettings] = useState({
        classification_chair: "",
        chief_referee: "",
        wzss_observer: "",
    });

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const selectedEvent = events.find(event => String(event.id) === String(eventId));
    const completed = selectedEvent?.status === "completed";
    const latestVersion = versions[0];

    const headers = {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
    };

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...headers,
                ...(options.headers || {}),
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const documentErrors = data.errors?.document;
            const eventErrors = data.errors?.event;

            const details = Array.isArray(documentErrors)
                ? documentErrors.join("\n")
                : Array.isArray(eventErrors)
                    ? eventErrors.join("\n")
                    : "";

            throw new Error(details || data.message || "Nie udało się wykonać operacji.");
        }

        return data;
    }

    async function loadEvents() {
        setLoading(true);
        setError("");

        try {
            const data = await request("/api/events");
            const list = Array.isArray(data)
                ? data
                : Array.isArray(data?.data)
                    ? data.data
                    : Array.isArray(data?.events)
                        ? data.events
                        : Array.isArray(data?.events?.data)
                            ? data.events.data
                            : [];
            setEvents(list.filter(event => event.status === "completed"));


        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function loadEventData(id) {
        if (!id) return;

        setError("");
        setMessage("");
        setValidation(null);

        try {
            const [settingsData, versionsData, validationData, classificationData] = await Promise.all([
                request(`/api/events/${id}/document/settings`),
                request(`/api/events/${id}/document/versions`),
                request(`/api/events/${id}/document/validation`),
                request(`/api/events/${id}/document/classification`),
            ]);

            setSettings({
                classification_chair: settingsData.settings?.classification_chair || "",
                chief_referee: settingsData.settings?.chief_referee || "",
                wzss_observer: settingsData.settings?.wzss_observer || "",
            });

            setVersions(versionsData.versions || []);
            setValidation(validationData.validation || null);
            setClassificationGroups(classificationData.groups || []);
        } catch (err) {
            setError(err.message);
        }
    }

    useEffect(() => {
        loadEvents();
    }, []);

    useEffect(() => {
        if (eventId) loadEventData(eventId);
    }, [eventId]);


    function moveTieMember(groupIndex, rowIndex, direction) {
        setClassificationGroups(current => {
            const updated = current.map(group => ({
                ...group,
                rows: [...group.rows],
            }));

            const group = updated[groupIndex];
            const targetIndex = rowIndex + direction;

            if (!group || targetIndex < 0 || targetIndex >= group.rows.length) {
                return current;
            }

            const rows = [...group.rows];
            [rows[rowIndex], rows[targetIndex]] = [rows[targetIndex], rows[rowIndex]];
            group.rows = rows;

            return updated;
        });
    }

    async function saveTieOrder(group) {
        if (!eventId || !group) return;

        setBusy(true);
        setError("");
        setMessage("");

        try {
            const result = await request(
                `/api/events/${eventId}/document/classification-order`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        competition_id: group.competition_id,
                        start_ids: group.rows.map(row => row.start_id),
                    }),
                }
            );

            setMessage(result.message || "Zapisano kolejność remisu.");
            await loadEventData(eventId);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }
    async function saveSettings() {
        if (!eventId) return;

        setBusy(true);
        setError("");
        setMessage("");

        try {
            await request(`/api/events/${eventId}/document/settings`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(settings),
            });

            await loadEventData(eventId);
            setMessage("Dane podpisów zostały zapisane. Kontrola kompletności została odświeżona.");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function openPreview() {
        if (!eventId) return;

        setBusy(true);
        setError("");

        try {
            const response = await fetch(
                `/api/events/${eventId}/document/preview`,
                { headers }
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Nie udało się wygenerować podglądu.");
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            window.open(url, "_blank", "noopener,noreferrer");

            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function publishDocument() {
        if (!eventId) return;

        const confirmed = window.confirm(
            "Czy na pewno opublikować oficjalny komunikat? Powstanie nowa, niezmienna wersja PDF dostępna publicznie."
        );

        if (!confirmed) return;

        setBusy(true);
        setError("");
        setMessage("");

        try {
            const data = await request(`/api/events/${eventId}/document/publish`, {
                method: "POST",
            });

            setMessage(data.message || "Komunikat został opublikowany.");
            await loadEventData(eventId);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    function publicUrl(version = null) {
        if (!eventId) return "#";

        if (version) {
            return `/public/events/${eventId}/document/versions/${version}`;
        }

        return `/public/events/${eventId}/document`;
    }

    function formatDate(value) {
        if (!value) return "—";

        return new Date(value).toLocaleString("pl-PL", {
            dateStyle: "medium",
            timeStyle: "short",
        });
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <FileText size={22} className="text-slate-700" />
                        <h1 className="text-2xl font-bold text-slate-950">
                            Komunikaty zawodów
                        </h1>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                        Generowanie, zatwierdzanie i publikowanie oficjalnych komunikatów klasyfikacyjnych PDF.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <a
                        href="/live"
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                    >
                        <Radio size={16} />
                        Wyniki LIVE
                    </a>
                    <button
                        onClick={() => {
                            loadEvents();
                            if (eventId) loadEventData(eventId);
                        }}
                        disabled={loading || busy}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        <RefreshCw size={16} />
                        Odśwież
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                </div>
            )}

            {message && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                    {message}
                </div>
            )}

            {showEventList ? (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold text-slate-950">
                                Zakończone zawody
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Wybierz zawody, dla których chcesz przygotować lub otworzyć komunikat.
                            </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                            {events.length} {events.length === 1 ? "zawody" : "zawodów"}
                        </span>
                    </div>

                    {loading ? (
                        <p className="py-8 text-center text-sm text-slate-500">
                            Ładowanie zakończonych zawodów...
                        </p>
                    ) : events.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
                            <FileText size={30} className="mx-auto text-slate-300" />
                            <p className="mt-3 text-sm font-semibold text-slate-700">
                                Nie ma jeszcze zakończonych zawodów
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                Komunikaty będą dostępne po zamknięciu zawodów.
                            </p>
                        </div>
                    ) : (
                        <div className="grid gap-3 md:grid-cols-2">
                            {events.map(event => (
                                <article
                                    key={event.id}
                                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-slate-400"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <h3 className="font-semibold text-slate-950">
                                                {event.name}
                                            </h3>
                                            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                                Zakończone
                                            </span>
                                        </div>
                                        <p className="mt-2 text-sm text-slate-500">
                                            {event.start_date
                                                ? new Date(event.start_date).toLocaleDateString("pl-PL")
                                                : "Bez daty"}
                                            {event.location ? ` · ${event.location}` : ""}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEventId(String(event.id));
                                            setShowEventList(false);
                                            setError("");
                                            setMessage("");
                                        }}
                                        disabled={busy}
                                        className="flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                                    >
                                        <FileText size={16} />
                                        Otwórz komunikat
                                    </button>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            ) : selectedEvent ? (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <button
                        type="button"
                        onClick={() => {
                            setShowEventList(true);
                            setEventId("");
                            setError("");
                            setMessage("");
                        }}
                        className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"
                    >
                        <ArrowLeft size={16} />
                        Wróć do listy zawodów
                    </button>

                    <h2 className="text-xl font-bold text-slate-950">
                        {selectedEvent.name}
                    </h2>

                    <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
                        <div>
                            <p className="text-xs text-slate-500">Termin</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900">
                                {selectedEvent.start_date
                                    ? new Date(selectedEvent.start_date).toLocaleDateString("pl-PL")
                                    : "—"}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-500">Miejsce</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900">
                                {selectedEvent.location || "—"}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-500">Status</p>
                            <p className="mt-1 text-sm font-semibold text-emerald-700">
                                Zakończone
                            </p>
                        </div>
                    </div>
                </section>
            ) : null}

            {!showEventList && selectedEvent && (
                <>
                    {!completed && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                            Komunikat będzie można wygenerować po zakończeniu zawodów. Wyniki można nadal poprawiać przed publikacją.
                        </div>
                    )}

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="mb-5">
                            <h2 className="font-semibold text-slate-950">
                                Dane do podpisów
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Osoby wskazane tutaj zostaną umieszczone na końcowej stronie dokumentu.
                            </p>
                        </div>

                        <div className="grid gap-4 md:grid-cols-3">
                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                    Przewodniczący komisji klasyfikacyjnej
                                </span>
                                <input
                                    value={settings.classification_chair}
                                    onChange={e => setSettings({
                                        ...settings,
                                        classification_chair: e.target.value,
                                    })}
                                    placeholder="Imię i nazwisko"
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-700"
                                />
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                    Sędzia główny zawodów
                                </span>
                                <input
                                    value={settings.chief_referee}
                                    onChange={e => setSettings({
                                        ...settings,
                                        chief_referee: e.target.value,
                                    })}
                                    placeholder="Imię i nazwisko"
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-700"
                                />
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                                    Obserwator WZSS
                                </span>
                                <input
                                    value={settings.wzss_observer}
                                    onChange={e => setSettings({
                                        ...settings,
                                        wzss_observer: e.target.value,
                                    })}
                                    placeholder="Imię i nazwisko"
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-700"
                                />
                            </label>
                        </div>

                        <div className="mt-5 flex justify-end">
                            <button
                                onClick={saveSettings}
                                disabled={busy}
                                className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                <Save size={16} />
                                Zapisz podpisy
                            </button>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold text-slate-950">
                                    Kontrola kompletności komunikatu
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Błędy blokują publikację. Ostrzeżenia wymagają sprawdzenia, ale nie blokują wydania dokumentu.
                                </p>
                            </div>

                            {validation && (
                                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                    validation.can_publish
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-red-50 text-red-700"
                                }`}>
                                    {validation.can_publish ? "Można publikować" : "Publikacja zablokowana"}
                                </span>
                            )}
                        </div>

                        {!validation ? (
                            <p className="mt-4 text-sm text-slate-500">
                                Trwa pobieranie kontroli kompletności...
                            </p>
                        ) : (
                            <>
                                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                                    <div className="rounded-xl border border-red-100 bg-red-50 p-3">
                                        <p className="text-xs font-medium text-red-700">Błędy blokujące</p>
                                        <p className="mt-1 text-2xl font-bold text-red-800">
                                            {validation.summary?.errors ?? validation.errors?.length ?? 0}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                                        <p className="text-xs font-medium text-amber-700">Ostrzeżenia</p>
                                        <p className="mt-1 text-2xl font-bold text-amber-800">
                                            {validation.summary?.warnings ?? validation.warnings?.length ?? 0}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-sky-100 bg-sky-50 p-3">
                                        <p className="text-xs font-medium text-sky-700">Informacje</p>
                                        <p className="mt-1 text-2xl font-bold text-sky-800">
                                            {validation.summary?.infos ?? validation.infos?.length ?? 0}
                                        </p>
                                    </div>
                                </div>

                                {validation.errors?.length > 0 && (
                                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                                        <p className="mb-2 text-sm font-semibold text-red-800">
                                            Błędy — popraw przed publikacją
                                        </p>
                                        <ul className="list-inside list-disc space-y-1 text-sm text-red-800">
                                            {validation.errors.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {validation.warnings?.length > 0 && (
                                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                                        <p className="mb-2 text-sm font-semibold text-amber-800">Ostrzeżenia</p>
                                        <ul className="list-inside list-disc space-y-1 text-sm text-amber-800">
                                            {validation.warnings.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {validation.infos?.length > 0 && (
                                    <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4">
                                        <p className="mb-2 text-sm font-semibold text-sky-800">Informacje</p>
                                        <ul className="list-inside list-disc space-y-1 text-sm text-sky-800">
                                            {validation.infos.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {validation.can_publish && (
                                    <p className="mt-4 text-sm font-medium text-emerald-700">
                                        Nie wykryto błędów blokujących publikację.
                                    </p>
                                )}
                            </>
                        )}
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="mb-4">
                            <h2 className="font-semibold text-slate-950">
                                Klasyfikacja i rozstrzyganie remisów
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Kolejność zawodników można ustalić ręcznie. Nie zmienia to ich wyników.
                            </p>
                        </div>

                        {classificationGroups.length === 0 ? (
                            <p className="text-sm text-slate-500">
                                Nie wykryto remisów wymagających rozstrzygnięcia.
                            </p>
                        ) : (
                            <div className="space-y-4">
                                {classificationGroups.map((group, groupIndex) => (
                                    <div
                                        key={`${group.competition_id}-${group.tie_key}`}
                                        className="rounded-xl border border-slate-200 p-4"
                                    >
                                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <p className="font-semibold text-slate-900">
                                                    {group.competition_name}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {group.type === "poper" ? "POPER" : "Konkurencja standardowa"}
                                                </p>
                                            </div>
                                            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                                group.resolved
                                                    ? "bg-emerald-50 text-emerald-700"
                                                    : "bg-amber-50 text-amber-700"
                                            }`}>
                                                {group.resolved ? "Kolejność ustalona" : "Remis nierozstrzygnięty"}
                                            </span>
                                        </div>

                                        <div className="space-y-2">
                                            {group.rows.map((row, rowIndex) => (
                                                <div
                                                    key={row.start_id}
                                                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3"
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-700">
                                                            {rowIndex + 1}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <p className="truncate text-sm font-medium text-slate-900">
                                                                {row.full_name}
                                                            </p>
                                                            <p className="text-xs text-slate-500">
                                                                {row.score_label}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex shrink-0 gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => moveTieMember(groupIndex, rowIndex, -1)}
                                                            disabled={busy || rowIndex === 0}
                                                            className="rounded-md border border-slate-300 px-2 py-1 text-sm disabled:opacity-30"
                                                            title="Przesuń wyżej"
                                                        >
                                                            ↑
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => moveTieMember(groupIndex, rowIndex, 1)}
                                                            disabled={busy || rowIndex === group.rows.length - 1}
                                                            className="rounded-md border border-slate-300 px-2 py-1 text-sm disabled:opacity-30"
                                                            title="Przesuń niżej"
                                                        >
                                                            ↓
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="mt-3 flex justify-end">
                                            <button
                                                type="button"
                                                onClick={() => saveTieOrder(group)}
                                                disabled={busy}
                                                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                                            >
                                                Zapisz kolejność
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold text-slate-950">
                                    Dokument PDF
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Najpierw wygeneruj podgląd. Publikacja zapisuje nową wersję dokumentu.
                                </p>
                            </div>

                            {latestVersion && (
                                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                    Opublikowana wersja {latestVersion.version}
                                </span>
                            )}
                        </div>

                        <div className="mt-5 flex flex-wrap gap-3">
                            <button
                                onClick={openPreview}
                                disabled={!completed || busy}
                                className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Eye size={17} />
                                {busy ? "Przetwarzanie..." : "Podgląd PDF"}
                            </button>

                            <button
                                onClick={publishDocument}
                                disabled={!completed || busy || !validation?.can_publish}
                                className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Upload size={17} />
                                Opublikuj komunikat
                            </button>

                            {latestVersion && (
                                <a
                                    href={publicUrl()}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <ExternalLink size={17} />
                                    Otwórz publiczny PDF
                                </a>
                            )}
                        </div>
                    </section>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 p-5">
                            <div className="flex items-center gap-2">
                                <Clock size={18} className="text-slate-500" />
                                <h2 className="font-semibold text-slate-950">
                                    Historia publikacji
                                </h2>
                            </div>
                            <p className="mt-1 text-sm text-slate-500">
                                Każda publikacja tworzy nowy plik. Poprzednie wersje pozostają dostępne.
                            </p>
                        </div>

                        {versions.length === 0 ? (
                            <div className="p-8 text-center">
                                <FileText size={28} className="mx-auto text-slate-300" />
                                <p className="mt-2 text-sm font-medium text-slate-600">
                                    Brak opublikowanych komunikatów
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {versions.map(version => (
                                    <div
                                        key={version.id}
                                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                                    >
                                        <div>
                                            <p className="text-sm font-semibold text-slate-900">
                                                Komunikat — wersja {version.version}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {formatDate(version.published_at)}
                                                {version.published_by
                                                    ? ` · Opublikował: ${version.published_by}`
                                                    : ""}
                                            </p>
                                        </div>

                                        <div className="flex gap-2">
                                            <a
                                                href={publicUrl(version.version)}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                            >
                                                <Eye size={14} />
                                                Podgląd
                                            </a>
                                            <a
                                                href={`${publicUrl(version.version)}?download=1`}
                                                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                            >
                                                <Download size={14} />
                                                Pobierz
                                            </a>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </>
            )}
        </div>
    );
}
