import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { nim, phone_last4 } = await req.json();
    if (!/^\d{6,20}$/.test(String(nim ?? "")) || !/^\d{4}$/.test(String(phone_last4 ?? "")))
      return json({ error: "Masukkan NIM dan empat digit terakhir nomor telepon." }, 400);

    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const ipHash = await sha256(forwarded + (Deno.env.get("LOOKUP_SALT") ?? "vissim-lookup"));
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

    // Simple persisted rate limit: maximum 8 attempts per IP per 15-minute window.
    const { data: attempt } = await db.from("lookup_attempts").select("*").eq("ip_hash", ipHash).maybeSingle();
    const now = Date.now();
    if (attempt && now - new Date(attempt.window_started_at).getTime() < 15 * 60 * 1000 && attempt.attempts >= 8)
      return json({ error: "Terlalu banyak percobaan. Silakan coba lagi 15 menit kemudian." }, 429);
    if (attempt && now - new Date(attempt.window_started_at).getTime() < 15 * 60 * 1000) {
      await db.from("lookup_attempts").update({ attempts: attempt.attempts + 1 }).eq("ip_hash", ipHash);
    } else {
      await db.from("lookup_attempts").upsert({ ip_hash: ipHash, attempts: 1, window_started_at: new Date().toISOString() });
    }

    const { data: users, error: ue } = await db.from("users").select("id,full_name,nim,phone").eq("nim", String(nim)).limit(20);
    if (ue) throw ue;
    const matching = (users ?? []).filter((u: {phone:string}) => String(u.phone).replace(/\D/g, "").endsWith(String(phone_last4)));
    if (!matching.length) return json({ records: [] });
    const ids = matching.map((u: {id:string}) => u.id);
    const { data: loans, error: le } = await db.from("loan_requests")
      .select("id,registration_number,software_name,request_date,status,rejection_reason,user_id,license_activations(approval_date,activation_date,expiration_date)")
      .in("user_id", ids).order("created_at", { ascending: false });
    if (le) throw le;

    const safe = (loans ?? []).map((r: any) => {
      const u = matching.find((x: any) => x.id === r.user_id);
      const a = Array.isArray(r.license_activations) ? r.license_activations[0] : r.license_activations;
      return {
        name: u?.full_name, nim: u?.nim, registration_number: r.registration_number,
        software_name: r.software_name, request_date: r.request_date, status: r.status,
        rejection_reason: r.rejection_reason, approval_date: a?.approval_date ?? null,
        activation_date: a?.activation_date ?? null, expiration_date: a?.expiration_date ?? null,
      };
    });
    return json({ records: safe });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Pencarian gagal." }, 400);
  }
});
