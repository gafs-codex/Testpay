"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import Field from "@/components/Field";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";

export default function ApiKeysPanel({ appId = null }) {
    const supabase = useMemo(() => createClient(), []);
    const [keys, setKeys] = useState(null); // null = loading
    const [failed, setFailed] = useState(false);
    const [name, setName] = useState("");
    const [creating, setCreating] = useState(false);
    const [newKey, setNewKey] = useState(null); // plaintext, shown once
    const [toRevoke, setToRevoke] = useState(null);
    const [revoking, setRevoking] = useState(false);

    const load = useCallback(async () => {
        try {
            let query = supabase
                .from("api_keys")
                .select("id, name, prefix, created_at, last_used_at, revoked_at")
                .order("created_at", { ascending: false });
            query = appId ? query.eq("app_id", appId) : query.is("app_id", null);
            const { data, error } = await query;
            if (error) throw error;
            setKeys(data);
            setFailed(false);
        } catch (error) {
            setFailed(true);
            toast.error(friendlyError(error, "Couldn't load your API keys."));
        }
    }, [supabase, appId]);

    useEffect(() => {
        load();
    }, [load]);

    async function handleCreate(event) {
        event.preventDefault();
        if (!name.trim()) {
            toast.error("Give the key a name, for example portfolio-shop.");
            return;
        }
        setCreating(true);
        try {
            const { data, error } = await supabase.rpc("create_api_key", { p_name: name.trim(), p_app_id: appId });
            if (error) throw error;
            setNewKey(data[0].api_key);
            setName("");
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setCreating(false);
        }
    }

    async function copyKey() {
        try {
            await navigator.clipboard.writeText(newKey);
            toast.success("Key copied.");
        } catch {
            toast.error("Couldn't copy. Select the key and copy it manually.");
        }
    }

    async function confirmRevoke() {
        setRevoking(true);
        try {
            const { error } = await supabase.rpc("revoke_api_key", { p_id: toRevoke.id });
            if (error) throw error;
            toast.success("Key revoked.");
            setToRevoke(null);
            await load();
        } catch (error) {
            toast.error(friendlyError(error));
        } finally {
            setRevoking(false);
        }
    }

    return (
        <section className="rounded-xl border bg-card p-6">
            <h2 className="font-semibold">API keys</h2>
            <p className="mt-1 text-sm text-muted-foreground">Use these from your server as</p>
            <code className="font-mono text-primary">Authorization: Bearer tp_sk_…</code>

            {newKey && (
                <div role="status" className="mt-4 space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-4">
                    <p className="text-sm font-medium">Copy your key now. You won't be able to see it again.</p>
                    <code className="block break-all rounded bg-background px-3 py-2 font-mono text-xs">{newKey}</code>
                    <div className="flex gap-2">
                        <button type="button" onClick={copyKey} className="h-8 cursor-pointer rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground">
                            Copy key
                        </button>
                        <button type="button" onClick={() => setNewKey(null)} className="h-8 cursor-pointer rounded-md border border-input px-3 text-xs hover:bg-accent">
                            I've saved it
                        </button>
                    </div>
                </div>
            )}

            <form onSubmit={handleCreate} noValidate className="mt-4 flex gap-2">
                <div className="flex-1">
                    <Field label="Key name" id="key_name" type="text" maxLength={60}
                        placeholder="Key name, e.g. portfolio-shop" value={name}
                        onChange={(event) => setName(event.target.value)} />
                </div>
                <button
                    type="submit"
                    disabled={creating}
                    className="mt-[26px] inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {creating && <Spinner className="size-4 border-primary-foreground/30 border-t-primary-foreground" />}
                    Create key
                </button>
            </form>

            <ul className="mt-4 divide-y rounded-lg border">
                {keys === null && !failed ? (
                    <li className="grid place-items-center p-6"><Spinner /></li>
                ) : failed ? (
                    <li className="p-4 text-sm">
                        <button type="button" onClick={load} className="cursor-pointer text-destructive underline">
                            Couldn't load your keys. Retry
                        </button>
                    </li>
                ) : keys.length === 0 ? (
                    <li className="p-4 text-sm text-muted-foreground">No keys yet.</li>
                ) : (
                    keys.map((key) => (
                        <li key={key.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                            <div className="min-w-0">
                                <p className={`font-medium ${key.revoked_at ? "line-through opacity-60" : ""}`}>{key.name}</p>
                                <p className="font-mono text-xs text-muted-foreground">
                                    {key.prefix}… · created {new Date(key.created_at).toLocaleDateString()} ·{" "}
                                    {key.last_used_at ? `last used ${new Date(key.last_used_at).toLocaleString()}` : "never used"}
                                </p>
                            </div>
                            {key.revoked_at ? (
                                <span className="font-mono text-[10px] uppercase text-destructive">revoked</span>
                            ) : (
                                <button type="button" onClick={() => setToRevoke(key)}
                                    className="cursor-pointer text-xs text-muted-foreground transition-colors hover:text-destructive">
                                    Revoke
                                </button>
                            )}
                        </li>
                    ))
                )}
            </ul>

            <ConfirmDialog
                open={Boolean(toRevoke)}
                title="Revoke this key?"
                description={toRevoke ? `Anything using "${toRevoke.name}" will stop working immediately. This can't be undone.` : ""}
                confirmLabel="Revoke key"
                destructive
                loading={revoking}
                onConfirm={confirmRevoke}
                onCancel={() => setToRevoke(null)}
            />
        </section>
    );
}