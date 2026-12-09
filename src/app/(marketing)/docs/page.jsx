const BASE_URL = "https://testpay-labs.vercel.app/api/public/v1";

const createPaymentCode = `// server.js (your backend. Never put the API key in browser code)
const TESTPAY_URL = "https://testpay-labs.vercel.app";

app.post("/api/checkout", async (req, res) => {
  // 1. Work out the price on YOUR server, from YOUR database
  const amount = 250; // whole TestCoin (TC), minimum 1

  // 2. Create the payment
  const response = await fetch(TESTPAY_URL + "/api/public/v1/payments", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.TESTPAY_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount,
      description: "Pro plan, 1 month",
      reference: "order_123", // your own order id (max 100 characters)
      // amount is the LINE TOTAL in TC. All item amounts must add up to the payment amount.
      items: [{ name: "Pro plan", variant: "Monthly", quantity: 1, amount: 250 }],
      success_url: "https://myapp.dev/thanks?order=order_123",
      cancel_url: "https://myapp.dev/pricing",
      webhook_url: "https://myapp.dev/api/testpay-webhook",
      expires_in_hours: 1,
    }),
  });

  const payment = await response.json();
  if (!response.ok) {
    return res.status(502).json({ error: payment.error?.message });
  }

  // 3. Save payment.id against your order, then send the customer to TestPay
  res.json({ checkoutUrl: payment.checkout_url });
});`;

const reactButtonCode = `// PayWithTestPay.jsx
import { useState } from "react";

export default function PayWithTestPay({
  endpoint = "/api/checkout", // YOUR server route from step 2
  body = {},                  // anything your server needs (cart, order id...)
  disabled = false,
  label = "Pay with TestPay",
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    if (disabled || loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Could not start the payment.");
      }
      window.location.href = data.checkoutUrl;
    } catch (e) {
      setError(e.message);
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={start}
        disabled={disabled || loading}
        style={{
          width: "100%",
          padding: "12px 16px",
          border: "1px solid #4ade80",
          borderRadius: 8,
          background: "#0b1410",
          color: "#4ade80",
          font: "600 14px system-ui, sans-serif",
          cursor: disabled || loading ? "not-allowed" : "pointer",
          opacity: disabled || loading ? 0.5 : 1,
        }}
      >
        {loading ? "Opening TestPay..." : label}
      </button>
      {error && <p style={{ color: "#f87171", fontSize: 13 }}>{error}</p>}
      <p style={{ fontSize: 12, opacity: 0.7 }}>
        Test payment. Nothing real is charged.
      </p>
    </div>
  );
}`;

const htmlButtonCode = `<!-- Plain HTML version -->
<button id="tp-pay" class="tp-btn">Pay with TestPay</button>

<style>
  .tp-btn {
    padding: 12px 20px; border: 1px solid #4ade80; border-radius: 8px;
    background: #0b1410; color: #4ade80; font: 600 14px system-ui, sans-serif;
    cursor: pointer;
  }
  .tp-btn:disabled { opacity: .5; cursor: not-allowed; }
</style>

<script>
  document.getElementById("tp-pay").addEventListener("click", async (e) => {
    e.target.disabled = true;
    const res = await fetch("/api/checkout", { method: "POST" });
    const data = await res.json();
    if (data.checkoutUrl) window.location.href = data.checkoutUrl;
    else { alert(data.error || "Could not start the payment."); e.target.disabled = false; }
  });
</script>`;

const confirmCode = `// Called when the customer lands back on your success_url
app.post("/api/confirm", async (req, res) => {
  const order = await getOrder(req.body.orderId); // from YOUR database

  const response = await fetch(
    TESTPAY_URL + "/api/public/v1/payments/" + order.testpayPaymentId,
    { headers: { Authorization: "Bearer " + process.env.TESTPAY_API_KEY } }
  );
  const payment = await response.json();

  // Check all three before you ship anything
  const ok =
    payment.status === "paid" &&
    payment.id === order.testpayPaymentId &&
    payment.amount === order.amountInTC;

  if (ok) await markOrderPaid(order.id);
  res.json({ status: ok ? "paid" : payment.status });
});`;

