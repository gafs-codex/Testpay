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
    if (["paid", "success", "approved", "resolved", "delivered"].includes(status)) return "bg-primary/10 text-primary";
    if (["canceled", "failed", "rejected"].includes(status)) return "bg-destructive/10 text-destructive";
    if (["investigating", "expired"].includes(status)) return "bg-amber-500/10 text-amber-500";
    if (status === "refunded") return "bg-sky-500/10 text-sky-400";
    return "bg-secondary text-muted-foreground"; // pending, open
}

// A pending payment past its expiry counts as expired
export function effectiveStatus(payment) {
    if (payment.status === "pending" && payment.expires_at && new Date(payment.expires_at) < new Date()) {
        return "expired";
    }
    return payment.status;
}

export function timeAgo(value) {
    const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

export const appStatusClass = (status) =>
    status === "active" ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-500";