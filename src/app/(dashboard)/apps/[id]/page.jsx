"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ApiKeysPanel from "@/components/ApiKeysPanel";
import ConfirmDialog from "@/components/ConfirmDialog";
import ErrorState from "@/components/ErrorState";
import Field from "@/components/Field";
import Spinner, { PageLoader } from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { appStatusClass, effectiveStatus, shortId, statusClass } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isHttps(value) {
    try {
        return new URL(value.trim()).protocol === "https:";
    } catch {
        return false;
    }
}

export default function AppDetailPage() {
    const { id } = useParams();
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);

    const [state, setState] = useState({ view: "loading" });
    const [form, setForm] = useState({ name: "", webhook_url: "", allow_localhost: false });
    const [origin, setOrigin] = useState("");
    const [saving, setSaving] = useState(false);
    const [toggling, setToggling] = useState(false);
    const [confirmRemove, setConfirmRemove] = useState(false);
    const [removing, setRemoving] = useState(false);

    useEffect(() => setOrigin(window.location.origin), []);

    const load = useCallback(async () => {
        if (!UUID.test(id)) {
            setState({ view: "missing" });
            return;
        }
        try {
            const [appRes, payRes] = await Promise.all([
                supabase
                    .from("apps")
                    .select("id, name, site_url, webhook_url, allow_localhost, status, created_at")
                    .eq("id", id)
                    .maybeSingle(),
                supabase
                    .from("payments")
                    .select("id, amount, status, reference, description, expires_at, created_at")
                    .eq("app_id", id)
                    .order("created_at", { ascending: false })
                    .limit(20),
            ]);
            if (appRes.error) throw appRes.error;
            if (payRes.error) throw payRes.error;
            if (!appRes.data) {
                setState({ view: "missing" });
                return;
            }
            setForm({
                name: appRes.data.name,
                webhook_url: appRes.data.webhook_url ?? "",
                allow_localhost: appRes.data.allow_localhost,
            });
            setState({ view: "ready", app: appRes.data, payments: payRes.data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load this app.") });
        }
    }, [supabase, id]);

    useEffect(() => {
        load();
    }, [load]);

    function handleChange(event) {
        const { name, value, type, checked } = event.target;
        setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
    }

    async function saveSettings(event) {
        event.preventDefault();
        if (form.name.trim().length < 2) {
            toast.error("Give the app a name.");
            return;
        }
        if (form.webhook_url.trim() && !isHttps(form.webhook_url)) {
            toast.error("Webhook URLs must start with https://");
            return;
        }

        setSaving(true);
        try {
            const { error } = await supabase.rpc("update_app", {
                p_id: id,
                p_name: form.name.trim(),
                p_webhook_url: form.webhook_url.trim() || null,
                p_allow_localhost: form.allow_localhost,
                p_status: state.app.status,
            });
            if (error) throw error;
            toast.success("Settings saved.");
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setSaving(false);
        }
    }

    async function toggleStatus() {
        const next = state.app.status === "active" ? "paused" : "active";
        setToggling(true);
        try {
            const { error } = await supabase.rpc("update_app", {
                p_id: id,
                p_name: state.app.name,
                p_webhook_url: state.app.webhook_url,
                p_allow_localhost: state.app.allow_localhost,
                p_status: next,
            });
            if (error) throw error;
            toast.success(next === "paused" ? "App paused. New payments are blocked." : "App resumed.");
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setToggling(false);
        }
    }

    async function disconnect() {
        setRemoving(true);
        try {
            const { error } = await supabase.rpc("delete_app", { p_id: id });
            if (error) throw error;
            toast.success("App disconnected.");
            router.push("/apps");
        } catch (error) {
            toast.error(friendlyError(error));
            setRemoving(false);
        }
    }

    if (state.view === "loading") return <PageLoader label="Loading app..." />;
    if (state.view === "missing" || state.view === "error") {
        return (
            <div>
                <ErrorState
                    title={state.view === "missing" ? "App not found" : "Couldn't load this app"}
                    message={state.view === "missing" ? "It may have been disconnected." : state.message}
                    onRetry={
                        state.view === "error"
                            ? () => {
                                setState({ view: "loading" });
                                load();
                            }
                            : undefined
                    }
                />
                <p className="text-center">
                    <Link href="/apps" className="text-sm text-primary hover:underline">← Back to apps</Link>
                </p>
            </div>
        );
    }

    const { app, payments } = state;

    return (
        <main className="mx-auto w-full max-w-[1100px] space-y-6 px-6 py-8 lg:px-8">
            <Link href="/apps" className="text-sm text-muted-foreground hover:text-foreground">← All apps</Link>

            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
                <div>
                    <h1 className="text-3xl font-semibold">{app.name}</h1>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">{app.site_url}</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${appStatusClass(app.status)}`}>
                        {app.status}
                    </span>
                    <button
                        type="button"
                        onClick={toggleStatus}
                        disabled={toggling}
                        className="h-8 cursor-pointer rounded-md border border-input px-3 text-xs font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {toggling ? "..." : app.status === "active" ? "Pause" : "Resume"}
                    </button>
                </div>
            </header>

            <section className="space-y-3 rounded-xl border bg-card p-6">
                <h2 className="font-semibold">Connect your site</h2>
                <ol className="space-y-2 text-sm text-muted-foreground">
                    <li><span className="mr-2 font-mono text-primary">01</span>Create an API key below and store it on your server as <code>TESTPAY_API_KEY</code>. Never put it in browser code.</li>
                    <li><span className="mr-2 font-mono text-primary">02</span>Set <code>TESTPAY_URL</code> to <code>{origin}</code> and <code>TESTPAY_WEBHOOK_SECRET</code> to the signing secret on the <Link href="/developers" className="text-primary hover:underline">Developers</Link> page.</li>
                    <li><span className="mr-2 font-mono text-primary">03</span>When a customer picks "Pay with TestPay", your server calls <code>POST {origin}/api/public/v1/payments</code> and redirects them to the <code>checkout_url</code> it returns.</li>
                    <li><span className="mr-2 font-mono text-primary">04</span>Mark orders paid from the <code>payment.succeeded</code> webhook, never from the redirect back.</li>
                </ol>
                <p className="text-xs text-muted-foreground">
                    <code>success_url</code> and <code>cancel_url</code> must be on {app.site_url}
                    {app.allow_localhost ? " or localhost" : ""}. Anything else is refused.
                </p>
            </section>

            <ApiKeysPanel appId={id} />

            <form onSubmit={saveSettings} noValidate className="space-y-4 rounded-xl border bg-card p-6">
                <h2 className="font-semibold">Settings</h2>
                <Field label="App name" id="name" type="text" maxLength={60} value={form.name} onChange={handleChange} />
                <div>
                    <Field label="Default webhook URL" id="webhook_url" type="url"
                        placeholder="https://yoursite.com/api/testpay/webhook"
                        value={form.webhook_url} onChange={handleChange} className="font-mono" />
                    <p className="mt-1 text-xs text-muted-foreground">Used when your server doesn't send a webhook_url with the payment.</p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" name="allow_localhost" checked={form.allow_localhost} onChange={handleChange} />
                    Allow localhost redirects (testing only)
                </label>
                <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {saving && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                    {saving ? "Saving..." : "Save settings"}
                </button>
            </form>

            <section className="rounded-xl border bg-card">
                <h2 className="border-b p-4 font-semibold">Recent payments from this app</h2>
                <ul className="divide-y">
                    {payments.length === 0 ? (
                        <li className="p-8 text-center text-sm text-muted-foreground">No payments yet.</li>
                    ) : (
                        payments.map((p) => {
                            const shown = effectiveStatus(p);
                            return (
                                <li key={p.id} className="flex flex-wrap items-center gap-4 p-4 text-sm">
                                    <span className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${statusClass(shown)}`}>{shown}</span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium">{p.description || "Untitled payment"}</p>
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {shortId(p.id)}{p.reference ? ` · ref ${p.reference}` : ""} · {new Date(p.created_at).toLocaleString()}
                                        </p>
                                    </div>
                                    <p className="font-mono font-semibold tabular-nums">{p.amount.toLocaleString()} TC</p>
                                    <Link href={`/pay/${p.id}`} className="text-xs font-medium text-primary hover:underline">Open</Link>
                                </li>
                            );
                        })
                    )}
                </ul>
            </section>

            <section className="space-y-3 rounded-xl border border-destructive/40 bg-card p-6">
                <h2 className="font-semibold text-destructive">Disconnect this app</h2>
                <p className="text-sm text-muted-foreground">
                    Its API keys are deleted and its pending payments are canceled. Past payments stay in your history.
                </p>
                <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="h-9 cursor-pointer rounded-md bg-destructive px-4 text-sm font-semibold text-white hover:bg-destructive/90"
                >
                    Disconnect app
                </button>
            </section>

            <ConfirmDialog
                open={confirmRemove}
                title={`Disconnect ${app.name}?`}
                description="Anything still using this app's keys will stop working immediately, and its pending payments will be canceled. This can't be undone."
                confirmLabel="Yes, disconnect"
                cancelLabel="Keep app"
                destructive
                loading={removing}
                onConfirm={disconnect}
                onCancel={() => setConfirmRemove(false)}
            />
        </main>
    );
}