"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Field from "@/components/Field";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { downloadCsv, toCsv } from "@/lib/csv";

const KINDS = [
    { value: "transactions", label: "Transactions" },
    { value: "payments", label: "Payment requests" },
    { value: "disputes", label: "Disputes" },
];

const iso = (date) => date.toISOString().slice(0, 10);

export default function ReportsPage() {
    const supabase = useMemo(() => createClient(), []);
    const [form, setForm] = useState({ kind: "transactions", from: "", to: "" });
    const [busy, setBusy] = useState(false);

    // Set the default range after mount so server and browser dates can't disagree
    useEffect(() => {
        const today = new Date();
        const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
        setForm((prev) => ({ ...prev, from: iso(monthAgo), to: iso(today) }));
    }, []);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    }

    async function handleDownload(event) {
        event.preventDefault();
        if (!form.from || !form.to || form.to < form.from) {
            toast.error("Choose a valid date range.");
            return;
        }

        setBusy(true);
        try {
            const { data, error } = await supabase.rpc("admin_report", {
                p_kind: form.kind,
                p_from: form.from,
                p_to: form.to,
            });
            if (error) throw error;
            if (!data.length) {
                toast.info("No records in that range.");
                return;
            }
            downloadCsv(`testpay-${form.kind}-${form.from}-to-${form.to}.csv`, toCsv(data));
            toast.success(`Downloaded ${data.length.toLocaleString()} rows.`);
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="mx-auto w-full max-w-xl space-y-6 px-6 py-8">
            <header className="border-b border-border pb-6">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">TestPay / Administration</p>
                <h1 className="mt-2 text-3xl font-semibold">Reports</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    Export data as CSV (up to 5,000 rows, max one year). Each export is recorded in the audit log.
                </p>
            </header>

            <form onSubmit={handleDownload} noValidate className="space-y-4 rounded-xl border bg-card p-6">
                <div className="space-y-1.5">
                    <label htmlFor="kind" className="text-sm font-medium">Report</label>
                    <select
                        id="kind"
                        name="kind"
                        value={form.kind}
                        onChange={handleChange}
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                        {KINDS.map((k) => (
                            <option key={k.value} value={k.value}>{k.label}</option>
                        ))}
                    </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="From" id="from" type="date" value={form.from} onChange={handleChange} />
                    <Field label="To" id="to" type="date" value={form.to} onChange={handleChange} />
                </div>

                <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {busy && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                    {busy ? "Preparing..." : "Download CSV"}
                </button>
            </form>
        </main>
    );
}