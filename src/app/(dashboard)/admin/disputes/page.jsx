"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ErrorState from "@/components/ErrorState";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { statusClass } from "@/lib/format";
import { categoryLabel } from "@/lib/disputes";
import RefundControl from "@/components/RefundControl";
import { useAdminRole } from "@/components/AdminRoleContext";


const FILTERS = [
    { value: "active", label: "Active" },
    { value: "resolved", label: "Resolved" },
    { value: "rejected", label: "Rejected" },
    { value: "all", label: "All" },
];
const fmt = (n) => Number(n).toLocaleString();

export default function AdminDisputesPage() {
    const supabase = useMemo(() => createClient(), []);
    const [filter, setFilter] = useState("active");
    const [state, setState] = useState({ view: "loading" }); // loading | ready | error
    const [responses, setResponses] = useState({});
    const [busyId, setBusyId] = useState(null);

    const role = useAdminRole();

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase.rpc("admin_list_disputes", {
                p_status: filter === "all" ? null : filter,
            });
            if (error) throw error;
            setState({ view: "ready", rows: data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load reports.") });
        }
    }, [supabase, filter]);

    useEffect(() => {
        setState({ view: "loading" });
        load();
    }, [load]);

    async function act(dispute, nextStatus) {
        const response = (responses[dispute.id] ?? dispute.admin_response ?? "").trim();
        if (nextStatus !== "investigating" && response.length < 5) {
            toast.error("Write a short response for the user first.");
            return;
        }

        setBusyId(dispute.id);
        try {
            const { error } = await supabase.rpc("resolve_dispute", {
                p_id: dispute.id,
                p_status: nextStatus,
                p_response: response,
            });
            if (error) throw error;
            toast.success(`Marked as ${nextStatus}.`);
            await load();
            window.dispatchEvent(new Event("admin-counts-refresh"));
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setBusyId(null);
        }
    }

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
                <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-primary">TestPay / Administration</p>
                    <h1 className="mt-2 text-3xl font-semibold">Disputes</h1>
                </div>
                <div className="flex gap-1">
                    {FILTERS.map((f) => (
                        <button
                            key={f.value}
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
                    title="Couldn't load reports"
                    message={state.message}
                    onRetry={() => {
                        setState({ view: "loading" });
                        load();
                    }}
                />
            ) : state.rows.length === 0 ? (
                <p className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">
                    No reports here.
                </p>
            ) : (
                <ul className="divide-y rounded-xl border bg-card">
                    {state.rows.map((d) => {
                        const active = d.status === "open" || d.status === "investigating";
                        return (
                            <li key={d.id} className="space-y-3 p-5">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <p className="font-medium">{categoryLabel(d.category)}</p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {d.reporter_name || "Unnamed user"} ·{" "}
                                            <span className="font-mono">{d.reporter_address}</span> ·{" "}
                                            {new Date(d.created_at).toLocaleString()}
                                        </p>
                                    </div>
                                    <span className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${statusClass(d.status)}`}>
                                        {d.status}
                                    </span>
                                </div>

                                <p className="text-sm">"{d.description}"</p>

                                {d.amount != null ? (
                                    <div className="space-y-1 rounded-md border border-border bg-background p-3 font-mono text-xs">
                                        <p>{fmt(d.amount)} TC</p>
                                        <p className="break-all text-muted-foreground">from {d.from_address ?? "—"}</p>
                                        <p className="break-all text-muted-foreground">
                                            to {d.to_address ?? "—"}{d.to_name ? ` (${d.to_name})` : ""}
                                        </p>
                                        <Link href={`/explorer?id=${d.reference_id}`} className="inline-block text-primary hover:underline">
                                            Open in Explorer
                                        </Link>
                                    </div>
                                ) : (
                                    <p className="text-xs text-destructive">The referenced transaction no longer exists.</p>
                                )}

                                {d.category === "not_received" && d.amount != null && (
                                    <p className="text-xs text-muted-foreground">
                                        Transfers are atomic. If the entry above is completed, that wallet was credited. Check it's the
                                        address the recipient expected.
                                    </p>
                                )}

                                {d.payment_id && (
                                    <RefundControl
                                        dispute={d}
                                        canRefund={role === "super"}
                                        onDone={async () => {
                                            await load();
                                            window.dispatchEvent(new Event("admin-counts-refresh"));
                                        }}
                                    />
                                )}

                                {active ? (
                                    <div className="space-y-2">
                                        <textarea
                                            rows={2}
                                            maxLength={1000}
                                            aria-label="Response to the user"
                                            value={responses[d.id] ?? d.admin_response ?? ""}
                                            onChange={(event) => setResponses((prev) => ({ ...prev, [d.id]: event.target.value }))}
                                            placeholder="Response the user will see..."
                                            className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                        />
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => act(d, "resolved")}
                                                disabled={busyId === d.id}
                                                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                {busyId === d.id && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                                                Resolve
                                            </button>
                                            {d.status === "open" && (
                                                <button
                                                    type="button"
                                                    onClick={() => act(d, "investigating")}
                                                    disabled={busyId === d.id}
                                                    className="h-9 cursor-pointer rounded-md border border-input px-4 text-sm hover:bg-accent disabled:opacity-50"
                                                >
                                                    Mark investigating
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => act(d, "rejected")}
                                                disabled={busyId === d.id}
                                                className="h-9 cursor-pointer rounded-md border border-input px-4 text-sm hover:bg-accent hover:text-destructive disabled:opacity-50"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    d.admin_response && (
                                        <p className="rounded-md border border-border p-3 text-sm text-muted-foreground">
                                            Your response: {d.admin_response}
                                        </p>
                                    )
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </main>
    );
}