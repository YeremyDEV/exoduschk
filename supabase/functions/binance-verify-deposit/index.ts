import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.105.4';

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !supabaseAnonKey) return json(500, { ok: false, error: 'supabase_env_missing' });

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader) return json(401, { ok: false, error: 'missing_authorization' });

  const anon = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const userRes = await anon.auth.getUser();
  const user = userRes.data?.user ?? null;
  if (!user) return json(401, { ok: false, error: 'invalid_session' });

  if (!serviceKey) return json(500, { ok: false, error: 'service_role_missing' });

  const svc = createClient(supabaseUrl, serviceKey);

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
    const insertRes = await svc
      .from('wallet_deposits')
      .insert({
        user_id: user.id,
        provider: 'BINANCE',
        external_id: externalId,
        asset,
        network,
        amount,
        status: 'PENDING',
        raw: { requested_amount: amount, asset, network },
      })
      .select('*')
      .single();

    if (!insertRes.error) {
      depositRow = insertRes.data;
    } else {
      const { data: existing } = await svc
        .from('wallet_deposits')
        .select('*')
        .eq('provider', 'BINANCE')
        .eq('external_id', externalId)
        .limit(1)
        .maybeSingle();

      if (!existing) return json(500, { ok: false, error: 'deposit_insert_failed' });
      if (String(existing.user_id) !== String(user.id)) {
        return json(409, { ok: false, error: 'external_id_already_claimed' });
      }
      depositRow = existing;
    }
  }

  if (depositRow?.status === 'CONFIRMED') {
    return json(200, { ok: true, status: 'CONFIRMED', credited: false, deposit: depositRow });
  }

  const binanceApiKey = Deno.env.get('BINANCE_API_KEY') ?? '';
  const binanceApiSecret = Deno.env.get('BINANCE_API_SECRET') ?? '';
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

  const confirmRes = await svc.rpc('confirm_wallet_deposit', {
    p_user_id: user.id,
    p_provider: 'BINANCE',
    p_external_id: externalId,
  });

  if (confirmRes.error) {
    return json(500, { ok: false, status: 'PENDING', error: 'confirm_failed' });
  }

  return json(200, { ok: true, status: 'CONFIRMED', credited: Boolean(confirmRes.data?.[0]?.credited), deposit: depositRow });
});
