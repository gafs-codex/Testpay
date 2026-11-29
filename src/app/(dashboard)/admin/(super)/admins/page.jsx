"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import ErrorState from "@/components/ErrorState";
import Field from "@/components/Field";
import Spinner, { PageLoader } from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";

export default function AdminsPage() {
    const supabase = useMemo(() => createClient(), []);
    const [state, setState] = useState({ view: "loading" });
    const [me, setMe] = useState(null);
    const [form, setForm] = useState({ email: "", role: "support" });
    const [adding, setAdding] = useState(false);
    const [toRemove, setToRemove] = useState(null);
    const [removing, setRemoving] = useState(false);

    const load = useCallback(async () => {
        try {
            const [listRes, userRes] = await Promise.all([supabase.rpc("admin_list_admins"), supabase.auth.getUser()]);
            if (listRes.error) throw listRes.error;
            setMe(userRes.data?.user?.id ?? null);
            setState({ view: "ready", rows: listRes.data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load admins.") });
        }
    }, [supabase]);

    useEffect(() => {
        load();
    }, [load]);

    async function handleAdd(event) {
        event.preventDefault();
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
            toast.error("Enter a valid email address.");
            return;
        }
        setAdding(true);
        try {
            const { error } = await supabase.rpc("admin_add_admin", { p_email: form.email.trim(), p_role: form.role });
            if (error) throw error;
            toast.success("Admin added.");
            setForm({ email: "", role: "support" });
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setAdding(false);
        }
    }

    async function changeRole(row, role) {
        try {
            const { error } = await supabase.rpc("admin_set_role", { p_user_id: row.user_id, p_role: role });
            if (error) throw error;
            toast.success("Role updated.");
        } catch (error) {
            toast.error(friendlyError(error));
        }
        await load(); // also puts the dropdown back if the change was refused
    }

    async function confirmRemove() {
        setRemoving(true);
        try {
            const { error } = await supabase.rpc("admin_remove_admin", { p_user_id: toRemove.user_id });
            if (error) throw error;
            toast.success("Admin removed.");
            setToRemove(null);
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setRemoving(false);
        }
    }

    if (state.view === "loading") return <PageLoader label="Loading admins..." />;
    if (state.view === "error") {
        return (
            <ErrorState
                title="Couldn't load admins"
                message={state.message}
                onRetry={() => {
                    setState({ view: "loading" });
                    load();
                }}
            />
        );
    }

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <header className="border-b border-border pb-6">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">TestPay / Administration</p>
                <h1 className="mt-2 text-3xl font-semibold">Admins</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    <strong>Super</strong> can do everything. <strong>Support</strong> can handle disputes and view users
                    without seeing emails. They can't refund, export, or change settings.
                </p>
            </header>

            <form onSubmit={handleAdd} noValidate className="flex max-w-2xl flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
                <div className="min-w-56 flex-1">
                    <Field label="Email of an existing user" id="email" type="email" placeholder="teammate@example.com"
                        value={form.email} onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} />
                </div>
                <select
                    aria-label="Role"
                    value={form.role}
                    onChange={(event) => setForm((prev) => ({ ...prev, role: event.target.value }))}
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                    <option value="support">Support</option>
                    <option value="super">Super</option>
                </select>
                <button
                    type="submit"
                    disabled={adding}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {adding && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                    Add admin
                </button>
            </form>

            <ul className="divide-y rounded-xl border bg-card">
                {state.rows.map((row) => (
                    <li key={row.user_id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                        <div className="min-w-0">
                            <p className="font-medium">
                                {row.display_name || "Unnamed user"}
                                {row.user_id === me && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                            </p>
                            <p className="text-xs text-muted-foreground">{row.email}</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <select
                                aria-label={`Role for ${row.display_name || row.email}`}
                                value={row.role}
                                onChange={(event) => changeRole(row, event.target.value)}
                                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="support">Support</option>
                                <option value="super">Super</option>
                            </select>
                            {row.user_id !== me && (
                                <button type="button" onClick={() => setToRemove(row)}
                                    className="cursor-pointer text-xs text-muted-foreground transition-colors hover:text-destructive">
                                    Remove
                                </button>
                            )}
                        </div>
                    </li>
                ))}
            </ul>

            <ConfirmDialog
                open={Boolean(toRemove)}
                title="Remove this admin?"
                description={toRemove ? `${toRemove.display_name || toRemove.email} will lose all admin access.` : ""}
                confirmLabel="Remove admin"
                destructive
                loading={removing}
                onConfirm={confirmRemove}
                onCancel={() => setToRemove(null)}
            />
        </main>
    );
}