const webhookCode = `// POST /api/testpay-webhook
import crypto from "node:crypto";
import express from "express";

// IMPORTANT: read the RAW body. If a JSON parser runs first, the signature will not match.
app.post(
  "/api/testpay-webhook",
  express.raw({ type: "*/*", limit: "100kb" }),
  async (req, res) => {
    const rawBody = req.body.toString("utf8");

    if (!verify(rawBody, req.headers["testpay-signature"], process.env.TESTPAY_WEBHOOK_SECRET)) {
      return res.status(401).json({ error: "Bad signature" });
    }

    const event = JSON.parse(rawBody);
    if (event.type === "payment.succeeded") {
      // event.data.reference is the reference you sent when creating the payment
      await markOrderPaid(event.data.reference, event.data.id, event.data.amount);
    }
    if (event.type === "payment.refunded") {
      await cancelOrder(event.data.reference, event.data.id);
    }
    res.json({ received: true }); // anything else makes TestPay retry
  }
);

function verify(rawBody, header, secret) {
  if (!header || !secret) return false;

  // header looks like: t=1700000000,v1=abcdef...
  const parts = {};
  for (const piece of header.split(",")) {
    const i = piece.indexOf("=");
    if (i > 0) parts[piece.slice(0, i).trim()] = piece.slice(i + 1).trim();
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(parts.t + "." + rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1 ?? "");
  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300; // reject replays

  return fresh && a.length === b.length && crypto.timingSafeEqual(a, b);
}`;

const fields = [
    ["amount", "integer", "Required", "Whole TestCoin, at least 1."],
    ["description", "string", "Optional", "Shown to the customer on the pay page. Up to 2000 characters."],
    ["reference", "string", "Optional", "Your own order id, returned in webhooks. Up to 100 characters."],
    ["items", "array", "Optional", "Up to 30 lines shown on the pay page. Each has name (up to 120 characters), quantity (1 to 999), amount (line total in whole TC), and optionally variant (up to 80 characters) and image (https link). Amounts must add up to the payment amount."],
    ["success_url", "string", "Optional", "Where the customer goes after paying. Must be on the website registered for your app."],
    ["cancel_url", "string", "Optional", "Where the customer goes if they cancel. Must be on your app's registered website."],
    ["webhook_url", "string", "Optional", "Public https address that receives payment events."],
    ["expires_in_hours", "integer", "Optional", "1 to 720, or 0 for never. Defaults to 24."],
];

const errors = [
    ["401", "invalid_api_key", "Key missing, wrong or revoked. Send: Authorization: Bearer tp_sk_..."],
    ["400", "invalid_json", "The request body was not valid JSON."],
    ["400", "invalid_amount", "amount must be a whole number of at least 1."],
    ["400", "invalid_expiry", "expires_in_hours must be 0 or between 1 and 720."],
    ["400", "invalid_field", "description and the URLs must be strings."],
    ["400", "invalid_reference", "reference must be a string of up to 100 characters."],
    ["400", "invalid_items", "items must be a list."],
    ["400", "invalid_request", "A value was rejected, for example items that do not add up to amount, or a success_url outside your app's site. The message says which."],
    ["403", "app_paused", "The app was paused in TestPay."],
    ["403", "account_suspended", "The account was suspended."],
    ["404", "not_found", "No payment with that id on your account."],
    ["429", "rate_limited", "Too many requests. Wait a moment and retry."],
    ["500", "server_error", "Something failed on TestPay's side. Safe to retry."],
];

const endpoints = [
    ["POST", "/payments", "Create a payment. Returns checkout_url."],
    ["GET", "/payments", "List your latest 50 payments."],
    ["GET", "/payments/:id", "Get one payment and its status."],
    ["POST", "/payments/:id/pay", "Pay a payment from the key owner's wallet."],
    ["GET", "/wallet", "Balance, address and 10 recent transactions."],
    ["POST", "/transfers", "Send TestCoin to an address (to, amount, description)."],
    ["GET", "/transactions?page=&limit=", "Paginated ledger."],
];

function Code({ children }) {
    return (
        <pre className="overflow-x-auto rounded-lg border bg-card p-4 font-mono text-xs leading-relaxed">
            {children}
        </pre>
    );
}

