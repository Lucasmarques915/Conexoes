// Testa as 3 funções do servidor com o banco Postgres local (o mesmo de testar_banco.py)
// e um Asaas simulado. Uso: node --experimental-strip-types testar_funcoes.mjs
// Rode testar_banco.py antes (ele cria o banco conexoes_teste).
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { tratar as checkout, urlsAsaas } from '../functions/assinatura-checkout/index.ts';
import { tratar as webhook } from '../functions/asaas-webhook/index.ts';
import { tratar as cancelar } from '../functions/assinatura-cancelar/index.ts';

const psql = (sql, papel = null) => execFileSync('psql', ['-h', '/tmp/pgsb', '-p', '54329', '-U', 'postgres', '-d', 'conexoes_teste', '-v', 'ON_ERROR_STOP=1', '-qtAX'],
  { input: (papel ? `begin; set local role ${papel};\n` : '') + sql + (papel ? '\ncommit;' : ''), encoding: 'utf8' }).trim();
const lit = v => v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`;

const res = [];
const ok = (nome, cond, extra = '') => { res.push(!!cond); console.log((cond ? 'PASSOU ' : 'FALHOU ') + nome + (cond ? '' : ' — ' + JSON.stringify(extra))); };

const ENV = { SUPABASE_URL: 'https://teste.supabase.co', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_x"}', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}',
  ASAAS_API_KEY: '$aact_teste', ASAAS_AMBIENTE: 'sandbox', ASAAS_WEBHOOK_TOKEN: 'token-do-webhook-123', SITE_URL: 'https://lucasmarques915.github.io/Conexoes/' };

// ---- usuários ----
const tokens = {};
function novoUsuario(email) {
  const id = randomUUID(); psql(`insert into auth.users (id, email) values ('${id}', ${lit(email)});`);
  const t = 'tok-' + randomUUID(); tokens[t] = { id, email }; return { id, email, token: t };
}

// ---- servidor simulado: Supabase (de verdade no Postgres local) + Asaas ----
const asaas = { chamadas: [], checkouts: [], clientes: { cus_1: { email: '' } }, pagamentos: [], assinaturasCanceladas: [], reembolsos: [] };
async function fetchFalso(url, opt = {}) {
  const u = new URL(url); const h = opt.headers || {}; const corpo = opt.body ? JSON.parse(opt.body) : null; const m = opt.method || 'GET';
  const json = (st, b) => new Response(b === undefined ? '' : JSON.stringify(b), { status: st, headers: { 'Content-Type': 'application/json' } });
  if (u.host === 'teste.supabase.co') {
    if (u.pathname === '/auth/v1/user') {
      if (h.apikey !== 'sb_publishable_x') return json(401, {});
      const t = tokens[(h.Authorization || '').replace('Bearer ', '')]; return t ? json(200, t) : json(401, { msg: 'invalid JWT' });
    }
    if (h.apikey !== 'sb_secret_x') return json(401, { message: 'chave errada' });
    if (u.pathname.startsWith('/rest/v1/rpc/')) {
      const nome = u.pathname.split('/').pop();
      const args = Object.entries(corpo).map(([k, v]) => `${k} => ${typeof v === 'object' && v !== null ? lit(JSON.stringify(v)) + '::jsonb' : typeof v === 'boolean' ? v : lit(v)}`).join(', ');
      try {
        const sets = ['asaas_dados_cancelamento'].includes(nome);
        const out = psql(sets ? `select coalesce(json_agg(x), '[]') from public.${nome}(${args}) x;` : `select to_json(public.${nome}(${args}));`, 'service_role');
        return json(200, out === '' ? null : JSON.parse(out));
      } catch (e) { return json(400, { message: String(e.stderr || e) }); }
    }
    if (u.pathname === '/rest/v1/planos') {
      const cod = (u.searchParams.get('codigo') || '').replace('eq.', '');
      return json(200, JSON.parse(psql(`select coalesce(json_agg(p), '[]') from public.planos p where codigo = ${lit(cod)};`, 'service_role')));
    }
    if (u.pathname === '/rest/v1/assinaturas') {
      const uid = (u.searchParams.get('usuario_id') || '').replace('eq.', '');
      return json(200, JSON.parse(psql(`select coalesce(json_agg(json_build_object('status', status)), '[]') from public.assinaturas where usuario_id = ${lit(uid)};`, 'service_role')));
    }
  }
  if (u.host === 'api-sandbox.asaas.com') {
    asaas.chamadas.push([m, u.pathname]);
    if (h.access_token !== '$aact_teste') return json(401, { errors: [{ code: 'invalid_access_token' }] });
    if (u.pathname === '/v3/checkouts' && m === 'POST') { const id = 'chk_' + randomUUID(); asaas.checkouts.push({ id, ...corpo }); return json(200, { id }); }
    const mc = u.pathname.match(/^\/v3\/customers\/(.+)$/); if (mc) return asaas.clientes[mc[1]] ? json(200, asaas.clientes[mc[1]]) : json(404, {});
    const mp = u.pathname.match(/^\/v3\/subscriptions\/(.+)\/payments$/);
    if (mp) return json(200, { data: asaas.pagamentos.filter(p => p.subscription === mp[1] && p.status === u.searchParams.get('status')) });
    const mr = u.pathname.match(/^\/v3\/payments\/(.+)\/refund$/); if (mr) { asaas.reembolsos.push(mr[1]); return json(200, { status: 'REFUNDED' }); }
    const ms = u.pathname.match(/^\/v3\/subscriptions\/(.+)$/); if (ms && m === 'DELETE') { asaas.assinaturasCanceladas.push(ms[1]); return json(200, { deleted: true }); }
  }
  return json(404, { erro: 'não simulado ' + url });
}
const pedir = (fn, corpo, token, cab = {}) => fn(new Request('https://f.supabase.co/x', { method: 'POST', headers: { Authorization: token ? 'Bearer ' + token : '', 'Content-Type': 'application/json', ...cab }, body: JSON.stringify(corpo) }), ENV, fetchFalso);
const status = uid => psql(`select status || ',' || coalesce(plano,'') from public.assinaturas where usuario_id = '${uid}';`);

// ================= checkout =================
const ia = novoUsuario('iara@teste.local');
let r = await pedir(checkout, { plano: 'familia', ciclo: 'mensal' }, null);
ok('checkout sem login é recusado', r.status === 401);
r = await pedir(checkout, { plano: 'clinica' }, ia.token);
ok('plano Clínica (ainda indisponível) é recusado', r.status === 400);
r = await pedir(checkout, { plano: 'familia', ciclo: 'mensal' }, ia.token); let b = await r.json();
const ck = asaas.checkouts.at(-1);
ok('checkout criado e link da página de pagamento do Asaas devolvido', r.status === 200 && b.url === 'https://sandbox.asaas.com/checkoutSession/show?id=' + ck.id, b);
ok('só cartão, assinatura recorrente mensal', JSON.stringify(ck.billingTypes) === '["CREDIT_CARD"]' && ck.chargeTypes[0] === 'RECURRENT' && ck.subscription.cycle === 'MONTHLY');
ok('valor do plano Família (R$ 24,90) e nome sem dado pessoal', ck.items[0].value === 24.9 && ck.items[0].name === 'Conexões – Plano Família', ck.items);
const dias = (new Date(b.primeiraCobranca) - Date.now()) / 864e5;
ok('teste grátis: 1ª cobrança daqui a 5 dias', b.teste === true && dias > 4.99 && dias < 5.01, b);
ok('nextDueDate no formato do Asaas', /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(ck.subscription.nextDueDate), ck.subscription.nextDueDate);
ok('referência externa = id da conta (para achar quem pagou)', ck.externalReference === ia.id);
ok('volta para o site de testes depois do pagamento', ck.callback.successUrl === 'https://lucasmarques915.github.io/Conexoes/index.html?assinatura=ok', ck.callback);
ok('assinatura registrada como "aguardando"', status(ia.id) === 'aguardando,familia', status(ia.id));
ok('o cartão nunca passa pela função (nenhum campo de cartão)', !JSON.stringify(ck).match(/creditCard|cardNumber|ccv/i));

// ================= webhook =================
r = await pedir(webhook, { id: 'evt_a1', event: 'CHECKOUT_PAID', checkout: { id: ck.id } }, null, { 'asaas-access-token': 'errado' });
ok('aviso sem o token certo é recusado', r.status === 401);
ok('… e não muda nada', status(ia.id) === 'aguardando,familia');
r = await pedir(webhook, { id: 'evt_a1', event: 'CHECKOUT_PAID', checkout: { id: ck.id } }, null, { 'asaas-access-token': 'token-do-webhook-123' }); b = await r.json();
ok('CHECKOUT_PAID com o token certo inicia o teste grátis', r.status === 200 && b.resultado === 'checkout_pago' && status(ia.id) === 'teste,familia', [b, status(ia.id)]);
asaas.clientes.cus_ia = { email: 'IARA@teste.local' };
r = await pedir(webhook, { id: 'evt_a2', event: 'PAYMENT_CONFIRMED', payment: { id: 'pay_ia1', subscription: 'sub_ia', customer: 'cus_ia', dueDate: '2026-12-24' } }, null, { 'asaas-access-token': 'token-do-webhook-123' }); b = await r.json();
ok('pagamento confirmado é ligado à conta pelo e-mail do cliente no Asaas', b.resultado === 'pagamento_confirmado' && status(ia.id) === 'ativa,familia', [b, status(ia.id)]);
ok('… e guarda o id da assinatura do Asaas', psql(`select asaas_assinatura from public.assinaturas where usuario_id = '${ia.id}';`) === 'sub_ia');
r = await pedir(checkout, { plano: 'profissional' }, ia.token);
ok('com assinatura ativa, não cria um segundo checkout', r.status === 409);

// ================= cancelar (arrependimento) =================
asaas.pagamentos.push({ id: 'pay_ia1', subscription: 'sub_ia', status: 'CONFIRMED' });
r = await pedir(cancelar, {}, ia.token); b = await r.json();
ok('cancelar em até 7 dias da 1ª cobrança devolve o valor', b.reembolsada === true && asaas.reembolsos.includes('pay_ia1'), b);
ok('… cancela a assinatura no Asaas', asaas.assinaturasCanceladas.includes('sub_ia'));
ok('… e encerra o acesso', status(ia.id) === 'encerrada,familia', status(ia.id));
r = await pedir(checkout, { plano: 'familia' }, ia.token); b = await r.json();
ok('nova assinatura depois: sem outro teste grátis (cobra no mesmo dia)', r.status === 200 && b.teste === false, b);

// ================= cancelar durante o teste =================
const jo = novoUsuario('joao@teste.local');
r = await pedir(checkout, { plano: 'profissional', ciclo: 'anual' }, jo.token); b = await r.json();
const ck2 = asaas.checkouts.at(-1);
ok('plano Profissional anual: R$ 699,00, ciclo anual', ck2.items[0].value === 699 && ck2.subscription.cycle === 'YEARLY', ck2);
await pedir(webhook, { id: 'evt_j1', event: 'CHECKOUT_PAID', checkout: { id: ck2.id } }, null, { 'asaas-access-token': 'token-do-webhook-123' });
await pedir(webhook, { id: 'evt_j2', event: 'SUBSCRIPTION_CREATED', subscription: { id: 'sub_jo', customer: 'cus_jo', externalReference: jo.id } }, null, { 'asaas-access-token': 'token-do-webhook-123' });
ok('assinatura do Asaas ligada pela referência externa', psql(`select asaas_assinatura from public.assinaturas where usuario_id = '${jo.id}';`) === 'sub_jo');
r = await pedir(cancelar, {}, jo.token); b = await r.json();
ok('cancelar durante o teste: nenhuma cobrança, nada a devolver', b.durante_teste === true && b.reembolsada === false && asaas.assinaturasCanceladas.includes('sub_jo'), b);
ok('… continua usando até o fim do teste', status(jo.id) === 'cancelada,profissional', status(jo.id));
ok('… o acesso vale até o último dia do teste', psql(`select (periodo_fim = teste_ate and periodo_fim > now())::text from public.assinaturas where usuario_id = '${jo.id}';`) === 'true');
await pedir(webhook, { id: 'evt_j3', event: 'SUBSCRIPTION_DELETED', subscription: { id: 'sub_jo' } }, null, { 'asaas-access-token': 'token-do-webhook-123' });
ok('… o aviso de assinatura apagada não corta o acesso', psql(`select (status = 'cancelada' and periodo_fim = teste_ate)::text from public.assinaturas where usuario_id = '${jo.id}';`) === 'true');

// aviso do Asaas chegando ANTES da resposta do cancelamento
const lu = novoUsuario('luiza@teste.local');
await pedir(checkout, { plano: 'familia' }, lu.token);
const ck3 = asaas.checkouts.at(-1);
await pedir(webhook, { id: 'evt_l1', event: 'CHECKOUT_PAID', checkout: { id: ck3.id } }, null, { 'asaas-access-token': 'token-do-webhook-123' });
await pedir(webhook, { id: 'evt_l2', event: 'SUBSCRIPTION_CREATED', subscription: { id: 'sub_lu', externalReference: lu.id } }, null, { 'asaas-access-token': 'token-do-webhook-123' });
await pedir(webhook, { id: 'evt_l3', event: 'SUBSCRIPTION_DELETED', subscription: { id: 'sub_lu' } }, null, { 'asaas-access-token': 'token-do-webhook-123' });
psql(`select public.asaas_marcar_cancelada('${lu.id}', false);`);
ok('aviso antes da resposta: ainda vale até o fim do teste', psql(`select (status = 'cancelada' and periodo_fim = teste_ate and periodo_fim > now())::text from public.assinaturas where usuario_id = '${lu.id}';`) === 'true');

// ================= ambiente de produção =================
ok('em produção usa os endereços reais do Asaas', urlsAsaas({ ASAAS_AMBIENTE: 'producao' }).api === 'https://api.asaas.com/v3' && urlsAsaas({}).api.includes('sandbox'));
ok('as funções usaram a chave do Asaas em todas as chamadas (sem chave, o Asaas simulado recusa)', asaas.chamadas.length > 0);

console.log(`\n${res.filter(Boolean).length} de ${res.length} verificações passaram`);
