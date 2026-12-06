"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ErrorState from "@/components/ErrorState";
import Field from "@/components/Field";
import Spinner, { PageLoader } from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { appStatusClass } from "@/lib/format";

const initialForm = { app_name: "", site_url: "", webhook_url: "", allow_localhost: false };
const fmt = (n) => Number(n).toLocaleString();

function httpsOrigin(value) {
    try {
        const url = new URL(value.trim());
        return url.protocol === "https:" ? url.origin : null;
    } catch {
        return null;
    }
}

function isHttps(value) {
    try {
        return new URL(value.trim()).protocol === "https:";
    } catch {
        return false;
    }
}

export default function AppsPage() {
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);

    const [state, setState] = useState({ view: "loading" });
    const [form, setForm] = useState(initialForm);
    const [errors, setErrors] = useState({});
    const [creating, setCreating] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase.rpc("list_apps");
            if (error) throw error;
            setState({ view: "ready", apps: data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load your apps.") });
        }
    }, [supabase]);

    useEffect(() => {
        load();
    }, [load]);

    function handleChange(event) {
        const { name, value, type, checked } = event.target;
        setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
        setErrors((prev) => ({ ...prev, [name]: "" }));
    }

    async function handleSubmit(event) {
        event.preventDefault();

        const next = {};
        if (form.app_name.trim().length < 2) next.app_name = "Give the app a name.";
        const origin = httpsOrigin(form.site_url);
        if (!origin) next.site_url = "Enter the full address, starting with https://";
        if (form.webhook_url.trim() && !isHttps(form.webhook_url)) next.webhook_url = "Webhook URLs must start with https://";
        if (Object.keys(next).length > 0) {
            setErrors(next);
            return;
        }

        setCreating(true);
        try {
            const { data, error } = await supabase.rpc("create_app", {
                p_name: form.app_name.trim(),
                p_site_url: origin,
                p_webhook_url: form.webhook_url.trim() || null,
                p_allow_localhost: form.allow_localhost,
            });
            if (error) throw error;
            toast.success("App connected. Create an API key next.");
            router.push(`/apps/${data}`);
        } catch (error) {
            toast.error(friendlyError(error));
            setCreating(false);
        }
    }

    const fieldError = (name) =>
        errors[name] && <p role="alert" className="text-xs text-destructive">{errors[name]}</p>;

    return (
        <main className="mx-auto grid w-full max-w-[1440px] gap-6 px-6 py-10 lg:grid-cols-3 lg:px-8">
            <form onSubmit={handleSubmit} noValidate className="space-y-4 self-start rounded-xl border bg-card p-6">
                <div>
                    <h1 className="text-lg font-semibold">Connect an app</h1>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Let a site you own take payments with TestPay. Customers pay from their own TestPay wallet.
                    </p>
                </div>

                <div>
                    <Field label="App name" id="app_name" type="text" maxLength={60} placeholder="Meridian Stores"
                        value={form.app_name} onChange={handleChange} />
                    {fieldError("app_name")}
                </div>
                <div>
                    <Field label="Site address" id="site_url" type="url" placeholder="https://meridianstores.vercel.app"
                        value={form.site_url} onChange={handleChange} className="font-mono" />
                    {fieldError("site_url")}
                    <p className="mt-1 text-xs text-muted-foreground">
                        Customers can only be sent back to this site. It can't be changed later.
                    </p>
                </div>
                <div>
                    <Field label="Webhook URL (optional)" id="webhook_url" type="url"
                        placeholder="https://meridianstores.vercel.app/api/testpay/webhook"
                        value={form.webhook_url} onChange={handleChange} className="font-mono" />
                    {fieldError("webhook_url")}
                </div>

                <label className="flex cursor-pointer items-start gap-2 text-sm">
                    <input type="checkbox" name="allow_localhost" checked={form.allow_localhost} onChange={handleChange} className="mt-1" />
                    <span>
                        Allow localhost
                        <span className="block text-xs text-muted-foreground">For testing on your own computer. Turn it off when you're done.</span>
                    </span>
                </label>

                <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {creating && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                    {creating ? "Connecting..." : "Connect app"}
                </button>
            </form>

            <section className="space-y-4 lg:col-span-2">
                <h2 className="font-semibold">Connected apps</h2>

                {state.view === "loading" ? (
                    <PageLoader label="Loading apps..." className="min-h-[30vh]" />
                ) : state.view === "error" ? (
                    <ErrorState
                        className="py-10"
                        title="Couldn't load your apps"
                        message={state.message}
                        onRetry={() => {
                            setState({ view: "loading" });
                            load();
                        }}
                    />
                ) : state.apps.length === 0 ? (
                    <p className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
                        No apps connected yet. Connect your first one on the left.
                    </p>
                ) : (
                    <ul className="grid gap-4 sm:grid-cols-2">
                        {state.apps.map((app) => (
                            <li key={app.id} className="space-y-4 rounded-xl border bg-card p-5">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 font-mono text-lg font-bold text-primary">
                                            {app.name.charAt(0).toUpperCase()}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{app.name}</p>
                                            <p className="truncate font-mono text-xs text-muted-foreground">
                                                {app.site_url.replace("https://", "")}
                                            </p>
                                        </div>
                                    </div>
                                    <span className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase ${appStatusClass(app.status)}`}>
                                        {app.status}
                                    </span>
                                </div>

                                <dl className="grid grid-cols-3 gap-2 text-center">
                                    <div>
                                        <dt className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Paid</dt>
                                        <dd className="mt-1 font-mono text-sm font-bold tabular-nums">{fmt(app.paid_count)}</dd>
                                    </div>
                                    <div>
                                        <dt className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Volume</dt>
                                        <dd className="mt-1 font-mono text-sm font-bold tabular-nums">{fmt(app.paid_volume)} TC</dd>
                                    </div>
                                    <div>
                                        <dt className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Keys</dt>
                                        <dd className="mt-1 font-mono text-sm font-bold tabular-nums">{fmt(app.active_keys)}</dd>
                                    </div>
                                </dl>

                                <Link href={`/apps/${app.id}`} className="text-sm font-medium text-primary hover:underline">
                                    Manage →
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </main>
    );
}