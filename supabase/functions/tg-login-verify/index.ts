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
    const pepper = Deno.env.get("AUTH_PEPPER") ?? "";
    if (!supabaseUrl || !serviceRole) return json(500, { error: "missing_supabase_service_role" });
    if (!pepper) return json(500, { error: "missing_auth_pepper" });

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, serviceRole);

    const body = await req.json().catch(() => null);
    const telegramId = String(body?.telegramId ?? "").trim();
    const username = String(body?.username ?? "").trim().replace(/^@/, "");
    const code = String(body?.code ?? "").trim();
    const challengeId = String(body?.challengeId ?? "").trim();

    if (!telegramId || !username || !/^\d{6}$/.test(code)) return json(400, { error: "invalid_request" });

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("id, username, telegram_id")
      .eq("telegram_id", telegramId)
      .single();
    if (pErr || !profile) return json(400, { error: "invalid_credentials" });
    if (String(profile.username) !== username) return json(400, { error: "invalid_credentials" });

    const nowIso = new Date().toISOString();

    let q = supabase
      .from("otp_challenges")
      .select("*")
      .eq("telegram_id", telegramId)
      .is("consumed_at", null)
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(1);
    if (challengeId) q = q.eq("id", challengeId);
    const { data: challenges, error: chErr } = await q;
    if (chErr || !challenges || challenges.length === 0) return json(400, { error: "no_active_challenge" });

    const active = challenges[0] as any;
    const codeHash = await sha256Hex(code);
    if (String(active.code_hash) !== String(codeHash)) return json(400, { error: "wrong_code" });

    const { error: updErr } = await supabase.from("otp_challenges").update({ consumed_at: nowIso }).eq("id", active.id);
    if (updErr) return json(400, { error: "consume_failed" });

    const { error: pUpdErr } = await supabase.from("profiles").update({ last_otp_verified_at: nowIso }).eq("id", profile.id);
    if (pUpdErr) return json(400, { error: "profile_update_failed" });

    const password = await derivePassword(telegramId, pepper);
    await supabase.auth.admin.updateUserById(profile.id, { password });

    const email = `${telegramId}@exoduschk.com`;
    const session = await createSessionViaPasswordGrant(supabaseUrl, serviceRole, email, password);

    return json(200, { ok: true, session });
  } catch (_e) {
    return json(500, { error: "internal_error" });
  }
};
