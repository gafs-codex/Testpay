"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { CATEGORIES } from "@/lib/disputes";

export default function ReportDialog({ kind, id, onClose }) {
    const supabase = useMemo(() => createClient(), []);
    const ref = useRef(null);
    const [form, setForm] = useState({ category: "not_received", description: "" });
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const dialog = ref.current;
        if (dialog && !dialog.open) dialog.showModal();
    }, []);

    function handleChange(event) {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (form.description.trim().length < 10) {
            toast.error("Please describe the problem (at least 10 characters).");
            return;
        }

        setSubmitting(true);
        try {
            const { error } = await supabase.rpc("open_dispute", {
                p_kind: kind,
                p_ref: id,
                p_category: form.category,
                p_description: form.description.trim(),
            });
            if (error) throw error;
            toast.success("Report sent. You can follow it on the Support page.");
            ref.current?.close();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <dialog
            ref={ref}
            onClose={onClose}
            onClick={(event) => {
                if (event.target === ref.current && !submitting) ref.current.close();
            }}
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-border bg-card p-0 text-foreground backdrop:bg-black/60 backdrop:backdrop-blur-sm"
        >
            <form onSubmit={handleSubmit} noValidate className="space-y-4 p-6">
                <div>
                    <h2 className="text-lg font-semibold">Report a problem</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Tell us what went wrong. The TestPay admin will review it and reply on your Support page.
                    </p>
                </div>

                <p className="break-all font-mono text-xs text-muted-foreground">Reference: {id}</p>

                <div className="space-y-1.5">
                    <label htmlFor="category" className="text-sm font-medium">What happened?</label>
                    <select
                        id="category"
                        name="category"
                        value={form.category}
                        onChange={handleChange}
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                        {CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="description" className="text-sm font-medium">Details</label>
                    <textarea
                        id="description"
                        name="description"
                        rows={4}
                        maxLength={1000}
                        value={form.description}
                        onChange={handleChange}
                        placeholder="e.g. I sent 500 TC to my friend but they say it never arrived."
                        className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                </div>

                <div className="flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={() => ref.current?.close()}
                        disabled={submitting}
                        className="h-9 cursor-pointer rounded-md border border-input px-4 text-sm hover:bg-accent disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                        {submitting ? "Sending..." : "Send report"}
                    </button>
                </div>
            </form>
        </dialog>
    );
}