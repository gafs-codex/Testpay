"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";

export default function SuspensionPanel({ profile, canManage, onChanged }) {
    const supabase = useMemo(() => createClient(), []);
    const [reason, setReason] = useState("");
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);

    const suspended = Boolean(profile.suspended_at);

    async function apply() {
        setBusy(true);
        try {
            const { error } = await supabase.rpc("admin_set_suspension", {
                p_user_id: profile.user_id,
                p_suspend: !suspended,
                p_reason: suspended ? null : reason.trim(),
            });
            if (error) throw error;
            toast.success(suspended ? "Account reinstated." : "Account suspended.");
            setReason("");
            setConfirming(false);
            await onChanged();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setBusy(false);
        }
    }

    if (!suspended && !canManage) return null;

    return (
        <section className={`space-y-3 rounded-xl border p-4 ${suspended ? "border-destructive/50 bg-destructive/5" : "bg-card"}`}>
            {suspended ? (
                <>
                    <p className="text-sm font-semibold text-destructive">Suspended</p>
                    <p className="text-sm text-muted-foreground">
                        {profile.suspended_reason || "No reason recorded."} · since {new Date(profile.suspended_at).toLocaleString()}
                    </p>
                </>
            ) : (
                <>
                    <p className="text-sm font-semibold">Suspend this account</p>
                    <p className="text-xs text-muted-foreground">
                        Blocks sending, paying, claiming and creating payment links, and stops others sending to or paying them.
                    </p>
                    <textarea
                        rows={2}
                        maxLength={300}
                        aria-label="Reason for suspension"
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="Reason (the user will see this)..."
                        className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    />
                </>
            )}

            {canManage && (
                <button
                    type="button"
                    onClick={() => {
                        if (!suspended && reason.trim().length < 5) {
                            toast.error("Add a short reason for the suspension.");
                            return;
                        }
                        setConfirming(true);
                    }}
                    className={`h-9 cursor-pointer rounded-md px-4 text-sm font-semibold ${suspended ? "border border-input hover:bg-accent" : "bg-destructive text-white hover:bg-destructive/90"
                        }`}
                >
                    {suspended ? "Reinstate account" : "Suspend account"}
                </button>
            )}

            <ConfirmDialog
                open={confirming}
                title={suspended ? "Reinstate this account?" : "Suspend this account?"}
                description={suspended ? "They'll be able to send, pay and claim again." : "They'll be notified and lose access to money actions straight away."}
                confirmLabel={suspended ? "Reinstate" : "Suspend"}
                destructive={!suspended}
                loading={busy}
                onConfirm={apply}
                onCancel={() => setConfirming(false)}
            />
        </section>
    );
}