"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/format";

const POLL_MS = 30000;

export default function NotificationBell() {
    const supabase = useMemo(() => createClient(), []);
    const ref = useRef(null);
    const [items, setItems] = useState([]);
    const [open, setOpen] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase
                .from("notifications")
                .select("id, kind, title, body, link, read_at, created_at")
                .order("created_at", { ascending: false })
                .limit(30);
            if (!error && data) setItems(data);
        } catch {
            // Notifications are a bonus. Never let them break the page.
        }
    }, [supabase]);

    useEffect(() => {
        load();
        const timer = setInterval(() => {
            if (!document.hidden) load();
        }, POLL_MS);
        const onVisible = () => {
            if (!document.hidden) load();
        };
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("online", load);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisible);
            window.removeEventListener("online", load);
        };
    }, [load]);

    useEffect(() => {
        if (!open) return;
        const onDown = (event) => {
            if (ref.current && !ref.current.contains(event.target)) setOpen(false);
        };
        const onKey = (event) => event.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("touchstart", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("touchstart", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    const unread = items.filter((item) => !item.read_at).length;

    async function markRead(id) {
        const now = new Date().toISOString();
        setItems((prev) => prev.map((item) => (id === null || item.id === id ? { ...item, read_at: item.read_at ?? now } : item)));
        await supabase.rpc("mark_notifications_read", { p_id: id });
    }

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-label={unread ? `${unread} unread notifications` : "Notifications"}
                aria-expanded={open}
                className="relative grid size-9 cursor-pointer place-items-center rounded-md border border-border transition-colors hover:bg-accent"
            >
                <Bell className="size-4" />
                {unread > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 font-mono text-[10px] font-semibold text-white">
                        {unread > 9 ? "9+" : unread}
                    </span>
                )}
            </button>

            {open && (
                /*
                 * Phone: pinned to the screen with a small margin on both sides, so it can never
                 * be cut off. The navbar is always at the top of the screen, so 4.25rem sits just
                 * under it. From sm up: a normal 20rem dropdown under the bell.
                 */
                <div className="fixed inset-x-3 top-[4.25rem] z-50 rounded-xl border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
                    <div className="flex items-center justify-between border-b border-border p-3">
                        <p className="text-sm font-semibold">Notifications</p>
                        {unread > 0 && (
                            <button
                                type="button"
                                onClick={() => markRead(null)}
                                className="cursor-pointer text-xs text-primary hover:underline"
                            >
                                Mark all read
                            </button>
                        )}
                    </div>

                    <ul className="max-h-[min(24rem,70dvh)] divide-y divide-border overflow-y-auto">
                        {items.length === 0 ? (
                            <li className="p-6 text-center text-sm text-muted-foreground">Nothing yet.</li>
                        ) : (
                            items.map((item) => {
                                const content = (
                                    <>
                                        <div className="flex items-start justify-between gap-3">
                                            <p className={`min-w-0 break-words text-sm ${item.read_at ? "" : "font-semibold"}`}>{item.title}</p>
                                            {!item.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
                                        </div>
                                        {item.body && <p className="mt-0.5 break-words text-xs text-muted-foreground">{item.body}</p>}
                                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">{timeAgo(item.created_at)}</p>
                                    </>
                                );
                                return (
                                    <li key={item.id}>
                                        {item.link ? (
                                            <Link
                                                href={item.link}
                                                onClick={() => {
                                                    markRead(item.id);
                                                    setOpen(false);
                                                }}
                                                className="block p-3 transition-colors hover:bg-secondary/60"
                                            >
                                                {content}
                                            </Link>
                                        ) : (
                                            <div className="p-3">{content}</div>
                                        )}
                                    </li>
                                );
                            })
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}