"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/disputes", label: "Disputes" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/analytics", label: "Analytics" },
    { href: "/admin/reports", label: "Reports" },
];

export default function AdminNav() {
    const pathname = usePathname();

    return (
        <nav className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-6 pt-6 lg:px-8" aria-label="Admin sections">
            {tabs.map((tab) => {
                const active = tab.href === "/admin" ? pathname === "/admin" : pathname.startsWith(tab.href);
                return (
                    <Link
                        key={tab.href}
                        href={tab.href}
                        className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors ${active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                            }`}
                    >
                        {tab.label}
                    </Link>
                );
            })}
        </nav>
    );
}