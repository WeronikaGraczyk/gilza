@php
    $logoPath = public_path('images/logo-gilza.png');
    $logoSrc = is_file($logoPath)
        ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
        : null;
@endphp
<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
    <style>
        @page {
            size: A4 portrait;
            margin: 12mm;
        }

        * {
            box-sizing: border-box;
        }

        html, body {
            margin: 0;
            padding: 0;
            font-family: "DejaVu Sans", sans-serif;
            color: #172033;
        }

        .diploma {
            position: relative;
            width: 100%;
            height: 273mm;
            margin: 0;
            padding: 8mm 10mm;
            text-align: center;
            overflow: hidden;
            page-break-inside: avoid;
        }

        .brand-logo {
            margin-top: 2mm;
            text-align: center;
        }

        .brand-logo img {
            max-width: 55mm;
            max-height: 28mm;
            object-fit: contain;
        }
        .brand {
            color: #9a7837;
            font-size: 13px;
            font-weight: bold;
            letter-spacing: 5px;
            margin-top: 5mm;
        }

        .title {
            font-size: 38px;
            font-weight: bold;
            letter-spacing: 5px;
            margin-top: 17mm;
            color: #172033;
        }

        .subtitle {
            margin-top: 7mm;
            font-size: 16px;
            color: #64748b;
        }

        .name {
            margin: 15mm 0 7mm;
            padding-bottom: 4mm;
            border-bottom: 1px solid #b08a42;
            font-size: 27px;
            font-weight: bold;
        }

        .description {
            font-size: 15px;
            line-height: 1.8;
            margin-top: 7mm;
        }

        .place {
            font-size: 40px;
            font-weight: bold;
            color: #9a7837;
            margin: 7mm 0;
        }

        .competition {
            font-size: 19px;
            font-weight: bold;
            margin-top: 6mm;
        }

        .event {
            font-size: 17px;
            font-weight: bold;
            margin-top: 10mm;
        }

        .details {
            color: #64748b;
            font-size: 12px;
            margin-top: 5mm;
            line-height: 1.7;
        }

        .signatures {
            position: absolute;
            left: 10mm;
            right: 10mm;
            bottom: 12mm;
            display: table;
            width: calc(100% - 20mm);
        }

        .signature {
            display: table-cell;
            width: 50%;
            padding: 0 10mm;
            vertical-align: bottom;
        }

        .signature-line {
            border-top: 1px solid #64748b;
            padding-top: 3mm;
            font-size: 10px;
            color: #64748b;
        }
    </style>
</head>
<body>
@foreach ($diplomas as $diploma)
    <div class="diploma">
        <div class="brand-logo">@if($logoSrc)<img src="{{ $logoSrc }}" alt="Logo Gilza">@endif</div>
        <div class="brand">GILZA</div>

        <div class="title">DYPLOM</div>
        <div class="subtitle">za osiągnięcie sportowe</div>

        <div class="name">{{ $diploma['row']['full_name'] }}</div>

        <div class="description">
            otrzymuje dyplom za zajęcie
        </div>

        <div class="place">
            @if ((int) $diploma['row']['place'] === 1)
                I MIEJSCA
            @elseif ((int) $diploma['row']['place'] === 2)
                II MIEJSCA
            @elseif ((int) $diploma['row']['place'] === 3)
                III MIEJSCA
            @endif
        </div>

        <div class="description">w konkurencji</div>
        <div class="competition">{{ $diploma['competition_name'] }}</div>

        <div class="event">{{ $event->name }}</div>

        <div class="details">
            {{ $event->location }}
            @if ($event->start_date)
                · {{ $event->start_date->format('d.m.Y') }}
                @if ($event->end_date && $event->end_date->format('Y-m-d') !== $event->start_date->format('Y-m-d'))
                    – {{ $event->end_date->format('d.m.Y') }}
                @endif
            @endif
            @if ($diploma['row']['club'])
                <br>Klub: {{ $diploma['row']['club'] }}
            @endif
            @if ($event->organizer_name)
                <br>Organizator: {{ $event->organizer_name }}
            @endif
        </div>

        <div class="signatures">
            <div class="signature">
                <div class="signature-line">Organizator zawodów</div>
            </div>
            <div class="signature">
                <div class="signature-line">Sędzia główny</div>
            </div>
        </div>
    </div>
    @if (!$loop->last)
        <div style="page-break-after: always;"></div>
    @endif
@endforeach
</body>
</html>