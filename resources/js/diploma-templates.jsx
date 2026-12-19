import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Plus, Type, Save, Copy, Trash2, Undo2, Redo2, RefreshCw,
    ChevronDown, AlignLeft, AlignCenter, AlignRight, Bold, Italic,
    FilePlus2, AlertTriangle, CheckCircle2, Lock, Move
} from "lucide-react";

const FIELD_OPTIONS = [
    ["brand", "Nazwa organizacji", "GILZA"],
    ["diploma_title", "Tytuł dyplomu", "DYPLOM"],
    ["subtitle", "Podtytuł", "ZA OSIĄGNIĘCIA SPORTOWE"],
    ["recipient_prefix", "Otrzymuje", "OTRZYMUJE"],
    ["full_name", "Imię i nazwisko", "Jan Kowalski"],
    ["place", "Miejsce", "I MIEJSCE"],
    ["competition_prefix", "Opis konkurencji", "w konkurencji"],
    ["competition_name", "Nazwa konkurencji", "Pistolet sportowy 10 m"],
    ["event_name", "Nazwa zawodów", "Zawody Strzeleckie"],
    ["event_details", "Data i miejscowość", "Pleszew, 18.12.2026"],
    ["club", "Klub", "LOK Gilza Pleszew"],
    ["organizer", "Organizator", "LOK Gilza Pleszew"],
    ["score", "Wynik", "Wynik: 98 pkt"],
    ["signature_organizer", "Podpis organizatora", ""],
    ["signature_organizer_label", "Opis podpisu organizatora", "Organizator zawodów"],
    ["signature_referee", "Podpis sędziego", ""],
    ["signature_referee_label", "Opis podpisu sędziego", "Sędzia główny"]
];

const SAMPLE = Object.fromEntries(FIELD_OPTIONS.map(([key, label, value]) => [key, value]));

const PRESETS = {
    "Klasyczny": [
        ["brand", 20, 17, 170, 15, "center", 13, true],
        ["diploma_title", 20, 49, 170, 22, "center", 30, true],
        ["subtitle", 20, 78, 170, 12, "center", 11, false],
        ["recipient_prefix", 20, 111, 170, 10, "center", 12, false],
        ["full_name", 15, 128, 180, 18, "center", 25, true],
        ["place", 20, 158, 170, 14, "center", 20, true],
        ["competition_prefix", 20, 184, 170, 8, "center", 10, false],
        ["competition_name", 15, 197, 180, 13, "center", 16, true],
        ["event_name", 20, 220, 170, 10, "center", 12, false],
        ["event_details", 20, 232, 170, 9, "center", 10, false],
        ["signature_organizer", 20, 260, 75, 8, "center", 11, false],
        ["signature_organizer_label", 20, 272, 75, 7, "center", 9, false],
        ["signature_referee", 115, 260, 75, 8, "center", 11, false],
        ["signature_referee_label", 115, 272, 75, 7, "center", 9, false]
    ],
    "Nowoczesny": [
        ["brand", 20, 18, 170, 12, "center", 12, true],
        ["diploma_title", 20, 57, 170, 22, "center", 34, true],
        ["subtitle", 20, 85, 170, 10, "center", 11, false],
        ["recipient_prefix", 20, 119, 170, 8, "center", 11, false],
        ["full_name", 15, 135, 180, 18, "center", 27, true],
        ["place", 20, 168, 170, 13, "center", 21, true],
        ["competition_prefix", 20, 193, 170, 8, "center", 10, false],
        ["competition_name", 15, 205, 180, 13, "center", 16, true],
        ["event_name", 20, 229, 170, 9, "center", 12, false],
        ["event_details", 20, 241, 170, 8, "center", 10, false],
        ["signature_organizer", 20, 263, 75, 7, "center", 10, false],
        ["signature_organizer_label", 20, 274, 75, 7, "center", 9, false],
        ["signature_referee", 115, 263, 75, 7, "center", 10, false],
        ["signature_referee_label", 115, 274, 75, 7, "center", 9, false]
    ],
    "Sportowy": [
        ["brand", 20, 20, 170, 12, "center", 14, true],
        ["diploma_title", 20, 48, 170, 25, "center", 32, true],
        ["subtitle", 20, 80, 170, 10, "center", 12, true],
        ["recipient_prefix", 20, 112, 170, 8, "center", 11, false],
        ["full_name", 15, 128, 180, 18, "center", 26, true],
        ["place", 20, 160, 170, 14, "center", 23, true],
        ["competition_prefix", 20, 187, 170, 8, "center", 10, false],
        ["competition_name", 15, 200, 180, 13, "center", 17, true],
        ["event_name", 20, 224, 170, 9, "center", 12, true],
        ["event_details", 20, 237, 170, 8, "center", 10, false],
        ["signature_organizer", 20, 263, 75, 7, "center", 10, false],
        ["signature_organizer_label", 20, 274, 75, 7, "center", 9, false],
        ["signature_referee", 115, 263, 75, 7, "center", 10, false],
        ["signature_referee_label", 115, 274, 75, 7, "center", 9, false]
    ]
};

