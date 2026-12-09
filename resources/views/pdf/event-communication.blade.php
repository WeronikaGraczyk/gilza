<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<title>Komunikat klasyfikacyjny</title>
<style>
    @page {
        size: A4 landscape;
        margin: 13mm 12mm 15mm 12mm;
    }

    * { box-sizing: border-box; }

    body {
        font-family: DejaVu Sans, sans-serif;
        font-size: 9px;
        color: #111;
        line-height: 1.35;
    }

    h1, h2, h3, p { margin-top: 0; }

    .cover {
        height: 175mm;
        text-align: center;
        padding-top: 24mm;
        page-break-after: always;
    }

    .cover h1 {
        font-size: 28px;
        letter-spacing: 1px;
        margin-bottom: 24mm;
    }

    .cover .event-name {
        font-size: 25px;
        font-weight: bold;
        margin: 15mm 0;
    }

    .cover .place-date {
        font-size: 15px;
        margin-top: 14mm;
    }

    .cover .organizer {
        font-size: 13px;
        line-height: 1.8;
        margin-top: 18mm;
    }

    .cover-officials {
        margin-top: 12mm;
        font-size: 10px;
    }

    .section-title {
        text-align: center;
        font-size: 17px;
        font-weight: bold;
        margin: 4mm 0 7mm;
        text-transform: uppercase;
    }

    .event-meta {
        text-align: center;
        margin-bottom: 7mm;
        font-size: 10px;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        font-size: 8px;
        page-break-inside: auto;
    }

    thead {
        display: table-header-group;
    }

    tfoot {
        display: table-row-group;
    }

    tbody {
        display: table-row-group;
    }

    th {
        page-break-inside: avoid;
    }

    td {
        overflow-wrap: break-word;
    }

    th, td {
        border: 1px solid #444;
        padding: 4px 5px;
        vertical-align: middle;
    }

    th {
        background: #eaeaea;
        font-weight: bold;
        text-align: center;
    }

    .officials th, .officials td {
        padding: 6px;
        font-size: 9px;
    }

    .officials-section {
        page-break-before: always;
    }

    .officials tr {
        page-break-inside: avoid;
    }

    .competition {
        page-break-before: always;
    }

    .competition h2 {
        text-align: center;
        font-size: 16px;
        margin: 2mm 0;
    }

    .competition-subtitle {
        text-align: center;
        font-size: 9px;
        margin-bottom: 6mm;
    }

    .results td.center,
    .results th {
        text-align: center;
    }

    .results td.name {
        text-align: left;
    }

    .results tr {
        page-break-inside: avoid;
    }

    .signatures {
        page-break-before: always;
        padding-top: 15mm;
        page-break-inside: avoid;
    }

    .signature-grid {
        display: table;
        width: 100%;
        table-layout: fixed;
        margin-top: 25mm;
        page-break-inside: avoid;
    }

    .signature {
        display: table-cell;
        width: 33.33%;
        text-align: center;
        vertical-align: bottom;
        padding: 0 8mm;
        page-break-inside: avoid;
    }

    .signature-line {
        border-top: 1px solid #111;
        margin-top: 30mm;
        padding-top: 4mm;
        min-height: 18mm;
        line-height: 1.6;
    }

    .signature strong {
        display: inline-block;
        margin-top: 2mm;
    }

    .muted { color: #555; }
    .empty { text-align: center; padding: 10mm; }
</style>
</head>
<body>

@php
    $eventName = data_get($event, 'name', 'Zawody strzeleckie');
    $location = data_get($event, 'location', '');
    $startDate = data_get($event, 'start_date');
    $endDate = data_get($event, 'end_date');

    $dateText = $startDate
        ? \Illuminate\Support\Carbon::parse($startDate)->format('d.m.Y')
        : '';

    if ($endDate && $startDate && substr((string) $endDate, 0, 10) !== substr((string) $startDate, 0, 10)) {
        $dateText .= ' – ' . \Illuminate\Support\Carbon::parse($endDate)->format('d.m.Y');
    }

    $officialsList = $officials ?? [];
    $coverList = $coverOfficials ?? [];
    $competitionList = $competitions ?? [];
@endphp

{{-- STRONA TYTUŁOWA --}}
<section class="cover">
    <h1>KOMUNIKAT KLASYFIKACYJNY</h1>

    <div class="event-name">{{ $eventName }}</div>

    <div class="place-date">
        {{ $location }}<br>
        {{ $dateText }}
    </div>

    <div class="organizer">
        @if(data_get($event, 'organizer_name'))
            <strong>{{ data_get($event, 'organizer_name') }}</strong><br>
        @endif

        @if(data_get($event, 'organizer_address'))
            {{ data_get($event, 'organizer_address') }}
        @endif
    </div>

    @if(count($coverList))
        <div class="cover-officials">
            <strong>Obsada zawodów</strong><br>
            @foreach($coverList as $official)
                {{ data_get($official, 'function', 'Sędzia') }}:
                {{ trim(data_get($official, 'first_name', '') . ' ' . data_get($official, 'last_name', '')) }}<br>
            @endforeach
        </div>
    @endif
</section>

{{-- OBSADA SĘDZIOWSKA --}}
<section class="officials-section">
    <h2 class="section-title">Obsada sędziowska</h2>

    <div class="event-meta">
        <strong>{{ $eventName }}</strong><br>
        {{ $location }} · {{ $dateText }}
    </div>

    @if(count($officialsList))
        <table class="officials">
            <thead>
                <tr>
                    <th style="width: 8%">Lp.</th>
                    <th>Funkcja</th>
                    <th>Imię i nazwisko</th>
                    <th style="width: 18%">Klasa sędziowska</th>
                </tr>
            </thead>
            <tbody>
                @foreach($officialsList as $index => $official)
                    <tr>
                        <td style="text-align:center">{{ $index + 1 }}</td>
                        <td>{{ data_get($official, 'function', 'Sędzia') }}</td>
                        <td>{{ trim(data_get($official, 'first_name', '') . ' ' . data_get($official, 'last_name', '')) }}</td>
                        <td style="text-align:center">{{ data_get($official, 'class', '') }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @else
        <p class="empty">Nie wprowadzono obsady sędziowskiej.</p>
    @endif
</section>

{{-- PROTOKOŁY KONKURENCJI --}}
@foreach($competitionList as $competitionIndex => $competition)
    @php
        $rows = data_get($competition, 'rows', []);
        $competitionName = data_get($competition, 'name', 'Konkurencja');
        $competitionType = data_get($competition, 'type', 'standard');
        $seriesCount = max(1, (int) data_get($competition, 'series_count', 1));
    @endphp

    <section class="competition">
        <h2>PROTOKÓŁ {{ $competitionIndex + 1 }}</h2>
        <h2>{{ $competitionName }}</h2>

        <div class="competition-subtitle">
            {{ $eventName }} · {{ $location }} · {{ $dateText }}
        </div>

        @php
            $unresolvedPlaces = collect($rows)
                ->filter(fn ($row) => data_get($row, 'place') !== null)
                ->groupBy(fn ($row) => data_get($row, 'place'))
                ->filter(fn ($group) => $group->count() > 1);
        @endphp

        @if($unresolvedPlaces->isNotEmpty())
            <div style="margin: 8px 0; padding: 8px; border: 1px solid #b45309; background: #fff7ed; color: #92400e; font-size: 10px;">
                <strong>UWAGA — NIEROZSTRZYGNIĘTY REMIS</strong>
                <br>
                W tej konkurencji występują wspólne miejsca. Kolejność zawodników w grupie remisu nie została rozstrzygnięta.
            </div>
        @endif

        @if(count($rows))
            @if($competitionType === 'poper')
                <table class="results">
                    <thead>
                        <tr>
                            <th>Lp.</th>
                            <th>Miejsce</th>
                            <th>Nazwisko</th>
                            <th>Imię</th>
                            <th>Nr licencji</th>
                            <th>Klub</th>
                            <th>Samopowtarzalna / kara</th>
                            <th>Czas surowy</th>
                            <th>Czas końcowy</th>
                            <th>Pudła</th>
                            <th>Procedura</th>
                            <th>No shoot</th>
                            <th>Bonusy</th>
                            <th>Wynik %</th>
                            <th>Uwagi sędziego</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($rows as $index => $row)
                            <tr>
                                <td class="center">{{ $index + 1 }}</td>
                                <td class="center">{{ data_get($row, 'place', '—') }}</td>
                                <td class="name">{{ data_get($row, 'last_name', '') }}</td>
                                <td class="name">{{ data_get($row, 'first_name', '') }}</td>
                                <td class="center">{{ data_get($row, 'license', '') }}</td>
                                <td>{{ data_get($row, 'club', '') }}</td>
                                <td class="center">
    @if(data_get($row, 'semi_auto'))
        TAK
        <br>
        <small>
            ({{ number_format(data_get($row, 'semi_auto_penalty_ms', 3000) / 1000, 3, ',', ' ') }} s)
        </small>
    @else
        NIE
    @endif
</td>
                                <td class="center">
                                    @php $rawTime = data_get($row, 'raw_time_ms'); @endphp
                                    {{ $rawTime !== null ? number_format($rawTime / 1000, 3, ',', ' ') . ' s' : '—' }}
                                </td>
                                <td class="center">
                                    @php $finalTime = data_get($row, 'final_time_ms'); @endphp
                                    <strong>{{ $finalTime !== null ? number_format($finalTime / 1000, 3, ',', ' ') . ' s' : '—' }}</strong>
                                </td>
                                <td class="center">{{ data_get($row, 'miss_count', 0) }}</td>
                                <td class="center">{{ data_get($row, 'procedure_count', 0) }}</td>
                                <td class="center">{{ data_get($row, 'no_shoot_count', 0) }}</td>
                                <td class="center">{{ data_get($row, 'bonus_count', 0) }}</td>
                                <td class="center">
                                    {{ data_get($row, 'percentage') !== null ? number_format(data_get($row, 'percentage'), 2, ',', ' ') . '%' : '—' }}
                                </td>
                                <td>{{ data_get($row, 'notes') ?: '—' }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            @else
                <table class="results">
                    <thead>
                        <tr>
                            <th>Lp.</th>
                            <th>Miejsce</th>
                            <th>Nazwisko</th>
                            <th>Imię</th>
                            <th>Nr licencji</th>
                            <th>Klub</th>
                            @for($seriesNumber = 1; $seriesNumber <= $seriesCount; $seriesNumber++)
                                <th>Seria {{ $seriesNumber }}</th>
                            @endfor
                            <th>Suma</th>
                            <th>X10</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($rows as $index => $row)
                            @php
                                $seriesByNumber = collect(data_get($row, 'series', []))
                                    ->keyBy(fn ($serie) => (int) data_get($serie, 'number', 0));
                            @endphp
                            <tr>
                                <td class="center">{{ $index + 1 }}</td>
                                <td class="center">{{ data_get($row, 'place', '—') }}</td>
                                <td class="name">{{ data_get($row, 'last_name', '') }}</td>
                                <td class="name">{{ data_get($row, 'first_name', '') }}</td>
                                <td class="center">{{ data_get($row, 'license', '') }}</td>
                                <td>{{ data_get($row, 'club', '') }}</td>

                                @for($seriesNumber = 1; $seriesNumber <= $seriesCount; $seriesNumber++)
                                    @php $serie = $seriesByNumber->get($seriesNumber); @endphp
                                    <td class="center">
                                        @if($serie)
                                            {{ data_get($serie, 'points', '—') }}
                                            @if(data_get($serie, 'x10') !== null)
                                                <span class="muted">({{ data_get($serie, 'x10') }})</span>
                                            @endif
                                        @else
                                            —
                                        @endif
                                    </td>
                                @endfor

                                <td class="center">
                                    <strong>{{ data_get($row, 'total_points', '—') }}</strong>
                                </td>
                                <td class="center">{{ data_get($row, 'total_x10', '—') }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            @endif
        @else
            <p class="empty">Brak sklasyfikowanych zawodników w tej konkurencji.</p>
        @endif
    </section>
@endforeach

{{-- PODPISY --}}
<section class="signatures">
    <h2 class="section-title">Zatwierdzenie komunikatu</h2>

    <p style="text-align:center; margin-top:10mm">
        Komunikat klasyfikacyjny zawodów: <strong>{{ $eventName }}</strong>
    </p>

    <div class="signature-grid">
        <div class="signature">
            <div class="signature-line">
                Przewodniczący komisji klasyfikacyjnej<br>
                <strong>{{ data_get($settings, 'classification_chair', '') }}</strong>
            </div>
        </div>

        <div class="signature">
            <div class="signature-line">
                Sędzia główny zawodów<br>
                <strong>{{ data_get($settings, 'chief_referee', '') }}</strong>
            </div>
        </div>

        <div class="signature">
            <div class="signature-line">
                Obserwator WZSS<br>
                <strong>{{ data_get($settings, 'wzss_observer', '') }}</strong>
            </div>
        </div>
    </div>

    <p style="text-align:center; margin-top:22mm; font-size:10px">
        {{ $location }}, dnia {{ $dateText }}
    </p>
</section>

</body>
</html>