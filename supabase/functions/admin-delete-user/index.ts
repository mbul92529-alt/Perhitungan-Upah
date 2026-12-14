import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json(500, { error: "Server configuration is incomplete" });
  }

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Authentication required" });

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json(401, { error: "Invalid session" });

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: actor, error: actorError } = await adminClient
    .from("profiles")
    .select("id, role")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (actorError || actor?.role !== "admin") {
    return json(403, { error: "Admin permission required" });
  }

  let payload: { user_id?: string };
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON body" });
  }

  const targetId = payload.user_id;
  if (!targetId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) {
    return json(400, { error: "A valid user_id is required" });
  }
  if (targetId === authData.user.id) {
    return json(400, { error: "You cannot delete the account currently in use" });
  }

  const { data: target, error: targetError } = await adminClient
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", targetId)
    .maybeSingle();

  if (targetError) return json(500, { error: "Could not verify target account" });
  if (!target) return json(404, { error: "Account profile not found" });

  if (target.role === "admin") {
    const { count, error: countError } = await adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if (countError) return json(500, { error: "Could not verify administrator count" });
    if ((count ?? 0) <= 1) {
      return json(409, { error: "The last administrator account cannot be deleted" });
    }
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetId);
  if (deleteError) return json(500, { error: deleteError.message });

  return json(200, { success: true, deleted_user_id: targetId });
});
