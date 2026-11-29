import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deliverPending } from "@/lib/webhooks/deliver";
import { UUID } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 30;

const isCron = (request) =>
    Boolean(process.env.CRON_SECRET) && request.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;

async function run(paymentId) {
    try {
        return NextResponse.json(await deliverPending(createAdminClient(), { paymentId }));
    } catch {
        return NextResponse.json({ error: "Webhook delivery isn't available right now." }, { status: 500 });
    }
}

// Vercel Cron calls GET: sweeps everything that's due (retries)
export async function GET(request) {
    if (!isCron(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return run(null);
}

// The app calls POST right after a payment event: sends that payment's queued webhooks
export async function POST(request) {
    if (isCron(request)) return run(null);

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    if (!UUID.test(body?.paymentId ?? "")) {
        return NextResponse.json({ error: "paymentId is required." }, { status: 400 });
    }

    const { data: allowed } = await supabase.rpc("can_dispatch", { p_id: body.paymentId });
    if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    return run(body.paymentId);
}