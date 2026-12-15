import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Printer } from "lucide-react";

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
    })[char]);
}

function standardScorecard(card) {
    const seriesCount = Math.min(20, Math.max(1, Number(card.series_count || 1)));

    const seriesHtml = Array.from({ length: seriesCount }, (_, index) => `
        <div class="series-block">
            <div class="series-title">SERIA ${index + 1}</div>
            <table class="shots">
                <thead>
                    <tr>
                        <th>RZĄD</th>
                        ${Array.from({ length: 5 }, (_, i) => `<th>${i + 1}</th>`).join("")}
                        <th class="sum">SUMA</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="series-label">I</td>
                        ${Array.from({ length: 5 }, () => '<td class="shot"></td>').join("")}
                        <td class="sum-cell"></td>
                    </tr>
                    <tr>
                        <td class="series-label">II</td>
                        ${Array.from({ length: 5 }, () => '<td class="shot"></td>').join("")}
                        <td class="sum-cell"></td>
                    </tr>
                </tbody>
            </table>
        </div>
    `).join("");

    return `
        <section class="score-area">
            <div class="score-heading">
                KARTA WYNIKÓW — KONKURENCJA PUNKTOWA
                <span class="series-count">LICZBA SERII: ${seriesCount}</span>
            </div>
            <div class="series-container">
                ${seriesHtml}
            </div>
            <div class="total-row">
                <div><span>WYNIK ŁĄCZNY — PUNKTY</span><strong></strong></div>
                <div><span>X10</span><strong></strong></div>
                <div><span>PODPIS SĘDZIEGO</span><strong></strong></div>
            </div>
            <div class="score-note">
                Każdy rząd zawiera 5 przestrzelin. Puste pole oznacza brak wpisu.
            </div>
        </section>
    `;
}
function poperScorecard(card) {
    return `
        <section class="poper-area">
            <div class="score-heading">KARTA WYNIKÓW — POPER</div>
            <div class="poper-grid">
                <div class="poper-field large">
                    <span>CZAS SURO​WY</span>
                    <strong></strong>
                </div>
                <div class="poper-field large">
                    <span>CZAS KOŃCOWY</span>
                    <strong></strong>
                </div>
                <div class="poper-field">
                    <span>MISS (+10 s)</span>
                    <strong></strong>
                </div>
                <div class="poper-field">
                    <span>PROCEDURE (+10 s)</span>
                    <strong></strong>
                </div>
                <div class="poper-field">
                    <span>NO SHOOT (+5 s)</span>
                    <strong></strong>
                </div>
                <div class="poper-field">
                    <span>BONUS (-5 s)</span>
                    <strong></strong>
                </div>
            </div>
            <div class="semi-row">
                <strong>STRZELBA SAMOPOWTARZALNA</strong>
                <span class="checkbox"></span>
                <span>TAK — kara +3 s</span>
            </div>
            <div class="poper-sign">
                <span>UWAGI / KOREKTY</span>
                <div></div>
            </div>
            <div class="signature">
                <span>PODPIS SĘDZIEGO</span>
            </div>
        </section>
    `;
}

