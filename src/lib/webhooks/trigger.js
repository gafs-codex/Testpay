export function triggerWebhooks(paymentId) {
    if (!paymentId) return;
    fetch("/api/webhooks/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId }),
        keepalive: true, // survives the success_url redirect
    }).catch(() => { }); // retries happen from the server
}