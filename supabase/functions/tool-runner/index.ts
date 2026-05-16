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

const denoServe: ((handler: (req: Request) => Response | Promise<Response>) => void) | null =
  (globalThis as any)?.Deno?.serve ?? null;

if (!denoServe) {
  throw new Error("Deno runtime required");
}

const lookupBin = async (bin6: string) => {
  const bin = bin6.trim().slice(0, 6);
  if (!/^\d{6}$/.test(bin)) return { ok: false as const, error: "invalid_bin" };

  const res = await fetch(`https://lookup.binlist.net/${bin}`, {
    method: "GET",
    headers: {
      accept: "application/json",
      "user-agent": "exoduschk/1.0",
    },
  });

  if (!res.ok) return { ok: false as const, error: "bin_not_found_or_rate_limited" };
  const data = (await res.json().catch(() => null)) as any;
  if (!data) return { ok: false as const, error: "invalid_response" };

  const out = {
    bin,
    brand: data?.scheme ? String(data.scheme).toUpperCase() : "UNKNOWN",
    type: data?.type ? String(data.type).toUpperCase() : "UNKNOWN",
    level: data?.brand ? String(data.brand).toUpperCase() : data?.tier ? String(data.tier).toUpperCase() : "UNKNOWN",
    bank: data?.bank?.name ? String(data.bank.name).toUpperCase() : "UNKNOWN",
    country: data?.country?.name ? String(data.country.name).toUpperCase() : "UNKNOWN",
    countryCode: data?.country?.alpha2 ? String(data.country.alpha2).toUpperCase() : "UNKNOWN",
    flag: data?.country?.emoji ? String(data.country.emoji) : "",
  };

  return { ok: true as const, result: out };
};

denoServe(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") return json(405, { ok: false, error: "method_not_allowed" });

  const payload = (await req.json().catch(() => null)) as any;
  const action = String(payload?.action ?? "");
  const moduleKey = String(payload?.module ?? "");
  const inputA = String(payload?.inputA ?? "");

  if (action === "bin-lookup" || moduleKey === "bin-checker") {
    const res = await lookupBin(inputA);
    if (!res.ok) return json(200, { ok: false, error: res.error });
    return json(200, { ok: true, result: res.result });
  }

  return json(200, { ok: false, error: "not_supported" });
});

export {};
