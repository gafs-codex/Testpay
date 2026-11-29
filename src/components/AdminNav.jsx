"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Activity, ArrowLeft, FileText, LayoutDashboard, ScrollText, ShieldAlert, SlidersHorizontal, UserCog, Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAdminRole } from "@/components/AdminRoleContext";

const items = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard, superOnly: true, badge: "pending_requests", badgeLabel: "pending faucet requests" },
    { href: "/admin/disputes", label: "Disputes", icon: ShieldAlert, badge: "open_disputes", badgeLabel: "open disputes" },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/analytics", label: "Analytics", icon: Activity, superOnly: true },
    { href: "/admin/reports", label: "Reports", icon: FileText, superOnly: true },
    { href: "/admin/audit", label: "Audit log", icon: ScrollText, superOnly: true },
    { href: "/admin/settings", label: "Limits & fees", icon: SlidersHorizontal, superOnly: true },
    { href: "/admin/admins", label: "Admins", icon: UserCog, superOnly: true },
];

export default function AdminNav() {
    const pathname = usePathname();
    const role = useAdminRole();
    const supabase = useMemo(() => createClient(), []);
    const [counts, setCounts] = useState(null);

    const loadCounts = useCallback(async () => {
        try {
            const { data, error } = await supabase.rpc("admin_counts");
            if (!error && data?.[0]) setCounts(data[0]);
        } catch {
            // The badges are a bonus. Never let them break the page.
        }
    }, [supabase]);

    useEffect(() => {
        loadCounts();
    }, [loadCounts, pathname]);

    useEffect(() => {
        window.addEventListener("admin-counts-refresh", loadCounts);
        return () => window.removeEventListener("admin-counts-refresh", loadCounts);
    }, [loadCounts]);

    const visible = items.filter((item) => !item.superOnly || role === "super");

    return (
        <aside className="border-b border-border lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:w-60 lg:shrink-0 lg:self-start lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <p className="hidden px-6 pt-6 font-mono text-[10px] uppercase tracking-widest text-muted-foreground lg:block">
                {role === "super" ? "Administration" : "Support"}
            </p>

            <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:p-4">
                {visible.map(({ href, label, icon: Icon, badge, badgeLabel }) => {
                    const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
                    const count = badge && counts ? Number(counts[badge]) : 0;

                    return (
                        <Link
                            key={href}
                            href={href}
                            aria-current={active ? "page" : undefined}
                            className={`flex items-center gap-3 whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors ${active ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                                }`}
                        >
                            <Icon className="size-4 shrink-0" />
                            {label}
                            {count > 0 && (
                                <span title={`${count} ${badgeLabel}`}
                                    className="ml-auto rounded-full bg-destructive px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                    {count > 99 ? "99+" : count}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </nav>

            <div className="hidden border-t border-border p-4 lg:block">
                <Link href="/wallet" className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
                    <ArrowLeft className="size-4" />
                    Back to app
                </Link>
            </div>
        </aside>
    );
}