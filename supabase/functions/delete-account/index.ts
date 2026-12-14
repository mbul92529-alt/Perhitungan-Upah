// Supabase Edge Function: delete-account
// Required secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json(401, { error: "Sesi Admin tidak ditemukan." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json(500, { error: "Konfigurasi rahasia Supabase belum lengkap." });
  }

  const token = authHeader.slice("Bearer ".length);
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser(token);
  if (callerError || !callerData.user) return json(401, { error: "Sesi login tidak valid." });

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerProfile, error: profileError } = await adminClient
    .from("profiles").select("role").eq("id", callerData.user.id).maybeSingle();
  if (profileError || callerProfile?.role !== "admin") {
    return json(403, { error: "Hanya Admin perusahaan yang boleh menghapus akun." });
  }

  let payload: { user_id?: string };
  try { payload = await req.json(); } catch { return json(400, { error: "Format permintaan tidak valid." }); }
  const targetId = payload.user_id;
  if (!targetId || typeof targetId !== "string") return json(400, { error: "ID akun target wajib diisi." });
  if (targetId === callerData.user.id) return json(400, { error: "Admin yang sedang login tidak boleh menghapus akunnya sendiri." });

  const { data: targetProfile, error: targetProfileError } = await adminClient
    .from("profiles").select("role").eq("id", targetId).maybeSingle();
  if (targetProfileError) return json(500, { error: "Gagal memeriksa profil akun target." });
  if (targetProfile?.role === "admin") return json(403, { error: "Akun Admin tidak dapat dihapus dari fitur ini." });

  // Menghapus auth user akan menghapus data profil/permintaan yang memiliki FK ON DELETE CASCADE.
  // Data employees, attendance, dan payroll tidak dihapus oleh fungsi ini.
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetId);
  if (deleteError) return json(400, { error: deleteError.message });
  return json(200, { success: true });
});
