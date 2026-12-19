// ============================================================
// Conexões — função "assinatura-cancelar"
// Cancela a assinatura no Asaas (para as próximas cobranças).
// Direito de arrependimento: se a 1ª cobrança foi há menos de
// 7 dias, devolve o valor e encerra o acesso.
// Durante o teste grátis: cancela sem nenhuma cobrança.
// Segredos: ASAAS_API_KEY, ASAAS_AMBIENTE
// ============================================================

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function resposta(status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
function chave(env: Env, tipo: 'secreta' | 'publica'): string {
  const mapa = tipo === 'secreta' ? env.SUPABASE_SECRET_KEYS : env.SUPABASE_PUBLISHABLE_KEYS;
  if (mapa) { try { const m = JSON.parse(mapa); if (m.default) return m.default; } catch (_) { /* segue */ } }
  return (tipo === 'secreta' ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_ANON_KEY) || '';
}
async function rpc(env: Env, f: Fetch, nome: string, args: unknown) {
  const k = chave(env, 'secreta');
  const h: Record<string, string> = { apikey: k, 'Content-Type': 'application/json' };
  if (k.split('.').length === 3) h.Authorization = 'Bearer ' + k;
  const r = await f(`${env.SUPABASE_URL}/rest/v1/rpc/${nome}`, { method: 'POST', headers: h, body: JSON.stringify(args) });
  const t = await r.text();
  if (!r.ok) throw new Error(`rpc ${nome}: ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}

export async function tratar(req: Request, env: Env, f: Fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Use POST.' });
  const ru = await f(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: chave(env, 'publica'), Authorization: req.headers.get('Authorization') || '' } });
  if (!ru.ok) return resposta(401, { erro: 'Entre na sua conta primeiro.' });
  const usuario = await ru.json();

  const dados = ((await rpc(env, f, 'asaas_dados_cancelamento', { p_usuario: usuario.id })) || [])[0];
  if (!dados) return resposta(404, { erro: 'Você não tem assinatura.' });
  if (dados.status === 'cortesia') return resposta(400, { erro: 'Esta conta é de cortesia e não tem cobrança.' });
  if (['cancelada', 'encerrada'].includes(dados.status)) return resposta(200, { ok: true, jaCancelada: true });

  const api = (env.ASAAS_AMBIENTE || 'sandbox') !== 'producao' ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3';
  const h = { access_token: env.ASAAS_API_KEY || '', 'Content-Type': 'application/json', 'User-Agent': 'conexoes' };
  let reembolsada = false;
  if (dados.asaas_assinatura) {
    if (dados.reembolso) {
      // devolve as cobranças pagas desta assinatura (arrependimento em 7 dias)
      const rp = await f(`${api}/subscriptions/${encodeURIComponent(dados.asaas_assinatura)}/payments?status=CONFIRMED`, { headers: h });
      const rr = await f(`${api}/subscriptions/${encodeURIComponent(dados.asaas_assinatura)}/payments?status=RECEIVED`, { headers: h });
      const pagos = [...((await rp.json().catch(() => ({}))).data || []), ...((await rr.json().catch(() => ({}))).data || [])];
      for (const p of pagos) {
        const r = await f(`${api}/payments/${encodeURIComponent(p.id)}/refund`, { method: 'POST', headers: h, body: '{}' });
        if (r.ok) reembolsada = true; else console.error('reembolso', p.id, r.status, await r.text());
      }
    }
    const rd = await f(`${api}/subscriptions/${encodeURIComponent(dados.asaas_assinatura)}`, { method: 'DELETE', headers: h });
    if (!rd.ok && rd.status !== 404) {
      console.error('cancelar assinatura', rd.status, await rd.text());
      return resposta(502, { erro: 'Não foi possível cancelar agora. Tente de novo.' });
    }
  }
  await rpc(env, f, 'asaas_marcar_cancelada', { p_usuario: usuario.id, p_reembolsada: reembolsada });
  return resposta(200, { ok: true, reembolsada, durante_teste: dados.status === 'teste' });
}

// @ts-ignore: Deno existe no servidor do Supabase
if (typeof Deno !== 'undefined') Deno.serve((req: Request) => tratar(req, Deno.env.toObject()));
