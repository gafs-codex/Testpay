"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { triggerWebhooks } from "@/lib/webhooks/trigger";

const fmt = (n) => Number(n).toLocaleString();

export default function RefundControl({ dispute, canRefund, onDone }) {
    const supabase = useMemo(() => createClient(), []);
    const [open, setOpen] = useState(false);
    const [covers, setCovers] = useState(false);
    const [busy, setBusy] = useState(false);

    if (dispute.payment_status === "refunded") {
        return <p className="text-xs text-sky-400">This payment has been refunded.</p>;
    }
    const active = dispute.status === "open" || dispute.status === "investigating";
    if (!canRefund || !active || dispute.payment_status !== "paid") return null;

    const short = dispute.seller_balance != null && dispute.seller_balance < dispute.amount;

    async function confirm() {
        setBusy(true);
        try {
            const { error } = await supabase.rpc("admin_refund_payment", {
                p_payment_id: dispute.payment_id,
                p_dispute_id: dispute.id,
                p_note: null,
                p_platform_covers: covers,
            });
            if (error) throw error;
            toast.success("Refunded. The report is resolved.");
            triggerWebhooks(dispute.payment_id);
            setOpen(false);
            await onDone();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="space-y-2 rounded-md border border-border p-3">
            <div className="flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="h-9 cursor-pointer rounded-md border border-input px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-destructive"
                >
                    Refund payer ({fmt(dispute.amount)} TC)
                </button>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input type="checkbox" checked={covers} onChange={(event) => setCovers(event.target.checked)} />
                    Platform covers it if the seller can't
                </label>
            </div>
            {short && (
                <p className="text-xs text-amber-500">
                    The seller has {fmt(dispute.seller_balance)} TC, less than this refund. Tick "Platform covers it" to
                    refund anyway. That creates TC from nothing.
                </p>
            )}

            <ConfirmDialog
                open={open}
                title="Refund this payment?"
                description={`${fmt(dispute.amount)} TC goes back to the payer. ${
                    covers ? "The platform covers it, so the seller isn't charged." : "It comes out of the seller's balance."
                } The report is marked resolved. This can't be undone.`}
                confirmLabel="Yes, refund"
                destructive
                loading={busy}
                onConfirm={confirm}
                onCancel={() => setOpen(false)}
            />
        </div>
    );
}