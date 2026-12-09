"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import ErrorState from "@/components/ErrorState";
import { PageLoader } from "@/components/Spinner";
import ReceiptButton from "@/components/ReceiptButton";
import ReportButton from "@/components/ReportButton";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";
import { shortId } from "@/lib/format";
import { triggerWebhooks } from "@/lib/webhooks/trigger";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES = {
    missing: "This payment link doesn't exist.",
    error: "Couldn't load this payment. Please refresh the page.",
};

const TONES = {
    pending: { card: "border-primary/30 shadow-glow", amount: "text-primary", status: "text-muted-foreground" },
    paid: { card: "border-primary/30 shadow-glow", amount: "text-primary", status: "text-primary" },
    canceled: { card: "border-destructive/50", amount: "text-destructive", status: "text-destructive" },
    expired: { card: "border-amber-500/40", amount: "text-amber-500", status: "text-amber-500" },
    refunded: { card: "border-sky-500/40", amount: "text-sky-400", status: "text-sky-400" },
};

const STATUS_MESSAGES = {
    paid: "This payment has been paid.",
    canceled: "This payment was canceled and can no longer be paid.",
    expired: "This payment link has expired. Ask the seller for a new one.",
    refunded: "This payment was refunded.",
};

const blockButton =
    "inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50";

function Shell({ children, cardClass = TONES.pending.card }) {
    return (
        <main className="bg-grid flex min-h-[calc(100dvh-4rem)] items-start justify-center px-4 py-16">
            <div className={`w-full max-w-md rounded-xl border bg-card p-6 sm:p-8 ${cardClass}`}>{children}</div>
        </main>
    );
}

function Row({ label, value, className = "" }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={`truncate ${className}`}>{value}</dd>
        </div>
    );
}

// Not proof of payment. The merchant must confirm via webhook or the API.
function withPaymentId(url, id) {
    try {
        const next = new URL(url);
        next.searchParams.set("testpay_payment", id);
        return next.toString();
    } catch {
        return url;
    }
}

