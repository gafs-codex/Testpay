import crypto from "node:crypto";
import dns from "node:dns";
import https from "node:https";
import net from "node:net";

const TIMEOUT_MS = 8000;

function isPrivateV4(ip) {
    const [a, b] = ip.split(".").map(Number);
    return (
        a === 0 || a === 10 || a === 127 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 192 && b === 0) ||
        (a === 198 && (b === 18 || b === 19)) ||
        a >= 224
    );
}

function isPrivateV6(ip) {
    const v = ip.toLowerCase();
    if (v === "::" || v === "::1") return true;

    const dotted = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (dotted) return isPrivateV4(dotted[1]);

    const hex = v.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
        const hi = parseInt(hex[1], 16);
        const lo = parseInt(hex[2], 16);
        return isPrivateV4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }

    const first = parseInt(v.split(":")[0] || "0", 16);
    return (
        (first & 0xfe00) === 0xfc00 || // fc00::/7 unique local
        (first & 0xffc0) === 0xfe80 || // fe80::/10 link local
        (first & 0xff00) === 0xff00 // multicast
    );
}

function isPrivateAddress(ip) {
    const family = net.isIP(ip);
    if (family === 4) return isPrivateV4(ip);
    if (family === 6) return isPrivateV6(ip);
    return true; // unknown format: refuse
}

// Runs at connection time, so a hostname can't switch to an internal address after a check
function guardedLookup(hostname, options, callback) {
    dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
        if (error) return callback(error);
        if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) {
            return callback(new Error("Webhook URLs can't point to private or internal addresses."));
        }
        if (options.all) return callback(null, addresses);
        return callback(null, addresses[0].address, addresses[0].family);
    });
}

function post(urlString, body, headers) {
    return new Promise((resolve, reject) => {
        let url;
        try {
            url = new URL(urlString);
        } catch {
            return reject(new Error("The webhook URL is not valid."));
        }
        if (url.protocol !== "https:") return reject(new Error("Webhook URLs must use https."));
        if (url.username || url.password) return reject(new Error("Webhook URLs can't contain credentials."));

        const host = url.hostname.replace(/^\[|\]$/g, "");
        if (net.isIP(host) && isPrivateAddress(host)) {
            return reject(new Error("Webhook URLs can't point to private or internal addresses."));
        }

        const request = https.request(
            {
                hostname: host,
                port: url.port || 443,
                path: url.pathname + url.search,
                method: "POST",
                headers: { ...headers, "Content-Length": Buffer.byteLength(body) },
                timeout: TIMEOUT_MS,
                lookup: guardedLookup,
            },
            (response) => {
                response.resume(); // we don't read the reply body
                response.on("end", () => resolve({ status: response.statusCode }));
            }
        );
        request.on("timeout", () => request.destroy(new Error("The server didn't respond within 8 seconds.")));
        request.on("error", reject);
        request.end(body);
    });
}

export function sign(secret, timestamp, body) {
    return crypto.createHmac("sha256", secret).update(timestamp + "." + body, "utf8").digest("hex");
}

async function deliverOne(admin, row) {
    const body = JSON.stringify({ id: "evt_" + row.id, ...row.payload });
    const timestamp = String(Math.floor(Date.now() / 1000));

    let ok = false;
    let status = null;
    let message = null;
    try {
        const response = await post(row.url, body, {
            "Content-Type": "application/json",
            "User-Agent": "TestPay-Webhooks/1.0",
            "TestPay-Event": row.event,
            "TestPay-Signature": "t=" + timestamp + ",v1=" + sign(row.secret, timestamp, body),
        });
        status = response.status;
        ok = status >= 200 && status < 300; // redirects count as failures
        if (!ok) message = "Your server responded with HTTP " + status;
    } catch (error) {
        message = error?.message ?? "Delivery failed.";
    }

    await admin.rpc("record_webhook_result", { p_id: row.id, p_ok: ok, p_status: status, p_error: message });
    return ok;
}

export async function deliverPending(admin, { paymentId = null } = {}) {
    const { data, error } = await admin.rpc("claim_webhook_deliveries", { p_limit: 10, p_payment_id: paymentId });
    if (error) throw error;

    const rows = data ?? [];
    const results = await Promise.all(rows.map((row) => deliverOne(admin, row)));
    return { attempted: rows.length, delivered: results.filter(Boolean).length };
}