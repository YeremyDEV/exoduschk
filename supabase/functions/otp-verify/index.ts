import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "content-type": "application/json" } });

const sha256Hex = async (input: string) => {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

export default async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    if (!supabaseUrl || !anonKey) return json(500, { error: "missing_supabase_env" });

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });

    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userRes.user) return json(401, { error: "unauthorized" });
    const userId = userRes.user.id;

    const body = await req.json().catch(() => null);
    const code = String(body?.code ?? "").trim();
    if (!/^\d{6}$/.test(code)) return json(400, { error: "invalid_code" });

    const nowIso = new Date().toISOString();

    const { data: challenges, error: chErr } = await supabase
      .from("otp_challenges")
      .select("*")
      .eq("user_id", userId)
      .is("consumed_at", null)
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(1);
    if (chErr || !challenges || challenges.length === 0) return json(400, { error: "no_active_challenge" });

    const active = challenges[0] as any;
    const codeHash = await sha256Hex(code);
    if (String(active.code_hash) !== String(codeHash)) return json(400, { error: "wrong_code" });

    const { error: updErr } = await supabase
      .from("otp_challenges")
      .update({ consumed_at: nowIso })
      .eq("id", active.id);
    if (updErr) return json(400, { error: "consume_failed" });

    const { error: pUpdErr } = await supabase
      .from("profiles")
      .update({ last_otp_verified_at: nowIso })
      .eq("id", userId);
    if (pUpdErr) return json(400, { error: "profile_update_failed" });

    return json(200, { ok: true });
  } catch (_e) {
    return json(500, { error: "internal_error" });
  }
};
