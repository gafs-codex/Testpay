"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ErrorState from "@/components/ErrorState";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";

const fmt = (n) => Number(n).toLocaleString();
const when = (value) => (value ? new Date(value).toLocaleDateString() : "—");

export default function AdminUsersPage() {
    const supabase = useMemo(() => createClient(), []);
    const [input, setInput] = useState("");
    const [search, setSearch] = useState("");
    const [state, setState] = useState({ view: "loading" });

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase.rpc("admin_list_users", { p_search: search || null });
            if (error) throw error;
            setState({ view: "ready", rows: data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load users.") });
        }
    }, [supabase, search]);

    useEffect(() => {
        setState({ view: "loading" });
        load();
    }, [load]);

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
                <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-primary">TestPay / Administration</p>
                    <h1 className="mt-2 text-3xl font-semibold">Users</h1>
                </div>

                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        setSearch(input.trim());
                    }}
                    className="flex gap-2"
                >
                    <input
                        type="search"
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                        placeholder="Search name, email or wallet..."
                        className="h-9 w-64 rounded-md border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
                    />
                    <button type="submit" className="h-9 cursor-pointer rounded-md border border-input px-4 text-sm hover:bg-accent">
                        Search
                    </button>
                </form>
            </header>

            {state.view === "loading" ? (
                <div className="grid place-items-center py-20"><Spinner className="size-8" /></div>
            ) : state.view === "error" ? (
                <ErrorState
                    className="py-16"
                    title="Couldn't load users"
                    message={state.message}
                    onRetry={() => {
                        setState({ view: "loading" });
                        load();
                    }}
                />
            ) : state.rows.length === 0 ? (
                <p className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">No users found.</p>
            ) : (
                <div className="overflow-x-auto rounded-xl border bg-card">
                    <table className="w-full min-w-[860px] text-left text-sm">
                        <thead className="border-b font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                            <tr>
                                <th className="p-4 font-normal">User</th>
                                <th className="p-4 font-normal">Wallet</th>
                                <th className="p-4 text-right font-normal">Balance</th>
                                <th className="p-4 font-normal">Joined</th>
                                <th className="p-4 font-normal">Last activity</th>
                                <th className="p-4 text-right font-normal">Transactions</th>
                                <th className="p-4 text-right font-normal">Open reports</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {state.rows.map((u) => (
                                <tr key={u.user_id} className="hover:bg-secondary/40">
                                    <td className="p-4">
                                        <Link href={`/admin/users/${u.user_id}`} className="font-medium text-primary hover:underline">
                                            {u.display_name || "Unnamed user"}
                                        </Link>

                                        {u.suspended_at && (
                                            <span className="ml-2 rounded bg-destructive/10 px-2 py-0.5 font-mono text-[10px] uppercase text-destructive">
                                                suspended
                                            </span>
                                        )}
                                        <p className="text-xs text-muted-foreground">{u.email}</p>
                                    </td>
                                    <td className="p-4 font-mono text-xs">{u.address}</td>
                                    <td className="p-4 text-right font-mono tabular-nums">{fmt(u.balance)} TC</td>
                                    <td className="p-4 text-muted-foreground">{when(u.joined_at)}</td>
                                    <td className="p-4 text-muted-foreground">{when(u.last_activity)}</td>
                                    <td className="p-4 text-right font-mono tabular-nums">{fmt(u.tx_count)}</td>
                                    <td className={`p-4 text-right font-mono tabular-nums ${u.open_disputes > 0 ? "text-destructive" : ""}`}>
                                        {fmt(u.open_disputes)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </main>
    );
}