import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { BookOpen, Music, ListMusic, Clock, Users, LogOut, ShieldCheck } from "lucide-react";
import { supabase } from "@/services/supabaseClient";
import { JsonMigrationTool } from "./songbook/JsonMigrationTool";

type UserRole = "super_admin" | "sacristia" | "coro" | null;

export function AdminDashboard() {
    const [session, setSession] = useState<Session | null>(null);
    const [role, setRole] = useState<UserRole>(null);
    const [loadingRole, setLoadingRole] = useState(true);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [authError, setAuthError] = useState("");
    const [authLoading, setAuthLoading] = useState(false);

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => {
            setSession(data.session);
            if (data.session) fetchRole(data.session.user.id);
            else setLoadingRole(false);
        });

        const { data: listener } = supabase.auth.onAuthStateChange((_e, sess) => {
            setSession(sess);
            if (sess) fetchRole(sess.user.id);
            else {
                setRole(null);
                setLoadingRole(false);
            }
        });

        return () => listener.subscription.unsubscribe();
    }, []);

    async function fetchRole(userId: string) {
        setLoadingRole(true);
        const { data } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", userId)
            .single();
        setRole((data?.role as UserRole) ?? null);
        setLoadingRole(false);
    }

    async function handleLogin(e: React.FormEvent) {
        e.preventDefault();
        setAuthError("");
        setAuthLoading(true);
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        setAuthLoading(false);
        if (error) setAuthError("Correo o contraseña incorrectos.");
    }

    if (!session) {
        return (
            <main className="flex min-h-[75vh] items-center justify-center bg-slate-50 px-4 py-12 pt-24">
                <form
                    onSubmit={handleLogin}
                    className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                        Administración Parroquial
                    </p>
                    <h1 className="mt-1 text-xl font-bold text-slate-900">
                        Iniciar Sesión
                    </h1>
                    <p className="mt-1 mb-5 text-sm text-slate-500">
                        Ingresa con tu cuenta autorizada para administrar la parroquia.
                    </p>

                    {authError && (
                        <p className="mb-3 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                            {authError}
                        </p>
                    )}

                    <div className="space-y-3">
                        <input
                            type="email"
                            required
                            placeholder="Correo electrónico"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                        <input
                            type="password"
                            required
                            placeholder="Contraseña"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#00a8c6] focus:bg-white focus:outline-none"
                        />
                        <button
                            type="submit"
                            disabled={authLoading}
                            className="w-full rounded-xl bg-[#00a8c6] py-2.5 text-sm font-semibold text-white transition hover:bg-[#008da5] disabled:opacity-50"
                        >
                            {authLoading ? "Verificando..." : "Entrar"}
                        </button>
                    </div>
                </form>
            </main>
        );
    }

    const canManageIntenciones = role === "super_admin" || role === "sacristia";
    const canManageChoir = role === "super_admin" || role === "coro";

    return (
        <main className="min-h-[75vh] bg-slate-50 py-8 pt-24">
            <div className="mx-auto max-w-4xl px-4 sm:px-6">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-5">
                    <div>
                        <div className="flex items-center gap-2">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#00a8c6]">
                                Panel Central
                            </p>
                            {role && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                                    <ShieldCheck size={12} /> {role.replace("_", " ")}
                                </span>
                            )}
                        </div>
                        <h1 className="mt-1 text-2xl font-bold text-slate-900">
                            Administración Parroquial
                        </h1>
                        <p className="text-xs text-slate-500">{session.user.email}</p>
                    </div>

                    <button
                        type="button"
                        onClick={() => supabase.auth.signOut()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                    >
                        <LogOut size={15} /> Cerrar sesión
                    </button>
                </div>

                {loadingRole ? (
                    <p className="py-12 text-center text-sm text-slate-400">Cargando permisos...</p>
                ) : !canManageIntenciones && !canManageChoir ? (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
                        Tu cuenta aún no tiene un rol asignado en <strong>user_roles</strong>. Solicita acceso al administrador.
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {canManageIntenciones && (
                            <Link
                                to="/admin-intentions"
                                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#00a8c6]"
                            >
                                <div className="mb-3 inline-flex rounded-xl bg-[#00a8c6]/15 p-3 text-[#008da5]">
                                    <BookOpen size={24} />
                                </div>
                                <h2 className="text-lg font-bold text-slate-900 group-hover:text-[#008da5]">
                                    Intenciones de Misa
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Recibir folios en puerta, confirmar intenciones, modo prueba y vista de lectura para el sacerdote.
                                </p>
                            </Link>
                        )}

                        {canManageChoir && (
                            <>
                                <Link
                                    to="/songs"
                                    className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#00a8c6]"
                                >
                                    <div className="mb-3 inline-flex rounded-xl bg-emerald-500/15 p-3 text-emerald-700">
                                        <Music size={24} />
                                    </div>
                                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700">
                                        Cancionero Parroquial
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Agregar nuevos cantos, importar letra con acordes/melodía, editar tonos, tablaturas y arreglos de voces.
                                    </p>
                                </Link>

                                <Link
                                    to="/admin-schemas"
                                    className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#00a8c6]"
                                >
                                    <div className="mb-3 inline-flex rounded-xl bg-amber-500/15 p-3 text-amber-700">
                                        <ListMusic size={24} />
                                    </div>
                                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-amber-700">
                                        Esquemas de Misa
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Ver esquemas por tiempo litúrgico, editar cantos por momento o crear uno nuevo.
                                    </p>
                                </Link>

                                <Link
                                    to="/admin-schedules"
                                    className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#00a8c6]"
                                >
                                    <div className="mb-3 inline-flex rounded-xl bg-purple-500/15 p-3 text-purple-700">
                                        <Clock size={24} />
                                    </div>
                                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-purple-700">
                                        Horarios y Coros
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Asignar qué coro y qué esquema de cantos toca en cada horario de misa o fecha especial.
                                    </p>
                                </Link>

                                <Link
                                    to="/admin-groups"
                                    className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-[#00a8c6]"
                                >
                                    <div className="mb-3 inline-flex rounded-xl bg-indigo-500/15 p-3 text-indigo-700">
                                        <Users size={24} />
                                    </div>
                                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700">
                                        Grupos Pastorales y Coros
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Administrar jerarquía de grupos pastorales, subgrupos, coros, coordinadores y playlists.
                                    </p>
                                </Link>
                            </>
                        )}
                    </div>
                )}

                {role === "super_admin" && <JsonMigrationTool />}
            </div>
        </main>
    );
}

export default AdminDashboard;