function makeId() {
    return globalThis.crypto?.randomUUID?.() || `el-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function presetElements(name) {
    return (PRESETS[name] || PRESETS["Klasyczny"]).map(([key, x, y, width, height, align, fontSize, bold]) => ({
        id: makeId(),
        type: "field",
        key,
        text: "",
        x, y, width, height,
        fontSize,
        fontFamily: "DejaVu Sans",
        fontWeight: bold ? "bold" : "normal",
        italic: false,
        align,
        color: "#111111"
    }));
}

function sampleValue(element) {
    if (element.type === "text") return element.text || "Własny tekst";
    return SAMPLE[element.key] ?? element.key ?? "";
}

export default function DiplomaTemplatesModule({ token }) {
    const [templates, setTemplates] = useState([]);
    const [templateId, setTemplateId] = useState("");
    const [name, setName] = useState("Nowy szablon");
    const [description, setDescription] = useState("");
    const [elements, setElements] = useState(presetElements("Klasyczny"));
    const [selectedId, setSelectedId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [undoStack, setUndoStack] = useState([]);
    const [redoStack, setRedoStack] = useState([]);
    const [zoom, setZoom] = useState(70);
    const pageRef = useRef(null);
    const dragRef = useRef(null);

    const selected = elements.find(item => item.id === selectedId) || null;

    const api = useCallback(async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Accept: "application/json",
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                Authorization: `Bearer ${token}`,
                ...(options.headers || {})
            }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "Wystąpił błąd komunikacji z serwerem.");
        return data;
    }, [token]);

    const loadTemplates = useCallback(async (preferredId = null) => {
        setLoading(true);
        setError("");
        try {
            const data = await api("/api/diploma-templates");
            const list = Array.isArray(data) ? data : (data.data || data.templates || []);
            setTemplates(list);
            const wanted = preferredId || templateId;
            const found = list.find(item => String(item.id) === String(wanted)) || list[0];
            if (found) {
                setTemplateId(String(found.id));
                setName(found.name || "");
                setDescription(found.description || "");
                                setElements((found.layout?.elements || []).map(element => ({
                    ...element,
                    x: Number(element.x) || 0,
                    y: Number(element.y) || 0,
                    width: Number(element.width) || 50,
                    height: Math.max(8, Number(element.height) || 12),
                    fontSize: Number(element.fontSize) || 12
                })));
                setSelectedId(null);
                setUndoStack([]);
                setRedoStack([]);
            } else {
                setTemplateId("");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, templateId]);

    useEffect(() => {
        loadTemplates();
    }, []);

    function remember(next) {
        setUndoStack(stack => [...stack.slice(-39), elements]);
        setRedoStack([]);
        setElements(next);
    }

    function updateSelected(changes) {
        if (!selected) return;
        remember(elements.map(item => item.id === selected.id ? { ...item, ...changes } : item));
    }

    function undo() {
        if (!undoStack.length) return;
        const previous = undoStack[undoStack.length - 1];
        setRedoStack(stack => [...stack, elements]);
        setUndoStack(stack => stack.slice(0, -1));
        setElements(previous);
    }

    function redo() {
        if (!redoStack.length) return;
        const next = redoStack[redoStack.length - 1];
        setUndoStack(stack => [...stack, elements]);
        setRedoStack(stack => stack.slice(0, -1));
        setElements(next);
    }

    function addText() {
        const item = {
            id: makeId(), type: "text", key: null, text: "Nowy tekst",
            x: 45, y: 145, width: 120, height: 12,
            fontSize: 14, fontFamily: "DejaVu Sans",
            fontWeight: "normal", italic: false, align: "center", color: "#111111"
        };
        remember([...elements, item]);
        setSelectedId(item.id);
    }

    function addField(key) {
        const option = FIELD_OPTIONS.find(item => item[0] === key);
        if (!option) return;
        const item = {
            id: makeId(), type: "field", key, text: "",
            x: 35, y: 145, width: 140, height: 12,
            fontSize: 14, fontFamily: "DejaVu Sans",
            fontWeight: "normal", italic: false, align: "center", color: "#111111"
        };
        remember([...elements, item]);
        setSelectedId(item.id);
    }

    function applyPreset(presetName) {
        if (!window.confirm(`Zastąpić aktualny układ szablonem „${presetName}”?`)) return;
        remember(presetElements(presetName));
        setSelectedId(null);
        setName(presetName);
    }

    function duplicateSelected() {
        if (!selected) return;
        const copy = { ...selected, id: makeId(), x: Math.min(190 - selected.width, selected.x + 5), y: Math.min(285, selected.y + 7) };
        remember([...elements, copy]);
        setSelectedId(copy.id);
    }

    function deleteSelected() {
        if (!selected) return;
        remember(elements.filter(item => item.id !== selected.id));
        setSelectedId(null);
    }

    function onElementPointerDown(event, item) {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        setSelectedId(item.id);
        event.currentTarget.setPointerCapture?.(event.pointerId);
        dragRef.current = {
            id: item.id,
            startX: event.clientX,
            startY: event.clientY,
            originalX: Number(item.x) || 0,
            originalY: Number(item.y) || 0,
            before: elements.map(element => ({ ...element })),
            moved: false
        };
    }

    function onPagePointerMove(event) {
        const drag = dragRef.current;
        if (!drag || !pageRef.current) return;
        const rect = pageRef.current.getBoundingClientRect();
        const dx = (event.clientX - drag.startX) / rect.width * 210;
        const dy = (event.clientY - drag.startY) / rect.height * 297;
        if (Math.abs(dx) + Math.abs(dy) > 0.1) drag.moved = true;
        setElements(current => current.map(item => item.id === drag.id ? {
            ...item,
            x: Math.max(0, Math.min(210 - item.width, drag.originalX + dx)),
            y: Math.max(0, Math.min(297 - item.height, drag.originalY + dy))
        } : item));
    }

    function onPagePointerUp() {
        const drag = dragRef.current;

        if (drag?.moved && drag.before) {
            setUndoStack(stack => [...stack.slice(-39), drag.before]);
            setRedoStack([]);
        }

        dragRef.current = null;
    }

    async function saveTemplate() {
        if (!name.trim()) {
            setError("Podaj nazwę szablonu.");
            return;
        }
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const payload = {
                name: name.trim(),
                description: description.trim() || null,
                layout: { elements }
            };
            const data = await api(
                templateId ? `/api/diploma-templates/${templateId}` : "/api/diploma-templates",
                {
                    method: templateId ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );
            const saved = data.template || data.data || data;
            setMessage("Szablon został zapisany.");
            await loadTemplates(saved.id || templateId || null);
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function createNew() {
        setTemplateId("");
        setName("Nowy szablon");
        setDescription("");
        setElements(presetElements("Klasyczny"));
        setSelectedId(null);
        setUndoStack([]);
        setRedoStack([]);
        setMessage("");
        setError("");
    }

    async function removeTemplate() {
        if (!templateId) return;
        const current = templates.find(item => String(item.id) === String(templateId));
        if (current?.is_system) {
            setError("Szablon systemowy nie może zostać usunięty.");
            return;
        }
        if (!window.confirm(`Usunąć szablon „${name}”?`)) return;
        try {
            await api(`/api/diploma-templates/${templateId}`, { method: "DELETE" });
            setMessage("Szablon usunięty.");
            await loadTemplates();
        } catch (err) {
            setError(err.message);
        }
    }

    const overflow = useMemo(() => elements.filter(item =>
        item.x < 0 || item.y < 0 || item.x + item.width > 210 || item.y + item.height > 297
    ), [elements]);

    if (loading) {
        return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Ładowanie szablonów...</div>;
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-950">Szablony dyplomów</h1>
                    <p className="mt-1 text-sm text-slate-500">Edytor układu tekstów na białej kartce A4.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button onClick={undo} disabled={!undoStack.length} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40"><Undo2 size={16}/> Cofnij</button>
                    <button onClick={redo} disabled={!redoStack.length} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40"><Redo2 size={16}/> Ponów</button>
                    <button onClick={createNew} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><FilePlus2 size={16}/> Nowy</button>
                    <button onClick={saveTemplate} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save size={16}/> {saving ? "Zapisywanie..." : "Zapisz szablon"}</button>
                </div>
            </div>

            {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="mr-2 inline" size={16}/>{message}</div>}
            {overflow.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><AlertTriangle className="mr-2 inline" size={16}/> {overflow.length} element(ów) wychodzi poza obszar kartki A4.</div>}

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
                <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                            <select value={templateId} onChange={event => loadTemplates(event.target.value)} className="max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                                <option value="">Nowy szablon</option>
                                {templates.map(item => <option key={item.id} value={item.id}>{item.name}{item.is_system ? " · systemowy" : ""}</option>)}
                            </select>
                            <button onClick={() => loadTemplates()} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50" title="Odśwież"><RefreshCw size={16}/></button>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-500">
                            Powiększenie
                            <input type="range" min="40" max="100" step="5" value={zoom} onChange={event => setZoom(Number(event.target.value))}/>
                            {zoom}%
                        </label>
                    </div>

                    <div className="mb-3 flex flex-wrap gap-2">
                        {Object.keys(PRESETS).map(preset => (
                            <button key={preset} onClick={() => applyPreset(preset)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-50">{preset}</button>
                        ))}
                    </div>

                    <div className="overflow-auto rounded-xl bg-slate-100 p-3 sm:p-5">
                        <div
                            ref={pageRef}
                            onPointerMove={onPagePointerMove}
                            onPointerUp={onPagePointerUp}
                            onPointerCancel={onPagePointerUp}
                            onPointerDown={() => setSelectedId(null)}
                            className="relative mx-auto overflow-hidden bg-white shadow-lg"
                            style={{ width: `${210 * zoom / 70}mm`, maxWidth: "100%", aspectRatio: "210 / 297", touchAction: "none", containerType: "inline-size" }}
                        >
                            {elements.map(item => (
                                <div
                                    key={item.id}
                                    onPointerDown={event => onElementPointerDown(event, item)}
                                    onClick={event => { event.stopPropagation(); setSelectedId(item.id); }}
                                    className={`absolute cursor-move select-none overflow-hidden px-0.5 ${selectedId === item.id ? "z-10 outline outline-2 outline-blue-500" : "hover:outline hover:outline-1 hover:outline-blue-300"}`}
                                    style={{
                                        left: `${item.x / 210 * 100}%`,
                                        top: `${item.y / 297 * 100}%`,
                                        width: `${item.width / 210 * 100}%`,
                                        minHeight: `${Math.max(1.5, item.height) / 297 * 100}%`,
                                        color: item.color || "#111111",
                                        fontFamily: item.fontFamily || "DejaVu Sans",
                                        fontSize: `${item.fontSize * 100 * 25.4 / (210 * 72)}cqw`,
                                        fontWeight: item.fontWeight || "normal",
                                        fontStyle: item.italic ? "italic" : "normal",
                                        textAlign: item.align || "center",

                                        lineHeight: 1.15,
                                        overflowWrap: "anywhere"
                                    }}
                                >
                                    {sampleValue(item)}
                                </div>
                            ))}
                        </div>
                    </div>
                    <p className="mt-3 text-xs text-slate-400">Przeciągnij element myszką, aby zmienić jego położenie. Kliknij element, aby edytować jego właściwości. Podgląd pokazuje przykładowe dane.</p>
                </section>

                <aside className="space-y-4">
                    <section className="rounded-2xl border border-slate-200 bg-white p-4">
                        <h2 className="mb-3 text-sm font-semibold text-slate-900">Dane szablonu</h2>
                        <label className="mb-1 block text-xs font-medium text-slate-500">Nazwa</label>
                        <input value={name} onChange={event => setName(event.target.value)} className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
                        <label className="mb-1 block text-xs font-medium text-slate-500">Opis</label>
                        <textarea value={description} onChange={event => setDescription(event.target.value)} rows={2} className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
                        <button onClick={removeTemplate} disabled={!templateId || templates.find(item => String(item.id) === String(templateId))?.is_system} className="mt-3 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 disabled:opacity-40"><Trash2 className="mr-1 inline" size={14}/> Usuń szablon</button>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-4">
                        <h2 className="mb-3 text-sm font-semibold text-slate-900">Dodaj element</h2>
                        <button onClick={addText} className="mb-2 flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm hover:bg-slate-50"><Type size={16}/> Własny tekst</button>
                        <label className="mb-1 block text-xs font-medium text-slate-500">Pole dynamiczne</label>
                        <select defaultValue="" onChange={event => { if (event.target.value) addField(event.target.value); event.target.value = ""; }} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm">
                            <option value="">Wybierz pole do dodania...</option>
                            {FIELD_OPTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                        </select>
                    </section>

                    {selected && (
                        <section className="rounded-2xl border border-blue-200 bg-white p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="text-sm font-semibold text-slate-900">Zaznaczony element</h2>
                                <Move size={16} className="text-slate-400"/>
                            </div>
                            {selected.type === "text" ? (
                                <>
                                    <label className="mb-1 block text-xs text-slate-500">Treść</label>
                                    <textarea value={selected.text} onChange={event => updateSelected({ text: event.target.value })} rows={2} className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
                                </>
                            ) : (
                                <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                                    {FIELD_OPTIONS.find(item => item[0] === selected.key)?.[1] || selected.key}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-2">
                                {[["X (mm)", "x"], ["Y (mm)", "y"], ["Szerokość (mm)", "width"], ["Wysokość (mm)", "height"], ["Rozmiar tekstu", "fontSize"]].map(([label, key]) => (
                                    <label key={key} className="text-xs text-slate-500">{label}
                                        <input type="number" min="0" step="1" value={selected[key] ?? 0} onChange={event => updateSelected({ [key]: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm text-slate-900"/>
                                    </label>
                                ))}
                            </div>

                            <label className="mt-3 block text-xs text-slate-500">Krój pisma
                                <select value={selected.fontFamily || "DejaVu Sans"} onChange={event => updateSelected({ fontFamily: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm">
                                    <option value="DejaVu Sans">DejaVu Sans</option>
                                    <option value="DejaVu Serif">DejaVu Serif</option>
                                    <option value="DejaVu Sans Mono">DejaVu Sans Mono</option>
                                </select>
                            </label>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <button onClick={() => updateSelected({ fontWeight: selected.fontWeight === "bold" ? "normal" : "bold" })} className={`rounded-lg border p-2 ${selected.fontWeight === "bold" ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200"}`} title="Pogrubienie"><Bold size={16}/></button>
                                <button onClick={() => updateSelected({ italic: !selected.italic })} className={`rounded-lg border p-2 ${selected.italic ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200"}`} title="Kursywa"><Italic size={16}/></button>
                                <button onClick={() => updateSelected({ align: "left" })} className={`rounded-lg border p-2 ${selected.align === "left" ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200"}`} title="Do lewej"><AlignLeft size={16}/></button>
                                <button onClick={() => updateSelected({ align: "center" })} className={`rounded-lg border p-2 ${selected.align === "center" ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200"}`} title="Wyśrodkuj"><AlignCenter size={16}/></button>
                                <button onClick={() => updateSelected({ align: "right" })} className={`rounded-lg border p-2 ${selected.align === "right" ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200"}`} title="Do prawej"><AlignRight size={16}/></button>
                            </div>

                            <label className="mt-3 block text-xs text-slate-500">Kolor tekstu
                                <input type="color" value={selected.color || "#111111"} onChange={event => updateSelected({ color: event.target.value })} className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-slate-200 p-1"/>
                            </label>

                            <div className="mt-4 flex gap-2">
                                <button onClick={duplicateSelected} className="flex-1 rounded-lg border border-slate-200 px-2 py-2 text-xs font-medium"><Copy className="mr-1 inline" size={14}/> Duplikuj</button>
                                <button onClick={deleteSelected} className="flex-1 rounded-lg border border-red-200 px-2 py-2 text-xs font-medium text-red-600"><Trash2 className="mr-1 inline" size={14}/> Usuń</button>
                            </div>
                        </section>
                    )}

                    <section className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
                        <strong className="text-slate-700">Ważne:</strong> PDF będzie generowany na białej kartce A4. Ramki zaznaczenia widoczne w edytorze nie są drukowane. Pola dynamiczne zostaną uzupełnione danymi zawodnika i zawodów podczas generowania dyplomów.
                    </section>
                </aside>
            </div>
        </div>
    );
}





