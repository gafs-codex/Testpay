import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID, apiError, fromDbError, hashApiKey, readApiKey } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(request, { params }) {
    const { id } = await params;
    const key = readApiKey(request);
    if (!key) return apiError(401, "invalid_api_key", "Send your key as: Authorization: Bearer tp_sk_...");
    if (!UUID.test(id)) return apiError(404, "not_found", "Payment not found.");

    try {
        const { data, error } = await createAdminClient().rpc("api_get_payment", {
            p_key_hash: hashApiKey(key),
            p_id: id,
        });
        if (error) return fromDbError(error);
        if (!data?.[0]) return apiError(404, "not_found", "Payment not found.");

        const payment = data[0];
        return NextResponse.json({
            ...payment,
            currency: "TC",
            checkout_url: `${new URL(request.url).origin}/pay/${payment.id}`,
        });
    } catch {
        return apiError(500, "server_error", "Something went wrong on our side.");
    }
}