import React, { useEffect, useState } from "react";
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
    LogOut,
    LockKeyhole,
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

function Sidebar({ user }) {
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
                        <p className="text-xs text-slate-500">{user?.role === "admin" ? "Administrator" : "Operator"}</p>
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

function Dashboard({ user, onLogout }) {
    return (
        <div className="min-h-screen bg-slate-50">
            <Sidebar user={user} />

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

function LoginScreen({ onLogin, error, loading }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    function submit(event) {
        event.preventDefault();
        onLogin(email, password);
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-8 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-950 text-white">
                        <Target size={29} />
                    </div>
                    <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-950">GILZA</h1>
                    <p className="mt-1 text-sm text-slate-500">System obsługi zawodów strzeleckich</p>
                </div>

                <form onSubmit={submit} className="space-y-5">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">Adres e-mail</label>
                        <input
                            type="email"
                            required
                            autoComplete="username"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200"
                            placeholder="adres@email.pl"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">Hasło</label>
                        <input
                            type="password"
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-slate-950 focus:ring-2 focus:ring-slate-200"
                            placeholder="Wpisz hasło"
                        />
                    </div>

                    {error && (
                        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? "Logowanie..." : "Zaloguj się"}
                    </button>
                </form>

                <p className="mt-8 text-center text-xs text-slate-400">
                    Gilza · System obsługi zawodów strzeleckich
                </p>
            </div>
        </div>
    );
}

function PasswordChangeScreen({ user, token, onChanged, onLogout }) {
    const [currentPassword, setCurrentPassword] = useState("");
    const [password, setPassword] = useState("");
    const [confirmation, setConfirmation] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function submit(event) {
        event.preventDefault();
        setError("");

        if (password.length < 10) {
            setError("Nowe hasło musi mieć minimum 10 znaków.");
            return;
        }

        if (password !== confirmation) {
            setError("Hasła nie są identyczne.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/change-password", {
                method: "PUT",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({
                    current_password: currentPassword,
                    password,
                    password_confirmation: confirmation,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.errors?.current_password?.[0] || data.errors?.password?.[0] || data.message || "Nie udało się zmienić hasła.");
            }

            onChanged();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <LockKeyhole size={24} />
                </div>
                <h1 className="text-xl font-bold text-slate-950">Zmień hasło</h1>
                <p className="mt-2 text-sm text-slate-500">
                    Witaj, {user.name}. Administrator wymaga zmiany hasła przed rozpoczęciem pracy.
                </p>

                <form onSubmit={submit} className="mt-6 space-y-4">
                    <input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Aktualne hasło"
                        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-950"
                    />
                    <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nowe hasło (min. 10 znaków)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-950"
                    />
                    <input
                        type="password"
                        required
                        autoComplete="new-password"
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        placeholder="Powtórz nowe hasło"
                        className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-slate-950"
                    />

                    {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

                    <button disabled={loading} className="w-full rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                        {loading ? "Zapisywanie..." : "Zapisz nowe hasło"}
                    </button>
                </form>

                <button onClick={onLogout} className="mt-4 w-full text-sm text-slate-500 hover:text-slate-900">
                    Wyloguj się
                </button>
            </div>
        </div>
    );
}

export default function App() {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => sessionStorage.getItem("gilza_token"));
    const [checking, setChecking] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function restoreSession() {
            if (!token) {
                setChecking(false);
                return;
            }

            try {
                const response = await fetch("/api/me", {
                    headers: {
                        "Accept": "application/json",
                        "Authorization": `Bearer ${token}`,
                    },
                });

                if (!response.ok) {
                    throw new Error("Sesja wygasła.");
                }

                const data = await response.json();

                if (!cancelled) {
                    setUser(data.user);
                }
            } catch {
                sessionStorage.removeItem("gilza_token");
                if (!cancelled) {
                    setToken(null);
                    setUser(null);
                }
            } finally {
                if (!cancelled) setChecking(false);
            }
        }

        restoreSession();

        return () => {
            cancelled = true;
        };
    }, []);

    async function handleLogin(email, password) {
        setError("");
        setLoading(true);

        try {
            const response = await fetch("/api/login", {
                method: "POST",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.errors?.email?.[0] || data.message || "Nie udało się zalogować.");
            }

            sessionStorage.setItem("gilza_token", data.token);
            setToken(data.token);
            setUser(data.user);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleLogout() {
        const activeToken = token;

        sessionStorage.removeItem("gilza_token");
        setToken(null);
        setUser(null);
        setError("");

        if (activeToken) {
            try {
                await fetch("/api/logout", {
                    method: "POST",
                    headers: {
                        "Accept": "application/json",
                        "Authorization": `Bearer ${activeToken}`,
                    },
                });
            } catch {
                // Lokalna sesja została już zakończona.
            }
        }
    }

    if (checking) {
        return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">Sprawdzanie sesji...</div>;
    }

    if (!user || !token) {
        return <LoginScreen onLogin={handleLogin} error={error} loading={loading} />;
    }

    if (user.must_change_password) {
        return (
            <PasswordChangeScreen
                user={user}
                token={token}
                onLogout={handleLogout}
                onChanged={() => setUser({ ...user, must_change_password: false })}
            />
        );
    }

    return <Dashboard user={user} onLogout={handleLogout} />;
}

createRoot(document.getElementById("app")).render(
    <TooltipProvider>
        <App />
    </TooltipProvider>
);