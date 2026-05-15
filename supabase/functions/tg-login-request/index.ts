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

const botSendMessage = async (token: string, chatId: string, text: string) => {
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`telegram_send_failed:${res.status}`);
  } finally {
    clearTimeout(timeout);
  }
};

export default async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRole = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "") || (Deno.env.get("SERVICE_ROLE_KEY") ?? "");
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    if (!supabaseUrl || !serviceRole) return json(500, { error: "missing_supabase_service_role" });
    if (!botToken) return json(500, { error: "missing_telegram_bot_token" });

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, serviceRole);

    const body = await req.json().catch(() => null);
    const telegramId = String(body?.telegramId ?? "").trim();
    const username = String(body?.username ?? "").trim().replace(/^@/, "");
    if (!telegramId || !username) return json(400, { error: "missing_fields" });

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("id, username, telegram_id, telegram_chat_id, telegram_verified")
      .eq("telegram_id", telegramId)
      .single();
    if (pErr || !profile) return json(400, { error: "invalid_credentials" });
    if (String(profile.username) !== username) return json(400, { error: "invalid_credentials" });
    if (!profile.telegram_verified || !profile.telegram_chat_id) return json(400, { error: "telegram_not_connected" });

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await sha256Hex(code);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const { data: inserted, error: insErr } = await supabase
      .from("otp_challenges")
      .insert([{ telegram_id: telegramId, code_hash: codeHash, expires_at: expiresAt }])
      .select("id")
      .single();
    if (insErr || !inserted) return json(400, { error: "otp_insert_failed" });

    const message =
      `EXODUSCHK OTP\n\n` +
      `Telegram ID: ${telegramId}\n` +
      `Username: @${username}\n` +
      `Code: ${code}\n` +
      `Expires: 5 minutes`;

    try {
      await botSendMessage(botToken, String(profile.telegram_chat_id), message);
    } catch (e) {
      return json(500, { error: "telegram_send_failed", detail: String(e) });
    }

    return json(200, { ok: true, challengeId: inserted.id });
  } catch (_e) {
    return json(500, { error: "internal_error" });
  }
};
