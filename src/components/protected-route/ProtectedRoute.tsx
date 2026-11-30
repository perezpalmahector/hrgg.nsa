import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { supabase } from "@/services/supabaseClient";

interface ProtectedRouteProps {
    allowedRoles?: string[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
    const [loading, setLoading] = useState(true);
    const [authorized, setAuthorized] = useState(false);

    useEffect(() => {
        async function checkAccess() {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                setAuthorized(false);
                setLoading(false);
                return;
            }

            if (!allowedRoles || allowedRoles.length === 0) {
                setAuthorized(true);
                setLoading(false);
                return;
            }

            const { data: roleRow } = await supabase
                .from("user_roles")
                .select("role")
                .eq("user_id", session.user.id)
                .single();

            setAuthorized(!!roleRow && allowedRoles.includes(roleRow.role));
            setLoading(false);
        }

        checkAccess();
    }, [allowedRoles]);

    if (loading) {
        return (
            <div className="p-6 pt-28 text-center text-sm text-slate-500">
                Verificando permisos...
            </div>
        );
    }

    return authorized ? <Outlet /> : <Navigate to="/admin" replace />;
}
