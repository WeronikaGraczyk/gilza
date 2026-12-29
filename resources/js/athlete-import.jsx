import React, { useMemo, useState } from "react";
import {
    Upload, FileSpreadsheet, Search, CheckCircle2,
    AlertTriangle, XCircle, RefreshCw, Users
} from "lucide-react";

const FIELDS = [
    { key: "first_name", label: "Imię", required: true },
    { key: "last_name", label: "Nazwisko", required: true },
    { key: "license_number", label: "Numer licencji", required: true },
    { key: "club_name", label: "Klub", required: true },
    { key: "numeric_license_number", label: "Numer licencji numerycznej" },
    { key: "phone", label: "Telefon" },
    { key: "email", label: "E-mail" },
];

export default function AthleteImportModule({ token }) {
    const [file, setFile] = useState(null);
    const [mapping, setMapping] = useState({});
    const [preview, setPreview] = useState(null);
    const [clubAssignments, setClubAssignments] = useState({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [result, setResult] = useState(null);
    const [filter, setFilter] = useState("");

    async function sendRequest(url, formData) {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: formData,
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            const validationErrors = Object.values(data.errors || {})
                .flat()
                .join(" ");

            throw new Error(
                validationErrors ||
                data.message ||
                `Błąd serwera (${response.status}).`
            );
        }

        return data;
    }

    function buildFormData() {
        const formData = new FormData();
        formData.append("file", file);

        if (Object.keys(mapping).length) {
            formData.append("mapping", JSON.stringify(mapping));
        }

        return formData;
    }

    async function analyzeFile() {
        if (!file) {
            setError("Najpierw wybierz plik.");
            return;
        }

        setBusy(true);
        setError("");
        setSuccess("");
        setResult(null);

        try {
            const data = await sendRequest(
                "/api/admin/athlete-import/preview",
                buildFormData()
            );

            setPreview(data);
            setMapping(data.mapping || {});

            setClubAssignments(current => {
                const next = {};

                for (const club of data.clubs || []) {
                    next[club.key] = current[club.key] ??
                        (club.suggested_club_id
                            ? String(club.suggested_club_id)
                            : "");
                }

                return next;
            });

            if (data.needs_mapping) {
                setSuccess("Wybierz brakujące kolumny i ponownie przygotuj podgląd.");
            } else {
                setSuccess("Analiza pliku zakończona. Sprawdź dane i przypisania klubów.");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function importFile() {
        if (!file || !preview || preview.needs_mapping) return;

        if (!window.confirm(
            `Zaimportować ${readyRows.length} zawodników? ` +
            "Operacja utworzy również aktywne członkostwa klubowe. " +
            "Istniejące rekordy nie będą nadpisywane."
        )) {
            return;
        }

        setBusy(true);
        setError("");
        setSuccess("");
        setResult(null);

        try {
            const formData = buildFormData();
            formData.append(
                "club_assignments",
                JSON.stringify(clubAssignments)
            );

            const data = await sendRequest(
                "/api/admin/athlete-import/import",
                formData
            );

            setResult(data);
            setSuccess(data.message || "Import zakończony.");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    const rows = preview?.rows || [];
    const clubs = preview?.clubs || [];
    const availableClubs = preview?.available_clubs || [];

    const readyRows = useMemo(
        () => rows.filter(row => row.can_import),
        [rows]
    );

    const requiredClubKeys = useMemo(
        () => [...new Set(readyRows.map(row => row.club_key).filter(Boolean))],
        [readyRows]
    );

    const allClubsAssigned = requiredClubKeys.every(
        key => Boolean(clubAssignments[key])
    );

    const visibleRows = useMemo(() => {
        const query = filter.trim().toLocaleLowerCase("pl-PL");

        if (!query) return rows;

        return rows.filter(row => [
            row.first_name,
            row.last_name,
            row.license_number,
            row.club_name,
        ].join(" ").toLocaleLowerCase("pl-PL").includes(query));
    }, [rows, filter]);

    function handleFileChange(event) {
        const selectedFile = event.target.files?.[0] || null;

        setFile(selectedFile);
        setPreview(null);
        setMapping({});
        setClubAssignments({});
        setResult(null);
        setError("");
        setSuccess("");
    }

    const inputClass =
        "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                    Import zawodników
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                    Import danych z plików CSV i Excel z kontrolą licencji,
                    duplikatów i członkostw klubowych.
                </p>
            </div>

            {error && (
                <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <XCircle size={18} className="shrink-0" />
                    {error}
                </div>
            )}

            {success && (
                <div className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {success}
                </div>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="font-semibold text-slate-900">
                    <Upload size={17} className="mr-2 inline" />
                    1. Wybierz plik
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                    Obsługiwane formaty: CSV, TXT, XLSX. Maksymalnie 10 MB i 3000 wierszy.
                    Pliki XLS, PDF i zdjęcia wymagają wcześniejszego przetworzenia.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
                        <FileSpreadsheet size={17} />
                        Wybierz CSV / Excel
                        <input
                            type="file"
                            accept=".csv,.txt,.xlsx"
                            onChange={handleFileChange}
                            className="sr-only"
                        />
                    </label>

                    {file && (
                        <span className="text-sm text-slate-600">
                            {file.name} · {(file.size / 1024).toFixed(1)} KB
                        </span>
                    )}

                    <button
                        type="button"
                        onClick={analyzeFile}
                        disabled={!file || busy}
                        className="flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                    >
                        {busy
                            ? <RefreshCw size={16} className="animate-spin" />
                            : <Search size={16} />}
                        Analizuj plik
                    </button>
                </div>
            </section>

            {preview?.columns?.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="font-semibold text-slate-900">
                        2. Dopasuj kolumny
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                        System rozpoznaje typowe polskie nagłówki. Sprawdź przypisania,
                        szczególnie gdy plik ma własny układ kolumn.
                    </p>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {FIELDS.map(field => (
                            <label key={field.key} className="space-y-1.5">
                                <span className="text-xs font-semibold text-slate-700">
                                    {field.label}
                                    {field.required && (
                                        <span className="ml-1 text-red-600">*</span>
                                    )}
                                </span>

                                <select
                                    value={mapping[field.key] == null ? "" : String(mapping[field.key])}
                                    onChange={event => {
                                        const value = event.target.value;

                                        setMapping(current => ({
                                            ...current,
                                            [field.key]: value === "" ? null : Number(value),
                                        }));
                                    }}
                                    className={inputClass}
                                >
                                    <option value="">— Nie przypisano —</option>
                                    {preview.columns.map(column => (
                                        <option key={column.index} value={column.index}>
                                            {column.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={analyzeFile}
                        disabled={busy}
                        className="mt-4 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                        Ponownie analizuj z wybranymi kolumnami
                    </button>
                </section>
            )}

            {preview && !preview.needs_mapping && (
                <>
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h3 className="font-semibold text-slate-900">
                            3. Kontrola danych
                        </h3>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-xl bg-slate-50 p-4">
                                <p className="text-xs text-slate-500">Wszystkie rekordy</p>
                                <p className="mt-1 text-2xl font-bold tabular-nums">
                                    {preview.summary?.total ?? rows.length}
                                </p>
                            </div>
                            <div className="rounded-xl bg-emerald-50 p-4">
                                <p className="text-xs text-emerald-700">Bez błędów</p>
                                <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-800">
                                    {readyRows.length}
                                </p>
                            </div>
                            <div className="rounded-xl bg-red-50 p-4">
                                <p className="text-xs text-red-700">Zablokowane</p>
                                <p className="mt-1 text-2xl font-bold tabular-nums text-red-800">
                                    {preview.summary?.blocked ?? rows.length - readyRows.length}
                                </p>
                            </div>
                            <div className="rounded-xl bg-blue-50 p-4">
                                <p className="text-xs text-blue-700">Kluby w pliku</p>
                                <p className="mt-1 text-2xl font-bold tabular-nums text-blue-800">
                                    {clubs.length}
                                </p>
                            </div>
                        </div>

                        <div className="mt-5">
                            <h4 className="text-sm font-semibold text-slate-800">
                                Przypisanie klubów
                            </h4>
                            <p className="mt-1 text-xs text-slate-500">
                                Dopasowane kluby są wybierane automatycznie.
                                Dla nierozpoznanych nazw wybierz istniejący klub
                                lub zatwierdź utworzenie nowego.
                            </p>

                            {clubs.length === 0 ? (
                                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                                    Nie znaleziono nazw klubów. Sprawdź przypisanie kolumny Klub.
                                </p>
                            ) : (
                                <div className="mt-3 space-y-3">
                                    {clubs.map(club => (
                                        <div
                                            key={club.key}
                                            className="grid gap-2 rounded-xl border border-slate-200 p-3 md:grid-cols-[minmax(0,1fr)_minmax(240px,1fr)] md:items-center"
                                        >
                                            <div>
                                                <p className="text-sm font-semibold text-slate-800">
                                                    {club.source_name}
                                                </p>
                                                {club.suggested_club_name && (
                                                    <p className="mt-1 text-xs text-emerald-700">
                                                        Dopasowano: {club.suggested_club_name}
                                                    </p>
                                                )}
                                            </div>

                                            <select
                                                value={clubAssignments[club.key] || ""}
                                                onChange={event => setClubAssignments(current => ({
                                                    ...current,
                                                    [club.key]: event.target.value,
                                                }))}
                                                className={inputClass}
                                            >
                                                <option value="">— Wybierz klub —</option>

                                                {availableClubs.map(existingClub => (
                                                    <option key={existingClub.id} value={String(existingClub.id)}>
                                                        {existingClub.name}
                                                        {existingClub.short_name
                                                            ? ` (${existingClub.short_name})`
                                                            : ""}
                                                    </option>
                                                ))}

                                                <option value="__create__">
                                                    Utwórz nowy klub: {club.source_name}
                                                </option>
                                            </select>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                            <div>
                                <h3 className="font-semibold text-slate-900">
                                    4. Podgląd zawodników
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    Rekordy z błędami zostaną pominięte. Ostrzeżenia nie blokują importu.
                                </p>
                            </div>

                            <input
                                value={filter}
                                onChange={event => setFilter(event.target.value)}
                                placeholder="Filtruj podgląd..."
                                className="w-full max-w-xs rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            />
                        </div>

                        <div className="max-h-[560px] overflow-auto">
                            <table className="w-full min-w-[850px] text-left text-sm">
                                <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3">Wiersz</th>
                                        <th className="px-4 py-3">Zawodnik</th>
                                        <th className="px-4 py-3">Numer licencji</th>
                                        <th className="px-4 py-3">Klub</th>
                                        <th className="px-4 py-3">Weryfikacja</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {visibleRows.map(row => {
                                        const assigned = Boolean(clubAssignments[row.club_key]);
                                        const ready = row.can_import && assigned;

                                        return (
                                            <tr key={row.row_number} className="align-top">
                                                <td className="px-4 py-3 text-slate-500">
                                                    {row.row_number}
                                                </td>
                                                <td className="px-4 py-3 font-medium text-slate-900">
                                                    {row.first_name} {row.last_name}
                                                    {row.warnings?.map((warning, index) => (
                                                        <p key={index} className="mt-1 text-xs font-normal text-amber-700">
                                                            {warning}
                                                        </p>
                                                    ))}
                                                </td>
                                                <td className="px-4 py-3 font-mono text-xs">
                                                    {row.license_number}
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">
                                                    {row.club_name || "—"}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {ready ? (
                                                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                                            <CheckCircle2 size={14} /> Gotowy
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                                                            <AlertTriangle size={14} />
                                                            {row.can_import ? "Przypisz klub" : "Blokada"}
                                                        </span>
                                                    )}

                                                    {row.issues?.map((issue, index) => (
                                                        <p key={index} className="mt-1 text-xs text-red-700">
                                                            {issue}
                                                        </p>
                                                    ))}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-5">
                            <div className="text-sm text-slate-600">
                                Wyświetlono {visibleRows.length} z {rows.length} rekordów.
                                <br />
                                <strong className="text-slate-900">
                                    Gotowych do importu: {
                                        readyRows.filter(row => Boolean(clubAssignments[row.club_key])).length
                                    }
                                </strong>
                            </div>

                            <button
                                type="button"
                                onClick={importFile}
                                disabled={
                                    busy ||
                                    readyRows.length === 0 ||
                                    !allClubsAssigned
                                }
                                className="flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Users size={17} />
                                {busy ? "Przetwarzanie..." : "Zatwierdź import"}
                            </button>
                        </div>

                        {!allClubsAssigned && readyRows.length > 0 && (
                            <p className="border-t border-amber-100 bg-amber-50 px-5 py-3 text-xs text-amber-800">
                                Przypisz kluby do wszystkich poprawnych rekordów przed importem.
                            </p>
                        )}
                    </section>
                </>
            )}

            {result && (
                <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                    <h3 className="font-semibold text-slate-900">
                        Wynik importu
                    </h3>

                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl bg-emerald-50 p-4">
                            <p className="text-xs text-emerald-700">Zaimportowano</p>
                            <p className="mt-1 text-2xl font-bold text-emerald-800">
                                {result.imported_count}
                            </p>
                        </div>
                        <div className="rounded-xl bg-amber-50 p-4">
                            <p className="text-xs text-amber-700">Pominięto</p>
                            <p className="mt-1 text-2xl font-bold text-amber-800">
                                {result.skipped_count}
                            </p>
                        </div>
                        <div className="rounded-xl bg-blue-50 p-4">
                            <p className="text-xs text-blue-700">Utworzono klubów</p>
                            <p className="mt-1 text-2xl font-bold text-blue-800">
                                {result.created_clubs?.length || 0}
                            </p>
                        </div>
                    </div>

                    {result.created_clubs?.length > 0 && (
                        <div className="mt-4">
                            <p className="text-sm font-semibold text-slate-800">
                                Nowe kluby
                            </p>
                            <ul className="mt-2 list-inside list-disc text-sm text-slate-600">
                                {result.created_clubs.map(club => (
                                    <li key={club.id}>{club.name}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {result.details?.some(item => item.status === "skipped") && (
                        <details className="mt-4">
                            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
                                Pokaż pominięte wiersze
                            </summary>
                            <div className="mt-2 max-h-64 space-y-1 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                                {result.details
                                    .filter(item => item.status === "skipped")
                                    .map(item => (
                                        <p key={item.row_number}>
                                            Wiersz {item.row_number}: {item.reason}
                                        </p>
                                    ))}
                            </div>
                        </details>
                    )}
                </section>
            )}
        </div>
    );
}