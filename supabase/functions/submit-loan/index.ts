import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    const required = ["registration_number","full_name","nim","phone","position","planned_start_date","planned_end_date","purpose"];
    for (const key of required) if (!String(body[key] ?? "").trim()) return json({ error: `Field ${key} wajib diisi.` }, 400);
    if (!/^\d{6,20}$/.test(String(body.nim))) return json({ error: "Format NIM tidak valid." }, 400);
    if (String(body.planned_end_date) < String(body.planned_start_date)) return json({ error: "Tanggal selesai harus setelah tanggal mulai." }, 400);

    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(url, serviceKey, { auth: { persistSession: false } });

    // Prevent multiple simultaneously open requests for the same NIM.
    const { data: existingUser } = await db.from("users").select("id").eq("nim", String(body.nim)).limit(20);
    if (existingUser?.length) {
      const ids = existingUser.map((u: {id:string}) => u.id);
      const { data: openRequests } = await db.from("loan_requests").select("id,status")
        .in("user_id", ids).in("status", ["PENDING","APPROVED","ACTIVE"]);
      if (openRequests?.length) return json({ error: "Masih ada pengajuan yang belum selesai untuk NIM tersebut." }, 409);
    }

    const { data, error } = await db.rpc("submit_loan_request", { payload: body });
    if (error) throw error;
    return json({ success: true, ...data });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Terjadi kesalahan saat menyimpan pengajuan." }, 400);
  }
});
