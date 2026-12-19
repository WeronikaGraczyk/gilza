<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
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
            background: #ffffff;
            color: #000000;
            font-family: "DejaVu Sans", sans-serif;
        }

        .diploma {
            position: relative;
            width: 210mm;
            height: 297mm;
            margin: 0;
            padding: 0;
            overflow: hidden;
            page-break-after: always;
            background: #ffffff;
        }

        .element {
            position: absolute;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            line-height: 1.2;
        }
    </style>
</head>
<body>
@foreach ($diplomas as $diploma)
    @php
        $row = $diploma['row'];
        $place = (int) ($row['place'] ?? 0);

        $placeLabel = match ($place) {
            1 => 'I MIEJSCE',
            2 => 'II MIEJSCE',
            3 => 'III MIEJSCE',
            default => '',
        };

        $startDate = $event->start_date
            ? \Illuminate\Support\Carbon::parse($event->start_date)->format('d.m.Y')
            : '';

        $endDate = $event->end_date
            ? \Illuminate\Support\Carbon::parse($event->end_date)->format('d.m.Y')
            : '';

        $dateLabel = $startDate;
        if ($endDate && $endDate !== $startDate) {
            $dateLabel = $startDate . ' – ' . $endDate;
        }

        $values = [
            'brand' => 'GILZA',
            'diploma_title' => 'DYPLOM',
            'subtitle' => 'za osiągnięcie sportowe',
            'recipient_prefix' => 'OTRZYMUJE',
            'full_name' => $row['full_name'] ?? '',
            'place' => $placeLabel,
            'competition_prefix' => 'za zajęcie miejsca w konkurencji',
            'competition_name' => $diploma['competition_name'] ?? '',
            'event_name' => $event->name ?? '',
            'event_details' => trim(implode(' · ', array_filter([
                $event->location ?? '',
                $dateLabel,
            ]))),
            'club' => $row['club'] ?? '',
            'organizer' => $event->organizer_name ?? '',
            'score' => isset($row['total_points'])
                ? ((string) $row['total_points'] . ' pkt' . (isset($row['total_x10']) ? ' / X10 ' . $row['total_x10'] : ''))
                : (isset($row['final_time_ms']) ? ((string) $row['final_time_ms'] . ' ms') : ''),
            'signature_organizer' => '',
            'signature_organizer_label' => 'Organizator zawodów',
            'signature_referee' => '',
            'signature_referee_label' => 'Sędzia główny',
        ];
    @endphp

    <div class="diploma">
        @foreach (($layout['elements'] ?? []) as $element)
            @php
                $text = ($element['type'] ?? 'text') === 'field'
                    ? ($values[$element['key'] ?? ''] ?? '')
                    : ($element['text'] ?? '');

                $x = (float) ($element['x'] ?? 0);
                $y = (float) ($element['y'] ?? 0);
                $width = (float) ($element['width'] ?? 50);
                $fontSize = (float) ($element['fontSize'] ?? 12);
                $fontFamily = in_array(($element['fontFamily'] ?? ''), ['DejaVu Sans', 'DejaVu Serif', 'DejaVu Sans Mono'], true)
                    ? $element['fontFamily']
                    : 'DejaVu Sans';
                $fontWeight = ($element['fontWeight'] ?? 'normal') === 'bold' ? 'bold' : 'normal';
                $fontStyle = !empty($element['italic']) ? 'italic' : 'normal';
                $align = in_array(($element['align'] ?? ''), ['left', 'center', 'right'], true)
                    ? $element['align']
                    : 'left';
                $color = preg_match('/^#[0-9a-fA-F]{6}$/', (string) ($element['color'] ?? ''))
                    ? $element['color']
                    : '#000000';
            @endphp

            @if ($text !== '')
                <div class="element" style="
                    left: {{ $x }}mm;
                    top: {{ $y }}mm;
                    width: {{ $width }}mm;
                    font-size: {{ $fontSize }}pt;
                    font-family: '{{ $fontFamily }}';
                    font-weight: {{ $fontWeight }};
                    font-style: {{ $fontStyle }};
                    text-align: {{ $align }};
                    color: {{ $color }};
                ">{{ $text }}</div>
            @endif
        @endforeach
    </div>
@endforeach
</body>
</html>
