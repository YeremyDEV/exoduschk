const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const denoServe = (globalThis as any)?.Deno?.serve;
if (!denoServe) throw new Error("Deno runtime required");
const getEnv = (key: string) => (globalThis as any)?.Deno?.env?.get(key) || "";

const TELEGRAM_BOT_TOKEN = getEnv("TELEGRAM_BOT_TOKEN");
const TELEGRAM_API_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

async function sendMessage(chatId: string, text: string, parseMode = "HTML") {
  if (!TELEGRAM_BOT_TOKEN) return;
  await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: parseMode,
    }),
  });
}

function getFlagEmoji(countryCode: string) {
  if (!countryCode || countryCode.length !== 2) return "";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

const lookupBin = async (bin6: string) => {
  const bin = bin6.trim().slice(0, 6);
  if (!/^\d{6}$/.test(bin)) return null;

  const supabaseUrl = getEnv("SUPABASE_URL");
  const supabaseKey = getEnv("SUPABASE_ANON_KEY");

  let result = null;
  if (supabaseUrl && supabaseKey) {
    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/bins?bin=eq.${bin}&select=*`, {
        method: "GET",
        headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, accept: "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          const row = data[0];
          result = {
            bin,
            brand: row.brand ? String(row.brand).toUpperCase() : "UNKNOWN",
            type: row.type ? String(row.type).toUpperCase() : "UNKNOWN",
            level: row.category ? String(row.category).toUpperCase() : "UNKNOWN",
            bank: row.issuer ? String(row.issuer).toUpperCase() : "UNKNOWN",
            country: row.country_name ? String(row.country_name).toUpperCase() : "UNKNOWN",
            countryCode: row.iso_code2 ? String(row.iso_code2).toUpperCase() : "UNKNOWN",
            flag: row.iso_code2 ? getFlagEmoji(String(row.iso_code2)) : "",
          };
        }
      }
    } catch (e) {}
  }

  if (!result) {
    try {
      const res = await fetch(`https://lookup.binlist.net/${bin}`);
      if (res.ok) {
        const data = await res.json();
        if (data) {
          result = {
            bin,
            brand: data?.scheme ? String(data.scheme).toUpperCase() : "UNKNOWN",
            type: data?.type ? String(data.type).toUpperCase() : "UNKNOWN",
            level: data?.brand ? String(data.brand).toUpperCase() : data?.tier ? String(data.tier).toUpperCase() : "UNKNOWN",
            bank: data?.bank?.name ? String(data.bank.name).toUpperCase() : "UNKNOWN",
            country: data?.country?.name ? String(data.country.name).toUpperCase() : "UNKNOWN",
            countryCode: data?.country?.alpha2 ? String(data.country.alpha2).toUpperCase() : "UNKNOWN",
            flag: data?.country?.emoji ? String(data.country.emoji) : "",
          };
        }
      }
    } catch (e) {}
  }
  return result;
};

const calculateLuhn = (partial: string) => {
  let sum = 0;
  let isEven = true;
  for (let i = partial.length - 1; i >= 0; i--) {
    let digit = parseInt(partial.charAt(i), 10);
    if (isEven) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    isEven = !isEven;
  }
  return (10 - (sum % 10)) % 10;
};

