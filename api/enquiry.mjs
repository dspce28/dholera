import { createHash } from "node:crypto";

/**
 * POST /api/enquiry  {name, email, interest}
 * Emails one enquiry through Resend. Answers 200 only once Resend has accepted it.
 *
 * Environment: RESEND_API_KEY, ENQUIRY_TO (your inbox), ENQUIRY_FROM (a sender on a domain verified in Resend).
 * Logs never contain a visitor's details.
 */

const MAX_BODY = 4096;
const reply = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** One trimmed line of text, or "" when it is missing, too long or not text. */
const line = (value, max) => {
  if (typeof value !== "string") return "";
  const text = value.replace(/[\p{Cc}\u2028\u2029]+/gu, " ").trim();
  return text.length <= max ? text : "";
};

/** Browsers always send Origin on a POST, so this keeps other sites' pages from using the form. */
function sameOrigin(request) {
  try {
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || new URL(request.url).host;
    return new URL(request.headers.get("origin")).host === host;
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!sameOrigin(request)) return reply(403, { error: "forbidden" });
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || "")) return reply(415, { error: "json_only" });
  if (Number(request.headers.get("content-length")) > MAX_BODY) return reply(413, { error: "too_large" });

  let data;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return reply(413, { error: "too_large" });
    data = JSON.parse(raw);
  } catch {
    return reply(400, { error: "invalid_json" });
  }

  const name = line(data?.name, 120), email = line(data?.email, 254), interest = line(data?.interest, 60);
  const fields = [];
  if (!name) fields.push("name");
  if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(email)) fields.push("email");
  if (!interest) fields.push("interest");
  if (fields.length) return reply(400, { error: "invalid_fields", fields });

  const { RESEND_API_KEY, ENQUIRY_TO, ENQUIRY_FROM } = process.env;
  if (!RESEND_API_KEY || !ENQUIRY_TO || !ENQUIRY_FROM) {
    console.error("[enquiry] not configured: set RESEND_API_KEY, ENQUIRY_TO and ENQUIRY_FROM");
    return reply(503, { error: "not_configured" });
  }

  const message = JSON.stringify({
    from: ENQUIRY_FROM,
    to: [ENQUIRY_TO],
    reply_to: email,
    subject: `Vibrant Valley enquiry from ${name}`,
    text: `Name: ${name}\nEmail: ${email}\nInterested in: ${interest}\n\nReply to this email to answer them directly.`
  });

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "User-Agent": "vibrant-valley-enquiry/1.0",
        // Same details within 24 hours = same email, so retrying after a timeout cannot send it twice.
        "Idempotency-Key": "enquiry/" + createHash("sha256").update(message).digest("hex")
      },
      body: message,
      signal: AbortSignal.timeout(10_000)
    });
    if (res.ok) return reply(200, { ok: true });
    // Only the error's name: Resend's messages can quote email addresses.
    const problem = await res.json().catch(() => ({}));
    console.error("[enquiry] Resend refused the email:", res.status, problem?.name || "unknown");
  } catch (err) {
    console.error("[enquiry] could not reach Resend:", err.name);
  }
  return reply(502, { error: "not_sent" });
}
