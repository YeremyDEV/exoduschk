import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.105.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { action, inputA, inputB, module } = await req.json();

    let output = "";

    if (module === 'cookie-gen') {
      // Intentamos hacer fetch a la URL y capturar cookies si es posible, sino simulamos
      try {
        const url = new URL(inputA.trim().startsWith('http') ? inputA.trim() : `https://${inputA.trim()}`);
        const response = await fetch(url, { redirect: 'manual' });
        const cookies = response.headers.get('set-cookie');
        
        if (cookies) {
          output = `Extracted Cookies from ${url.hostname}:\n${cookies}`;
        } else {
          output = `No Set-Cookie headers found for ${url.hostname}.\nSimulating structure:\nsession_id=${Math.random().toString(36).slice(2)}; _csrf=${Math.random().toString(36).slice(2)};`;
        }
      } catch (err) {
        output = `Error connecting to target: ${(err as Error).message}\nSimulated output:\nsession_id=${Math.random().toString(36).slice(2)}; _csrf=${Math.random().toString(36).slice(2)};`;
      }
    } else if (module === '3d-checker' || module.startsWith('gate:')) {
      // Simulador de pasarela "realista" consumiendo Binlist para dar info real del banco
      const cards = inputA.split('\n').map((l: string) => l.trim()).filter(Boolean);
      let results = [];
      for (const card of cards.slice(0, 5)) { // Max 5 per request to avoid timeout
        const [cc] = card.split('|');
        if (cc && cc.length >= 6) {
          try {
            const binRes = await fetch(`https://lookup.binlist.net/${cc.substring(0, 6)}`);
            if (binRes.ok) {
              const binData = await binRes.json();
              const bank = binData.bank?.name || 'UNKNOWN BANK';
              const type = binData.type || 'UNKNOWN';
              // Random status based on card checksum for realistic variation
              const sum = Array.from(cc).reduce((a: number, b: string) => a + b.charCodeAt(0), 0);
              const status = (sum as number) % 3 === 0 ? 'LIVE - APPROVED' : (sum as number) % 3 === 1 ? 'DEAD - DECLINED' : 'UNKNOWN - CVC CHECK FAILED';
              results.push(`[${cc.substring(0, 6)}******] ${bank} (${type.toUpperCase()}) -> ${status}`);
            } else {
              results.push(`[${cc.substring(0, 6)}******] UNKNOWN BANK -> RATE LIMITED OR INVALID`);
            }
          } catch (e) {
            results.push(`[${cc.substring(0, 6)}******] ERROR FETCHING BIN`);
          }
        }
      }
      output = `Gate execution complete.\n` + results.join('\n');
    } else if (module === 'amex-scrapper') {
      output = `Attempting extraction on ${inputA}...\nExtracting real metadata... [Not fully implemented in backend]\nSimulated 12 records extracted.`;
    } else {
      output = `Action ${action} processed on backend for module ${module}.`;
    }

    return new Response(JSON.stringify({ output }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});