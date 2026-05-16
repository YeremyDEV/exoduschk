const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
  });

const textEncoder = new TextEncoder();

const hmacSha256Hex = async (secret: string, payload: string) => {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

const parseUsdtMicros = (value: unknown) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 1_000_000);
};

const getEnv = (key: string) => String((globalThis as any)?.Deno?.env?.get?.(key) ?? '').trim();

const postgrest = async (args: {
  supabaseUrl: string;
  serviceKey: string;
  method: 'GET' | 'POST';
  path: string;
  query?: Record<string, string>;
  body?: unknown;
  prefer?: string;
}) => {
  const url = new URL(`${args.supabaseUrl}${args.path}`);
  if (args.query) Object.entries(args.query).forEach(([k, v]) => url.searchParams.set(k, v));

  const res = await fetch(url.toString(), {
    method: args.method,
    headers: {
      apikey: args.serviceKey,
      authorization: `Bearer ${args.serviceKey}`,
      'content-type': 'application/json',
      ...(args.prefer ? { prefer: args.prefer } : {}),
    },
    body: args.body ? JSON.stringify(args.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
};

const fetchUser = async (supabaseUrl: string, anonKey: string, authHeader: string) => {
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: anonKey,
      authorization: authHeader,
    },
  });

  if (!res.ok) return null;
  const data = await res.json().catch(() => null) as any;
  return data?.id ? { id: String(data.id) } : null;
};

const fetchBinanceDeposit = async (args: {
  apiKey: string;
  apiSecret: string;
  externalId: string;
  asset: string;
}) => {
  const base = 'https://api.binance.com/sapi/v1/capital/deposit/hisrec';
  const timestamp = Date.now();
  const params = new URLSearchParams();
  params.set('coin', args.asset);
  params.set('timestamp', String(timestamp));
  params.set('recvWindow', '5000');

  const query = params.toString();
  const signature = await hmacSha256Hex(args.apiSecret, query);
  const url = `${base}?${query}&signature=${signature}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'X-MBX-APIKEY': args.apiKey,
    },
  });

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    return { ok: false as const, error: body ?? { message: 'binance_error' } };
  }

  if (!Array.isArray(body)) {
    return { ok: false as const, error: { message: 'binance_unexpected_response' } };
  }

  const match = body.find((d: any) =>
    String(d?.txId || '').trim() === args.externalId.trim()
  );

  if (!match) return { ok: true as const, deposit: null };
  return { ok: true as const, deposit: match };
};

const denoServe: ((handler: (req: Request) => Response | Promise<Response>) => void) | null =
  (globalThis as any)?.Deno?.serve ?? null;

if (!denoServe) {
  throw new Error('Deno runtime required');
}

denoServe(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });

  const supabaseUrl = getEnv('SUPABASE_URL');
  const supabaseAnonKey = getEnv('SUPABASE_ANON_KEY');
  const serviceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !supabaseAnonKey) return json(500, { ok: false, error: 'supabase_env_missing' });

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader) return json(401, { ok: false, error: 'missing_authorization' });

  const user = await fetchUser(supabaseUrl, supabaseAnonKey, authHeader);
  if (!user) return json(401, { ok: false, error: 'invalid_session' });

  if (!serviceKey) return json(500, { ok: false, error: 'service_role_missing' });

  const payload = await req.json().catch(() => null) as any;
  const externalId = String(payload?.external_id ?? payload?.order_id ?? payload?.txid ?? '').trim();
  const asset = String(payload?.asset ?? 'USDT').trim().toUpperCase();
  const network = payload?.network ? String(payload.network).trim() : null;
  const amountMicros = parseUsdtMicros(payload?.amount);

  if (!externalId) return json(400, { ok: false, error: 'missing_external_id' });
  if (asset !== 'USDT') return json(400, { ok: false, error: 'asset_not_supported' });
  if (amountMicros === null) return json(400, { ok: false, error: 'invalid_amount' });

  const amount = amountMicros / 1_000_000;
  let depositRow: any = null;

  {
    const inserted = await postgrest({
      supabaseUrl,
      serviceKey,
      method: 'POST',
      path: '/rest/v1/wallet_deposits',
      query: { select: '*' },
      prefer: 'return=representation',
      body: {
        user_id: user.id,
        provider: 'BINANCE',
        external_id: externalId,
        asset,
        network,
        amount,
        status: 'PENDING',
        raw: { requested_amount: amount, asset, network },
      },
    });

    if (inserted.ok && Array.isArray(inserted.data) && inserted.data[0]) {
      depositRow = inserted.data[0];
    } else {
      const existingRes = await postgrest({
        supabaseUrl,
        serviceKey,
        method: 'GET',
        path: '/rest/v1/wallet_deposits',
        query: {
          select: '*',
          provider: 'eq.BINANCE',
          external_id: `eq.${externalId}`,
          limit: '1',
        },
      });

      const existing = Array.isArray(existingRes.data) ? existingRes.data[0] : null;
      if (!existing) return json(500, { ok: false, error: 'deposit_insert_failed' });
      if (String(existing.user_id) !== String(user.id)) return json(409, { ok: false, error: 'external_id_already_claimed' });
      depositRow = existing;
    }
  }

  if (depositRow?.status === 'CONFIRMED') {
    return json(200, { ok: true, status: 'CONFIRMED', credited: false, deposit: depositRow });
  }

  const binanceApiKey = getEnv('BINANCE_API_KEY');
  const binanceApiSecret = getEnv('BINANCE_API_SECRET');
  if (!binanceApiKey || !binanceApiSecret) {
    return json(200, { ok: false, status: 'PENDING', error: 'binance_not_configured', deposit: depositRow });
  }

  const check = await fetchBinanceDeposit({
    apiKey: binanceApiKey,
    apiSecret: binanceApiSecret,
    externalId,
    asset,
  });

  if (!check.ok) {
    return json(200, { ok: false, status: 'PENDING', error: 'binance_check_failed', details: check.error, deposit: depositRow });
  }

  if (!check.deposit) {
    return json(200, { ok: false, status: 'PENDING', error: 'not_received', deposit: depositRow });
  }

  const status = Number(check.deposit?.status);
  if (status !== 1) {
    return json(200, { ok: false, status: 'PENDING', error: 'not_confirmed', deposit: depositRow });
  }

  const binanceAmountMicros = parseUsdtMicros(check.deposit?.amount);
  if (binanceAmountMicros === null) {
    return json(200, { ok: false, status: 'PENDING', error: 'binance_amount_invalid', deposit: depositRow });
  }

  if (binanceAmountMicros !== amountMicros) {
    return json(200, {
      ok: false,
      status: 'PENDING',
      error: 'amount_mismatch',
      expected: amount,
      received: binanceAmountMicros / 1_000_000,
      deposit: depositRow,
    });
  }

  const confirmed = await postgrest({
    supabaseUrl,
    serviceKey,
    method: 'POST',
    path: '/rest/v1/rpc/confirm_wallet_deposit',
    body: { p_user_id: user.id, p_provider: 'BINANCE', p_external_id: externalId },
  });

  if (!confirmed.ok) return json(500, { ok: false, status: 'PENDING', error: 'confirm_failed' });
  const credited = Array.isArray(confirmed.data) ? Boolean(confirmed.data?.[0]?.credited) : false;

  return json(200, { ok: true, status: 'CONFIRMED', credited, deposit: depositRow });
});

export {};
