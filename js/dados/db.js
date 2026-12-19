/* =========================================================
   db.js — banco de dados local (IndexedDB)
   Stores:
     profiles  { id, name, age, level, avatar, startDate, prefs, xp, stars, medals[], unlocked[], adapt{}, lastActive }
     attempts  { id, profileId, module, activityId, questionId, skill, choice, expected, attempt, firstTry, durationMs, ts, type }
     sessions  { id, profileId, module, activityId, start, end, durationMs, questions, firstTryExpected, starsEarned }
     settings  { key, value }   (PIN do responsável, etc.)
   ========================================================= */
'use strict';

const DB = (() => {
  const NAME = 'amigos-do-mundo' + (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.dbSuffix ? window.CONEXOES_ENV.dbSuffix : '');   // sem env.js: nome original (produção)
  const VERSION = 1;
  const STORES = ['profiles', 'attempts', 'sessions', 'settings'];
  let db = null;
  let memoryMode = false;               // usado só se IndexedDB não estiver disponível
  const mem = { profiles: [], attempts: [], sessions: [], settings: [] };
  const memIds = { profiles: 0, attempts: 0, sessions: 0 };

  function open() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) { memoryMode = true; return resolve(false); }
      let req;
      try { req = indexedDB.open(NAME, VERSION); } catch (e) { memoryMode = true; return resolve(false); }
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('profiles')) d.createObjectStore('profiles', { keyPath: 'id', autoIncrement: true });
        if (!d.objectStoreNames.contains('attempts')) {
          const s = d.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true });
          s.createIndex('profileId', 'profileId'); s.createIndex('ts', 'ts');
        }
        if (!d.objectStoreNames.contains('sessions')) {
          const s = d.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
          s.createIndex('profileId', 'profileId');
        }
        if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings', { keyPath: 'key' });
      };
      req.onsuccess = () => { db = req.result; db.onversionchange = () => db.close(); resolve(true); };
      req.onerror = () => { console.error('IndexedDB erro', req.error); memoryMode = true; resolve(false); };
      req.onblocked = () => console.warn('IndexedDB bloqueado por outra aba');
    });
  }

  /** Solicita armazenamento persistente (o navegador pode negar). */
  async function requestPersistence() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        const already = await navigator.storage.persisted();
        return already || await navigator.storage.persist();
      }
    } catch (e) { /* ignora */ }
    return false;
  }

  function tx(store, mode = 'readonly') { return db.transaction(store, mode).objectStore(store); }
  function wrap(req) { return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); }); }
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Avisos de mudança ----------
     Ponto único por onde passa toda gravação local. A sincronização (Etapa 7)
     vai ouvir estes avisos para montar a fila de envio. Hoje ninguém ouve. */
  const listeners = [];
  function onChange(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
  function emit(ev) { for (const fn of listeners.slice()) { try { fn(ev); } catch (e) { console.error(e); } } }
  
  async function put(store, obj) {
    const key = await putRaw(store, obj); emit({ store, op: 'put', key, ts: Date.now() }); return key;
  }
  async function putRaw(store, obj) {
    if (memoryMode) {
      const o = clone(obj);
      if (store !== 'settings' && o.id == null) o.id = ++memIds[store];
      const key = store === 'settings' ? 'key' : 'id';
      const i = mem[store].findIndex(x => x[key] === o[key]);
      if (i >= 0) mem[store][i] = o; else mem[store].push(o);
      return o[key];
    }
    return wrap(tx(store, 'readwrite').put(obj));
  }
  /** Identificador universal: o mesmo registro nunca duplica na nuvem, venha de que aparelho vier. */
  function novoUid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  async function add(store, obj) {
    if ((store === 'attempts' || store === 'sessions') && obj && !obj.uid) obj = Object.assign({}, obj, { uid: novoUid() });
    const key = memoryMode ? await putRaw(store, obj) : await wrap(tx(store, 'readwrite').add(obj));
    emit({ store, op: 'add', key, ts: Date.now() }); return key;
  }
  async function get(store, key) {
    if (memoryMode) { const k = store === 'settings' ? 'key' : 'id'; const f = mem[store].find(x => x[k] === key); return f ? clone(f) : undefined; }
    return wrap(tx(store).get(key));
  }
  async function getAll(store) {
    if (memoryMode) return clone(mem[store]);
    return wrap(tx(store).getAll());
  }
  async function del(store, key) {
    if (memoryMode) { const k = store === 'settings' ? 'key' : 'id'; mem[store] = mem[store].filter(x => x[k] !== key); }
    else await wrap(tx(store, 'readwrite').delete(key));
    emit({ store, op: 'del', key, ts: Date.now() });
  }
  async function byProfile(store, profileId) {
    if (memoryMode) return clone(mem[store].filter(x => x.profileId === profileId));
    return wrap(tx(store).index('profileId').getAll(profileId));
  }
  async function clear(store) {
    if (memoryMode) mem[store] = [];
    else await wrap(tx(store, 'readwrite').clear());
    emit({ store, op: 'clear', key: null, ts: Date.now() });
  }

  /* ---------- API de alto nível ---------- */
  const profiles = {
    all: () => getAll('profiles'),
    get: id => get('profiles', id),
    save: p => put('profiles', p),
    async remove(id) {
      const atts = await byProfile('attempts', id);
      const sess = await byProfile('sessions', id);
      for (const a of atts) await del('attempts', a.id);
      for (const s of sess) await del('sessions', s.id);
      await del('profiles', id);
    }
  };
  const attempts = { add: a => add('attempts', typeof Gender !== 'undefined' ? Gender.rec(a) : a), byProfile: id => byProfile('attempts', id) };
  const sessions = { add: s => add('sessions', s), byProfile: id => byProfile('sessions', id) };
  /* Gravações da própria sincronização: não geram aviso de mudança (senão ela se chamaria sem parar). */
  const silencioso = {
    put: (store, obj) => putRaw(store, obj),
    add: (store, obj) => memoryMode ? putRaw(store, obj) : wrap(tx(store, 'readwrite').add(obj)),
    del: async (store, key) => { if (memoryMode) { const k = store === 'settings' ? 'key' : 'id'; mem[store] = mem[store].filter(x => x[k] !== key); } else await wrap(tx(store, 'readwrite').delete(key)); }
  };
  const settings = {
    async get(key, def = null) { const r = await get('settings', key); return r ? r.value : def; },
    set: (key, value) => put('settings', { key, value }),
    del: key => del('settings', key)
  };

  /* ---------- Backup ---------- */
  async function exportAll() {
    const data = { app: 'amigos-do-mundo', version: VERSION, exportedAt: new Date().toISOString() };
    for (const s of STORES) data[s] = await getAll(s);
    // chaves de serviços de voz e a sessão da conta na nuvem não vão para o arquivo de backup
    const FORA = ['voiceConfig', 'nuvemSessao', 'assinaturaCache', 'dispositivoId', 'nuvemCursor'];
    data.settings = data.settings.filter(x => !FORA.includes(x.key));
    // preferências do espaço de tranquilidade (ficam fora do banco)
    data.local = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('calm-')) data.local[k] = localStorage.getItem(k); } } catch (e) { /* segue */ }
    return data;
  }

  /** Valida a estrutura do arquivo de backup antes de importar. */
  function validateBackup(data) {
    if (!data || typeof data !== 'object') return 'Arquivo inválido.';
    if (data.app !== 'amigos-do-mundo') return 'Este arquivo não é um backup do jogo Conexões.';
    for (const s of STORES) if (!Array.isArray(data[s])) return `Backup incompleto (faltando "${s}").`;
    for (const p of data.profiles) {
      if (typeof p.id !== 'number' || typeof p.name !== 'string') return 'Perfil com dados inválidos no backup.';
    }
    for (const a of data.attempts) {
      if (typeof a.profileId !== 'number' || typeof a.ts !== 'number') return 'Registro de atividade inválido no backup.';
    }
    return null;
  }

  async function importAll(data) {
    const err = validateBackup(data);
    if (err) throw new Error(err);
    // mantém as credenciais deste aparelho (voz e conta na nuvem); nunca vêm de um arquivo
    const manter = [];
    for (const k of ['voiceConfig', 'nuvemSessao', 'assinaturaCache', 'dispositivoId', 'nuvemCursor']) { const v = await get('settings', k); if (v) manter.push(v); }
    for (const s of STORES) await clear(s);
    for (const s of STORES) for (const row of data[s]) if (!(s === 'settings' && row && ['voiceConfig', 'nuvemSessao', 'assinaturaCache', 'dispositivoId', 'nuvemCursor'].includes(row.key))) await put(s, row);
    for (const v of manter) await put('settings', v);
    if (data.local && typeof data.local === 'object') {
      try { Object.entries(data.local).forEach(([k, v]) => { if (k.startsWith('calm-') && typeof v === 'string') localStorage.setItem(k, v); }); } catch (e) { /* segue */ }
    }
  }

  return { open, requestPersistence, onChange, profiles, attempts, sessions, settings, silencioso, novoUid, exportAll, importAll, validateBackup, isMemoryMode: () => memoryMode };
})();