export default function ScorecardPrintButton({ cards, token, autoPrint = false, suppliedPopup = null }) {
    const [printing, setPrinting] = useState(false);
    const autoPrintStarted = useRef(false);

    useEffect(() => {
        if (autoPrint && suppliedPopup && cards?.length && !autoPrintStarted.current) {
            autoPrintStarted.current = true;
            printCards();
        }
    }, [autoPrint, suppliedPopup, cards, token]);

    async function printCards() {
        if (!cards?.length || printing) return;
        const invalidCards = cards.filter(card =>
            !card.code ||
            !card.start_id ||
            !card.first_name ||
            !card.last_name ||
            !card.competition_name
        );

        if (invalidCards.length) {
            console.error("Niekompletne dane metryczek:", invalidCards);
            alert(
                `Nie można wydrukować kart. ${invalidCards.length} metryczek ma niekompletne dane.`
            );
            return;
        }
        const popup = suppliedPopup || window.open("", "_blank");

        if (!popup) {
            alert("Przeglądarka zablokowała okno wydruku. Zezwól na wyskakujące okna dla tej strony.");
            return;
        }

        setPrinting(true);

        try {
            const prepared = await Promise.all(cards.map(async card => ({
                card,
                qr: await QRCode.toDataURL(card.code, {
                    errorCorrectionLevel: "M",
                    margin: 1,
                    width: 320,
                }),
            })));

            const cardHtml = prepared.map(({ card, qr }) => {
                const isPoper = card.competition_type === "poper";

                return `
                    <article class="ticket">
                        <div class="ticket-header">
                            <div class="event">${escapeHtml(card.event_name)}</div>
                            <div class="competition">${escapeHtml(card.competition_name)}</div>
                        </div>

                        <div class="identity">
                            <div class="athlete">
                                ${escapeHtml(card.first_name)} ${escapeHtml(card.last_name)}
                            </div>
                            <div class="club">${escapeHtml(card.club_name)}</div>
                            <div class="details">
                                <div>
                                    <span>LICENCJA</span>
                                    <strong>${escapeHtml(card.license_number)}</strong>
                                </div>
                                <div>
                                    <span>RODZAJ</span>
                                    <strong>${isPoper ? "POPER" : "PUNKTOWA"}</strong>
                                </div>
                                <div>
                                    <span>START</span>
                                    <strong>${escapeHtml(card.start_id)}</strong>
                                </div>
                            </div>
                            ${card.is_referee ? '<div class="referee">SĘDZIA</div>' : ""}
                        </div>

                        ${isPoper ? poperScorecard(card) : standardScorecard(card)}

                        <div class="ticket-footer">
                            <div class="ticket-code">
                                <img src="${qr}" alt="Kod QR" />
                                <div class="code">${escapeHtml(card.code)}</div>
                            </div>
                            <div class="footer-note">
                                KARTA STARTOWA<br>
                                ${isPoper ? "POPER" : "KONKURENCJA PUNKTOWA"}
                            </div>
                        </div>
                    </article>
                `;
            });

            const pages = [];

            for (let i = 0; i < cardHtml.length; i += 4) {
                const group = cardHtml.slice(i, i + 4);

                while (group.length < 4) {
                    group.push('<article class="ticket empty"></article>');
                }

                pages.push(`<main class="sheet">${group.join("")}</main>`);
            }

            const html = `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<title>Karty startowe — Gilza</title>
<style>
    @page {
        size: A4 portrait;
        margin: 0;
    }

    * {
        box-sizing: border-box;
    }

    html, body {
        margin: 0;
        padding: 0;
        font-family: Arial, sans-serif;
        color: #111;
    }

    .sheet {
        width: 210mm;
        height: 297mm;
        padding: 7mm;
        display: grid;
        grid-template-columns: 1fr 1fr;
        grid-template-rows: 1fr 1fr;
        gap: 4mm;
        page-break-after: always;
        break-after: page;
    }

    .sheet:last-child {
        page-break-after: auto;
        break-after: auto;
    }

    .ticket {
        min-width: 0;
        min-height: 0;
        border: 1px dashed #555;
        padding: 4mm;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        position: relative;
    }

    .ticket-header {
        border-bottom: 1px solid #222;
        padding-bottom: 2mm;
    }

    .event {
        font-size: 9pt;
        font-weight: 700;
    }

    .competition {
        font-size: 10pt;
        font-weight: 700;
        margin-top: 1mm;
    }

    .identity {
        padding-top: 2mm;
    }

    .athlete {
        font-size: 17pt;
        font-weight: 800;
        line-height: 1.1;
    }

    .club {
        font-size: 9pt;
        margin-top: 1mm;
    }

    .details {
        display: flex;
        gap: 5mm;
        margin-top: 2mm;
    }

    .details div {
        display: flex;
        flex-direction: column;
        gap: 0.5mm;
    }

    .details span {
        font-size: 6pt;
        color: #555;
    }

    .details strong {
        font-size: 8pt;
    }

    .referee {
        font-size: 8pt;
        font-weight: 800;
        margin-top: 1mm;
    }

    .score-area,
    .poper-area {
        margin-top: 3mm;
        flex: 1;
        min-height: 0;
    }

    .score-heading {
        font-size: 7pt;
        font-weight: 800;
        text-align: center;
        border-bottom: 1px solid #333;
        padding-bottom: 1.5mm;
        margin-bottom: 2mm;
    }

    .shots {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
    }

    .shots th,
    .shots td {
        border: 1px solid #555;
        text-align: center;
        height: 8mm;
        padding: 1mm;
    }

    .shots th {
        height: 5mm;
        font-size: 6pt;
    }

    .shots .series-label {
        width: 17mm;
        font-size: 6pt;
        font-weight: 700;
    }

    .shots .shot {
        height: 9mm;
    }

    .shots .sum {
        width: 13mm;
    }

    .shots .sum-cell {
        background: #f4f4f4;
    }

    .series-container {
        display: flex;
        flex-direction: column;
        gap: 2mm;
    }

    .series-block {
        break-inside: avoid;
        page-break-inside: avoid;
    }

    .series-title {
        font-size: 6pt;
        font-weight: 800;
        margin-bottom: 0.5mm;
    }

    .series-count {
        display: block;
        font-size: 6pt;
        margin-top: 1mm;
    }
    .total-row {
        display: grid;
        grid-template-columns: 1fr 17mm 1fr;
        margin-top: 3mm;
        border: 1px solid #333;
    }

    .total-row div {
        min-height: 13mm;
        padding: 1.5mm;
        border-right: 1px solid #333;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
    }

    .total-row div:last-child {
        border-right: 0;
    }

    .total-row span {
        font-size: 6pt;
        font-weight: 700;
    }

    .total-row strong {
        display: block;
        min-height: 5mm;
    }

    .score-note {
        font-size: 6pt;
        margin-top: 2mm;
    }

    .poper-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 2mm;
    }

    .poper-field {
        border: 1px solid #555;
        height: 15mm;
        padding: 2mm;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
    }

    .poper-field.large {
        height: 19mm;
    }

    .poper-field span {
        font-size: 7pt;
        font-weight: 700;
    }

    .poper-field strong {
        min-height: 7mm;
    }

    .semi-row {
        display: flex;
        align-items: center;
        gap: 2mm;
        margin-top: 3mm;
        font-size: 7pt;
    }

    .semi-row strong {
        margin-right: auto;
    }

    .checkbox {
        display: inline-block;
        width: 5mm;
        height: 5mm;
        border: 1px solid #222;
    }

    .poper-sign {
        margin-top: 3mm;
        font-size: 7pt;
    }

    .poper-sign div {
        height: 12mm;
        border: 1px solid #555;
        margin-top: 1mm;
    }

    .signature {
        text-align: right;
        margin-top: 3mm;
        font-size: 6pt;
    }

    .signature span {
        display: inline-block;
        width: 45mm;
        border-top: 1px solid #555;
        padding-top: 1mm;
    }

    .ticket-footer {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 3mm;
        border-top: 1px solid #aaa;
        padding-top: 2mm;
        margin-top: 2mm;
    }

    .ticket-code {
        width: 25mm;
        flex: 0 0 25mm;
        text-align: center;
    }

    .ticket-code img {
        width: 21mm;
        height: 21mm;
        display: block;
        margin: 0 auto;
    }

    .code {
        font-size: 5pt;
        overflow-wrap: anywhere;
        margin-top: 1mm;
    }

    .footer-note {
        text-align: right;
        font-size: 6pt;
        font-weight: 700;
        line-height: 1.5;
    }

    .empty {
        border: none;
    }

    @media screen {
        body {
            background: #ddd;
        }

        .sheet {
            margin: 10mm auto;
            background: white;
            box-shadow: 0 1mm 5mm #999;
        }
    }

    @media print {
        .sheet {
            margin: 0;
        }
    }
</style>
</head>
<body>
${pages.join("")}
<script>
window.onafterprint = function() {
    if (window.opener) {
        window.opener.postMessage(
            { type: "gilza-scorecards-printed" },
            window.location.origin
        );
    }
};
</script>
</body>
</html>`;

            const onPrinted = async (event) => {
                if (
                    event.origin !== window.location.origin ||
                    event.data?.type !== "gilza-scorecards-printed"
                ) {
                    return;
                }

                window.removeEventListener("message", onPrinted);

                const confirmed = window.confirm(
                    "Czy karty zostały rzeczywiście wydrukowane? Jeśli anulowano drukowanie, wybierz Anuluj."
                );

                if (!confirmed) return;

                for (const card of cards) {
                    try {
                        const response = await fetch(
                            `/api/scorecards/${encodeURIComponent(card.code)}/printed`,
                            {
                                method: "POST",
                                headers: {
                                    Accept: "application/json",
                                    Authorization: `Bearer ${token}`,
                                },
                            }
                        );

                        if (!response.ok) {
                            console.error("Nie udało się zapisać wydruku:", card.code);
                        }
                    } catch (error) {
                        console.error("Błąd zapisu historii wydruku:", error);
                    }
                }
            };

            window.addEventListener("message", onPrinted);

            popup.document.open();
            popup.document.write(html);
            popup.document.close();

            // Dokument został zapisany. Dajemy przeglądarce chwilę
            // na wyrenderowanie kart i kodów QR przed uruchomieniem druku.
            popup.focus();

            window.setTimeout(() => {
                if (!popup.closed) {
                    popup.focus();
                    popup.print();
                }
            }, 500);
        } catch (error) {
            popup.close();
            alert("Nie udało się przygotować kart: " + error.message);
        } finally {
            setPrinting(false);
        }
    }

    if (autoPrint) return null;

    return (
        <button
            onClick={printCards}
            disabled={!cards?.length || printing}
            className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
            <Printer size={16} />
            {printing ? "Przygotowywanie..." : `Drukuj karty (${cards?.length || 0})`}
        </button>
    );
}