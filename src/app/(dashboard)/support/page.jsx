"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ErrorState from "@/components/ErrorState";
import { PageLoader } from "@/components/Spinner";
import ViewButton from "@/components/ViewButton";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { statusClass } from "@/lib/format";
import { categoryLabel } from "@/lib/disputes";

const STEPS = [
    "Open Wallet or Payments and click View on the transaction.",
    "Click \"Something wrong? Report a problem\" and describe it.",
    "The admin reviews it. The status and their reply appear here.",
];

export default function SupportPage() {
    const supabase = useMemo(() => createClient(), []);
    const [disputes, setDisputes] = useState([]);
    const [status, setStatus] = useState("loading");
    const [loadError, setLoadError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase
                .from("disputes")
                .select("id, reference_id, category, description, status, admin_response, created_at, resolved_at")
                .order("created_at", { ascending: false })
                .limit(50);
            if (error) throw error;
            setDisputes(data);
            setStatus("ready");
        } catch (error) {
            setLoadError(friendlyError(error, "Couldn't load your reports."));
            setStatus("error");
        }
    }, [supabase]);

    useEffect(() => {
        load();
    }, [load]);

    if (status === "loading") return <PageLoader label="Loading your reports..." />;
    if (status === "error") {
        return (
            <ErrorState
                title="Couldn't load your reports"
                message={loadError}
                onRetry={() => {
                    setStatus("loading");
                    load();
                }}
            />
        );
    }

    return (
        <main className="mx-auto w-full max-w-4xl space-y-8 px-6 py-10">
            <header>
                <p className="font-mono text-xs uppercase tracking-widest text-primary">$ testpay support</p>
                <h1 className="mt-2 text-3xl font-semibold">Support</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    Something didn't go as expected? Report it and follow the progress here.
                </p>
            </header>

            <ol className="grid gap-3 sm:grid-cols-3">
                {STEPS.map((step, index) => (
                    <li key={step} className="rounded-xl border bg-card p-4 text-sm">
                        <span className="font-mono text-xs text-primary">0{index + 1}</span>
                        <p className="mt-2 text-muted-foreground">{step}</p>
                    </li>
                ))}
            </ol>

            <section className="rounded-xl border bg-card">
                <h2 className="border-b p-4 font-semibold">Your reports</h2>

                <ul className="divide-y">
                    {disputes.length === 0 ? (
                        <li className="p-8 text-center text-sm text-muted-foreground">You haven't reported anything.</li>
                    ) : (
                        disputes.map((d) => (
                            <li key={d.id} className="space-y-2 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="font-medium">{categoryLabel(d.category)}</p>
                                    <span className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${statusClass(d.status)}`}>
                                        {d.status}
                                    </span>
                                </div>
                                <p className="text-sm text-muted-foreground">"{d.description}"</p>
                                <p className="font-mono text-xs text-muted-foreground">
                                    Sent {new Date(d.created_at).toLocaleString()}
                                </p>

                                {d.admin_response && (
                                    <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
                                        <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Admin reply</p>
                                        <p className="mt-1">{d.admin_response}</p>
                                    </div>
                                )}

                                <ViewButton id={d.reference_id} label="View transaction" />
                            </li>
                        ))
                    )}
                </ul>
            </section>
        </main>
    );
}