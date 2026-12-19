// ============================================================
// Conexões — função "assinatura-checkout"
// Cria a página de pagamento do Asaas (Checkout) para o plano
// escolhido. O cartão é digitado na página do Asaas: os dados do
// cartão nunca passam pelo Conexões.
// Teste grátis de 5 dias: a 1ª cobrança fica para o 6º dia, uma
// vez por conta e por e-mail.
// Segredos usados (Edge Functions → Secrets):
//   ASAAS_API_KEY, ASAAS_AMBIENTE ("sandbox" ou "producao"), SITE_URL
// ============================================================

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const DIAS_TESTE = 5;

function resposta(status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
function chave(env: Env, tipo: 'secreta' | 'publica'): string {
  const mapa = tipo === 'secreta' ? env.SUPABASE_SECRET_KEYS : env.SUPABASE_PUBLISHABLE_KEYS;
  if (mapa) { try { const m = JSON.parse(mapa); if (m.default) return m.default; } catch (_) { /* segue */ } }
  return (tipo === 'secreta' ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_ANON_KEY) || '';
}
function cabecalhosServidor(env: Env) {
  const k = chave(env, 'secreta');
  const h: Record<string, string> = { apikey: k, 'Content-Type': 'application/json' };
  if (k.split('.').length === 3) h.Authorization = 'Bearer ' + k; // chave antiga (JWT)
  return h;
}
async function rpc(env: Env, f: Fetch, nome: string, args: unknown) {
  const r = await f(`${env.SUPABASE_URL}/rest/v1/rpc/${nome}`, { method: 'POST', headers: cabecalhosServidor(env), body: JSON.stringify(args) });
  const t = await r.text();
  if (!r.ok) throw new Error(`rpc ${nome}: ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}
export function urlsAsaas(env: Env) {
  const sandbox = (env.ASAAS_AMBIENTE || 'sandbox') !== 'producao';
  return {
    api: sandbox ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3',
    checkout: sandbox ? 'https://sandbox.asaas.com/checkoutSession/show?id=' : 'https://asaas.com/checkoutSession/show?id=',
  };
}
function dataAsaas(d: Date) {
  // formato "AAAA-MM-DD HH:MM:SS" no horário de Brasília
  const b = new Date(d.getTime() - 3 * 3600e3);
  return b.toISOString().slice(0, 19).replace('T', ' ');
}

export async function tratar(req: Request, env: Env, f: Fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Use POST.' });
  if (!env.ASAAS_API_KEY) return resposta(500, { erro: 'Pagamento ainda não configurado.' });

  // 1) quem está pedindo (token da sessão do app)
  const auth = req.headers.get('Authorization') || '';
  const ru = await f(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: chave(env, 'publica'), Authorization: auth } });
  if (!ru.ok) return resposta(401, { erro: 'Entre na sua conta primeiro.' });
  const usuario = await ru.json();

  // 2) plano escolhido
  let corpo: { plano?: string; ciclo?: string } = {};
  try { corpo = await req.json(); } catch (_) { /* vazio */ }
  const ciclo = corpo.ciclo === 'anual' ? 'anual' : 'mensal';
  const rp = await f(`${env.SUPABASE_URL}/rest/v1/planos?select=codigo,nome,preco_mensal,preco_anual,disponivel&codigo=eq.${encodeURIComponent(corpo.plano || '')}`, { headers: cabecalhosServidor(env) });
  const plano = (await rp.json())[0];
  if (!plano || !plano.disponivel) return resposta(400, { erro: 'Plano indisponível.' });

  // 3) já tem assinatura valendo? Não cria outra.
  const ra = await f(`${env.SUPABASE_URL}/rest/v1/assinaturas?select=status&usuario_id=eq.${usuario.id}`, { headers: cabecalhosServidor(env) });
  const atual = (await ra.json())[0];
  if (atual && ['teste', 'ativa', 'atrasada', 'cortesia'].includes(atual.status)) return resposta(409, { erro: 'Você já tem uma assinatura ativa.' });

  // 4) teste grátis só uma vez
  const podeTestar = await rpc(env, f, 'asaas_pode_testar', { p_usuario: usuario.id, p_email: usuario.email || '' });
  const agora = new Date();
  const primeira = podeTestar ? new Date(agora.getTime() + DIAS_TESTE * 864e5) : agora;
  const valor = Number(ciclo === 'anual' ? plano.preco_anual : plano.preco_mensal);
  const site = (env.SITE_URL || '').replace(/\/$/, '');

  // 5) checkout no Asaas
  const { api, checkout } = urlsAsaas(env);
  const rc = await f(`${api}/checkouts`, {
    method: 'POST',
    headers: { access_token: env.ASAAS_API_KEY, 'Content-Type': 'application/json', 'User-Agent': 'conexoes' },
    body: JSON.stringify({
      billingTypes: ['CREDIT_CARD'],
      chargeTypes: ['RECURRENT'],
      minutesToExpire: 60,
      externalReference: usuario.id,
      callback: {
        successUrl: `${site}/index.html?assinatura=ok`,
        cancelUrl: `${site}/index.html?assinatura=cancelada`,
        expiredUrl: `${site}/index.html?assinatura=expirada`,
      },
      items: [{ name: `Conexões – Plano ${plano.nome}`, description: ciclo === 'anual' ? 'Assinatura anual' : 'Assinatura mensal', quantity: 1, value: valor }],
      subscription: { cycle: ciclo === 'anual' ? 'YEARLY' : 'MONTHLY', nextDueDate: dataAsaas(primeira) },
    }),
  });
  const ck = await rc.json().catch(() => ({}));
  if (!rc.ok || !ck.id) {
    console.error('Asaas checkout', rc.status, JSON.stringify(ck));
    return resposta(502, { erro: 'Não foi possível abrir o pagamento agora. Tente de novo.' });
  }
  await rpc(env, f, 'asaas_checkout_criado', {
    p_usuario: usuario.id, p_plano: plano.codigo, p_ciclo: ciclo, p_checkout: ck.id,
    p_teste_ate: podeTestar ? primeira.toISOString() : null,
  });
  return resposta(200, { url: checkout + ck.id, teste: podeTestar, primeiraCobranca: primeira.toISOString(), valor });
}

// @ts-ignore: Deno existe no servidor do Supabase
if (typeof Deno !== 'undefined') Deno.serve((req: Request) => tratar(req, Deno.env.toObject()));
