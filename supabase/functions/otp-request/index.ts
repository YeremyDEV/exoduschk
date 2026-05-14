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

const botSendMessage = async (token: string, chatId: string, text: string) => {
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!res.ok) throw new Error(`telegram_send_failed:${res.status}`);
};

export default async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    if (!supabaseUrl || !anonKey) return json(500, { error: "missing_supabase_env" });
    if (!botToken) return json(500, { error: "missing_telegram_bot_token" });

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });

    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userRes.user) return json(401, { error: "unauthorized" });
    const userId = userRes.user.id;

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("otp_enabled, telegram_verified, telegram_chat_id, telegram_id")
      .eq("id", userId)
      .single();
    if (pErr || !profile) return json(400, { error: "profile_missing" });
    if (!profile.otp_enabled) return json(400, { error: "otp_not_enabled" });
    if (!profile.telegram_verified || !profile.telegram_chat_id) return json(400, { error: "telegram_not_connected" });

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await sha256Hex(code);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("otp_challenges").insert([
      {
        user_id: userId,
        code_hash: codeHash,
        expires_at: expiresAt,
      },
    ]);
    if (insErr) return json(400, { error: "otp_insert_failed" });

    const message =
      `EXODUSCHK OTP\n\n` +
      `Telegram ID: ${String(profile.telegram_id)}\n` +
      `Code: ${code}\n` +
      `Expires: 5 minutes`;

    await botSendMessage(botToken, String(profile.telegram_chat_id), message);
    return json(200, { ok: true });
  } catch (_e) {
    return json(500, { error: "internal_error" });
  }
};
