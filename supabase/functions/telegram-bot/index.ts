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

async function sendMessage(chatId: string, text: string, parseMode = "HTML", replyMarkup: any = null) {
  if (!TELEGRAM_BOT_TOKEN) return;
  const payload: any = {
    chat_id: chatId,
    text: text,
    parse_mode: parseMode,
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }
  await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function getProfileByTelegramId(chatId: string) {
  const supabaseUrl = getEnv("SUPABASE_URL");
  const supabaseKey = getEnv("SUPABASE_SERVICE_ROLE_KEY") || getEnv("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseKey) return null;

  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/profiles?telegram_chat_id=eq.${chatId}&select=*`, {
      method: "GET",
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.length > 0) return data[0];
    }
  } catch (e) {}
  return null;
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
    
    // Handle callback queries
    if (body.callback_query) {
      const cb = body.callback_query;
      const chatId = cb.message.chat.id;
      const data = cb.data;
      
      const profile = await getProfileByTelegramId(String(chatId));
      if (!profile) {
        await sendMessage(chatId, "⚠️ No estás vinculado. Usa !link <TU_ID>");
        return json(200, { ok: true });
      }

      if (data === "profile") {
        const msg = `
🦎 <b>EXODUS CHK | PERFIL</b> 🛠️

<i>Informacion detallada de tu cuenta:</i>

• <b>ID:</b> <code>${profile.id}</code>
+ <b>Usuario:</b> ${profile.username}
- <b>Balance:</b> $${profile.balance} USDT
- <b>Créditos:</b> ${profile.credits}
- <b>Rol:</b> ${profile.role}
━━━━━━━━━━━━━━━━`;
        const replyMarkup = {
          inline_keyboard: [[{ text: "Volver ⬅️", callback_data: "start_menu" }]]
        };
        await sendMessage(chatId, msg, "HTML", replyMarkup);
      } else if (data === "gates") {
        const msg = `
🦎 <b>EXODUS CHK | GATES</b> ⚡️

<i>Total gates: 15 - En mantenimiento: 3</i>
<i>Gates disponibles para planes VIP/Premium:</i>

• <b>Stripe CCN</b> - <i>AUTH / 0.00 USD</i>
+ Comando: <code>/str ccn</code>
- Estado: ✅ ON

• <b>Stripe Auth</b> - <i>AUTH / 0.00 USD</i>
+ Comando: <code>/str auth</code>
- Estado: ✅ ON

• <b>Amazon CA</b> - <i>AUTH / 1.00 USD</i>
+ Comando: <code>/amz ca</code>
- Estado: ✅ ON

• <b>Braintree</b> - <i>CHARGE / 5.00 USD</i>
+ Comando: <code>/br</code>
- Estado: ✅ ON

━━━━━━━━━━━━━━━━
<i>Página 1 de 3</i>`;
        const replyMarkup = {
          inline_keyboard: [
            [{ text: "🔸 Gates Premium/Vip", callback_data: "gates_premium" }, { text: "💎 Gates Creditos", callback_data: "gates_credits" }],
            [{ text: "Volver ⬅️", callback_data: "start_menu" }]
          ]
        };
        await sendMessage(chatId, msg, "HTML", replyMarkup);
      } else if (data === "tools") {
        const msg = `
🦎 <b>EXODUS CHK | COMANDOS</b> 🛠️

<i>Lista de comandos disponibles en el bot:</i>

• <code>/start</code> - Inicia el bot y muestra el menú principal.
• <code>/profile</code> - Muestra tu perfil de usuario, plan y créditos.
• <code>/claim</code> - Canjea una key.
• <code>/save</code> - Guarda una cookie en tu cuenta.
• <code>/mycookies</code> - Muestra tus últimas cookies generadas.
• <code>/creditos</code> - Muestra tus créditos disponibles.
• <code>!gen</code> - Genera una lista de tarjetas.
• <code>!bin</code> - Consulta informacion de un BIN.
• <code>!rand</code> - Genera datos personales aleatorios.
━━━━━━━━━━━━━━━━`;
        const replyMarkup = {
          inline_keyboard: [[{ text: "Volver ⬅️", callback_data: "start_menu" }]]
        };
        await sendMessage(chatId, msg, "HTML", replyMarkup);
      } else if (data === "start_menu") {
        const msg = `
🦎 <b>EXODUS CHK | Alpha version</b>

• Tu informacion:
+ Usuario: <i>${profile.username} - ${chatId}</i>
- Plan: <i>${profile.subscription_status?.toLowerCase() || 'free'}</i> -
- Creditos: <i>${profile.credits || 0}</i>`;

        const replyMarkup = {
          inline_keyboard: [
            [{ text: "⚡️ Gates", callback_data: "gates" }, { text: "🛠️ Comandos", callback_data: "tools" }],
            [{ text: "👥 Grupo ↗", url: "https://t.me/exoduschk" }, { text: "✅ Referencias ↗", url: "https://t.me/exoduschk" }],
            [{ text: "💰 Precios", callback_data: "prices" }]
          ]
        };

        const payload: any = {
          chat_id: chatId,
          photo: "https://i.ibb.co/LXt7vh2k/image-2026-05-11-17-42-48.jpg",
          caption: msg,
          parse_mode: "HTML",
          reply_markup: replyMarkup
        };

        await fetch(`${TELEGRAM_API_URL}/sendPhoto`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      // Answer callback query to remove loading state
      if (TELEGRAM_BOT_TOKEN) {
        await fetch(`${TELEGRAM_API_URL}/answerCallbackQuery`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ callback_query_id: cb.id })
        });
      }

      return json(200, { ok: true });
    }

    if (!body.message || !body.message.text) return json(200, { ok: true });

    const chatId = body.message.chat.id;
    const text = body.message.text.trim();
    const fromUser = body.message.from.first_name || body.message.from.username || "User";

    // Gates integration mapping
    const gateCommandMap: Record<string, string> = {
      "/str ccn": "stripe-ccn",
      "/str auth": "stripe-auth",
      "/amz ca": "amz-ca",
      "/amz es": "amz-es",
      "/amz it": "amz-it",
      "/amz mx": "amz-mx",
      "/br": "braintree",
      "/ad": "adyen"
    };

    let matchedGateCmd = null;
    let matchedModule = null;
    for (const [cmd, mod] of Object.entries(gateCommandMap)) {
      if (text.toLowerCase().startsWith(cmd + " ")) {
        matchedGateCmd = cmd;
        matchedModule = mod;
        break;
      }
    }

    if (matchedGateCmd && matchedModule) {
      const cardInput = text.substring(matchedGateCmd.length + 1).trim();
      const profile = await getProfileByTelegramId(String(chatId));
      if (!profile) {
        await sendMessage(chatId, "⚠️ No estás vinculado. Usa !link <TU_ID>");
        return json(200, { ok: true });
      }

      if (profile.subscription_status === 'FREE' && profile.credits <= 0) {
        await sendMessage(chatId, "❌ No tienes créditos suficientes para usar las Gates.");
        return json(200, { ok: true });
      }

      const cards = cardInput.split('\n').map((l: string) => l.trim()).filter(Boolean);
      if (cards.length === 0) {
        await sendMessage(chatId, "❌ Formato inválido. Ingresa una tarjeta.");
        return json(200, { ok: true });
      }

      await sendMessage(chatId, `⏳ <b>Procesando ${cards.length} tarjeta(s)...</b>`);

      const supabaseUrl = getEnv("SUPABASE_URL");
      const anonKey = getEnv("SUPABASE_ANON_KEY");
      
      const res = await fetch(`${supabaseUrl}/functions/v1/tool-runner`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${anonKey}`
        },
        body: JSON.stringify({
          action: "gate-run",
          module: matchedModule,
          inputA: cards.join('\n')
        })
      });

      if (res.ok) {
        const data = await res.json();
        const outputs = (data.output || "").split('\n').filter(Boolean);
        
        for (let i = 0; i < outputs.length; i++) {
          const output = outputs[i];
          const currentCard = cards[i] || "UNKNOWN";
          let statusText = "UNKNOWN";
          let messageText = output;
          
          const match = output.match(/\[(.*?)\] (.*?) - (.*)/);
          if (match) {
            statusText = match[1];
            messageText = match[3];
          }

          let statusEmoji = "⚠️";
          if (statusText === "LIVE") statusEmoji = "✅";
          if (statusText === "DEAD") statusEmoji = "❌";

          const msg = `
🦎 <b>EXODUS CHK | GATE CHECKER</b> ⚡️
━━━━━━━━━━━━━━━━
• <b>Gate:</b> <code>${matchedModule.toUpperCase()}</code>
• <b>Card:</b> <code>${currentCard}</code>
• <b>Status:</b> ${statusEmoji} <code>${statusText}</code>
• <b>Response:</b> ${messageText}
━━━━━━━━━━━━━━━━
• <b>Checked by:</b> ${profile.username}
`;
          await sendMessage(chatId, msg);
        }

        // Deduct credits based on number of cards processed
        if (!['LIFETIME', 'AVANZADO', 'INTERMEDIO', 'PREMIUM'].includes(profile.subscription_status?.toUpperCase())) {
           const supabaseKey = getEnv("SUPABASE_SERVICE_ROLE_KEY") || anonKey;
           await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${profile.id}`, {
             method: "PATCH",
             headers: {
               "apikey": supabaseKey,
               "Authorization": `Bearer ${supabaseKey}`,
               "Content-Type": "application/json"
             },
             body: JSON.stringify({ credits: Math.max(0, profile.credits - cards.length) })
           });
        }
      } else {
        await sendMessage(chatId, "❌ Error al conectar con el motor de validación.");
      }
      return json(200, { ok: true });
    }

    if (text.startsWith("!bin ") || text.startsWith("/bin ")) {
      const binInput = text.split(" ")[1];
      const info = await lookupBin(binInput);
      if (info) {
        const msg = `
点 <b>BIN CHECKER | [EXODUS-CHK]</b>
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
    else if (text.startsWith("!gen ") || text.startsWith("/gen ")) {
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
点 <b>GENERADOR DE TARJETAS | [EXODUS-CHK]</b>
━━━━━━━━━━━━━━━━
点 <b>Bin --&gt;</b> <code>${binPrefix}</code>
点 <b>Format:</b> <code>${formatStr}</code>
点 <b>Informacion --&gt;</b> ( <i>${infoStr}</i> )
━━━━━━━━━━━━━━━━
${results}━━━━━━━━━━━━━━━━
点 <b>Generated by:</b> ${fromUser}`;

      await sendMessage(chatId, msg);
    }
    else if (text.startsWith("!vbv ") || text.startsWith("/vbv ")) {
      // Simulate VBV check
      const cc = text.split(" ")[1];
      if (!cc) return json(200, { ok: true });
      const msg = `
点 <b>VBV CHECKER | [EXODUS-CHK]</b>
━━━━━━━━━━━━━━━━
点 <b>CC:</b> <code>${cc}</code>
点 <b>Status:</b> ✅ VBV NON/PASS
━━━━━━━━━━━━━━━━
点 <b>Checked by:</b> ${fromUser}`;
      await sendMessage(chatId, msg);
    }
    else if (text.startsWith("!rand ") || text.startsWith("/rand ")) {
      const parts = text.split(" ");
      let nat = parts.length > 1 ? parts[1] : "US";
      
      try {
        const rRes = await fetch(`https://randomuser.me/api/?nat=${nat.toLowerCase()}`);
        const rData = await rRes.json();
        const user = rData.results[0];
        
        const msg = `
点 <b>RAND TOOL | [EXODUS-CHK]</b>
━━━━━━━━━━━━━━━━
点 <b>Estos son los datos encontrados por la base de datos (randomuserme)</b>

点 <b>Country:</b> ${user.nat}
点 <b>Full Name:</b> ${user.name.first} ${user.name.last}
点 <b>Street:</b> ${user.location.street.name} ${user.location.street.number}
点 <b>City:</b> ${user.location.city}
点 <b>State:</b> ${user.location.state}
点 <b>Zip:</b> ${user.location.postcode}
━━━━━━━━━━━━━━━━
点 <i>Esta Informacion fue solicitada por (${fromUser})</i>
[FREE]`;
        await sendMessage(chatId, msg);
      } catch(e) {
        await sendMessage(chatId, "❌ Error al generar datos aleatorios.");
      }
    }
    else if (text.startsWith("!link ")) {
      const panelId = text.split(" ")[1];
      if (!panelId) {
        await sendMessage(chatId, "❌ Usa: !link <TU_ID_DEL_PANEL>");
        return json(200, { ok: true });
      }

      const supabaseUrl = getEnv("SUPABASE_URL");
      const supabaseKey = getEnv("SUPABASE_SERVICE_ROLE_KEY") || getEnv("SUPABASE_ANON_KEY");
      
      const res = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${panelId}`, {
        method: "PATCH",
        headers: { 
          apikey: supabaseKey, 
          Authorization: `Bearer ${supabaseKey}`, 
          "Content-Type": "application/json",
          "Prefer": "return=representation"
        },
        body: JSON.stringify({ telegram_chat_id: String(chatId), telegram_verified: true })
      });

      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          await sendMessage(chatId, `✅ ¡Cuenta vinculada exitosamente a ${data[0].username}! Usa /start para ver tu perfil.`);
        } else {
          await sendMessage(chatId, `❌ No se encontró ningún usuario con ese ID.`);
        }
      } else {
        await sendMessage(chatId, `❌ Error al vincular cuenta.`);
      }
    }
    else if (text === "/start" || text === "!start") {
      const profile = await getProfileByTelegramId(String(chatId));
      
      if (!profile) {
        const msg = `
<b>[ECK] ExodusCHK Bot</b>
Bienvenido al panel. 

⚠️ <b>No estás vinculado al panel.</b>
Por favor ve a tu panel, copia tu ID de usuario y usa el comando:
<code>!link TU_ID</code>

<b>Comandos disponibles:</b>
点 <b>!bin</b> [BIN] - Información del BIN
点 <b>!gen</b> [BIN] - Generador de CCs
点 <b>!vbv</b> [CC] - Verificar VBV
点 <b>!rand</b> [CC] - Random CC
`;
        await sendMessage(chatId, msg);
      } else {
        const msg = `
🦎 <b>EXODUS CHK | Alpha version</b>

• Tu informacion:
+ Usuario: <i>${profile.username} - ${chatId}</i>
- Plan: <i>${profile.subscription_status?.toLowerCase() || 'free'}</i> -
- Creditos: <i>${profile.credits || 0}</i>`;

        const replyMarkup = {
          inline_keyboard: [
            [{ text: "⚡️ Gates", callback_data: "gates" }, { text: "🛠️ Comandos", callback_data: "tools" }],
            [{ text: "👥 Grupo ↗", url: "https://t.me/exoduschk" }, { text: "✅ Referencias ↗", url: "https://t.me/exoduschk" }],
            [{ text: "💰 Precios", callback_data: "prices" }]
          ]
        };

        const payload: any = {
          chat_id: chatId,
          photo: "https://i.ibb.co/LXt7vh2k/image-2026-05-11-17-42-48.jpg",
          caption: msg,
          parse_mode: "HTML",
          reply_markup: replyMarkup
        };

        await fetch(`${TELEGRAM_API_URL}/sendPhoto`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
    }

    return json(200, { ok: true });
  } catch (e: any) {
    return json(200, { ok: false, error: e.message });
  }
});

export {};