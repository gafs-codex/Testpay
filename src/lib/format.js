export function formatAmount(amount) {
    const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
    return `${sign}${Math.abs(amount).toLocaleString()}`;
}

// Outgoing = red, incoming = green
export function amountColor(amount) {
    return amount < 0 ? "text-destructive" : "text-primary";
}

export const shortId = (id) => id.slice(0, 8);

export function statusClass(status) {
    if (["paid", "success", "approved", "resolved"].includes(status)) return "bg-primary/10 text-primary";
    if (["canceled", "failed", "rejected"].includes(status)) return "bg-destructive/10 text-destructive";
    if (status === "investigating") return "bg-amber-500/10 text-amber-500";
    return "bg-secondary text-muted-foreground"; // pending, open
}