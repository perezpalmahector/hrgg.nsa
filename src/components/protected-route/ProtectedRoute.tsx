import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { supabase } from "@/services/supabaseClient";

export function ProtectedRoute() {
    const [loading, setLoading] = useState(true);
    const [authenticated, setAuthenticated] = useState(false);

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => {
            setAuthenticated(!!data.session);
            setLoading(false);
        });

        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
            setAuthenticated(!!session);
        });

        return () => listener.subscription.unsubscribe();
    }, []);

    if (loading) return <div className="p-6 text-center text-gray-500">Verificando acceso...</div>;
    return authenticated ? <Outlet /> : <Navigate to="/admin-intenciones" replace />;
}
