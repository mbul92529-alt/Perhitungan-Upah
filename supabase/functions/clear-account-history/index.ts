// Supabase Edge Function: clear-account-history
// Deletes only processed approval-history rows. It never deletes Auth users,
// profiles, employees, attendance, or payroll records.
// Required secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed." });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json(401, { error: "Sesi Admin tidak ditemukan." });
  }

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
  if (callerError || !callerData.user) {
    return json(401, { error: "Sesi login tidak valid." });
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", callerData.user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    return json(403, { error: "Hanya Admin perusahaan yang boleh membersihkan riwayat." });
  }

  const { data: deletedRows, error: deleteError } = await adminClient
    .from("account_requests")
    .delete()
    .in("status", ["approved", "rejected"])
    .select("user_id");

  if (deleteError) {
    return json(500, { error: "Gagal membersihkan riwayat: " + deleteError.message });
  }

  return json(200, {
    success: true,
    deleted_count: deletedRows?.length || 0,
    preserved: ["auth.users", "profiles", "employees", "attendance", "payroll"],
  });
});
