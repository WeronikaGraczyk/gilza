import React from "react";
import {
    LayoutDashboard,
    Trophy,
    Users,
    Building2,
    CalendarDays,
    ClipboardList,
    CreditCard,
    Target,
    FileText,
    Award,
    UserRound,
    Settings,
    Search,
    Bell,
    Plus,
    ChevronDown,
    Activity,
    ArrowUpRight,
} from "lucide-react";
import { createRoot } from "react-dom/client";

import { TooltipProvider } from "@/components/ui/tooltip";

const navigation = [
    {
        title: "MENU GŁÓWNE",
        items: [
            { label: "Pulpit", icon: LayoutDashboard, active: true },
            { label: "Zawody", icon: Trophy },
            { label: "Zawodnicy", icon: Users },
            { label: "Kluby", icon: Building2 },
            { label: "Konkurencje", icon: Target },
        ],
    },
    {
        title: "OBSŁUGA ZAWODÓW",
        items: [
            { label: "Rejestracja", icon: ClipboardList },
            { label: "Płatności", icon: CreditCard },
            { label: "Wyniki", icon: Activity },
            { label: "Tarcze", icon: Target },
            { label: "Dyplomy", icon: Award },
            { label: "Komunikaty", icon: FileText },
        ],
    },
    {
        title: "ADMINISTRACJA",
        items: [
            { label: "Sędziowie", icon: UserRound },
            { label: "Ustawienia", icon: Settings },
        ],
    },
];

function Sidebar() {
    return (
        <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white">
            <div className="flex h-[76px] items-center gap-3 border-b border-slate-200 px-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white">
                    <Target size={23} strokeWidth={2.2} />
                </div>
                <div>
                    <div className="text-xl font-bold tracking-tight text-slate-950">
                        GILZA
                    </div>
                    <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
                        System zawodów
                    </div>
                </div>
            </div>

            <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
                {navigation.map((group) => (
                    <div key={group.title}>
                        <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.16em] text-slate-400">
                            {group.title}
                        </p>
                        <div className="space-y-1">
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <button
                                        key={item.label}
                                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                                            item.active
                                                ? "bg-slate-950 text-white shadow-sm"
                                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                                        }`}
                                    >
                                        <Icon size={17} strokeWidth={1.8} />
                                        {item.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </nav>

            <div className="border-t border-slate-200 p-4">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-sm font-bold text-slate-700">
                        A
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                            Administrator
                        </p>
                        <p className="text-xs text-slate-500">Konto administratora</p>
                    </div>
                    <ChevronDown size={16} className="text-slate-400" />
                </div>
            </div>
        </aside>
    );
}

function StatCard({ title, value, description, icon: Icon }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">{title}</p>
                <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                    <Icon size={19} />
                </div>
            </div>
            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
                {value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
    );
}

function Dashboard() {
    return (
        <div className="min-h-screen bg-slate-50">
            <Sidebar />

            <div className="min-h-screen pl-64">
                <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-8 backdrop-blur">
                    <div>
                        <p className="text-xs text-slate-400">Gilza / Pulpit</p>
                        <h1 className="text-lg font-semibold text-slate-950">
                            Pulpit
                        </h1>
                    </div>

                    <div className="flex items-center gap-3">
                        <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                            <Search size={19} />
                        </button>
                        <button className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                            <Bell size={19} />
                            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-red-500" />
                        </button>
                        <div className="ml-2 h-8 w-px bg-slate-200" />
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                            Administrator
                            <ChevronDown size={15} />
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-[1600px] space-y-7 p-8">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                                Witaj w Gilzie!
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Centrum zarządzania zawodami strzeleckimi.
                            </p>
                        </div>

                        <button className="flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800">
                            <Plus size={17} />
                            Nowe zawody
                        </button>
                    </div>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                        Aktywne zawody
                                    </p>
                                </div>
                                <h3 className="mt-2 text-lg font-semibold text-slate-950">
                                    Brak aktywnych zawodów
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Utwórz zawody, aby rozpocząć obsługę zapisów i wyników.
                                </p>
                            </div>
                            <button className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50">
                                Utwórz zawody
                                <ArrowUpRight size={16} />
                            </button>
                        </div>
                        <div className="grid gap-4 bg-slate-50/70 p-6 sm:grid-cols-3">
                            <div>
                                <p className="text-xs text-slate-400">Status</p>
                                <p className="mt-1 text-sm font-semibold text-slate-700">
                                    Brak wydarzenia
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-slate-400">Data</p>
                                <p className="mt-1 text-sm font-semibold text-slate-700">
                                    —
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-slate-400">Lokalizacja</p>
                                <p className="mt-1 text-sm font-semibold text-slate-700">
                                    —
                                </p>
                            </div>
                        </div>
                    </section>

                    <section>
                        <div className="mb-4">
                            <h3 className="text-base font-semibold text-slate-950">
                                Przegląd systemu
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                Najważniejsze informacje w jednym miejscu.
                            </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatCard
                                title="Zawodnicy"
                                value="—"
                                description="W bazie zawodników"
                                icon={Users}
                            />
                            <StatCard
                                title="Kluby"
                                value="—"
                                description="Zarejestrowane kluby"
                                icon={Building2}
                            />
                            <StatCard
                                title="Zawody"
                                value="—"
                                description="Łącznie utworzone wydarzenia"
                                icon={Trophy}
                            />
                            <StatCard
                                title="Konkurencje"
                                value="—"
                                description="W słowniku konkurencji"
                                icon={Target}
                            />
                        </div>
                    </section>

                    <section className="grid gap-4 lg:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h3 className="font-semibold text-slate-950">
                                Szybki dostęp
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                Najczęściej używane moduły systemu.
                            </p>
                            <div className="mt-5 grid grid-cols-2 gap-3">
                                {[
                                    ["Zawodnicy", Users],
                                    ["Zawody", Trophy],
                                    ["Wyniki", Activity],
                                    ["Płatności", CreditCard],
                                ].map(([label, Icon]) => (
                                    <button
                                        key={label}
                                        className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-left text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                                    >
                                        <Icon size={18} className="text-slate-500" />
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h3 className="font-semibold text-slate-950">
                                Ostatnia aktywność
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                Historia operacji w systemie.
                            </p>
                            <div className="mt-6 flex min-h-24 flex-col items-center justify-center text-center">
                                <Activity size={25} className="text-slate-300" />
                                <p className="mt-2 text-sm font-medium text-slate-500">
                                    Brak zarejestrowanej aktywności
                                </p>
                            </div>
                        </div>
                    </section>

                    <footer className="border-t border-slate-200 pt-5 text-xs text-slate-400">
                        Gilza · System obsługi zawodów strzeleckich
                    </footer>
                </main>
            </div>
        </div>
    );
}

export default function App() {
    return (
        <TooltipProvider>
            <Dashboard />
        </TooltipProvider>
    );
}
createRoot(document.getElementById("app")).render(<App />);