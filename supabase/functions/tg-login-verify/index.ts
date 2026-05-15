const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-max-age": "86400",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "content-type": "application/json" } });

const createSessionViaPasswordGrant = async (supabaseUrl: string, apiKey: string, email: string, password: string) => {
  const url = `${supabaseUrl}/auth/v1/token?grant_type=password`;
  const res = await fetch(url, {
    method: "POST",
    headers: { apikey: apiKey, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`auth_token_failed:${res.status}`);
  const access_token = String(data?.access_token ?? "");
  const refresh_token = String(data?.refresh_token ?? "");
  if (!access_token || !refresh_token) throw new Error("auth_token_missing");
  return { access_token, refresh_token };
};

export default async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRole = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "") || (Deno.env.get("SERVICE_ROLE_KEY") ?? "");
    if (!supabaseUrl || !serviceRole) return json(500, { error: "missing_supabase_service_role" });

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, serviceRole);

    const body = await req.json().catch(() => null);
    const username = String(body?.username ?? "").trim().replace(/^@/, "");
    const password = String(body?.password ?? "");

    if (!username || !password) return json(400, { error: "invalid_request" });

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("id, username, telegram_id")
      .ilike("username", username)
      .single();
    if (pErr || !profile) return json(400, { error: "invalid_credentials" });

    const email = `${String((profile as any).telegram_id)}@exoduschk.com`;
    const session = await createSessionViaPasswordGrant(supabaseUrl, serviceRole, email, password);

    return json(200, { ok: true, session });
  } catch (_e) {
    return json(500, { error: "internal_error" });
  }
};