export default function DocsPage() {
    return (
        <main className="mx-auto max-w-3xl space-y-12 px-4 py-16">
            <header>
                <p className="font-mono text-xs text-primary">$ testpay docs</p>
                <h1 className="mt-2 text-4xl font-bold">Accept TestCoin in your app</h1>
                <p className="mt-3 text-muted-foreground">
                    Any app can take TestPay payments. Your server creates a payment, you send the
                    customer to the checkout link, then you confirm the result before you fulfil the order.
                </p>
            </header>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">How it works</h2>
                <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
                    <li>Your customer clicks Pay with TestPay in your app.</li>
                    <li>Your server creates a payment with your API key and gets back a checkout_url.</li>
                    <li>You redirect the customer to that link. They sign in to their own TestPay account and pay.</li>
                    <li>TestPay sends them to your success_url and sends your server a webhook.</li>
                    <li>Your server confirms the payment is paid, for the right amount, then fulfils the order.</li>
                </ol>
                <p className="text-sm text-muted-foreground">
                    The account that owns the API key is the merchant, and it cannot pay its own payments.
                    Test with a second TestPay account, or an incognito window.
                </p>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">1. Get an API key</h2>
                <p className="text-sm text-muted-foreground">
                    Create an app on the Developers page and copy its key (starts with
                    {" "}<code className="font-mono">tp_sk_</code>). Register your app's website there too.
                    Keep the key on your server, in an environment variable, and never in frontend code.
                    Base URL:
                </p>
                <Code>{BASE_URL}</Code>
                <p className="text-sm text-muted-foreground">
                    Every request needs <code className="font-mono">Authorization: Bearer tp_sk_...</code>.
                    Errors look like{" "}
                    <code className="font-mono">{'{ "error": { "code": "...", "message": "..." } }'}</code>.
                </p>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">2. Create a payment (server)</h2>
                <p className="text-sm text-muted-foreground">
                    Always calculate the amount on your server from your own prices. Never trust an amount sent by the browser.
                </p>
                <div className="divide-y rounded-lg border">
                    {fields.map(([name, type, need, text]) => (
                        <div key={name} className="flex flex-wrap items-baseline gap-3 px-4 py-3">
                            <code className="w-40 font-mono text-sm">{name}</code>
                            <span className="w-16 font-mono text-xs text-muted-foreground">{type}</span>
                            <span className="w-20 text-xs font-semibold text-primary">{need}</span>
                            <span className="flex-1 text-sm text-muted-foreground">{text}</span>
                        </div>
                    ))}
                </div>
                <Code>{createPaymentCode}</Code>
                <p className="text-sm text-muted-foreground">
                    The response includes <code className="font-mono">id</code>,{" "}
                    <code className="font-mono">status</code>, <code className="font-mono">amount</code>,{" "}
                    <code className="font-mono">expires_at</code> and{" "}
                    <code className="font-mono">checkout_url</code>. Store the id with your order.
                </p>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">3. Add the Pay with TestPay button</h2>
                <p className="text-sm text-muted-foreground">
                    The button only calls your own server route from step 2 and redirects to the link it returns.
                    Disable it until your customer's details are complete.
                </p>
                <Code>{reactButtonCode}</Code>
                <Code>{htmlButtonCode}</Code>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">4. Confirm the payment (server)</h2>
                <p className="text-sm text-muted-foreground">
                    Landing on your success_url does not prove the customer paid. Ask TestPay, and check the
                    status, the payment id and the amount before you fulfil the order.
                </p>
                <Code>{confirmCode}</Code>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">5. Receive webhooks</h2>
                <p className="text-sm text-muted-foreground">
                    Webhooks mark orders as paid even if the customer closes the tab after paying. TestPay sends{" "}
                    <code className="font-mono">payment.succeeded</code> and{" "}
                    <code className="font-mono">payment.refunded</code> with the header{" "}
                    <code className="font-mono">TestPay-Signature: t=...,v1=...</code>, where v1 is the
                    HMAC-SHA256 of <code className="font-mono">t + "." + rawBody</code> using your webhook
                    secret. Failed deliveries are retried up to 3 times, so your handler must be safe to run twice.
                    Webhooks only reach public https addresses, not localhost.
                </p>
                <Code>{webhookCode}</Code>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">Endpoints</h2>
                <div className="divide-y rounded-lg border">
                    {endpoints.map(([method, path, text]) => (
                        <div key={method + path} className="flex flex-wrap items-baseline gap-3 px-4 py-3">
                            <span className="w-12 font-mono text-xs font-bold text-primary">{method}</span>
                            <code className="font-mono text-sm">{path}</code>
                            <span className="text-sm text-muted-foreground">{text}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">Errors</h2>
                <div className="divide-y rounded-lg border">
                    {errors.map(([status, code, text]) => (
                        <div key={code} className="flex flex-wrap items-baseline gap-3 px-4 py-3">
                            <span className="w-10 font-mono text-xs font-bold text-primary">{status}</span>
                            <code className="w-44 font-mono text-sm">{code}</code>
                            <span className="flex-1 text-sm text-muted-foreground">{text}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="space-y-3">
                <h2 className="text-xl font-semibold">Before you go live</h2>
                <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                    <li>The API key and webhook secret are environment variables on your server only.</li>
                    <li>success_url and cancel_url use your real https address, not localhost.</li>
                    <li>The amount is calculated on your server.</li>
                    <li>Orders are fulfilled only after the status, payment id and amount are checked.</li>
                    <li>Your webhook handler checks the signature and can safely run twice.</li>
                    <li>You tested with a second TestPay account that has enough TestCoin.</li>
                </ul>
            </section>
        </main>
    );
}