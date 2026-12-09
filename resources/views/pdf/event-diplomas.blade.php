<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
    <style>
        @page {
            margin: 15mm;
        }

        * {
            box-sizing: border-box;
        }

        body {
            font-family: "DejaVu Sans", sans-serif;
            color: #172033;
            margin: 0;
        }

        .diploma {
            height: 267mm;
            border: 5px double #b08a42;
            padding: 18mm 15mm;
            text-align: center;
            position: relative;
            page-break-after: always;
        }

        .diploma:last-child {
            page-break-after: auto;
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
            margin-top: 20mm;
            color: #172033;
        }

        .subtitle {
            margin-top: 8mm;
            font-size: 16px;
            color: #64748b;
        }

        .name {
            margin: 17mm 0 8mm;
            padding-bottom: 5mm;
            border-bottom: 2px solid #b08a42;
            font-size: 27px;
            font-weight: bold;
        }

        .description {
            font-size: 15px;
            line-height: 2;
            margin-top: 8mm;
        }

        .place {
            font-size: 42px;
            font-weight: bold;
            color: #9a7837;
            margin: 8mm 0;
        }

        .competition {
            font-size: 19px;
            font-weight: bold;
            margin-top: 7mm;
        }

        .event {
            font-size: 17px;
            font-weight: bold;
            margin-top: 12mm;
        }

        .details {
            color: #64748b;
            font-size: 12px;
            margin-top: 5mm;
            line-height: 1.8;
        }

        .signatures {
            position: absolute;
            left: 18mm;
            right: 18mm;
            bottom: 20mm;
            display: table;
            width: calc(100% - 36mm);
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

        .date {
            margin-top: 10mm;
            color: #64748b;
            font-size: 12px;
        }
    </style>
</head>
<body>
@foreach ($rows as $row)
    <div class="diploma">
        <div class="brand">GILZA</div>

        <div class="title">DYPLOM</div>
        <div class="subtitle">za osiągnięcie sportowe</div>

        <div class="name">{{ $row['full_name'] }}</div>

        <div class="description">
            otrzymuje dyplom za zajęcie
        </div>

        <div class="place">
            @if ($row['place'] === 1)
                I MIEJSCA
            @elseif ($row['place'] === 2)
                II MIEJSCA
            @elseif ($row['place'] === 3)
                III MIEJSCA
            @else
                {{ $row['place'] }}. MIEJSCA
            @endif
        </div>

        <div class="description">w konkurencji</div>
        <div class="competition">{{ $competition['name'] }}</div>

        <div class="event">{{ $event->name }}</div>

        <div class="details">
            {{ $event->location }}
            @if ($event->start_date)
                · {{ $event->start_date->format('d.m.Y') }}
                @if ($event->end_date && $event->end_date->format('Y-m-d') !== $event->start_date->format('Y-m-d'))
                    – {{ $event->end_date->format('d.m.Y') }}
                @endif
            @endif
            @if ($row['club'])
                <br>Klub: {{ $row['club'] }}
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
@endforeach
</body>
</html>