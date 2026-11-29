"use client";

import { useEffect, useState } from "react";

function Code({ children }) {
    return (
        <pre className="overflow-x-auto rounded-lg border border-border bg-background p-4 font-mono text-xs leading-6">
            {children}
        </pre>
    );
}

export default function ApiDocs() {
    const [origin, setOrigin] = useState("https://your-app.vercel.app");
    useEffect(() => setOrigin(window.location.origin), []);

    const create = [
        "curl -X POST " + origin + "/api/public/v1/payments \\",
        '  -H "Authorization: Bearer tp_sk_..." \\',
        '  -H "Content-Type: application/json" \\',
        "  -d '{\"amount\": 250, \"description\": \"Pro plan\", \"webhook_url\": \"https://myapp.dev/hooks\"}'",
    ].join("\n");

    const response = [
        "{",
        '  "id": "3f9c1a2e-...",',
        '  "status": "pending",',
        '  "amount": 250,',
        '  "currency": "TC",',
        '  "expires_at": "2026-12-01T10:00:00Z",',
        '  "checkout_url": "' + origin + '/pay/3f9c1a2e-..."',
        "}",
    ].join("\n");

    const verify = [
        'import crypto from "node:crypto";',
        "",
        "// rawBody must be the exact request text, before any JSON parsing",
        "export function verify(rawBody, header, secret) {",
        '  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));',
        '  const expected = crypto.createHmac("sha256", secret)',
        '    .update(parts.t + "." + rawBody).digest("hex");',
        "  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300; // reject replays",
        "  const a = Buffer.from(expected);",
        "  const b = Buffer.from(parts.v1 ?? \"\");",
        "  return fresh && a.length === b.length && crypto.timingSafeEqual(a, b);",
        "}",
    ].join("\n");

    return (
        <section className="mx-auto max-w-3xl space-y-8 px-6 py-10">
            <div>
                <h2 className="text-2xl font-semibold">API reference</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                    Call the API from your server only, never from a browser. Create keys on the Developers page.
                </p>
            </div>

            <div className="space-y-3">
                <h3 className="font-semibold">Create a payment</h3>
                <p className="text-sm text-muted-foreground">
                    <code>POST /api/public/v1/payments</code>. Fields: <code>amount</code> (required, whole TC),
                    <code> description</code>, <code>success_url</code>, <code>cancel_url</code>,
                    <code> webhook_url</code> (https only) and <code>expires_in_hours</code> (default 24, 0 = never).
                </p>
                <Code>{create}</Code>
                <Code>{response}</Code>
            </div>

            <div className="space-y-3">
                <h3 className="font-semibold">Retrieve a payment</h3>
                <p className="text-sm text-muted-foreground">
                    <code>GET /api/public/v1/payments/:id</code> returns the status: pending, paid, canceled,
                    expired or refunded.
                </p>
            </div>

            <div className="space-y-3">
                <h3 className="font-semibold">Webhooks</h3>
                <p className="text-sm text-muted-foreground">
                    Events: <code>payment.succeeded</code>, <code>payment.canceled</code>, <code>payment.refunded</code>.
                    Reply with any 2xx within 8 seconds. Failed deliveries retry up to 6 times with growing delays,
                    so the same event can arrive more than once. Use the event <code>id</code> to ignore duplicates.
                    Each request carries a <code>TestPay-Signature</code> header, <code>t=timestamp,v1=signature</code>.
                </p>
                <Code>{verify}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-semibold">Errors</h3>
                <p className="text-sm text-muted-foreground">
                    Errors look like <code>{'{ "error": { "code": "...", "message": "..." } }'}</code> with status
                    400, 401, 403, 404 or 429 (more than 30 payments a minute).
                </p>
            </div>
        </section>
    );
}