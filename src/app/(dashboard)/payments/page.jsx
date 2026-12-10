"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import ErrorState from "@/components/ErrorState";
import Field from "@/components/Field";
import Spinner from "@/components/Spinner";
import ViewButton from "@/components/ViewButton";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { effectiveStatus, shortId, statusClass } from "@/lib/format";
import { triggerWebhooks } from "@/lib/webhooks/trigger";

const FILTERS = ["all", "pending", "paid", "expired", "canceled", "refunded"];
const EXPIRY_OPTIONS = [
    { value: "1", label: "1 hour" },
    { value: "24", label: "24 hours" },
    { value: "168", label: "7 days" },
    { value: "720", label: "30 days" },
    { value: "0", label: "Never" },
];
const initialForm = { amount: "", description: "", success_url: "", cancel_url: "", webhook_url: "", expires: "24" };

function isValidUrl(value, httpsOnly = false) {
    try {
        const url = new URL(value);
        return httpsOnly ? url.protocol === "https:" : url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

export default function Payments() {
    const supabase = useMemo(() => createClient(), []);

    const [form, setForm] = useState(initialForm);
    const [errors, setErrors] = useState({});
    const [payments, setPayments] = useState([]);
    const [filter, setFilter] = useState("all");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [creating, setCreating] = useState(false);

    const [toCancel, setToCancel] = useState(null);
    const [canceling, setCanceling] = useState(false);
    const [toRefund, setToRefund] = useState(null);
    const [refunding, setRefunding] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase
                .from("payments")
                .select("id, amount, description, status, expires_at, created_at")
                .order("created_at", { ascending: false })
                .limit(50);
            if (error) throw error;
            setPayments(data);
            setLoadError("");
        } catch (error) {
            setLoadError(friendlyError(error, "Couldn't load your payments."));
        } finally {
            setLoading(false);
        }
    }, [supabase]);

    useEffect(() => {
        load();
    }, [load]);

    const visible = filter === "all" ? payments : payments.filter((p) => effectiveStatus(p) === filter);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: "" }));
    }

    function validate() {
        const next = {};
        const amount = Number(form.amount);
        if (!Number.isInteger(amount) || amount < 1) next.amount = "Enter a whole amount of at least 1.";
        ["success_url", "cancel_url"].forEach((field) => {
            const value = form[field].trim();
            if (value && !isValidUrl(value)) next[field] = "Enter a valid http(s) URL.";
        });
        const webhook = form.webhook_url.trim();
        if (webhook && !isValidUrl(webhook, true)) next.webhook_url = "Webhook URLs must start with https://";
        return next;
    }

    async function handleSubmit(event) {
        event.preventDefault();
        const found = validate();
        if (Object.keys(found).length > 0) {
            setErrors(found);
            return;
        }

        setCreating(true);
        try {
            const { error } = await supabase.rpc("create_payment", {
                p_amount: Number(form.amount),
                p_description: form.description.trim() || null,
                p_success_url: form.success_url.trim() || null,
                p_cancel_url: form.cancel_url.trim() || null,
                p_webhook_url: form.webhook_url.trim() || null,
                p_expires_in_hours: Number(form.expires),
            });
            if (error) throw error;
            toast.success("Payment link created. Open it from Recent payments.");
            setForm(initialForm);
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setCreating(false);
        }
    }

    async function confirmCancel() {
        setCanceling(true);
        try {
            const { error } = await supabase.rpc("cancel_payment", { p_id: toCancel.id });
            if (error) toast.error(friendlyError(error));
            else {
                toast.success("Payment canceled.");
                triggerWebhooks(toCancel.id);
            }
            setToCancel(null);
            await load();
        } finally {
            setCanceling(false);
        }
    }

    async function confirmRefund() {
        setRefunding(true);
        try {
            const { error } = await supabase.rpc("refund_payment", { p_id: toRefund.id });
            if (error) toast.error(friendlyError(error));
            else {
                toast.success("Payment refunded.");
                triggerWebhooks(toRefund.id);
            }
            setToRefund(null);
            await load();
        } finally {
            setRefunding(false);
        }
    }

    const error = (name) =>
        errors[name] && <p role="alert" className="text-xs text-destructive">{errors[name]}</p>;

    return (
        <main className="mx-auto grid w-full max-w-[1440px] gap-6 px-6 py-10 lg:grid-cols-3 lg:px-8">
            <form onSubmit={handleSubmit} noValidate className="space-y-4 self-start rounded-xl border bg-card p-6">
                <h1 className="text-lg font-semibold">New payment</h1>

                <div>
                    <Field label="Amount (TestCoin)" id="amount" type="number" min="1" step="1"
                        placeholder="250" value={form.amount} onChange={handleChange} className="font-mono" />
                    {error("amount")}
                </div>
                <Field label="Description" id="description" type="text" maxLength={500}
                    placeholder="Pro plan — 1 month" value={form.description} onChange={handleChange} />

                <div className="space-y-1.5">
                    <label htmlFor="expires" className="text-sm font-medium">Link expires after</label>
                    <select
                        id="expires"
                        name="expires"
                        value={form.expires}
                        onChange={handleChange}
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                        {EXPIRY_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <Field label="Success URL (optional)" id="success_url" type="url" maxLength={2000}
                        placeholder="https://myapp.dev/thanks" value={form.success_url} onChange={handleChange} />
                    {error("success_url")}
                </div>
                <div>
                    <Field label="Cancel URL (optional)" id="cancel_url" type="url" maxLength={2000}
                        placeholder="https://myapp.dev/cart" value={form.cancel_url} onChange={handleChange} />
                    {error("cancel_url")}
                </div>
                <div>
                    <Field label="Webhook URL (optional)" id="webhook_url" type="url" maxLength={2000}
                        placeholder="https://myapp.dev/api/testpay" value={form.webhook_url} onChange={handleChange} />
                    {error("webhook_url")}
                </div>

                <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {creating && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                    {creating ? "Creating..." : "Create payment link"}
                </button>
            </form>

            <section className="rounded-xl border bg-card lg:col-span-2">
                <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center">
                    <h2 className="font-semibold sm:mr-auto">Recent payments</h2>
                    <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {FILTERS.map((name) => (
                            <button
                                key={name}
                                type="button"
                                onClick={() => setFilter(name)}
                                className={`inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-md px-3 text-xs font-medium transition-colors ${filter === name
                                    ? "bg-secondary text-secondary-foreground"
                                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                                    }`}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                </div>

                <ul className="divide-y">
                    {loading ? (
                        <li className="grid place-items-center p-12"><Spinner /></li>
                    ) : loadError ? (
                        <li>
                            <ErrorState
                                className="py-10"
                                title="Couldn't load payments"
                                message={loadError}
                                onRetry={() => {
                                    setLoading(true);
                                    load();
                                }}
                            />
                        </li>
                    ) : visible.length === 0 ? (
                        <li className="p-8 text-center text-sm text-muted-foreground">No payments here.</li>
                    ) : (
                        visible.map((p) => {
                            const shown = effectiveStatus(p);
                            return (
                                <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                                        <span className={`mt-0.5 shrink-0 rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider sm:mt-0 ${statusClass(shown)}`}>
                                            {shown}
                                        </span>

                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">{p.description || "Untitled payment"}</p>
                                            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                                                <span>{shortId(p.id)}</span>
                                                <span className="block sm:inline">
                                                    <span className="hidden sm:inline"> · </span>
                                                    {new Date(p.created_at).toLocaleString()}
                                                </span>
                                                {shown === "pending" && p.expires_at && (
                                                    <span className="block sm:inline">
                                                        <span className="hidden sm:inline"> · </span>
                                                        expires {new Date(p.expires_at).toLocaleString()}
                                                    </span>
                                                )}
                                            </p>
                                        </div>

                                        <p className="shrink-0 whitespace-nowrap font-mono text-sm font-semibold tabular-nums">
                                            {p.amount.toLocaleString()} <span className="text-xs text-muted-foreground">TC</span>
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                                        {shown === "pending" && (
                                            <button type="button" onClick={() => setToCancel(p)}
                                                className="cursor-pointer py-1 text-xs text-muted-foreground transition-colors hover:text-destructive">
                                                Cancel
                                            </button>
                                        )}
                                        {(shown === "paid" || shown === "refunded") && <ViewButton id={p.id} />}
                                        {shown === "paid" && (
                                            <button type="button" onClick={() => setToRefund(p)}
                                                className="cursor-pointer py-1 text-xs text-muted-foreground transition-colors hover:text-destructive">
                                                Refund
                                            </button>
                                        )}
                                        <Link href={`/pay/${p.id}`} className="py-1 text-xs font-medium text-primary hover:underline">
                                            Open
                                        </Link>
                                    </div>
                                </li>
                            );
                        })
                    )}
                </ul>
            </section>

            <ConfirmDialog
                open={Boolean(toCancel)}
                title="Cancel this payment?"
                description={
                    toCancel
                        ? `"${toCancel.description || "Untitled payment"}" (${toCancel.amount.toLocaleString()} TC) will no longer be payable. This can't be undone.`
                        : ""
                }
                confirmLabel="Yes, cancel payment"
                cancelLabel="Keep payment"
                destructive
                loading={canceling}
                onConfirm={confirmCancel}
                onCancel={() => setToCancel(null)}
            />

            <ConfirmDialog
                open={Boolean(toRefund)}
                title="Refund this payment?"
                description={
                    toRefund
                        ? `${toRefund.amount.toLocaleString()} TC goes back to the payer and comes out of your balance. Any fee you paid isn't returned. This can't be undone.`
                        : ""
                }
                confirmLabel="Yes, refund payer"
                cancelLabel="Keep payment"
                destructive
                loading={refunding}
                onConfirm={confirmRefund}
                onCancel={() => setToRefund(null)}
            />
        </main>
    );
}