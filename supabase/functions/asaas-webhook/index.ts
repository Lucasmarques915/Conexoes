// ============================================================
// Conexões — função "asaas-webhook"
// Recebe os avisos do Asaas (pagamento confirmado, atrasado,
// devolvido, assinatura cancelada…) e atualiza a assinatura.
// Só aceita avisos com o token combinado no header
// "asaas-access-token". Configure esta função SEM verificação
// de JWT (o Asaas não manda login do Supabase).
// Segredos: ASAAS_WEBHOOK_TOKEN, ASAAS_API_KEY, ASAAS_AMBIENTE
// ============================================================

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

function chaveSecreta(env: Env): string {
  if (env.SUPABASE_SECRET_KEYS) { try { const m = JSON.parse(env.SUPABASE_SECRET_KEYS); if (m.default) return m.default; } catch (_) { /* segue */ } }
  return env.SUPABASE_SERVICE_ROLE_KEY || '';
}
function iguais(a: string, b: string) {
  // comparação em tempo constante
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function tratar(req: Request, env: Env, f: Fetch = fetch): Promise<Response> {
  if (req.method !== 'POST') return new Response('use POST', { status: 405 });
  const token = req.headers.get('asaas-access-token') || '';
  if (!env.ASAAS_WEBHOOK_TOKEN || !iguais(token, env.ASAAS_WEBHOOK_TOKEN)) return new Response('não autorizado', { status: 401 });
  let evento: Record<string, any>;
  try { evento = await req.json(); } catch (_) { return new Response('json inválido', { status: 400 }); }

  // ajuda a achar a conta: o e-mail do cliente no Asaas
  const cliente = evento?.payment?.customer || evento?.subscription?.customer || evento?.checkout?.customer;
  if (cliente && env.ASAAS_API_KEY) {
    const api = (env.ASAAS_AMBIENTE || 'sandbox') !== 'producao' ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3';
    try {
      const rc = await f(`${api}/customers/${encodeURIComponent(cliente)}`, { headers: { access_token: env.ASAAS_API_KEY, 'User-Agent': 'conexoes' } });
      if (rc.ok) { const c = await rc.json(); if (c.email) evento.customer_email = c.email; }
    } catch (_) { /* segue sem o e-mail */ }
  }

  const k = chaveSecreta(env);
  const h: Record<string, string> = { apikey: k, 'Content-Type': 'application/json' };
  if (k.split('.').length === 3) h.Authorization = 'Bearer ' + k;
  const r = await f(`${env.SUPABASE_URL}/rest/v1/rpc/asaas_processar_evento`, { method: 'POST', headers: h, body: JSON.stringify({ p: evento }) });
  const resultado = await r.text();
  if (!r.ok) {
    console.error('processar evento', r.status, resultado);
    return new Response('erro', { status: 500 }); // o Asaas tenta de novo
  }
  console.log('evento', evento?.event, resultado);
  return new Response(JSON.stringify({ ok: true, resultado: JSON.parse(resultado) }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

// @ts-ignore: Deno existe no servidor do Supabase
if (typeof Deno !== 'undefined') Deno.serve((req: Request) => tratar(req, Deno.env.toObject()));
