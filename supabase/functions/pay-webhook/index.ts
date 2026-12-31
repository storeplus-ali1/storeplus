// Store Plus — payment webhook (isolated layer, not wired to orders yet)
// Verifies an HMAC-SHA256 signature over the raw body, records every event idempotently,
// and updates the matching payment_intent status. It never changes orders.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const enc = new TextEncoder();

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-signature, x-provider",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};


function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

async function hmac(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return new Response("method not allowed", { status: 405, headers: CORS });

  const raw = await req.text();
  const secret = Deno.env.get("PAYMENT_WEBHOOK_SECRET") || "";
  const sent = (req.headers.get("x-signature") || "").trim().toLowerCase();
  const expected = secret ? await hmac(secret, raw) : "";
  const ok = !!secret && !!sent && safeEqual(sent, expected);

  let payload: Record<string, unknown> = {};
  try { payload = JSON.parse(raw); } catch { payload = { unparsed: raw.slice(0, 2000) }; }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const provider = String(payload.provider || req.headers.get("x-provider") || "unknown");
  const eventId = payload.event_id ? String(payload.event_id) : null;
  const providerRef = payload.intent_ref ? String(payload.intent_ref) : null;

  // Reject unsigned traffic without storing attacker-controlled rows.
  if (!ok) return new Response(JSON.stringify({ error: "bad_signature" }), { status: 401, headers: { ...CORS, "Content-Type": "application/json" } });

  let intentId: string | null = null;
  if (providerRef) {
    const { data: intent } = await admin
      .from("payment_intents")
      .select("id")
      .eq("provider", provider)
      .eq("provider_ref", providerRef)
      .maybeSingle();
    intentId = intent ? (intent as { id: string }).id : null;
  }

  const { error: insErr } = await admin.from("payment_events").insert({
    provider,
    provider_event_id: eventId,
    intent_id: intentId,
    signature_ok: true,
    payload,
  });
  // Duplicate event id = already processed; treat as success (idempotent).
  if (insErr && !/duplicate key/i.test(insErr.message)) {
    return new Response(JSON.stringify({ error: "store_failed" }), { status: 500, headers: { ...CORS, "Content-Type": "application/json" } });
  }

  const status = payload.status ? String(payload.status) : null;
  if (intentId && status) {
    await admin
      .from("payment_intents")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", intentId);
  }

  return new Response(JSON.stringify({ received: true, intent: intentId, status }), {
    status: 200,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
});
