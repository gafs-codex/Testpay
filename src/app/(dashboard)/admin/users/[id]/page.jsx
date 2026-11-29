"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import ErrorState from "@/components/ErrorState";
import { PageLoader } from "@/components/Spinner";
import SuspensionPanel from "@/components/SuspensionPanel";
import { useAdminRole } from "@/components/AdminRoleContext";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { amountColor, formatAmount, shortId, statusClass } from "@/lib/format";
import { categoryLabel } from "@/lib/disputes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TABS = ["transactions", "payments", "disputes"];
const when = (value) => (value ? new Date(value).toLocaleString() : "—");

function Stat({ label, value }) {
    return (
        <div className="rounded-xl border bg-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
            <p className="mt-2 font-mono text-xl font-bold tabular-nums">{value}</p>
        </div>
    );
}

export default function AdminUserPage() {
    const { id } = useParams();
    const role = useAdminRole(); // keep all hooks above the early returns below
    const supabase = useMemo(() => createClient(), []);
    const [state, setState] = useState({ view: "loading" });
    const [tab, setTab] = useState("transactions");

    const load = useCallback(async () => {
        if (!UUID.test(id)) {
            setState({ view: "error", message: "That user ID isn't valid." });
            return;
        }
        try {
            const { data, error } = await supabase.rpc("admin_user_detail", { p_user_id: id });
            if (error) throw error;
            setState({ view: "ready", data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load this user.") });
        }
    }, [supabase, id]);

    useEffect(() => {
        load();
    }, [load]);

    if (state.view === "loading") return <PageLoader label="Loading user..." />;
    if (state.view === "error") {
        return (
            <ErrorState
                title="Couldn't load this user"
                message={state.message}
                onRetry={() => {
                    setState({ view: "loading" });
                    load();
                }}
            />
        );
    }

    const { profile, transactions, payments, disputes } = state.data;
    const openDisputes = disputes.filter((d) => d.status === "open" || d.status === "investigating").length;
    const rows = { transactions, payments, disputes };

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <Link href="/admin/users" className="text-sm text-muted-foreground hover:text-foreground">← All users</Link>

            <header className="border-b border-border pb-6">
                <h1 className="text-3xl font-semibold">{profile.display_name || "Unnamed user"}</h1>
                {profile.email && <p className="mt-1 text-sm text-muted-foreground">{profile.email}</p>}
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{profile.address}</p>
            </header>

            <SuspensionPanel profile={profile} canManage={role === "super"} onChanged={load} />

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Balance" value={`${Number(profile.balance).toLocaleString()} TC`} />
                <Stat label="Faucet limit" value={profile.faucet_limit ? `${Number(profile.faucet_limit).toLocaleString()} TC` : "Default"} />
                <Stat label="Open reports" value={openDisputes} />
                <Stat label="Last sign-in" value={profile.last_sign_in_at ? new Date(profile.last_sign_in_at).toLocaleDateString() : "—"} />
            </section>

            <p className="text-xs text-muted-foreground">
                Joined {when(profile.joined_at)} · last faucet claim {when(profile.last_claim_at)} · showing the latest 50 of each.
                Opening this page is recorded in the audit log.
            </p>

            <section className="rounded-xl border bg-card">
                <div className="flex gap-1 border-b p-3">
                    {TABS.map((name) => (
                        <button
                            key={name}
                            type="button"
                            onClick={() => setTab(name)}
                            className={`h-8 cursor-pointer rounded-md px-3 text-xs font-medium capitalize transition-colors ${tab === name
                                    ? "bg-secondary text-secondary-foreground"
                                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                                }`}
                        >
                            {name} ({rows[name].length})
                        </button>
                    ))}
                </div>

                <ul className="divide-y">
                    {rows[tab].length === 0 ? (
                        <li className="p-8 text-center text-sm text-muted-foreground">Nothing here yet.</li>
                    ) : tab === "transactions" ? (
                        transactions.map((t) => (
                            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                                <div className="min-w-0">
                                    <p className="font-medium capitalize">{t.type}</p>
                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                        {shortId(t.id)} · {t.memo || t.counterparty || "—"} · {when(t.created_at)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <p className={`font-mono font-semibold tabular-nums ${amountColor(t.amount)}`}>{formatAmount(t.amount)} TC</p>
                                    <Link href={`/explorer?id=${t.id}`} className="text-xs text-primary hover:underline">Explorer</Link>
                                </div>
                            </li>
                        ))
                    ) : tab === "payments" ? (
                        payments.map((p) => (
                            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                                <div className="min-w-0">
                                    <p className="font-medium">{p.description || "Untitled payment"}</p>
                                    <p className="font-mono text-xs text-muted-foreground">
                                        {shortId(p.id)} · {p.is_seller ? "as seller" : "as payer"} · {when(p.created_at)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${statusClass(p.status)}`}>{p.status}</span>
                                    <p className="font-mono font-semibold tabular-nums">{Number(p.amount).toLocaleString()} TC</p>
                                    <Link href={`/explorer?id=${p.id}`} className="text-xs text-primary hover:underline">Explorer</Link>
                                </div>
                            </li>
                        ))
                    ) : (
                        disputes.map((d) => (
                            <li key={d.id} className="space-y-1 p-4 text-sm">
                                <div className="flex items-center justify-between gap-3">
                                    <p className="font-medium">{categoryLabel(d.category)}</p>
                                    <span className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${statusClass(d.status)}`}>{d.status}</span>
                                </div>
                                <p className="text-muted-foreground">"{d.description}"</p>
                                <p className="font-mono text-xs text-muted-foreground">{when(d.created_at)}</p>
                            </li>
                        ))
                    )}
                </ul>
            </section>
        </main>
    );
}