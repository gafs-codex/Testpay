import crypto from "node:crypto";
import { NextResponse } from "next/server";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const hashApiKey = (key) => crypto.createHash("sha256").update(key, "utf8").digest("hex");

export function readApiKey(request) {
    const match = (request.headers.get("authorization") ?? "").match(/^Bearer (tp_sk_[0-9a-f]{64})$/);
    return match ? match[1] : null;
}

export const apiError = (status, code, message) =>
    NextResponse.json({ error: { code, message } }, { status });

// Turn a database error into the right HTTP response
export function fromDbError(error) {
    const message = String(error?.message ?? "");
    if (/invalid api key/i.test(message)) return apiError(401, "invalid_api_key", "The API key is missing, invalid or revoked.");
    if (/is paused/i.test(message)) return apiError(403, "app_paused", "This app is paused in TestPay.");
    if (/suspended/i.test(message)) return apiError(403, "account_suspended", "This account is suspended.");
    if (/rate limit/i.test(message)) return apiError(429, "rate_limited", "Too many requests. Try again shortly.");
    if (message && message.length < 140 && !/violates|relation|permission|syntax|column/i.test(message)) {
        return apiError(400, "invalid_request", message);
    }
    return apiError(500, "server_error", "Something went wrong on our side.");
}