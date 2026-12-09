import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apiError, fromDbError, hashApiKey, readApiKey } from "@/lib/api";

export const runtime = "nodejs";

const optionalString = (value, max) =>
    value === undefined || value === null || (typeof value === "string" && value.length <= max);

export async function POST(request) {
    const key = readApiKey(request);
    if (!key) return apiError(401, "invalid_api_key", "Send your key as: Authorization: Bearer tp_sk_...");

    let body;
    try {
        body = await request.json();
    } catch {
        return apiError(400, "invalid_json", "Send a JSON body.");
    }

    const { amount, description, success_url, cancel_url, webhook_url, reference, items } = body ?? {};
    const expires = body?.expires_in_hours ?? 24;

    if (!Number.isInteger(amount) || amount < 1) {
        return apiError(400, "invalid_amount", "amount must be a whole number of at least 1.");
    }
    if (!Number.isInteger(expires) || expires < 0 || expires > 720) {
        return apiError(400, "invalid_expiry", "expires_in_hours must be 0 (never) or between 1 and 720.");
    }
    if (![description, success_url, cancel_url, webhook_url].every((v) => optionalString(v, 2000))) {
        return apiError(400, "invalid_field", "description and URLs must be strings.");
    }
    if (reference !== undefined && reference !== null && (typeof reference !== "string" || reference.length > 100)) {
        return apiError(400, "invalid_reference", "reference must be a string of up to 100 characters.");
    }
    if (items !== undefined && items !== null && !Array.isArray(items)) {
        return apiError(400, "invalid_items", "items must be a list.");
    }
    try {
        const { data, error } = await createAdminClient().rpc("api_create_payment", {
            p_key_hash: hashApiKey(key),
            p_amount: amount,
            p_description: description ?? null,
            p_success_url: success_url ?? null,
            p_cancel_url: cancel_url ?? null,
            p_webhook_url: webhook_url ?? null,
            p_reference: reference ?? null,
            p_expires_in_hours: expires,
            p_items: items ?? null,
        });
        if (error) {
            console.error("api_create_payment RPC error:", error);
            return fromDbError(error);
        }
        if (!data?.[0]) {
            console.error("api_create_payment returned no rows:", data);
            return apiError(500, "server_error", "Payment was not created.");
        }

        const payment = data[0];
        return NextResponse.json(
            {
                id: payment.id,
                status: payment.status,
                amount: payment.amount,
                currency: "TC",
                description: payment.description,
                reference: payment.reference,
                expires_at: payment.expires_at,
                checkout_url: `${new URL(request.url).origin}/pay/${payment.id}`,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("TestPay payment creation failed:", error);

        return apiError(
            500,
            "server_error",
            "Something went wrong on our side."
        );
    }
}