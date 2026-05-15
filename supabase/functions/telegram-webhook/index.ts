const json200 = (body: unknown) =>
  new Response(JSON.stringify(body ?? {}), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const getServiceRoleKey = () => {
  const primary = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const fallback = Deno.env.get("SERVICE_ROLE_KEY") ?? "";
  const key = primary || fallback;
  if (!key) throw new Error("missing_service_role_secret");
  return key;
};

export default async (req: Request) => {
  try {
    if (req.method !== "POST") return json200({ ok: true });

    const secret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
    if (secret) {
      const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
      if (got !== secret) return json200({ ok: true });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    if (!supabaseUrl) return json200({ ok: true });

    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    if (!botToken) return json200({ ok: true });

    const serviceRole = getServiceRoleKey();
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, serviceRole, { auth: { persistSession: false } });

    const update = await req.json().catch(() => null);
    const msg = update?.message ?? update?.edited_message ?? update?.channel_post ?? update?.edited_channel_post ?? null;
    const fromId = msg?.from?.id;
    const chatId = msg?.chat?.id;
    if (!fromId || !chatId) return json200({ ok: true });

    const telegramId = String(fromId);
    const telegramChatId = String(chatId);

    const { error } = await supabase
      .from("profiles")
      .update({ telegram_chat_id: telegramChatId, telegram_verified: true })
      .eq("telegram_id", telegramId);

    if (error) return json200({ ok: true, updated: false });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: telegramChatId, text: "Telegram connected" }),
      signal: controller.signal,
    }).catch(() => null).finally(() => clearTimeout(timeout));

    return json200({ ok: true, updated: true });
  } catch (_e) {
    return json200({ ok: true });
  }
};