export default function PayPage() {
    const { id } = useParams();
    const supabase = useMemo(() => createClient(), []);

    const [payment, setPayment] = useState(null);
    const [balance, setBalance] = useState(null);
    const [view, setView] = useState("loading"); // loading | ready | missing | error
    const [paying, setPaying] = useState(false);
    const [email, setEmail] = useState("");

    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => setEmail(data?.user?.email ?? ""));
    }, [supabase]);

    async function switchAccount() {
        await supabase.auth.signOut();
        window.location.href = `/login?next=${encodeURIComponent(`/pay/${id}`)}`;
    }

    const load = useCallback(async () => {
        if (!UUID.test(id)) {
            setView("missing");
            return;
        }
        try {
            const [payRes, walletRes] = await Promise.all([
                supabase.rpc("get_payment", { p_id: id }),
                supabase.from("wallets").select("balance").single(),
            ]);
            if (payRes.error) throw payRes.error;
            if (walletRes.error) throw walletRes.error;

            const found = payRes.data?.[0];
            if (!found) {
                setView("missing");
                return;
            }
            setPayment(found);
            setBalance(walletRes.data.balance);
            setView("ready");
        } catch {
            setView("error");
        }
    }, [supabase, id]);

    useEffect(() => {
        load();
    }, [load]);

    async function handlePay() {
        setPaying(true);
        const successUrl = payment.success_url;
        try {
            const { error } = await supabase.rpc("pay_payment", { p_id: id });
            if (error) throw error;

            toast.success(`Paid ${payment.amount.toLocaleString()} TC.`);
            triggerWebhooks(id);
            await load();
            if (successUrl) {
                setTimeout(() => {
                    window.location.href = withPaymentId(successUrl, id);
                }, 1500);
            }
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setPaying(false);
        }
    }

    async function handleCopyLink() {
        try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success("Payment link copied.");
        } catch {
            toast.error("Couldn't copy. Please copy the link from the address bar.");
        }
    }

    if (view === "loading") {
        return (
            <Shell>
                <PageLoader label="Loading payment..." className="py-10" />
            </Shell>
        );
    }
    if (view !== "ready") {
        return (
            <Shell>
                <ErrorState
                    className="py-6"
                    title={view === "missing" ? "Payment not found" : "Couldn't load this payment"}
                    message={MESSAGES[view]}
                    onRetry={
                        view === "error"
                            ? () => {
                                setView("loading");
                                load();
                            }
                            : undefined
                    }
                />
            </Shell>
        );
    }

    const pending = payment.status === "pending";
    const tone = TONES[payment.status] ?? TONES.pending;
    const insufficient = balance < payment.amount;

    return (
        <Shell cardClass={tone.card}>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                Pay {payment.app_name ?? payment.merchant_name}
            </p>
            {payment.app_site && (
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                    {payment.app_site.replace("https://", "")}
                </p>
            )}

            <p className={`mt-3 font-mono text-6xl font-bold tabular-nums ${tone.amount}`}>
                {payment.amount.toLocaleString()}
                <span className="ml-2 text-lg text-muted-foreground">TC</span>
            </p>

            {email && (
                <p className="mt-2 text-xs text-muted-foreground">
                    Paying as {email} ·{" "}
                    <button type="button" onClick={switchAccount} className="underline hover:text-foreground">
                        Switch account
                    </button>
                </p>
            )}

            {payment.description && <p className="mt-2 text-sm text-muted-foreground">{payment.description}</p>}

            {Array.isArray(payment.items) && payment.items.length > 0 && (
                <ul className="mt-5 divide-y divide-border rounded-lg border border-border">
                    {payment.items.map((item, index) => (
                        <li key={index} className="flex items-center gap-3 p-3">
                            {item.image && (
                                <img
                                    src={item.image}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    loading="lazy"
                                    onError={(event) => {
                                        event.currentTarget.style.display = "none";
                                    }}
                                    className="size-12 shrink-0 rounded-md object-cover"
                                />
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium">{item.name}</p>
                                <p className="text-xs text-muted-foreground">
                                    {[item.variant, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}
                                </p>
                            </div>
                            <p className="font-mono text-sm tabular-nums">{Number(item.amount).toLocaleString()} TC</p>
                        </li>
                    ))}
                </ul>
            )}

            <dl className="mt-6 space-y-2 border-t border-border pt-6 font-mono text-sm">
                <Row label="To" value={payment.seller_address} />
                <Row label="Payment" value={shortId(payment.id)} />
                <Row label="Status" value={payment.status} className={`capitalize ${tone.status}`} />
                {payment.expires_at && (pending || payment.status === "expired") && (
                    <Row label={pending ? "Expires" : "Expired"} value={new Date(payment.expires_at).toLocaleString()} />
                )}
                <Row label="Your balance" value={`${balance.toLocaleString()} TC`} />
            </dl>

            <div className="mt-6 space-y-3">
                {pending && payment.is_owner && (
                    <>
                        <p className="text-sm text-muted-foreground">
                            You created this request, so you can't pay it yourself. Share this link with someone
                            using a different TestPay account.
                        </p>
                        <button type="button" onClick={handleCopyLink} className={blockButton}>
                            Copy payment link
                        </button>
                    </>
                )}

                {pending && !payment.is_owner && (
                    <>
                        <button
                            type="button"
                            onClick={handlePay}
                            disabled={paying || insufficient}
                            className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {paying ? "Paying..." : `Pay ${payment.amount.toLocaleString()} TestCoin`}
                        </button>
                        {insufficient && (
                            <p role="alert" className="text-center text-xs text-destructive">
                                Insufficient balance. Claim from the faucet on your wallet page.
                            </p>
                        )}
                        {payment.cancel_url && (
                            <a href={payment.cancel_url} className="block text-center text-xs text-muted-foreground hover:text-foreground">
                                Cancel and go back
                            </a>
                        )}
                    </>
                )}

                {!pending && (
                    <>
                        <p role="status" className={`text-center text-sm ${tone.status}`}>
                            {STATUS_MESSAGES[payment.status]}
                        </p>

                        {payment.status === "paid" && payment.success_url && !payment.is_owner && (
                            <a href={withPaymentId(payment.success_url, payment.id)} className={blockButton}>
                                Return to {payment.app_name ?? "the merchant"}
                            </a>
                        )}

                        {(payment.status === "paid" || payment.status === "refunded") && (
                            <ReceiptButton id={payment.id} label="Download receipt" className={blockButton} />
                        )}

                        {payment.status === "paid" && (
                            <div className="text-center">
                                <ReportButton kind="payment" id={payment.id} />
                            </div>
                        )}

                        <Link href={payment.is_owner ? "/payments" : "/wallet"} className={blockButton}>
                            {payment.is_owner ? "← Back to payments" : "← Back to wallet"}
                        </Link>
                    </>
                )}

                <p className="text-center text-xs text-muted-foreground">
                    TestPay uses test money only. Nothing real is charged.
                </p>
            </div>
        </Shell>
    );
}