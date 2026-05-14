import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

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
  try {
    const secret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
    if (secret) {
      const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
      if (got !== secret) return json(401, { error: "bad_secret" });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    if (!supabaseUrl || !serviceRole) return json(500, { error: "missing_supabase_service_role" });
    if (!botToken) return json(500, { error: "missing_telegram_bot_token" });

    const supabase = createClient(supabaseUrl, serviceRole);

    const update = await req.json().catch(() => null);
    const msg = update?.message ?? update?.edited_message ?? null;
    const fromId = msg?.from?.id;
    const chatId = msg?.chat?.id;
    if (!fromId || !chatId) return json(200, { ok: true });

    const telegramId = String(fromId);
    const telegramChatId = String(chatId);

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("id, telegram_id")
      .eq("telegram_id", telegramId)
      .single();

    if (pErr || !profile) {
      await botSendMessage(
        botToken,
        telegramChatId,
        "No account found for this Telegram ID. Register in the panel first, then send /start again."
      );
      return json(200, { ok: true });
    }

    await supabase
      .from("profiles")
      .update({ telegram_chat_id: telegramChatId, telegram_verified: true })
      .eq("id", profile.id);

    await botSendMessage(botToken, telegramChatId, "Telegram connected. You can login to the panel and receive OTP codes here.");
    return json(200, { ok: true });
  } catch (_e) {
    return json(500, { error: "internal_error" });
  }
};
