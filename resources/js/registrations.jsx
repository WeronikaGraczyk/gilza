import { createStartSet } from "./utils/startSet.mjs";
import { parsePzssQrPayload, matchesPzssAthlete, normalizePzssClubName } from "./utils/pzssQr.mjs";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Search, RefreshCw, UserPlus, CreditCard, X, AlertCircle,
    CheckCircle2, RotateCcw, ClipboardList, Wallet, ChevronDown,
    ChevronUp, History, Banknote, CheckSquare, Square, ArrowRightLeft, Printer
} from "lucide-react";
import useModalEscape from "./hooks/use-modal-escape";
import ScorecardPrintButton from "@/scorecard-print";

export default function RegistrationModule({ token, user, initialEventId }) {
    const [pendingPrint, setPendingPrint] = useState(null);
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState(initialEventId ? String(initialEventId) : "");
    const [eventDetails, setEventDetails] = useState(null);
    const [registrations, setRegistrations] = useState([]);
    const [financialSummary, setFinancialSummary] = useState(null);

    const [athleteQuery, setAthleteQuery] = useState("");
    const [athletes, setAthletes] = useState([]);
    const [athlete, setAthlete] = useState(null);
    const [selected, setSelected] = useState([]);
    const [isReferee, setIsReferee] = useState(false);
    const [freeRefereeStartsRemaining, setFreeRefereeStartsRemaining] = useState(0);

    const [description, setDescription] = useState("");
    const [setPreviewIds, setSetPreviewIds] = useState([]);

    // Weryfikacja licencji zawodnika.
    const [qrPayload, setQrPayload] = useState("");
    const [licenseCheck, setLicenseCheck] = useState(null);
    const [licenseChecking, setLicenseChecking] = useState(false);
    const [scannerOpen, setScannerOpen] = useState(false);
    const [manualNotes, setManualNotes] = useState("");
    const [qrAthleteDraft, setQrAthleteDraft] = useState(null);
    const [qrClubs, setQrClubs] = useState([]);
    const [qrClubId, setQrClubId] = useState("");
    const [qrAthleteSaving, setQrAthleteSaving] = useState(false);
    const preserveQrAfterAthleteChangeRef = useRef(false);

    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const scanFrameRef = useRef(null);
    const athleteSearchInputRef = useRef(null);
    const lastQrScanRef = useRef({ value: "", at: 0 });

    const [transferDialog, setTransferDialog] = useState(null);
    const [transferTargetEventId, setTransferTargetEventId] = useState("");
    const [transferTargetCompetitionId, setTransferTargetCompetitionId] = useState("");
    const [transferTargetCompetitions, setTransferTargetCompetitions] = useState([]);
    const [transferReason, setTransferReason] = useState("");
    const [transferSaving, setTransferSaving] = useState(false);
useModalEscape(
    Boolean(transferDialog),
    () => setTransferDialog(null),
    !transferSaving
);
    const [search, setSearch] = useState("");
    const [selectedStarts, setSelectedStarts] = useState({});
    const [expandedHistory, setExpandedHistory] = useState({});

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // Po wejściu do rejestracji i po wyczyszczeniu zawodnika
    // kursor automatycznie wraca do pola wyszukiwania.
    useEffect(() => {
        if (athlete || qrAthleteDraft) return;

        const frame = window.requestAnimationFrame(() => {
            athleteSearchInputRef.current?.focus({ preventScroll: true });
        });

        return () => window.cancelAnimationFrame(frame);
    }, [athlete, qrAthleteDraft]);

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

    function stopQrScanner() {
        if (scanFrameRef.current) {
            cancelAnimationFrame(scanFrameRef.current);
            scanFrameRef.current = null;
        }

        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }

        setScannerOpen(false);
    }

    const verifyQrPayload = useCallback(async (payload, targetAthlete = athlete) => {
        if (!targetAthlete || !eventId || !payload.trim()) {
            setError("Wybierz zawodnika i podaj treść kodu QR.");
            return;
        }

        setLicenseChecking(true);
        setError("");
        setMessage("");
        setLicenseCheck({
            status: "checking",
            message: "Sprawdzanie danych licencji i połączenie z PZSS..."
        });

        try {
            const result = await api(
                `/api/events/${eventId}/license-verification`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        athlete_id: targetAthlete.id,
                        qr_payload: payload.trim(),
                    }),
                }
            );

            setLicenseCheck({
                status: result.valid ? "valid" : "invalid",
                method: result.method || "pzss",
                message: result.message || "Otrzymano odpowiedź z PZSS.",
                expiresAt: result.expires_at || null,
                cached: Boolean(result.cached),
            });
        } catch (err) {
            setLicenseCheck({
                status: "invalid",
                message: err.message || "Nie udało się zweryfikować licencji."
            });
        } finally {
            setLicenseChecking(false);
        }
    }, [api, athlete, eventId]);

    async function handlePzssQrScan(rawPayload) {
        const payload = String(rawPayload ?? "").trim();
        const qr = parsePzssQrPayload(payload);

        if (!qr) return;

        // Skaner może wysłać Enter zaraz po ostatnim znaku.
        // Nie przetwarzamy wtedy tego samego QR drugi raz.
        const now = Date.now();

        if (
            lastQrScanRef.current.value === payload &&
            now - lastQrScanRef.current.at < 2000
        ) {
            return;
        }

        lastQrScanRef.current = { value: payload, at: now };

        if (!eventId) {
            setError("Najpierw wybierz zawody, do których chcesz zapisać zawodnika.");
            return;
        }

        setError("");
        setMessage("");
        setLicenseCheck(null);
        setQrAthleteDraft(null);
        setAthleteQuery("");
        setAthletes([]);
        setManualNotes("");
        setQrPayload(payload);

        try {
            const searchValues = [
                qr.license_number,
                qr.license_number.replace(/[^a-z0-9]/gi, ""),
                qr.numeric_license_number,
                qr.card_uid,
            ].filter(Boolean);

            const uniqueSearchValues = [...new Set(searchValues)];

            const responses = await Promise.all(
                uniqueSearchValues.map(async value => {
                    const params = new URLSearchParams({
                        q: value,
                        per_page: "100",
                    });

                    return api(`/api/athletes?${params}`);
                })
            );

            const candidates = new Map();

            responses.forEach(response => {
                (response.data || []).forEach(item => {
                    candidates.set(String(item.id), item);
                });
            });

            const matches = [...candidates.values()].filter(item =>
                matchesPzssAthlete(item, qr)
            );

            if (matches.length > 1) {
                setAthleteQuery(`${qr.first_name} ${qr.last_name}`);
                setAthletes(matches);
                setError(
                    "Dane QR pasują do kilku zawodników. Wybierz właściwego z listy."
                );
                return;
            }

            if (matches.length === 1) {
                const found = matches[0];

                if (found.is_active === false) {
                    setError(
                        `Znaleziono ${found.first_name} ${found.last_name}, ` +
                        "ale zawodnik jest nieaktywny. Najpierw aktywuj go w module Zawodnicy."
                    );
                    return;
                }

                const existingRegistration = registrations.find(
                    item => String(item.athlete_id) === String(found.id)
                );

                preserveQrAfterAthleteChangeRef.current =
                    String(athlete?.id ?? "") !== String(found.id);

                setAthlete(found);
                setIsReferee(Boolean(existingRegistration?.is_referee));
                setSelected([]);
                setSetPreviewIds([]);

                await verifyQrPayload(payload, found);
                return;
            }

            const clubResponse = await api(
                "/api/clubs?active=true&per_page=100"
            );

            const clubs = clubResponse.data || [];

            const byPzssId = clubs.filter(
                club =>
                    qr.pzss_club_id &&
                    String(club.pzss_club_id ?? "") === qr.pzss_club_id
            );

            const byName = clubs.filter(
                club =>
                    normalizePzssClubName(club.name) ===
                    normalizePzssClubName(qr.club_name)
            );

            const matchedClub =
                byPzssId.length === 1
                    ? byPzssId[0]
                    : byPzssId.length === 0 && byName.length === 1
                        ? byName[0]
                        : null;

            // Jeśli wcześniej był wybrany inny zawodnik,
            // efekt czyszczący wynik weryfikacji nie może skasować nowego QR.
            preserveQrAfterAthleteChangeRef.current = Boolean(athlete);

            setAthlete(null);
            setAthleteQuery("");
            setAthletes([]);
            setQrClubs(clubs);
            setQrClubId(matchedClub ? String(matchedClub.id) : "");
            setQrAthleteDraft({
                ...qr,
                rawPayload: payload,
            });

            setMessage(
                `Nie znaleziono zawodnika ${qr.first_name} ${qr.last_name}. ` +
                "Sprawdź dane i wybierz lokalny klub, aby utworzyć kartę."
            );

            athleteSearchInputRef.current?.blur();
        } catch (err) {
            setError(err.message || "Nie udało się przetworzyć kodu QR.");
        }
    }

    function handleAthleteSearchInput(value) {
        setAthleteQuery(value);

        if (parsePzssQrPayload(value)) {
            setAthleteQuery("");
            setAthletes([]);
            void handlePzssQrScan(value);
        }
    }

    async function createAthleteFromQr() {
        if (!qrAthleteDraft) return;

        if (!qrClubId) {
            setError("Wybierz lokalny klub zawodnika.");
            return;
        }

        setQrAthleteSaving(true);
        setError("");
        setMessage("");

        const rawPayload = qrAthleteDraft.rawPayload;

        try {
            const result = await api("/api/athletes", {
                method: "POST",
                body: JSON.stringify({
                    first_name: qrAthleteDraft.first_name,
                    last_name: qrAthleteDraft.last_name,
                    license_number: qrAthleteDraft.license_number,
                    numeric_license_number:
                        qrAthleteDraft.numeric_license_number || null,
                    card_uid: qrAthleteDraft.card_uid || null,
                    club_id: Number(qrClubId),
                    phone: null,
                    email: null,
                }),
            });

            const created = result.athlete;

            setQrAthleteDraft(null);
            setQrClubId("");
            setQrClubs([]);
            setAthleteQuery("");
            setAthletes([]);
            setIsReferee(false);
            setSelected([]);
            setSetPreviewIds([]);

            preserveQrAfterAthleteChangeRef.current = true;
            setAthlete(created);
            setQrPayload(rawPayload);

            await verifyQrPayload(rawPayload, created);
        } catch (err) {
            setError(err.message || "Nie udało się utworzyć zawodnika.");
        } finally {
            setQrAthleteSaving(false);
        }
    }
    async function confirmLicenseManually() {
        if (!athlete || !eventId) {
            setError("Najpierw wybierz zawodnika.");
            return;
        }

        const confirmed = window.confirm(
            "Czy potwierdzasz, że administrator sprawdził dokument zawodnika i potwierdza ważność jego licencji?"
        );

        if (!confirmed) return;

        setLicenseChecking(true);
        setError("");
        setMessage("");
        setLicenseCheck({
            status: "checking",
            message: "Zapisywanie ręcznego potwierdzenia..."
        });

        try {
            const result = await api(
                `/api/events/${eventId}/license-manual-confirmation`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        athlete_id: athlete.id,
                        notes: manualNotes.trim() || null,
                    }),
                }
            );

            setLicenseCheck({
                status: "valid",
                method: "manual",
                message: result.message || "Licencję potwierdzono ręcznie."
            });

            setMessage("Zapisano ręczne potwierdzenie licencji.");
        } catch (err) {
            setLicenseCheck({
                status: "invalid",
                message: err.message
            });
        } finally {
            setLicenseChecking(false);
        }
    }

    // Kamera działa tylko wtedy, gdy użytkownik ją uruchomi.
    // Odczyt QR realizuje natywny BarcodeDetector przeglądarki.
    useEffect(() => {
        if (!scannerOpen) return;

        let cancelled = false;
        let localStream = null;
        let frameId = null;

        async function startScanner() {
            try {
                if (!("BarcodeDetector" in window)) {
                    throw new Error(
                        "Ta przeglądarka nie obsługuje skanowania QR przez kamerę. Wklej treść kodu QR w polu poniżej."
                    );
                }

                if (!navigator.mediaDevices?.getUserMedia) {
                    throw new Error(
                        "Brak dostępu do kamery. Otwórz aplikację przez HTTPS lub localhost."
                    );
                }

                const detector = new window.BarcodeDetector({
                    formats: ["qr_code"]
                });

                localStream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: { ideal: "environment" }
                    },
                    audio: false
                });

                if (cancelled) {
                    localStream.getTracks().forEach(track => track.stop());
                    return;
                }

                streamRef.current = localStream;

                if (!videoRef.current) {
                    throw new Error("Nie udało się uruchomić podglądu kamery.");
                }

                videoRef.current.srcObject = localStream;
                await videoRef.current.play();

                async function scan() {
                    if (cancelled || !videoRef.current) return;

                    try {
                        if (videoRef.current.readyState >= 2) {
                            const codes = await detector.detect(videoRef.current);
                            const value = codes?.[0]?.rawValue;

                            if (value) {
                                setQrPayload(value);
                                setScannerOpen(false);

                                localStream?.getTracks().forEach(track => track.stop());

                                if (streamRef.current === localStream) {
                                    streamRef.current = null;
                                }

                                await verifyQrPayload(value);
                                return;
                            }
                        }
                    } catch (err) {
                        console.error("Błąd odczytu QR:", err);
                    }

                    if (!cancelled) {
                        frameId = requestAnimationFrame(scan);
                        scanFrameRef.current = frameId;
                    }
                }

                scan();
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Nie udało się uruchomić kamery.");
                    setScannerOpen(false);
                }
            }
        }

        startScanner();

        return () => {
            cancelled = true;

            if (frameId) {
                cancelAnimationFrame(frameId);
            }

            if (localStream) {
                localStream.getTracks().forEach(track => track.stop());
            }

            if (streamRef.current === localStream) {
                streamRef.current = null;
            }

            scanFrameRef.current = null;
        };
    }, [scannerOpen, verifyQrPayload]);

    // Zmiana zawodnika lub zawodów unieważnia poprzedni wynik weryfikacji.
    useEffect(() => {
        if (preserveQrAfterAthleteChangeRef.current) {
            preserveQrAfterAthleteChangeRef.current = false;
            stopQrScanner();
            return;
        }

        setLicenseCheck(null);
        setQrPayload("");
        setManualNotes("");
        setError("");
        stopQrScanner();
    }, [athlete?.id, eventId]);

    const money = cents =>
        `${(Number(cents || 0) / 100).toFixed(2).replace(".", ",")} zł`;

    const dateTime = value => {
        if (!value) return "—";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;
        return date.toLocaleString("pl-PL");
    };

    const paymentMethodName = method => method === "cash" ? "Gotówka" : "Metoda spoza obecnych zasad (stary zapis)";

    const loadEvents = useCallback(async () => {
        try {
            const data = await api("/api/events?active=true&per_page=100");
            const openEvents = (data.data || []).filter(
                event => event.registration_status === "open" &&
                    event.status !== "completed"
            );

            setEvents(openEvents);

            if (!eventId && openEvents.length) {
                setEventId(String(openEvents[0].id));
            }
        } catch (err) {
            setError(err.message);
        }
    }, [api, eventId]);

    const loadRegistrations = useCallback(async () => {
        if (!eventId) {
            setRegistrations([]);
            setEventDetails(null);
            setFinancialSummary(null);
            return;
        }

        setLoading(true);
        try {
            const [details, list] = await Promise.all([
                api(`/api/events/${eventId}`),
                api(`/api/events/${eventId}/registrations`),
            ]);

            setEventDetails(details);
            setRegistrations(list.data || []);
            setFreeRefereeStartsRemaining(
                Number(list.free_referee_starts_remaining ?? 0)
            );

            try {
                const finance = await api(
                    `/api/events/${eventId}/financial-summary`
                );
                setFinancialSummary(finance);
            } catch (financeError) {
                setFinancialSummary(null);
                console.error("Nie udało się pobrać podsumowania finansowego:", financeError);
            }

            setSelectedStarts({});
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [api, eventId]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    useEffect(() => {
        if (initialEventId) setEventId(String(initialEventId));
    }, [initialEventId]);

    useEffect(() => {
        loadRegistrations();
    }, [loadRegistrations]);

    useEffect(() => {
        if (athleteQuery.trim().startsWith("[") || athleteQuery.trim().length < 2 || athlete) {
            setAthletes([]);
            return;
        }

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({
                    q: athleteQuery.trim(),
                    active: "true",
                    per_page: "20",
                });

                const data = await api(`/api/athletes?${params}`, {
                    signal: controller.signal,
                });

                setAthletes(data.data || []);
            } catch (err) {
                if (err.name !== "AbortError") setError(err.message);
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [api, athleteQuery, athlete]);

    const competitions = eventDetails?.event_competitions || [];

    const selectedCompetitions = useMemo(
        () => selected
            .map(id => competitions.find(item => item.id === id))
            .filter(Boolean),
        [selected, competitions]
    );

    function drawStartSet() {
        if (!athlete) {
            setError("Najpierw wybierz zawodnika.");
            return;
        }

        const result = createStartSet(
            competitions,
            existingCompetitionIds
        );

        if (result.error) {
            setSetPreviewIds([]);
            setError(result.error);
            return;
        }

        setError("");
        setMessage("");
        setSetPreviewIds(result.ids);
    }

    function usePreviousStartSet() {
        if (!athlete) {
            setError("Najpierw wybierz zawodnika.");
            return;
        }

        // Rejestracje są zwracane przez API od najnowszej.
        // Pomijamy aktualnie wybranego zawodnika.
        const previousRegistration = registrations.find(
            item => String(item.athlete_id) !== String(athlete.id)
        );

        if (!previousRegistration) {
            setError("Brak wcześniejszej rejestracji, z której można skopiować zestaw.");
            return;
        }

        const ids = [...new Set(
            (previousRegistration.starts || [])
                .filter(start => start.status === "active")
                .map(start => String(start.event_competition_id))
                .filter(id => id && id !== "undefined" && id !== "null")
        )];

        if (ids.length !== 8) {
            setError(
                `Ostatnio zarejestrowany zawodnik (${previousRegistration.first_name} ${previousRegistration.last_name}) ` +
                `ma ${ids.length} aktywnych konkurencji. Kopiowanie wymaga dokładnie 8.`
            );
            return;
        }

        const missingIds = ids.filter(
            id => !competitions.some(item => String(item.id) === id)
        );

        if (missingIds.length > 0) {
            setError("Nie można skopiować zestawu. Niektóre konkurencje nie należą już do wybranych zawodów.");
            return;
        }

        // Backend blokuje ponowne dodanie konkurencji,
        // która występuje już w historii startów zawodnika.
        const conflicts = ids
            .filter(id => existingCompetitionIds.has(id))
            .map(id => {
                const item = competitions.find(
                    competition => String(competition.id) === id
                );
                return item?.configuration_snapshot?.name ||
                    item?.competition?.name ||
                    "Konkurencja";
            });

        if (conflicts.length > 0) {
            setError(
                "Nie można skopiować całego zestawu. Wybrany zawodnik ma już: " +
                conflicts.join(", ") + "."
            );
            return;
        }

        const copiedIds = ids.map(id =>
            competitions.find(item => String(item.id) === id).id
        );

        setSelected(copiedIds);
        setSetPreviewIds([]);
        setError("");
        setMessage(
            `Skopiowano 8 konkurencji z zestawu ${previousRegistration.first_name} ${previousRegistration.last_name}. ` +
            "Sprawdź zaznaczenie i zatwierdź rejestrację."
        );
    }
    const total = useMemo(() => {
        let freeRemaining = isReferee ? freeRefereeStartsRemaining : 0;

        return selectedCompetitions.reduce((sum, item) => {
            const price = Number(item.price_cents || 0);

            if (price > 0 && freeRemaining > 0) {
                freeRemaining--;
                return sum;
            }

            return sum + price;
        }, 0);
    }, [selectedCompetitions, isReferee, freeRefereeStartsRemaining]);

    function toggleCompetition(id) {
        const alreadyRegistered = existingCompetitionIds.has(String(id));
        if (alreadyRegistered) return;

        setSelected(current => {
            const exists = current.some(value => String(value) === String(id));

            return exists
                ? current.filter(value => String(value) !== String(id))
                : [...current, id];
        });
    }

    async function registerAthlete(e) {
        e.preventDefault();

        if (!athlete || !selected.length) {
            setError("Wybierz zawodnika i przynajmniej jedną konkurencję.");
            return;
        }

        if (licenseCheck?.status !== "valid") {
            setError("Przed rejestracją należy potwierdzić ważność licencji zawodnika.");
            return;
        }

        setSaving(true);
        setError("");
        setMessage("");

        // Okno otwieramy przed zapytaniem API, aby przeglądarka
        // nie zablokowała go jako wyskakującego okna.
        const printPopup = window.open("about:blank", "_blank");

        try {
            const result = await api(`/api/events/${eventId}/registrations`, {
                method: "POST",
                body: JSON.stringify({
                    athlete_id: athlete.id,
                    event_competition_ids: selected,
                    is_referee: isReferee,
                    description: description || null,
                }),
            });

            const serverRegistration = result.data || result.registration || {};
            const actualPaid = Number(
                serverRegistration.paid_cents ??
                result.paid_cents ??
                total
            );

            const startIds = new Set(
                (result.created_start_ids || [])
                    .map(id => String(id))
            );

            setMessage(
                `Zarejestrowano ${athlete.first_name} ${athlete.last_name}. ` +
                `Przyjęta płatność: ${money(actualPaid)}.`
            );

            setAthlete(null);
            setAthleteQuery("");
            setAthletes([]);
            setSelected([]);
            setIsReferee(false);
            setDescription("");

            await loadRegistrations();

            if (printPopup && startIds.size > 0) {
                const response = await api(`/api/events/${eventId}/scorecards`);
                const allCards = response.data || [];
                const newCards = allCards.filter(card =>
                    startIds.has(String(card.start_id))
                );

                if (newCards.length > 0) {
                    setPendingPrint({
                        key: `${Date.now()}-${Array.from(startIds).join("-")}`,
                        cards: newCards,
                        popup: printPopup,
                    });
                } else {
                    printPopup.close();
                    setError("Rejestracja została zapisana, ale nie udało się pobrać nowych kart startowych.");
                }
            } else if (printPopup) {
                printPopup.close();
            }
        } catch (err) {
            if (printPopup) printPopup.close();
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }
    async function printRegistrationCards(registration, requestedStarts) {
    const starts = (requestedStarts || []).filter(
        start => start && start.status === "active"
    );

    if (!starts.length) {
        setError("Nie wybrano aktywnych kart do wydruku.");
        return;
    }

    // Okno otwieramy bezpośrednio podczas kliknięcia,
    // żeby przeglądarka nie zablokowała drukowania.
    const popup = window.open("about:blank", "_blank");

    if (!popup) {
        setError("Przeglądarka zablokowała okno drukowania. Zezwól na wyskakujące okna.");
        return;
    }

    setError("");
    setMessage("");

    try {
        const response = await api(`/api/events/${eventId}/scorecards`);
        const allCards = response.data || [];

        const requestedIds = new Set(
            starts.map(start => String(start.id))
        );

        const cards = allCards.filter(card =>
            requestedIds.has(String(card.start_id))
        );

        const foundIds = new Set(
            cards.map(card => String(card.start_id))
        );

        const missingIds = [...requestedIds].filter(id => !foundIds.has(id));

        if (missingIds.length) {
            popup.close();
            setError(
                `Nie znaleziono metryczek dla ${missingIds.length} startów. ` +
                `Nie rozpoczęto wydruku.`
            );
            return;
        }

        if (!cards.length) {
            popup.close();
            setError("Nie znaleziono kart do wydrukowania.");
            return;
        }

        setPendingPrint({
            key: `${Date.now()}-${cards.map(card => card.start_id).join("-")}`,
            cards,
            popup,
        });

    } catch (err) {
        if (!popup.closed) popup.close();
        setError(err.message || "Nie udało się przygotować kart do wydruku.");
    }
}
    function getStartRefund(start) {
        return Math.max(
            0,
            Number(start.paid_cents || 0) -
            Number(start.refunded_cents || 0)
        );
    }

    async function withdrawStart(registration, start) {
        const refund = getStartRefund(start);

        const confirmation = window.confirm(
            `Wycofać start: ${start.competition_name}?\n` +
            `Automatyczny zwrot: ${money(refund)}.`
        );

        if (!confirmation) return;

        setError("");
        setMessage("");

        try {
            const result = await api(
                `/api/events/${eventId}/registrations/${registration.id}/starts/${start.id}/withdraw`,
                { method: "POST", body: JSON.stringify({}) }
            );

            setMessage(result.message || "Start został wycofany.");
            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        }
    }

    function toggleStartSelection(registrationId, startId) {
        setSelectedStarts(current => {
            const currentIds = current[registrationId] || [];
            const exists = currentIds.includes(startId);

            return {
                ...current,
                [registrationId]: exists
                    ? currentIds.filter(id => id !== startId)
                    : [...currentIds, startId],
            };
        });
    }

    function selectAllStarts(registration) {
        const activeIds = (registration.starts || [])
            .filter(start => start.status === "active")
            .map(start => start.id);

        setSelectedStarts(current => ({
            ...current,
            [registration.id]: activeIds,
        }));
    }

    function clearStartSelection(registrationId) {
        setSelectedStarts(current => ({
            ...current,
            [registrationId]: [],
        }));
    }

    async function withdrawSelectedStarts(registration) {
        const ids = selectedStarts[registration.id] || [];
        const starts = (registration.starts || []).filter(
            start => ids.includes(start.id) && start.status === "active"
        );

        if (!starts.length) {
            setError("Zaznacz przynajmniej jeden aktywny start.");
            return;
        }

        const estimatedRefund = starts.reduce(
            (sum, start) => sum + getStartRefund(start),
            0
        );

        const confirmation = window.confirm(
            `Wycofać ${starts.length} zaznaczonych startów zawodnika ` +
            `${registration.first_name} ${registration.last_name}?\n\n` +
            `Przewidywany zwrot: ${money(estimatedRefund)}.\n` +
            `Każdy start zostanie rozliczony osobno.`
        );

        if (!confirmation) return;

        setError("");
        setMessage("");

        try {
            const result = await api(
                `/api/events/${eventId}/registrations/${registration.id}/withdraw-starts`,
                {
                    method: "POST",
                    body: JSON.stringify({ start_ids: starts.map(start => start.id) }),
                }
            );

            setMessage(
                `${result.message || "Wycofano zaznaczone starty."} ` +
                `Zwrot: ${money(result.refund_cents)}.`
            );

            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        }
    }

    async function openTransfer(registration, start) {
        const available = events.filter(item => String(item.id) !== String(eventId));
        if (!available.length) {
            setError("Nie ma innych zawodów z otwartą rejestracją, do których można przenieść start.");
            return;
        }

        const targetId = String(available[0].id);
        setTransferDialog({ registration, start });
        setTransferTargetEventId(targetId);
        setTransferTargetCompetitionId("");
        setTransferReason("");
        setTransferTargetCompetitions([]);

        try {
            const details = await api(`/api/events/${targetId}`);
            const items = details.event_competitions || [];
            setTransferTargetCompetitions(items);
            if (items.length) setTransferTargetCompetitionId(String(items[0].id));
        } catch (err) {
            setError(err.message);
        }
    }

    async function changeTransferTargetEvent(targetId) {
        setTransferTargetEventId(targetId);
        setTransferTargetCompetitionId("");
        setTransferTargetCompetitions([]);
        if (!targetId) return;

        try {
            const details = await api(`/api/events/${targetId}`);
            const items = details.event_competitions || [];
            setTransferTargetCompetitions(items);
            if (items.length) setTransferTargetCompetitionId(String(items[0].id));
        } catch (err) {
            setError(err.message);
        }
    }

    async function submitTransfer(e) {
        e.preventDefault();
        if (!transferDialog || !transferTargetEventId || !transferTargetCompetitionId) {
            setError("Wybierz zawody docelowe i konkurencję.");
            return;
        }

        const { registration, start } = transferDialog;
        const confirmed = window.confirm(
            `Przenieść start „${start.competition_name}” zawodnika ${registration.first_name} ${registration.last_name}?\\n\\n` +
            "Start w obecnych zawodach zostanie oznaczony jako przeniesiony. Wpłata zostanie przypisana do nowego startu bez zwrotu i bez ponownego pobierania pieniędzy."
        );
        if (!confirmed) return;

        setTransferSaving(true);
        setError("");
        setMessage("");
        try {
            const result = await api(
                `/api/events/${eventId}/registrations/${registration.id}/starts/${start.id}/transfer`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        target_event_id: Number(transferTargetEventId),
                        target_event_competition_id: Number(transferTargetCompetitionId),
                        reason: transferReason || null,
                    }),
                }
            );
            setMessage(result.message || "Start został przeniesiony.");
            setTransferDialog(null);
            await loadRegistrations();
        } catch (err) {
            setError(err.message);
        } finally {
            setTransferSaving(false);
        }
    }

    function toggleHistory(registrationId) {
        setExpandedHistory(current => ({
            ...current,
            [registrationId]: !current[registrationId],
        }));
    }

    const normalizeSearchText = value =>
        String(value ?? "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();

    const visibleRegistrations = registrations.filter(item => {
        const startNames = (item.starts || [])
            .map(start => start.competition_name);

        const searchableText = [
            item.first_name,
            item.last_name,
            item.license_number,
            item.numeric_license_number,
            item.club_name,
            item.club_short_name,
            ...startNames,
        ].join(" ");

        return normalizeSearchText(searchableText)
            .includes(normalizeSearchText(search));
    });

    const existingRegistration = athlete
        ? registrations.find(item => String(item.athlete_id) === String(athlete.id)) || null
        : null;

    const existingCompetitionIds = new Set(
        (existingRegistration?.starts || [])
            .map(start => String(start.event_competition_id))
    );

    const setPreviewCompetitions = setPreviewIds
        .map(id => competitions.find(item => String(item.id) === String(id)))
        .filter(Boolean);

    const existingAthleteStarts = existingRegistration?.starts || [];

    const activeCount = registrations.filter(
        item => item.active_starts_count > 0
    ).length;

    const totalPaid = Number(
        financialSummary?.payments_total_cents ??
        registrations.reduce((sum, item) => sum + Number(item.paid_cents || 0), 0)
    );

    const totalRefunded = Number(
        financialSummary?.refunds_total_cents ??
        registrations.reduce((sum, item) => sum + Number(item.refunded_cents || 0), 0)
    );

    const balance = Number(
        financialSummary?.balance_cents ?? totalPaid - totalRefunded
    );

    return (
        <div className="space-y-6">
            {pendingPrint && (
                <ScorecardPrintButton
                    key={pendingPrint.key}
                    cards={pendingPrint.cards}
                    token={token}
                    autoPrint
                    suppliedPopup={pendingPrint.popup}
                />
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                        Rejestracja zawodników
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Rejestracja zawodników, konkurencje i obsługa startów.
                    </p>
                </div>

                <button
                    onClick={loadRegistrations}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                    Odśwież
                </button>
            </div>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                </div>
            )}

            {message && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {message}
                </div>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Aktywne zawody z otwartą rejestracją
                </label>

                {!initialEventId && (<select
                    value={eventId}
                    onChange={e => {
                        setEventId(e.target.value);
                        setAthlete(null);
                        setSelected([]);
                        setSelectedStarts({});
                        setFinancialSummary(null);
                    }}
                    className="w-full max-w-xl rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
                >
                    <option value="">Wybierz zawody</option>
                    {events.map(event => (
                        <option key={event.id} value={event.id}>
                            {event.name} — {event.location}
                        </option>
                    ))}
                </select>)}

                {events.length === 0 && (
                    <p className="mt-3 text-sm text-amber-700">
                        Brak aktywnych zawodów z otwartą rejestracją.
                    </p>
                )}
            </section>

            {eventId && (
                <>
                    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 p-5">
                            <h3 className="font-semibold text-slate-950">
                                <UserPlus size={17} className="mr-2 inline" />
                                Nowa rejestracja
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                                Wybierz zawodnika i zaznacz konkurencje, które chcesz mu dopisać.
                            </p>
                        </div>

                        <form onSubmit={registerAthlete} className="space-y-5 p-5">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Wyszukaj zawodnika
                                </label>

                                {athlete ? (
                                    <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                        <div>
                                            <p className="font-semibold text-slate-900">
                                                {athlete.first_name} {athlete.last_name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-600">
                                                {athlete.license_number} · {athlete.club?.name || "Brak klubu"}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAthlete(null)}
                                            className="rounded-lg p-2 text-slate-500 hover:bg-white"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="relative max-w-2xl">
                                        <Search size={17} className="absolute left-3 top-3 text-slate-400" />
                                        <input
                                            ref={athleteSearchInputRef}
                                            value={athleteQuery}
                                            onChange={e => handleAthleteSearchInput(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === "Enter") {
                                                    e.preventDefault();
                                                    const value = e.currentTarget.value.trim();
                                                    if (parsePzssQrPayload(value)) {
                                                        void handlePzssQrScan(value);
                                                    }
                                                }
                                            }}
                                            placeholder="Imię, nazwisko, numer licencji lub UID karty..."
                                            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-slate-500"
                                        />

                                        {athletes.length > 0 && (
                                            <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                                                {athletes.map(item => (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setAthlete(item);
                                                            setLicenseCheck(null);
                                                            setQrPayload("");
                                                            setManualNotes("");
                                                            setAthleteQuery("");
                                                            setAthletes([]);
                                                            setSelected([]);
                                                            setSetPreviewIds([]);
                                                            setError("");
                                                            setMessage("");
                                                            setIsReferee(
                                                                Boolean(
                                                                    registrations.find(
                                                                        registration =>
                                                                            String(registration.athlete_id) === String(item.id)
                                                                    )?.is_referee
                                                                )
                                                            );
                                                        }}
                                                        className="block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50"
                                                    >
                                                        <span className="block text-sm font-semibold text-slate-900">
                                                            {item.first_name} {item.last_name}
                                                        </span>
                                                        <span className="mt-1 block text-xs text-slate-500">
                                                            {item.license_number} · {item.club?.name}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {qrAthleteDraft && (
                                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                                    <div className="mb-3">
                                        <h4 className="font-semibold text-slate-900">
                                            Nie znaleziono zawodnika — utwórz kartę
                                        </h4>
                                        <p className="mt-1 text-sm text-slate-600">
                                            Dane odczytano z QR PZSS. Sprawdź je i przypisz zawodnika do lokalnego klubu.
                                        </p>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <label className="block text-sm">
                                            <span className="mb-1 block font-medium text-slate-700">Imię</span>
                                            <input value={qrAthleteDraft.first_name} readOnly className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" />
                                        </label>

                                        <label className="block text-sm">
                                            <span className="mb-1 block font-medium text-slate-700">Nazwisko</span>
                                            <input value={qrAthleteDraft.last_name} readOnly className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" />
                                        </label>

                                        <label className="block text-sm">
                                            <span className="mb-1 block font-medium text-slate-700">Numer licencji</span>
                                            <input value={qrAthleteDraft.license_number} readOnly className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" />
                                        </label>

                                        <label className="block text-sm">
                                            <span className="mb-1 block font-medium text-slate-700">Numer numeryczny</span>
                                            <input value={qrAthleteDraft.numeric_license_number} readOnly className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" />
                                        </label>

                                        <label className="block text-sm sm:col-span-2">
                                            <span className="mb-1 block font-medium text-slate-700">UID karty</span>
                                            <input value={qrAthleteDraft.card_uid} readOnly className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" />
                                        </label>

                                        <label className="block text-sm sm:col-span-2">
                                            <span className="mb-1 block font-medium text-slate-700">Klub z QR PZSS</span>
                                            <input
                                                value={`${qrAthleteDraft.club_name} (ID PZSS: ${qrAthleteDraft.pzss_club_id || "brak"})`}
                                                readOnly
                                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5"
                                            />
                                        </label>

                                        <label className="block text-sm sm:col-span-2">
                                            <span className="mb-1 block font-medium text-slate-700">Klub w GILZA *</span>
                                            <select
                                                value={qrClubId}
                                                onChange={e => setQrClubId(e.target.value)}
                                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
                                                required
                                            >
                                                <option value="">Wybierz lokalny klub</option>
                                                {qrClubs.map(club => (
                                                    <option key={club.id} value={club.id}>
                                                        {club.name}
                                                        {club.pzss_club_id ? ` — PZSS ${club.pzss_club_id}` : ""}
                                                    </option>
                                                ))}
                                            </select>
                                            <span className="mt-1 block text-xs text-slate-500">
                                                Automatyczne dopasowanie jest wykonywane tylko przy jednoznacznym wyniku.
                                            </span>
                                        </label>
                                    </div>

                                    <div className="mt-4 flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={createAthleteFromQr}
                                            disabled={qrAthleteSaving || !qrClubId}
                                            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {qrAthleteSaving ? "Tworzenie zawodnika..." : "Utwórz zawodnika i sprawdź licencję"}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setQrAthleteDraft(null);
                                                setQrClubId("");
                                                setQrPayload("");
                                                setMessage("");
                                            }}
                                            disabled={qrAthleteSaving}
                                            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                        >
                                            Anuluj
                                        </button>
                                    </div>
                                </div>
                            )}
                            {athlete && (
                                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h4 className="text-sm font-semibold text-slate-900">
                                                Weryfikacja licencji PZSS
                                            </h4>
                                            <p className="mt-1 text-xs text-slate-500">
                                                Potwierdź licencję przed dodaniem zawodnika do zawodów.
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setError("");
                                                setScannerOpen(current => !current);
                                            }}
                                            disabled={licenseChecking}
                                            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                                        >
                                            {scannerOpen ? "Zamknij kamerę" : "Skanuj kod QR"}
                                        </button>
                                    </div>

                                    {scannerOpen && (
                                        <div className="overflow-hidden rounded-xl border border-slate-300 bg-black">
                                            <video
                                                ref={videoRef}
                                                autoPlay
                                                muted
                                                playsInline
                                                className="max-h-72 w-full object-contain"
                                            />
                                            <p className="bg-slate-900 px-3 py-2 text-center text-xs text-white">
                                                Skieruj kamerę na kod QR licencji.
                                            </p>
                                        </div>
                                    )}

                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium text-slate-700">
                                            Treść kodu QR (możesz również wkleić ją ręcznie)
                                        </label>
                                        <textarea
                                            value={qrPayload}
                                            onChange={e => setQrPayload(e.target.value)}
                                            rows={3}
                                            maxLength={5000}
                                            placeholder='Wklej tutaj dane QR w formacie JSON...'
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-slate-500"
                                        />
                                    </div>

                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => verifyQrPayload(qrPayload)}
                                            disabled={licenseChecking || !qrPayload.trim()}
                                            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            {licenseChecking ? "Sprawdzanie..." : "Sprawdź licencję w PZSS"}
                                        </button>

                                        {user?.role === "admin" && (
                                            <button
                                                type="button"
                                                onClick={confirmLicenseManually}
                                                disabled={licenseChecking}
                                                className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
                                            >
                                                Potwierdź ręcznie (administrator)
                                            </button>
                                        )}
                                    </div>

                                    {user?.role === "admin" && (
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-slate-700">
                                                Notatka administratora (opcjonalnie)
                                            </label>
                                            <textarea
                                                value={manualNotes}
                                                onChange={e => setManualNotes(e.target.value)}
                                                rows={2}
                                                maxLength={2000}
                                                placeholder="Opcjonalna notatka dotycząca sprawdzenia dokumentu..."
                                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-slate-500"
                                            />
                                        </div>
                                    )}

                                    {licenseCheck && (
                                        <div className={`rounded-lg border p-3 ${
                                            licenseCheck.status === "valid"
                                                ? "border-emerald-200 bg-emerald-50"
                                                : licenseCheck.status === "checking"
                                                    ? "border-blue-200 bg-blue-50"
                                                    : "border-red-200 bg-red-50"
                                        }`}>
                                            <p className={`text-sm font-semibold ${
                                                licenseCheck.status === "valid"
                                                    ? "text-emerald-800"
                                                    : licenseCheck.status === "checking"
                                                        ? "text-blue-800"
                                                        : "text-red-800"
                                            }`}>
                                                {licenseCheck.status === "valid"
                                                    ? licenseCheck.method === "manual"
                                                        ? "Licencja potwierdzona ręcznie"
                                                        : "Licencja potwierdzona przez PZSS"
                                                    : licenseCheck.status === "checking"
                                                        ? "Trwa weryfikacja"
                                                        : "Nie potwierdzono licencji"}
                                            </p>

                                            <p className="mt-1 text-xs text-slate-700">
                                                {licenseCheck.message}
                                            </p>

                                            {licenseCheck.expiresAt && (
                                                <p className="mt-1 text-xs text-slate-600">
                                                    Ważna do: {dateTime(licenseCheck.expiresAt)}
                                                </p>
                                            )}

                                            {licenseCheck.cached && (
                                                <p className="mt-1 text-xs text-emerald-700">
                                                    Wykorzystano wcześniejszą ważną weryfikację.
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    <p className="text-xs text-slate-500">
                                        Ręczne potwierdzenie nie jest weryfikacją online PZSS.
                                        Administrator powinien wcześniej sprawdzić dokument zawodnika.
                                    </p>
                                </div>
                            )}

                            {athlete && existingAthleteStarts.length > 0 && (
                                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                                    <div className="mb-2 flex items-center justify-between gap-3">
                                        <h4 className="text-sm font-semibold text-emerald-950">
                                            Zawodnik jest już zapisany na:
                                        </h4>
                                        <span className="text-xs font-medium text-emerald-700">
                                            {existingAthleteStarts.filter(start => start.status === "active").length} aktywnych startów
                                        </span>
                                    </div>

                                    <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                                        {existingAthleteStarts.map(start => (
                                            <div
                                                key={start.id}
                                                className="flex items-center justify-between gap-2 rounded-lg border border-emerald-100 bg-white px-3 py-2"
                                            >
                                                <span className="text-sm font-medium text-slate-800">
                                                    {start.competition_name}
                                                </span>
                                                <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${
                                                    start.status === "active"
                                                        ? "bg-emerald-100 text-emerald-800"
                                                        : "bg-slate-100 text-slate-500"
                                                }`}>
                                                    {start.status === "active"
                                                        ? "Zapisany"
                                                        : start.status === "withdrawn"
                                                            ? "Wycofany"
                                                            : "Przeniesiony"}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div>
                                <h4 className="mb-3 text-sm font-semibold text-slate-800">
                                    Wybierz konkurencje
                                </h4>

                                <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="font-semibold text-slate-900">
                                                <ClipboardList size={16} className="mr-2 inline" />
                                                Zestaw 8 startów
                                            </p>
                                            <p className="mt-1 text-xs text-slate-600">
                                                Losowanie: 4 karabiny, 2 pistolety i 2 strzelby.
                                                Konkurencje DEMO są pomijane.
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={drawStartSet}
                                                disabled={!athlete || saving || competitions.length === 0}
                                                className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                {setPreviewIds.length ? "Losuj ponownie" : "Losuj zestaw"}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={usePreviousStartSet}
                                                disabled={
                                                    !athlete ||
                                                    saving ||
                                                    !registrations.some(
                                                        item => String(item.athlete_id) !== String(athlete?.id)
                                                    )
                                                }
                                                title="Skopiuj 8 aktywnych konkurencji ostatnio zarejestrowanej innej osoby"
                                                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                Jak poprzedni
                                            </button>
                                        </div>
                                    </div>

                                    {!athlete && (
                                        <p className="mt-2 text-xs text-slate-500">
                                            Najpierw wybierz zawodnika.
                                        </p>
                                    )}

                                    {setPreviewCompetitions.length > 0 && (
                                        <div className="mt-4 rounded-lg border border-blue-200 bg-white p-3">
                                            <div className="mb-3 flex items-center justify-between gap-2">
                                                <p className="text-sm font-semibold text-slate-900">
                                                    Wylosowany zestaw — 8 startów
                                                </p>
                                                <span className="text-xs text-slate-500">
                                                    Możesz losować ponownie
                                                </span>
                                            </div>

                                            <div className="space-y-2">
                                                {setPreviewCompetitions.map(item => {
                                                    const snapshot = item.configuration_snapshot || {};
                                                    const discipline = snapshot.discipline || item.competition?.discipline;
                                                    const category = {
                                                        rifle: "Karabin",
                                                        pistol: "Pistolet",
                                                        shotgun: "Strzelba",
                                                    }[discipline] || "Dyscyplina";

                                                    return (
                                                        <div
                                                            key={item.id}
                                                            className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="text-sm font-medium text-slate-900">
                                                                    {snapshot.name || item.competition?.name || "Konkurencja"}
                                                                </p>
                                                                <p className="text-xs text-slate-500">{category}</p>
                                                            </div>
                                                            <span className="shrink-0 text-sm font-semibold text-slate-700">
                                                                {money(item.price_cents)}
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                            </div>

                                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                                                <p className="text-xs text-slate-600">
                                                    Zestaw zostanie dodany do zwykłej rejestracji.
                                                    Obowiązują standardowe ceny i ulga sędziowska.
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelected(setPreviewCompetitions.map(item => item.id));
                                                        setSetPreviewIds([]);
                                                        setMessage("Zestaw został przeniesiony do wyboru konkurencji. Zatwierdź rejestrację poniżej.");
                                                        setError("");
                                                    }}
                                                    disabled={setPreviewCompetitions.length !== 8 || saving}
                                                    className="rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                                                >
                                                    Użyj tego zestawu
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {competitions.length === 0 ? (
                                    <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                                        Te zawody nie mają przypisanych konkurencji.
                                    </p>
                                ) : (
                                    <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                                        {competitions.map(item => {
                                            const alreadyRegistered = existingCompetitionIds.has(String(item.id));
                                            const isSelected = selected.some(id => String(id) === String(item.id));

                                            return (
                                                <label
                                                    key={item.id}
                                                    className={`flex items-center justify-between gap-3 rounded-xl border p-4 ${
                                                        alreadyRegistered
                                                            ? "cursor-not-allowed border-emerald-200 bg-emerald-50/50"
                                                            : isSelected
                                                                ? "cursor-pointer border-blue-300 bg-blue-50"
                                                                : "cursor-pointer border-slate-200 bg-white hover:bg-slate-50"
                                                    }`}
                                                >
                                                    <span className="flex min-w-0 items-center gap-3">
                                                        <input
                                                            type="checkbox"
                                                            checked={alreadyRegistered || isSelected}
                                                            onChange={() => toggleCompetition(item.id)}
                                                            disabled={alreadyRegistered}
                                                            className="h-4 w-4 rounded border-slate-300 disabled:cursor-not-allowed"
                                                        />
                                                        <span className="min-w-0">
                                                            <span className="block text-sm font-semibold text-slate-900">
                                                                {item.configuration_snapshot?.name ||
                                                                    item.competition?.name ||
                                                                    "Konkurencja"}
                                                            </span>
                                                            <span className="mt-1 block text-xs text-slate-500">
                                                                {item.series_count} serii
                                                                {alreadyRegistered && (
                                                                    <span className="ml-2 font-semibold text-emerald-700">
                                                                        Już zapisany
                                                                    </span>
                                                                )}
                                                            </span>
                                                        </span>
                                                    </span>
                                                    <span className="shrink-0 text-sm font-semibold text-slate-700">
                                                        {money(item.price_cents)}
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                <label className="flex items-center gap-3">
                                    <input
                                        type="checkbox"
                                        checked={isReferee}
                                        onChange={e => setIsReferee(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300"
                                    />
                                    <span className="text-sm font-medium text-slate-800">
                                        Zawodnik jest sędzią — uwzględnij darmowe starty
                                    </span>
                                </label>

                                {isReferee && (
                                    <p className="mt-2 text-xs text-slate-500">
                                        Pozostało globalnie {freeRefereeStartsRemaining} z 5 darmowych startów sędziowskich.
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                                <p className="text-sm text-slate-500">
                                    {selected.length > 0
                                        ? `Wybrane nowe starty: ${selected.length}`
                                        : "Zaznacz konkurencje, które chcesz dopisać zawodnikowi."}
                                </p>

                                <button
                                    type="submit"
                                    disabled={saving || !athlete || !selected.length || licenseCheck?.status !== "valid"}
                                    className="flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <UserPlus size={17} />
                                    {saving
                                        ? "Zapisywanie..."
                                        : existingRegistration
                                            ? "Dodaj nowe starty"
                                            : "Zarejestruj zawodnika"}
                                </button>
                            </div>
                        </form>
                    </section>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                            <div>
                                <h3 className="font-semibold text-slate-950">
                                    <ClipboardList size={17} className="mr-2 inline" />
                                    Lista rejestracji
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    Lista zawodników, zapisane konkurencje i działania przy startach.
                                </p>
                            </div>

                            <div className="w-full max-w-sm">
                                <div className="relative">
                                    <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                                    <input
                                        value={search}
                                        onChange={e => setSearch(e.target.value)}
                                        placeholder="Nazwisko, imię, licencja lub klub..."
                                        aria-label="Wyszukaj zawodnika na liście rejestracji"
                                        className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-500"
                                    />
                                </div>
                                <p className="mt-1 text-right text-xs text-slate-500">
                                    {search.trim()
                                        ? `Znaleziono ${visibleRegistrations.length} z ${registrations.length} zawodników`
                                        : `Łącznie zawodników: ${registrations.length}`}
                                </p>
                            </div>
                        </div>

                        {loading ? (
                            <p className="p-10 text-center text-sm text-slate-500">
                                Ładowanie rejestracji...
                            </p>
                        ) : visibleRegistrations.length === 0 ? (
                            <p className="p-10 text-center text-sm text-slate-500">
                                Brak zarejestrowanych zawodników.
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-2">
                                {visibleRegistrations.map(registration => {
                                    const activeStarts = (registration.starts || []).filter(
                                        start => start.status === "active"
                                    );
                                    const chosenIds = selectedStarts[registration.id] || [];
                                    const selectedActiveStarts = activeStarts.filter(
                                        start => chosenIds.includes(start.id)
                                    );

                                    return (
                                        <div
                                            key={registration.id}
                                            className="rounded-xl border border-slate-200 bg-white p-4"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <p className="font-semibold text-slate-950">
                                                        {registration.first_name} {registration.last_name}
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-500">
                                                        {registration.license_number} · {registration.club_name}
                                                        {registration.is_referee ? " · Sędzia" : ""}
                                                    </p>
                                                </div>
                                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                                    {activeStarts.length} aktywnych startów
                                                </span>
                                            </div>

                                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => selectAllStarts(registration)}
                                                        disabled={!activeStarts.length}
                                                        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                                    >
                                                        <CheckSquare size={14} />
                                                        Zaznacz wszystkie
                                                    </button>

                                                    {chosenIds.length > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => clearStartSelection(registration.id)}
                                                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                                        >
                                                            Odznacz
                                                        </button>
                                                    )}
                                                </div>

                                                {selectedActiveStarts.length > 0 && (
    <button
        type="button"
        onClick={() => printRegistrationCards(registration, selectedActiveStarts)}
        className="flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
    >
        <Printer size={14} />
        Drukuj zaznaczone ({selectedActiveStarts.length})
    </button>
)}{selectedActiveStarts.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => withdrawSelectedStarts(registration)}
                                                        className="flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                                                    >
                                                        <RotateCcw size={14} />
                                                        Wycofaj zaznaczone ({selectedActiveStarts.length})
                                                    </button>
                                                )}
                                            </div>

                                            <div className="mt-3 space-y-2">
                                                {(registration.starts || []).map(start => (
                                                    <div
                                                        key={start.id}
                                                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-3"
                                                    >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        {start.status === "active" ? (
                                                            <div className="flex items-center gap-3 text-xs">
    <label className="flex items-center gap-1.5" title="Zaznacz start do wycofania">
        <input
                                                                    type="checkbox"
                                                                    checked={chosenIds.includes(start.id)}
                                                                    onChange={() => toggleStartSelection(registration.id, start.id)}
                                                                    className="h-4 w-4 rounded border-slate-300"
                                                                    title="Zaznacz do wycofania"
                                                                    aria-label={`Zaznacz do wycofania: ${start.competition_name}`}
                                                                />
        
    </label>
</div>
                                                        ) : (
                                                            <span className="w-10" />
                                                        )}

                                                            <div className="min-w-0">
                                                                <p className="text-sm font-medium text-slate-800">
                                                                    {start.competition_name}
                                                                </p>
                                                                <p className="mt-1 text-xs text-slate-500">
                                                                    {start.status === "withdrawn"
                                                                        ? "Wycofany"
                                                                        : start.status === "transferred"
                                                                            ? "Przeniesiony"
                                                                            : start.is_free
                                                                                ? "Aktywny · start sędziowski"
                                                                                : "Aktywny"}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {start.status === "active" && (
                                                            <div className="flex flex-wrap gap-2">
                                                                

                                                                <button
                                                                    type="button"
                                                                    onClick={() => openTransfer(registration, start)}
                                                                    className="flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
                                                                >
                                                                    <ArrowRightLeft size={14} />
                                                                    Przenieś
                                                                </button>

                                                                
                                                            </div>
                                                        )}

                                                        {start.status === "withdrawn" && (
                                                            <span className="text-xs font-medium text-slate-400">
                                                                Wycofany
                                                            </span>
                                                        )}

                                                        {start.status === "transferred" && (
                                                            <span className="text-xs font-medium text-blue-600">
                                                                Przeniesiony
                                                            </span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                                                                    
</div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </>
            )}

            {transferDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <form onSubmit={submitTransfer} className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-lg font-bold text-slate-950">Przenieś start do innych zawodów</h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    {transferDialog.registration.first_name} {transferDialog.registration.last_name} · {transferDialog.start.competition_name}
                                </p>
                            </div>
                            <button type="button" onClick={() => setTransferDialog(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                                <X size={18} />
                            </button>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-slate-700">Zawody docelowe</label>
                            <select
                                value={transferTargetEventId}
                                onChange={e => changeTransferTargetEvent(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                required
                            >
                                <option value="">Wybierz zawody</option>
                                {events.filter(item => String(item.id) !== String(eventId)).map(item => (
                                    <option key={item.id} value={item.id}>{item.name} — {item.location}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-slate-700">Konkurencja docelowa</label>
                            <select
                                value={transferTargetCompetitionId}
                                onChange={e => setTransferTargetCompetitionId(e.target.value)}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                                required
                                disabled={!transferTargetCompetitions.length}
                            >
                                <option value="">Wybierz konkurencję</option>
                                {transferTargetCompetitions.map(item => (
                                    <option key={item.id} value={item.id}>
                                        {item.configuration_snapshot?.name || item.competition?.name || "Konkurencja"}
                                    </option>
                                ))}
                            </select>
                            {!transferTargetCompetitions.length && transferTargetEventId && (
                                <p className="mt-1 text-xs text-amber-700">Zawody docelowe nie mają dostępnych konkurencji.</p>
                            )}
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-slate-700">Powód przeniesienia (opcjonalnie)</label>
                            <textarea
                                value={transferReason}
                                onChange={e => setTransferReason(e.target.value)}
                                maxLength={1000}
                                rows={2}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                            />
                        </div>

                        <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                            Start w zawodach źródłowych zostanie oznaczony jako przeniesiony. Dotychczasowa wpłata zostanie przypisana do nowego startu. System nie utworzy dodatkowej wpłaty ani zwrotu. Nowa karta otrzyma nowy kod QR.
                        </div>

                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setTransferDialog(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600">
                                Anuluj
                            </button>
                            <button
                                type="submit"
                                disabled={transferSaving || !transferTargetEventId || !transferTargetCompetitionId}
                                className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                            >
                                <ArrowRightLeft size={16} />
                                {transferSaving ? "Przenoszenie..." : "Potwierdź przeniesienie"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

