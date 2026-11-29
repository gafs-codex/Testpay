"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { statusClass } from "@/lib/format";
import { triggerWebhooks } from "@/lib/webhooks/trigger";

const smallBtn =
    "inline-flex h-8 cursor-pointer items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50";

export default function WebhookPanel() {
    const supabase = useMemo(() => createClient(), []);
    const [secret, setSecret] = useState(null);
    const [revealed, setRevealed] = useState(false);
    const [deliveries, setDeliveries] = useState(null);
    const [failed, setFailed] = useState(false);
    const [confirmRotate, setConfirmRotate] = useState(false);
    const [rotating, setRotating] = useState(false);
    const [retryingId, setRetryingId] = useState(null);

    const load = useCallback(async () => {
        try {
            const [secretRes, logRes] = await Promise.all([
                supabase.rpc("get_webhook_secret"),
                supabase
                    .from("webhook_deliveries")
                    .select("id, payment_id, event, status, attempts, last_status_code, last_error, created_at")
                    .order("created_at", { ascending: false })
                    .limit(20),
            ]);
            if (secretRes.error) throw secretRes.error;
            if (logRes.error) throw logRes.error;
            setSecret(secretRes.data);
            setDeliveries(logRes.data);
            setFailed(false);
        } catch (error) {
            setFailed(true);
            toast.error(friendlyError(error, "Couldn't load webhook settings."));
        }
    }, [supabase]);

    useEffect(() => {
        load();
    }, [load]);

    async function copySecret() {
        try {
            await navigator.clipboard.writeText(secret);
            toast.success("Signing secret copied.");
        } catch {
            toast.error("Couldn't copy. Reveal the secret and copy it manually.");
        }
    }

    async function rotate() {
        setRotating(true);
        try {
            const { data, error } = await supabase.rpc("rotate_webhook_secret");
            if (error) throw error;
            setSecret(data);
            setRevealed(true);
            toast.success("New signing secret created. Update your server.");
            setConfirmRotate(false);
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setRotating(false);
        }
    }

    async function resend(delivery) {
        setRetryingId(delivery.id);
        try {
            const { data, error } = await supabase.rpc("retry_webhook_delivery", { p_id: delivery.id });
            if (error) throw error;
            triggerWebhooks(data);
            toast.success("Resending...");
            setTimeout(load, 2500);
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setRetryingId(null);
        }
    }

    return (
        <section className="rounded-xl border bg-card p-6">
            <h2 className="font-semibold">Webhook signing secret</h2>
            <p className="mt-1 text-sm text-muted-foreground">
                Every webhook is signed with this secret. Verify the TestPay-Signature header before trusting it.
            </p>

            <div className="mt-3 flex gap-2">
                <code className="flex-1 truncate rounded bg-background px-3 py-2 font-mono text-xs">
                    {secret === null ? "Loading..." : revealed ? secret : "whsec_••••••••••••••••••••"}
                </code>
                <button type="button" className={smallBtn} disabled={!secret} onClick={() => setRevealed((v) => !v)}>
                    {revealed ? "Hide" : "Reveal"}
                </button>
                <button type="button" className={smallBtn} disabled={!secret} onClick={copySecret}>Copy</button>
                <button type="button" className={smallBtn} disabled={!secret} onClick={() => setConfirmRotate(true)}>Rotate</button>
            </div>

            <div className="mt-6 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Recent deliveries</h3>
                <button type="button" className={smallBtn} onClick={load}>Refresh</button>
            </div>

            <ul className="mt-3 divide-y rounded-lg border">
                {deliveries === null && !failed ? (
                    <li className="grid place-items-center p-6"><Spinner /></li>
                ) : failed ? (
                    <li className="p-4 text-sm">
                        <button type="button" onClick={load} className="cursor-pointer text-destructive underline">
                            Couldn't load deliveries. Retry
                        </button>
                    </li>
                ) : deliveries.length === 0 ? (
                    <li className="p-4 text-sm text-muted-foreground">
                        No deliveries yet. Add a webhook URL when you create a payment.
                    </li>
                ) : (
                    deliveries.map((d) => (
                        <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                            <div className="min-w-0">
                                <p className="font-mono text-xs">{d.event}</p>
                                <p className="text-xs text-muted-foreground">
                                    {new Date(d.created_at).toLocaleString()} · {d.attempts} attempt{d.attempts === 1 ? "" : "s"}
                                    {d.last_status_code ? ` · HTTP ${d.last_status_code}` : ""}
                                </p>
                                {d.status !== "delivered" && d.last_error && (
                                    <p className="mt-1 text-xs text-destructive">{d.last_error}</p>
                                )}
                            </div>
                            <div className="flex items-center gap-3">
                                <span className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${statusClass(d.status)}`}>{d.status}</span>
                                <button type="button" onClick={() => resend(d)} disabled={retryingId === d.id}
                                    className="cursor-pointer text-xs text-primary hover:underline disabled:opacity-50">
                                    Resend
                                </button>
                            </div>
                        </li>
                    ))
                )}
            </ul>

            <ConfirmDialog
                open={confirmRotate}
                title="Rotate the signing secret?"
                description="Your current secret stops working immediately. Update your server with the new one or its webhook checks will fail."
                confirmLabel="Rotate secret"
                destructive
                loading={rotating}
                onConfirm={rotate}
                onCancel={() => setConfirmRotate(false)}
            />
        </section>
    );
}