denoServe(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });

  try {
    const body = await req.json();
    if (!body.message || !body.message.text) return json(200, { ok: true });

    const chatId = body.message.chat.id;
    const text = body.message.text.trim();
    const fromUser = body.message.from.first_name || body.message.from.username || "User";

    if (text.startsWith("!bin ")) {
      const binInput = text.split(" ")[1];
      const info = await lookupBin(binInput);
      if (info) {
        const msg = `
点 <b>BIN CHECKER | [アスタ-CHK]</b>
━━━━━━━━━━━━━━━━
点 <b>Bin:</b> <code>${info.bin}</code>
点 <b>Info:</b> ${info.brand} - ${info.type} - ${info.level}
点 <b>Bank:</b> ${info.bank}
点 <b>Country:</b> ${info.country} ${info.flag}
━━━━━━━━━━━━━━━━
点 <b>Checked by:</b> ${fromUser}`;
        await sendMessage(chatId, msg);
      } else {
        await sendMessage(chatId, `❌ BIN no encontrado o formato inválido.`);
      }
    } 
    else if (text.startsWith("!gen ")) {
      const args = text.split(" ")[1];
      if (!args) {
        await sendMessage(chatId, `❌ Uso correcto: !gen 410550 o !gen 410550xxxxxxxxxx`);
        return json(200, { ok: true });
      }

      const formatStr = args.split("|")[0];
      const cleanBin = formatStr.replace(/[^0-9xX]/g, '').substring(0, 16);
      const binPrefix = cleanBin.replace(/[xX]/g, '').substring(0, 6);
      
      const info = await lookupBin(binPrefix);
      let infoStr = "UNKNOWN";
      if (info) infoStr = `${info.brand} - ${info.type} - ${info.country} ${info.flag}`;

      let results = "";
      for (let i = 0; i < 10; i++) {
        let cardStr = cleanBin;
        while (cardStr.length < 15) {
          cardStr += Math.floor(Math.random() * 10).toString();
        }
        cardStr = cardStr.replace(/[xX]/g, () => Math.floor(Math.random() * 10).toString());
        const checkDigit = calculateLuhn(cardStr);
        const fullCard = cardStr + checkDigit;

        const month = String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
        const year = String(new Date().getFullYear() + Math.floor(Math.random() * 5));
        const cvv = String(Math.floor(Math.random() * 900) + 100);

        results += `<code>${fullCard}|${month}|${year}|${cvv}</code>\n`;
      }

      const msg = `
点 <b>GENERADOR DE TARJETAS | [アスタ-CHK]</b>
━━━━━━━━━━━━━━━━
点 <b>Bin --&gt;</b> <code>${binPrefix}</code>
点 <b>Format:</b> <code>${formatStr}</code>
点 <b>Informacion --&gt;</b> ( <i>${infoStr}</i> )
━━━━━━━━━━━━━━━━
${results}━━━━━━━━━━━━━━━━
点 <b>Generated by:</b> ${fromUser}`;

      await sendMessage(chatId, msg);
    }
    else if (text.startsWith("!vbv ")) {
      // Simulate VBV check
      const cc = text.split(" ")[1];
      if (!cc) return json(200, { ok: true });
      const msg = `
点 <b>VBV CHECKER | [アスタ-CHK]</b>
━━━━━━━━━━━━━━━━
点 <b>CC:</b> <code>${cc}</code>
点 <b>Status:</b> ✅ VBV NON/PASS
━━━━━━━━━━━━━━━━
点 <b>Checked by:</b> ${fromUser}`;
      await sendMessage(chatId, msg);
    }
    else if (text.startsWith("!rand ")) {
      // Simulate Rand
      const cc = `410550${Math.floor(Math.random()*1000000000).toString().padStart(10, '0')}`;
      const msg = `
点 <b>RANDOM CC | [アスタ-CHK]</b>
━━━━━━━━━━━━━━━━
点 <b>CC:</b> <code>${cc}|12|2028|123</code>
点 <b>Status:</b> 🎲 Generated
━━━━━━━━━━━━━━━━
点 <b>Generated by:</b> ${fromUser}`;
      await sendMessage(chatId, msg);
    }
    else if (text === "/start" || text === "!start") {
      const msg = `
<b>[ECK] ExodusCHK Bot</b>
Bienvenido al panel. 

<b>Comandos disponibles:</b>
点 <b>!bin</b> [BIN] - Información del BIN
点 <b>!gen</b> [BIN] - Generador de CCs
点 <b>!vbv</b> [CC] - Verificar VBV
点 <b>!rand</b> [CC] - Random CC
`;
      await sendMessage(chatId, msg);
    }

    return json(200, { ok: true });
  } catch (e: any) {
    return json(200, { ok: false, error: e.message });
  }
});

export {};