"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import NotificationBell from "./NotificationBell";

const links = [
    { href: "/wallet", label: "Wallet" },
    { href: "/card", label: "Card" },
    { href: "/payments", label: "Payments" },
    { href: "/developers", label: "Developers" },
    { href: "/apps", label: "Apps" },
    { href: "/support", label: "Support" },
    { href: "/docs", label: "Docs" },
    { href: "/explorer", label: "Explorer" },
];

export default function DashboardNavbar({ email, isAdmin = false }) {
    const items = isAdmin ? [...links, { href: "/admin", label: "Admin" }] : links;

    const pathname = usePathname();
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);
    const headerRef = useRef(null);

    const [showLogoutDialog, setShowLogoutDialog] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    // Close the mobile menu whenever the page changes
    useEffect(() => {
        setMenuOpen(false);
    }, [pathname]);

    // Close the mobile menu with Esc or a tap outside of it
    useEffect(() => {
        if (!menuOpen) return;
        const onKey = (event) => event.key === "Escape" && setMenuOpen(false);
        const onDown = (event) => {
            if (headerRef.current && !headerRef.current.contains(event.target)) setMenuOpen(false);
        };
        document.addEventListener("keydown", onKey);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("touchstart", onDown);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("touchstart", onDown);
        };
    }, [menuOpen]);

    // Close the dialog with Esc
    useEffect(() => {
        if (!showLogoutDialog) return;
        const onKey = (event) => {
            if (event.key === "Escape" && !isLoggingOut) setShowLogoutDialog(false);
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [showLogoutDialog, isLoggingOut]);

    // Logo dialog: sign out and go to the landing page
    async function handleLogout() {
        setIsLoggingOut(true);
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            router.replace("/");
            router.refresh();
        } catch {
            toast.error("Unable to sign out. Please try again.");
            setIsLoggingOut(false);
        }
    }

    // Sign out button: sign out and go to the login page
    async function handleSignOut() {
        setIsSigningOut(true);
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            router.push("/login");
            router.refresh();
        } catch {
            toast.error("Unable to sign out. Please try again.");
            setIsSigningOut(false);
        }
    }

    const signOutButton = (extraClass = "") => (
        <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className={`shrink-0 cursor-pointer whitespace-nowrap rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 ${extraClass}`}
        >
            {isSigningOut ? "Signing out..." : "Sign out"}
        </button>
    );

    return (
        <>
            <header ref={headerRef} className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
                <nav className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-6 xl:gap-6 xl:px-8">
                    <button
                        type="button"
                        onClick={() => setShowLogoutDialog(true)}
                        className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap font-mono text-xl font-bold text-foreground"
                    >
                        <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">₮</span>
                        <span>
                            testpay<span className="animate-blink text-primary">_</span>
                        </span>
                    </button>

                    {/* Desktop links (xl and up). Smaller screens use the dropdown menu */}
                    <div className="hidden min-w-0 flex-1 items-center gap-5 overflow-x-auto [scrollbar-width:none] xl:flex [&::-webkit-scrollbar]:hidden">
                        {items.map((link) => {
                            const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    aria-current={isActive ? "page" : undefined}
                                    className={`shrink-0 whitespace-nowrap text-sm transition-colors ${isActive ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                                        }`}
                                >
                                    {link.label}
                                </Link>
                            );
                        })}
                    </div>

                    <div className="ml-auto flex shrink-0 items-center gap-3">
                        <NotificationBell />

                        <span
                            className="hidden max-w-[11rem] truncate text-sm text-muted-foreground xl:block 2xl:max-w-[18rem]"
                            title={email}
                        >
                            {email}
                        </span>

                        {signOutButton("hidden xl:block")}

                        <button
                            type="button"
                            onClick={() => setMenuOpen((value) => !value)}
                            aria-label={menuOpen ? "Close menu" : "Open menu"}
                            aria-expanded={menuOpen}
                            aria-controls="mobile-menu"
                            className="grid size-9 cursor-pointer place-items-center rounded-md border border-border transition-colors hover:bg-accent xl:hidden"
                        >
                            {menuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
                        </button>
                    </div>
                </nav>

                {/* Mobile dropdown */}
                {menuOpen && (
                    <div
                        id="mobile-menu"
                        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-background shadow-xl xl:hidden"
                    >
                        <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
                            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                                {items.map((link) => {
                                    const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
                                    return (
                                        <Link
                                            key={link.href}
                                            href={link.href}
                                            aria-current={isActive ? "page" : undefined}
                                            className={`rounded-md px-3 py-3 text-sm transition-colors ${isActive
                                                ? "bg-secondary font-medium text-foreground"
                                                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                                                }`}
                                        >
                                            {link.label}
                                        </Link>
                                    );
                                })}
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                                <span className="min-w-0 truncate text-sm text-muted-foreground" title={email}>
                                    {email}
                                </span>
                                {signOutButton()}
                            </div>
                        </div>
                    </div>
                )}
            </header>

            {showLogoutDialog && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
                    onClick={(event) => {
                        if (event.target === event.currentTarget && !isLoggingOut) setShowLogoutDialog(false);
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="logout-title"
                        className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-2xl"
                    >
                        <p className="mb-3 font-mono text-xs uppercase tracking-widest text-primary">
                            {"// leave testpay"}
                        </p>

                        <h2 id="logout-title" className="text-lg font-semibold text-foreground">
                            Are you sure you want to leave?
                        </h2>

                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            You will be signed out of your TestPay account and redirected to the landing page.
                        </p>

                        <div className="mt-6 flex gap-3">
                            <button
                                type="button"
                                disabled={isLoggingOut}
                                onClick={() => setShowLogoutDialog(false)}
                                className="flex-1 cursor-pointer rounded-lg border border-border px-4 py-2.5 text-sm text-foreground transition hover:bg-muted disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={isLoggingOut}
                                onClick={handleLogout}
                                className="flex-1 shrink-0 cursor-pointer whitespace-nowrap rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                            >
                                {isLoggingOut ? "Signing out..." : "Yes, sign out"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}