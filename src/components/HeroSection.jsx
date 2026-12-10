import Link from "next/link";

export default function HeroSection() {
    const spanWord = [
        "$ curl -X POST /api/public/v1/payments \\",
        '  -H "Authorization: Bearer tp_sk_…" \\',
        `  -d '{"amount": 250, "reference": "order_42", "items": […]}'`,
    ];

    const steps = [
        { id: "01", header: "Sign up", text: "You get a wallet with its own address, instantly." },
        { id: "02", header: "Claim TestCoin", text: "Tap the faucet for 1,000 TC every 6 hours." },
        { id: "03", header: "Connect your app", text: "Register your app, copy its API key and create payments from your server." },
        { id: "04", header: "Get the webhook", text: "A signed payment.succeeded event hits your app." },
    ];

    const features = [
        {
            tag: "apps",
            header: "Connect any app",
            text: "Register an app, get a tp_sk_ key and send customers to a hosted checkout. It works with any stack, from Next.js to Express.",
        },
        {
            tag: "checkout",
            header: "Customers see what they buy",
            text: "Send line items with names, variants, images and amounts. They appear on the pay page before the customer pays.",
        },
        {
            tag: "webhooks",
            header: "Signed webhooks",
            text: "payment.succeeded and payment.refunded events carry an HMAC signature and are retried if your server is down.",
        },
        {
            tag: "safety",
            header: "Locked to your site",
            text: "Success and cancel links must be on the website you registered, so nobody can redirect your customers elsewhere.",
        },
        {
            tag: "wallet",
            header: "Wallet, faucet and card",
            text: "Every account gets a wallet address, a free TestCoin faucet and a demo virtual card for testing.",
        },
        {
            tag: "tools",
            header: "Refunds, receipts and alerts",
            text: "Refund a payment, download receipts, browse the explorer and get notified when money moves.",
        },
    ];

    return (
        <>
            <section className="bg-grid border-b border-border">
                <div className="mx-auto grid w-full max-w-[1600px] items-center gap-12 px-5 py-16 sm:px-6 md:py-28 lg:grid-cols-2 lg:px-10">
                    {/* Left column */}
                    <div>
                        <p className="font-mono text-xs text-primary">
                            {"// stripe test mode, but it's yours"}
                        </p>

                        <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
                            Fake money.
                            <br />
                            Real payment flows.
                        </h1>

                        <p className="mt-6 max-w-md text-base text-muted-foreground sm:text-lg">
                            Give your portfolio apps a working checkout. Connect any app with one API key,
                            then let customers pay from their own wallet. Wallets, a faucet, payment links,
                            signed webhooks and a clean REST API, all in TestCoin.
                        </p>

                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link
                                href="/register"
                                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-glow transition hover:brightness-110 font-sans sm:px-8"
                            >
                                Claim 1,000 TestCoin
                            </Link>

                            <Link
                                href="/docs"
                                className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-6 text-sm font-medium transition hover:bg-accent hover:text-accent-foreground sm:px-8"
                            >
                                Connect your app
                            </Link>
                        </div>
                    </div>

                    {/* Right column: API terminal */}
                    <div className="min-w-0 rounded-xl border border-border bg-card p-5 font-mono text-xs leading-relaxed shadow-glow md:p-8">
                        <div className="space-y-1 text-muted-foreground">
                            {spanWord.map((word, index) => (
                                <div key={index} className="break-words">
                                    {word}
                                </div>
                            ))}
                        </div>

                        <div className="mt-6 text-foreground">
                            {"{"}
                            <div className="pl-4">
                                <p>
                                    "id": <span className="text-primary">"3f9c…"</span>,
                                </p>
                                <p>
                                    "status": <span className="text-warning">"pending"</span>,
                                </p>
                                <p>
                                    "amount": <span className="text-primary">250</span>,
                                </p>
                                <p className="break-all">
                                    "checkout_url": (
                                    <span className="text-primary">"https://…/pay/3f9c…"</span>
                                    )
                                </p>
                            </div>
                            {"}"}
                        </div>

                        <p className="mt-6 text-primary">
                            → webhook&nbsp; payment.succeeded&nbsp; 200 OK
                        </p>
                    </div>
                </div>
            </section>

            {/* How it works */}
            <section className="mx-auto grid max-w-6xl gap-px overflow-hidden px-4 py-16 sm:grid-cols-2 md:py-20 lg:grid-cols-4">
                {steps.map((step) => (
                    <div key={step.id} className="border-l p-6">
                        <p className="font-mono text-xs text-primary">{step.id}</p>
                        <h3 className="mt-3 font-semibold">{step.header}</h3>
                        <p className="mt-2 font-sans text-sm text-muted-foreground">{step.text}</p>
                    </div>
                ))}
            </section>

            {/* Features */}
            <section className="border-t border-border">
                <div className="mx-auto max-w-6xl px-4 py-16 md:py-20">
                    <p className="font-mono text-xs text-primary">{"// what you get"}</p>
                    <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                        Everything a checkout needs
                    </h2>
                    <p className="mt-3 max-w-xl text-muted-foreground">
                        Build the whole flow, from the pay button to the confirmed order, without touching real money.
                    </p>

                    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {features.map((feature) => (
                            <div key={feature.tag} className="rounded-xl border border-border bg-card p-5">
                                <p className="font-mono text-[10px] uppercase tracking-widest text-primary">
                                    {feature.tag}
                                </p>
                                <h3 className="mt-3 font-semibold">{feature.header}</h3>
                                <p className="mt-2 font-sans text-sm text-muted-foreground">{feature.text}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <footer className="border-t py-8 text-center font-mono text-xs text-muted-foreground">
                TestPay · test money only · no real funds are ever moved
            </footer>
        </>
    );
}