const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-max-age": "86400",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "content-type": "application/json" } });

const sha256Hex = async (input: string) => {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

const derivePassword = async (telegramId: string, pepper: string) => {
  const hex = await sha256Hex(`${telegramId}:${pepper}`);
  return `Exo_${hex.slice(0, 24)}!`;
};

export default async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRole = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "") || (Deno.env.get("SERVICE_ROLE_KEY") ?? "");
    const pepper = Deno.env.get("AUTH_PEPPER") ?? "";
    if (!supabaseUrl || !serviceRole) return json(500, { error: "missing_supabase_service_role" });
    if (!pepper) return json(500, { error: "missing_auth_pepper" });

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, serviceRole);

    const body = await req.json().catch(() => null);
    const telegramId = String(body?.telegramId ?? "").trim();
    const username = String(body?.username ?? "").trim().replace(/^@/, "");
    const keyCode = String(body?.keyCode ?? "").trim();

    if (!telegramId || !username || !keyCode) return json(400, { error: "missing_fields" });

    const { data: exists } = await supabase
      .from("profiles")
      .select("id")
      .or(`telegram_id.eq.${telegramId},username.eq.${username}`)
      .limit(1);
    if (exists && exists.length > 0) return json(400, { error: "already_registered" });

    const { data: license, error: licErr } = await supabase
      .from("licenses")
      .select("*")
      .eq("key", keyCode)
      .eq("status", "AVAILABLE")
      .single();
    if (licErr || !license) return json(400, { error: "invalid_or_used_license" });

    const { data: plan, error: planErr } = await supabase.from("plans").select("*").eq("id", license.plan_id).single();
    if (planErr) return json(400, { error: "plan_lookup_failed" });

    const planName = String(plan?.name ?? "FREE").toUpperCase();
    const subscription_status = planName === "PREMIUM" ? "PREMIUM" : planName === "LIFETIME" ? "LIFETIME" : "FREE";
    const credits = subscription_status === "PREMIUM" ? 2000 : subscription_status === "LIFETIME" ? 99999 : 0;

    const email = `${telegramId}@exoduschk.com`;
    const password = await derivePassword(telegramId, pepper);

    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, telegram_id: telegramId },
    });
    if (createErr || !created?.user) return json(400, { error: "auth_create_failed" });

    const userId = created.user.id;

    const profilePayload = {
      id: userId,
      username,
      telegram_id: telegramId,
      balance: 0,
      subscription_status,
      credits,
      otp_enabled: true,
      telegram_verified: false,
      role: "USER",
      created_at: new Date().toISOString(),
    };

    const { error: profErr } = await supabase.from("profiles").insert([profilePayload]);
    if (profErr) {
      await supabase.auth.admin.deleteUser(userId);
      return json(400, { error: "profile_insert_failed" });
    }

    const { error: licUpdErr } = await supabase
      .from("licenses")
      .update({ status: "ASSIGNED", assigned_user_id: userId, updated_at: new Date().toISOString() })
      .eq("id", license.id)
      .eq("status", "AVAILABLE");
    if (licUpdErr) return json(400, { error: "license_update_failed" });

    return json(200, { ok: true });
  } catch (_e) {
    return json(500, { error: "internal_error" });
  }
};
