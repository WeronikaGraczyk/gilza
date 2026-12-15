
<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#020617">
    <title>Komunikaty zawodów – GILZA</title>
    @vite(['resources/css/app.css'])
</head>
<body class="min-h-screen bg-slate-50 text-slate-900">
    <header class="border-b border-slate-200 bg-white">
        <div class="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-5">
            <a href="/" class="text-xl font-bold tracking-tight text-slate-950">
                GILZA
            </a>
            <a href="/live"
               class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50">
                Wyniki LIVE
            </a>
        </div>
    </header>

    <main class="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <div class="mb-8">
            <p class="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Dokumenty zawodów
            </p>
            <h1 class="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Komunikaty
            </h1>
            <p class="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Oficjalne komunikaty z zawodów strzeleckich. Znajdziesz tutaj
                aktualne publikacje oraz archiwalne wersje dokumentów.
            </p>
        </div>

        <div id="announcements-loading"
             class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Ładowanie komunikatów...
        </div>

        <div id="announcements-error"
             class="hidden rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Nie udało się pobrać komunikatów. Odśwież stronę, aby spróbować ponownie.
        </div>

        <div id="announcements-empty"
             class="hidden rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h2 class="font-semibold text-slate-900">Brak opublikowanych komunikatów</h2>
            <p class="mt-2 text-sm text-slate-500">
                Gdy pojawią się nowe dokumenty, zostaną wyświetlone w tym miejscu.
            </p>
        </div>

        <div id="announcements-list" class="space-y-4"></div>
    </main>

    <footer class="mt-16 border-t border-slate-200 bg-white">
        <div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500">
            <span>GILZA · System obsługi zawodów strzeleckich</span>
            <a href="/" class="hover:text-slate-900">Panel logowania</a>
        </div>
    </footer>

    <script>
        const loading = document.getElementById('announcements-loading');
        const error = document.getElementById('announcements-error');
        const empty = document.getElementById('announcements-empty');
        const list = document.getElementById('announcements-list');

        function formatDate(value) {
            if (!value) return 'Brak daty';

            const date = new Date(value);

            if (Number.isNaN(date.getTime())) return 'Brak daty';

            return new Intl.DateTimeFormat('pl-PL', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            }).format(date);
        }

        function createAnnouncement(item) {
            const article = document.createElement('article');
            article.className = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6';

            const top = document.createElement('div');
            top.className = 'flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between';

            const content = document.createElement('div');
            content.className = 'min-w-0';

            const date = document.createElement('p');
            date.className = 'text-xs font-medium uppercase tracking-wide text-slate-500';
            date.textContent = 'Opublikowano: ' + formatDate(item.published_at);

            const title = document.createElement('h2');
            title.className = 'mt-2 text-lg font-semibold text-slate-950';
            title.textContent = item.event_name || 'Komunikat z zawodów';

            const details = document.createElement('p');
            details.className = 'mt-1 text-sm text-slate-500';

            const eventDate = item.event_date
                ? new Intl.DateTimeFormat('pl-PL').format(
                    new Date(item.event_date + 'T12:00:00')
                )
                : null;

            details.textContent = [
                eventDate ? 'Data zawodów: ' + eventDate : null,
                'Wersja dokumentu: ' + item.version,
            ].filter(Boolean).join(' · ');

            content.append(date, title, details);

            const link = document.createElement('a');
            link.href = item.pdf_url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800';
            link.textContent = 'Otwórz PDF';

            top.append(content, link);
            article.append(top);

            return article;
        }

        async function loadAnnouncements() {
            try {
                const response = await fetch('/api/public/announcements', {
                    headers: { 'Accept': 'application/json' }
                });

                if (!response.ok) {
                    throw new Error('Request failed');
                }

                const result = await response.json();
                const items = Array.isArray(result.data) ? result.data : [];

                loading.classList.add('hidden');

                if (items.length === 0) {
                    empty.classList.remove('hidden');
                    return;
                }

                items.forEach(item => {
                    list.appendChild(createAnnouncement(item));
                });
            } catch (e) {
                loading.classList.add('hidden');
                error.classList.remove('hidden');
            }
        }

        loadAnnouncements();
    </script>
</body>
</html>
