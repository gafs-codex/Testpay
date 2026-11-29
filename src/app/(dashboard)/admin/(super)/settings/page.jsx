"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ErrorState from "@/components/ErrorState";
import Field from "@/components/Field";
import Spinner, { PageLoader } from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";

const fmt = (n) => Number(n).toLocaleString();

export default function SettingsPage() {
    const supabase = useMemo(() => createClient(), []);
    const [state, setState] = useState({ view: "loading" });
    const [form, setForm] = useState({ max: "", daily: "", fee: "" });
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase.rpc("admin_get_limits");
            if (error) throw error;
            const row = data[0];
            setState({ view: "ready", row });
            setForm({ max: String(row.max_transaction), daily: String(row.daily_limit), fee: String(row.fee_bps / 100) });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load settings.") });
        }
    }, [supabase]);

    useEffect(() => {
        load();
    }, [load]);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        const max = Number(form.max);
        const daily = Number(form.daily);
        const fee = Number(form.fee);
        const bps = Math.round(fee * 100);

        if (!Number.isInteger(max) || max < 1 || max > 10000000) {
            toast.error("Per-send limit must be a whole number between 1 and 10,000,000.");
            return;
        }
        if (!Number.isInteger(daily) || daily < max || daily > 100000000) {
            toast.error("Daily limit must be a whole number, at least the per-send limit.");
            return;
        }
        if (Number.isNaN(fee) || fee < 0 || fee > 10) {
            toast.error("Fee must be between 0% and 10%.");
            return;
        }
        if (Math.abs(fee * 100 - bps) > 1e-9) {
            toast.error("Use at most 2 decimal places for the fee.");
            return;
        }

        setSaving(true);
        try {
            const { error } = await supabase.rpc("admin_update_limits", { p_max: max, p_daily: daily, p_fee_bps: bps });
            if (error) throw error;
            toast.success("Limits and fees saved.");
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setSaving(false);
        }
    }

    if (state.view === "loading") return <PageLoader label="Loading settings..." />;
    if (state.view === "error") {
        return (
            <ErrorState
                title="Couldn't load settings"
                message={state.message}
                onRetry={() => {
                    setState({ view: "loading" });
                    load();
                }}
            />
        );
    }

    const { row } = state;
    const cards = [
        { label: "Fees collected", value: `${fmt(row.fees_collected)} TC` },
        { label: "Refunds issued", value: fmt(row.refunds_count) },
        { label: "Refunded volume", value: `${fmt(row.refunds_volume)} TC` },
        { label: "Suspended users", value: fmt(row.suspended_users) },
    ];

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <header className="border-b border-border pb-6">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">TestPay / Administration</p>
                <h1 className="mt-2 text-3xl font-semibold">Limits &amp; fees</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    Limits apply to transfers and payments, not the faucet. Fees are 0% until you set one.
                </p>
            </header>

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {cards.map((card) => (
                    <div key={card.label} className="rounded-xl border bg-card p-4">
                        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{card.label}</p>
                        <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{card.value}</p>
                    </div>
                ))}
            </section>

            <form onSubmit={handleSubmit} noValidate className="max-w-xl space-y-4 rounded-xl border bg-card p-6">
                <Field label="Max per transfer or payment (TC)" id="max" type="number" min="1" step="1"
                    value={form.max} onChange={handleChange} className="font-mono" />
                <Field label="Daily send limit per user (TC, rolling 24 hours)" id="daily" type="number" min="1" step="1"
                    value={form.daily} onChange={handleChange} className="font-mono" />
                <Field label="Fee (%)" id="fee" type="number" min="0" max="10" step="0.01"
                    value={form.fee} onChange={handleChange} className="font-mono" />
                <p className="text-xs text-muted-foreground">
                    On transfers the sender pays the fee on top. On payments the seller receives the amount minus the fee.
                    Refunds don't return fees.
                </p>
                <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {saving && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                    {saving ? "Saving..." : "Save"}
                </button>
            </form>
        </main>
    );
}