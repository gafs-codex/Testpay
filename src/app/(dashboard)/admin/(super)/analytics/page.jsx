"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ErrorState from "@/components/ErrorState";
import Spinner from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/error";

const RANGES = [7, 14, 30, 90];
const fmt = (n) => Number(n).toLocaleString();

const axisStyle = { fill: "#8A9B94", fontSize: 12, fontFamily: "JetBrains Mono, monospace" };

const dayLabel = (day) =>
    new Date(`${day}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function Chart({ title, data, bars }) {
    return (
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-semibold">{title}</h2>
            <div className="mt-5 h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }} barGap={2}>
                        <XAxis
                            dataKey="label"
                            axisLine={false}
                            tickLine={false}
                            tick={axisStyle}
                            dy={8}
                            interval={data.length > 30 ? 6 : data.length > 14 ? 3 : 0}
                        />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={axisStyle} width={44} />
                        <Tooltip
                            cursor={{ fill: "rgba(198, 203, 197, 0.08)" }}
                            contentStyle={{
                                background: "#0f1a14",
                                border: "1px solid #25352c",
                                borderRadius: 12,
                                fontFamily: "JetBrains Mono, monospace",
                                fontSize: 12,
                            }}
                        />
                        <Legend
                            verticalAlign="bottom"
                            iconType="square"
                            iconSize={10}
                            wrapperStyle={{ fontSize: "12px", fontFamily: "JetBrains Mono, monospace", paddingTop: "14px" }}
                        />
                        {bars.map((bar) => (
                            <Bar key={bar.key} dataKey={bar.key} name={bar.name} fill={bar.color} radius={[3, 3, 0, 0]} maxBarSize={36} />
                        ))}
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </section>
    );
}

export default function AnalyticsPage() {
    const supabase = useMemo(() => createClient(), []);
    const [days, setDays] = useState(30);
    const [state, setState] = useState({ view: "loading" });

    const load = useCallback(async () => {
        try {
            const { data, error } = await supabase.rpc("admin_analytics", { p_days: days });
            if (error) throw error;
            setState({ view: "ready", data });
        } catch (error) {
            setState({ view: "error", message: friendlyError(error, "Couldn't load analytics.") });
        }
    }, [supabase, days]);

    useEffect(() => {
        setState({ view: "loading" });
        load();
    }, [load]);

    const series = useMemo(
        () => (state.view === "ready" ? state.data.series.map((row) => ({ ...row, label: dayLabel(row.day) })) : []),
        [state]
    );
    const sum = (key) => series.reduce((total, row) => total + Number(row[key]), 0);

    return (
        <main className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8 lg:px-8">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
                <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-primary">TestPay / Administration</p>
                    <h1 className="mt-2 text-3xl font-semibold">Analytics</h1>
                    <p className="mt-1 text-xs text-muted-foreground">Days are in UTC.</p>
                </div>
                <div className="flex gap-1 rounded-lg border border-border p-1">
                    {RANGES.map((range) => (
                        <button
                            key={range}
                            type="button"
                            onClick={() => setDays(range)}
                            className={`cursor-pointer rounded-md px-3 py-1.5 font-mono text-xs transition-colors ${days === range ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                                }`}
                        >
                            {range} days
                        </button>
                    ))}
                </div>
            </header>

            {state.view === "loading" ? (
                <div className="grid place-items-center py-24"><Spinner className="size-8" /></div>
            ) : state.view === "error" ? (
                <ErrorState
                    className="py-16"
                    title="Couldn't load analytics"
                    message={state.message}
                    onRetry={() => {
                        setState({ view: "loading" });
                        load();
                    }}
                />
            ) : (
                <>
                    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {[
                            { label: "Total users", value: fmt(state.data.totals.users) },
                            { label: "TC in circulation", value: fmt(state.data.totals.balance_in_circulation) },
                            { label: `Transfer volume (${days}d)`, value: `${fmt(sum("transfer_volume"))} TC` },
                            { label: `Payments volume (${days}d)`, value: `${fmt(sum("payments_volume"))} TC` },
                            { label: `New users (${days}d)`, value: fmt(sum("new_users")) },
                            { label: `Faucet issued (${days}d)`, value: `${fmt(sum("faucet_volume"))} TC` },
                            { label: "Open disputes", value: fmt(state.data.totals.open_disputes) },
                            {
                                label: "Avg. resolution time",
                                value: state.data.totals.avg_resolution_hours != null ? `${state.data.totals.avg_resolution_hours} h` : "—",
                            },
                        ].map((card) => (
                            <div key={card.label} className="rounded-xl border bg-card p-4">
                                <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{card.label}</p>
                                <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{card.value}</p>
                            </div>
                        ))}
                    </section>

                    <Chart
                        title="Volume (TC)"
                        data={series}
                        bars={[
                            { key: "transfer_volume", name: "transfers", color: "#80FF65" },
                            { key: "payments_volume", name: "payments", color: "#55515F" },
                            { key: "faucet_volume", name: "faucet", color: "#C6CBC5" },
                        ]}
                    />
                    <Chart
                        title="Activity (count)"
                        data={series}
                        bars={[
                            { key: "transfers", name: "transfers", color: "#80FF65" },
                            { key: "payments_paid", name: "payments paid", color: "#55515F" },
                            { key: "new_users", name: "new users", color: "#C6CBC5" },
                            { key: "disputes", name: "disputes", color: "#991B1B" },
                        ]}
                    />
                </>
            )}
        </main>
    );
}