"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ErrorState from "@/components/ErrorState";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { shortId } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LABELS = {
    "user.view": "Viewed a user",
    "dispute.investigating": "Marked a dispute as investigating",
    "dispute.resolved": "Resolved a dispute",
    "dispute.rejected": "Rejected a dispute",
    "faucet.approve": "Approved a faucet request",
    "faucet.reject": "Rejected a faucet request",
    "faucet.defaults": "Changed the faucet defaults",
    "report.transactions": "Exported transactions",
    "report.payments": "Exported payment requests",
    "report.disputes": "Exported disputes",
    "user.suspend": "Suspended a user",
    "user.reinstate": "Reinstated a user",
    "refund.admin": "Refunded a payment",
    "dispute.refunded": "Resolved a dispute with a refund",
    "settings.limits": "Changed limits and fees",
    "admin.add": "Added an admin",
    "admin.role": "Changed an admin's role",
    "admin.remove": "Removed an admin",
};

const FILTERS = [
    { value: "", label: "All" },
    { value: "user.", label: "Users" },
    { value: "dispute.", label: "Disputes" },
    { value: "faucet.", label: "Faucet" },
    { value: "report.", label: "Exports" },
];

export default function AuditPage() {
    const supabase = useMemo(() => createClient(), []);
    const [filter, setFilter] = useState("");
    const [state, setState] = useState({ view: "loading" });

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase.rpc("admin_list_audit");
            if (error) throw error;
            setState({ view: "ready", rows: data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load the audit log.") });
        }
    }, [supabase]);

    useEffect(() => {
        load();
    }, [load]);

    const rows = state.view === "ready" ? state.rows.filter((r) => r.action.startsWith(filter)) : [];

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
                <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-primary">TestPay / Administration</p>
                    <h1 className="mt-2 text-3xl font-semibold">Audit log</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Everything an admin does with user data or settings. Showing the latest 200.
                    </p>
                </div>
                <div className="flex gap-1">
                    {FILTERS.map((f) => (
                        <button
                            key={f.label}
                            type="button"
                            onClick={() => setFilter(f.value)}
                            className={`h-8 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors ${filter === f.value
                                ? "bg-secondary text-secondary-foreground"
                                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                                }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </header>

            {state.view === "loading" ? (
                <div className="grid place-items-center py-20"><Spinner className="size-8" /></div>
            ) : state.view === "error" ? (
                <ErrorState
                    className="py-16"
                    title="Couldn't load the audit log"
                    message={state.message}
                    onRetry={() => {
                        setState({ view: "loading" });
                        load();
                    }}
                />
            ) : rows.length === 0 ? (
                <p className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">
                    Nothing logged here yet.
                </p>
            ) : (
                <ul className="divide-y rounded-xl border bg-card">
                    {rows.map((row) => (
                        <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                            <div className="min-w-0">
                                <p className="font-medium">{LABELS[row.action] ?? row.action}</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    by {row.admin_name || "Unknown admin"} · {new Date(row.created_at).toLocaleString()}
                                </p>
                            </div>

                            {row.target &&
                                (row.action === "user.view" && UUID.test(row.target) ? (
                                    <Link href={`/admin/users/${row.target}`} className="font-mono text-xs text-primary hover:underline">
                                        {shortId(row.target)}
                                    </Link>
                                ) : (
                                    <span className="font-mono text-xs text-muted-foreground">
                                        {UUID.test(row.target) ? shortId(row.target) : row.target}
                                    </span>
                                ))}
                        </li>
                    ))}
                </ul>
            )}
        </main>
    );
}