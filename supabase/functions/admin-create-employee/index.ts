// Supabase Edge Function: admin-create-employee
// Deploy dengan secrets SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
// Jangan pernah memasukkan SERVICE_ROLE_KEY ke frontend atau repository.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const callerClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: userError } = await callerClient.auth.getUser();
    if (userError || !user) return json({ error: "Sesi login tidak valid" }, 401);

    const admin = createClient(url, service);
    const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single();
    if (profile?.role !== "admin") return json({ error: "Hanya admin yang diizinkan" }, 403);

    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const job = String(body.job || "").trim();
    const wage_type = body.wage_type === "monthly" ? "monthly" : "daily";
    const wage_rate = Number(body.wage_rate);
    if (!name || !email || password.length < 10 || !Number.isFinite(wage_rate) || wage_rate < 0) {
      return json({ error: "Nama, email, password minimal 10 karakter, dan tarif upah valid wajib diisi." }, 400);
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { full_name: name }
    });
    if (createError || !created.user) return json({ error: createError?.message || "Gagal membuat akun" }, 400);

    const { data: employee, error: employeeError } = await admin.from("employees")
      .insert({ name, job, wage_type, wage_rate }).select("id").single();
    if (employeeError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return json({ error: employeeError.message }, 400);
    }

    const { error: profileError } = await admin.from("profiles").insert({
      id: created.user.id, full_name: name, role: "employee", employee_id: employee.id
    });
    if (profileError) {
      await admin.from("employees").delete().eq("id", employee.id);
      await admin.auth.admin.deleteUser(created.user.id);
      return json({ error: profileError.message }, 400);
    }
    return json({ success: true, employee_id: employee.id, user_id: created.user.id });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Kesalahan server" }, 500);
  }
});
