import { createClient } from "@/lib/supabase/server";

export async function getCurrentUser() {
    const supabase = await createClient();

    const {
        data: { user },
        error,
    } = await supabase.auth.getUser();

    if (error || !user) {
        return null;
    }

    return user;
}

export async function isAdmin() {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("is_admin");
    return !error && data === true;
}

export async function getAdminRole() {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("my_admin_role");
    return error ? null : data ?? null; // "super" | "support" | null
}

export async function getMyStatus() {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_my_status");
    const row = !error ? data?.[0] : null;
    return { suspended: Boolean(row?.suspended), reason: row?.reason ?? null };
}