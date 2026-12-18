/* =========================================================
   voice.js — motor de narração humanizada
   ---------------------------------------------------------
   1) Vozes NEURAIS online (quando há internet e o responsável
      configurou um serviço): Azure, Google Cloud, OpenAI ou
      ElevenLabs. Cada frase sintetizada fica guardada em cache
      no aparelho → repetições e uso offline sem custo.
   2) Alternativa OFFLINE: a melhor voz do aparelho, escolhida
      por avaliação de qualidade (Natural/Neural/Melhorada).
   • Fala frase a frase, com pausas para a criança processar.
   • Ritmo, tom e estilo mudam conforme a faixa etária.
   • speak() devolve uma Promise → sincroniza com animações.
   ========================================================= */
'use strict';

const Voice = (() => {
  /* ---------- Estilo por faixa etária ---------- */
  const BANDS = {
    bebe: { label: '1 a 4 anos', rate: 0.86, pitch: 1.0, pause: 280, cloudRate: -14, cloudPitch: 4, stability: 0.55, style: 0.35,
      instr: 'Fale em português do Brasil, como uma educadora de educação infantil muito carinhosa. Voz suave, acolhedora e sorridente. Fale devagar, com frases curtas, pausas tranquilas e entonação delicada, sem exageros.' },
    crianca: { label: '5 a 8 anos', rate: 0.9, pitch: 1.0, pause: 220, cloudRate: -6, cloudPitch: 3, stability: 0.45, style: 0.45,
      instr: 'Fale em português do Brasil, como uma educadora alegre contando uma história para crianças. Voz animada, calorosa e divertida, com entonação estimulante nas perguntas, ritmo moderado e pausas naturais.' },
    pre: { label: '9 a 12 anos', rate: 0.93, pitch: 1.0, pause: 180, cloudRate: -3, cloudPitch: 1, stability: 0.5, style: 0.25,
      instr: 'Fale em português do Brasil de forma natural e descontraída, como uma professora próxima dos alunos. Tom amigável e claro, sem infantilizar, ritmo moderado.' },
    teen: { label: '13 a 17 anos', rate: 0.95, pitch: 0.98, pause: 160, cloudRate: 0, cloudPitch: 0, stability: 0.6, style: 0.15,
      instr: 'Fale em português do Brasil com voz madura, calma e respeitosa, como uma mentora conversando com um adolescente. Natural, sem infantilizar e sem exageros.' }
  };
  const bandForAge = age => age <= 4 ? 'bebe' : age <= 8 ? 'crianca' : age <= 12 ? 'pre' : 'teen';

  /* ---------- Serviços neurais ---------- */
  const PROVIDERS = {
    device: { name: 'Voz do aparelho (offline)' },
    azure: {
      name: 'Microsoft Azure — vozes neurais', voices: ['pt-BR-FranciscaNeural', 'pt-BR-ThalitaMultilingualNeural', 'pt-BR-BrendaNeural', 'pt-BR-LeticiaNeural', 'pt-BR-ManuelaNeural', 'pt-BR-AntonioNeural'],
      fields: [['key', 'Chave (Speech key)'], ['region', 'Região (ex.: brazilsouth)']]
    },
    google: {
      name: 'Google Cloud — Neural2/WaveNet', voices: ['pt-BR-Neural2-C', 'pt-BR-Neural2-A', 'pt-BR-Wavenet-C', 'pt-BR-Neural2-B'],
      fields: [['key', 'Chave de API']]
    },
    openai: {
      name: 'OpenAI — gpt-4o-mini-tts (estilo por idade)', voices: ['coral', 'nova', 'shimmer', 'sage', 'ballad', 'alloy'],
      fields: [['key', 'Chave de API']]
    },
    elevenlabs: {
      name: 'ElevenLabs — Multilingual v2', voices: ['EXAVITQu4vr4xnSDxMaL'],
      fields: [['key', 'Chave de API'], ['voiceId', 'ID da voz (opcional)']]
    }
  };

  let cfg = { provider: 'device', azure: {}, google: {}, openai: {}, elevenlabs: {}, voice: '', protectName: true };
  let prefs = { narration: true, volume: 0.6, speechRate: 0.9, pitch: 1.05, voiceName: '' };
  let band = 'crianca';
  let token = 0, current = null, lastText = '', cloudFailedAt = 0, status = 'device';
  const listeners = new Set();

  /* ---------- Cache de áudio (banco separado, não altera o banco do jogo) ---------- */
  const Cache = (() => {
    let dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(res => {
        try {
          const r = indexedDB.open('desenvolvendo-habilidades-voz' + (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.dbSuffix ? window.CONEXOES_ENV.dbSuffix : ''), 1);
          r.onupgradeneeded = () => r.result.createObjectStore('clips');
          r.onsuccess = () => res(r.result); r.onerror = () => res(null);
        } catch (e) { res(null); }
      });
      return dbp;
    }
    async function get(k) { const d = await open(); if (!d) return null; return new Promise(res => { const q = d.transaction('clips').objectStore('clips').get(k); q.onsuccess = () => res(q.result ? q.result.blob : null); q.onerror = () => res(null); }); }
    async function put(k, blob) { const d = await open(); if (!d) return; try { d.transaction('clips', 'readwrite').objectStore('clips').put({ blob, ts: Date.now() }, k); } catch (e) { } }
    async function clear() { const d = await open(); if (!d) return; return new Promise(res => { const q = d.transaction('clips', 'readwrite').objectStore('clips').clear(); q.onsuccess = q.onerror = () => res(); }); }
    async function count() { const d = await open(); if (!d) return 0; return new Promise(res => { const q = d.transaction('clips').objectStore('clips').count(); q.onsuccess = () => res(q.result); q.onerror = () => res(0); }); }
    return { get, put, clear, count };
  })();
  function hashKey(s) { let h1 = 0x811c9dc5, h2 = 0; for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0; h2 = (h2 * 31 + s.charCodeAt(i)) >>> 0; } return h1.toString(36) + h2.toString(36) + s.length; }

  /* ---------- Texto ---------- */
  /* Lê símbolos como uma pessoa leria */
  const ORD = { 1: 'primeira', 2: 'segunda', 3: 'terceira', 4: 'quarta', 5: 'quinta', 6: 'sexta', 7: 'sétima', 8: 'oitava', 9: 'nona', 10: 'décima' };
  const ORDM = { 1: 'primeiro', 2: 'segundo', 3: 'terceiro', 4: 'quarto', 5: 'quinto', 6: 'sexto', 7: 'sétimo', 8: 'oitavo', 9: 'nono', 10: 'décimo' };
  function humanize(t) {
    return t
      .replace(/R\$\s?(\d+),(\d{2})/g, (m, r, c) => `${r} ${r === '1' ? 'real' : 'reais'} e ${+c} centavos`)
      .replace(/R\$\s?(\d+)/g, (m, r) => `${r} ${r === '1' ? 'real' : 'reais'}`)
      .replace(/(\d+)\s?%/g, '$1 por cento')
      .replace(/\b(\d{1,2})ª/g, (m, n) => ORD[n] || m).replace(/\b(\d{1,2})º/g, (m, n) => ORDM[n] || m)
      .replace(/(\d+)\s?km\/h/gi, '$1 quilômetros por hora')
      .replace(/\bnº\s?/gi, 'número ').replace(/\bvs\.?\s/gi, 'ou ')
      .replace(/\.{3}|…/g, ', ').replace(/([!?])\1+/g, '$1').replace(/\s+[–—-]\s+/g, ', ')
      .replace(/(\p{L})\s*\/\s*(\p{L})/gu, '$1 ou $2');
  }
  function clean(text) {
    return humanize(String(text))
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '')
      .replace(/\((a|as|os|o)\)/g, '').replace(/["“”«»]/g, '').replace(/\s*[➜→]\s*/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  /** Voz do aparelho: junta frases em trechos maiores (até ~220 letras) para a entonação fluir
      como numa fala de verdade, em vez de recomeçar a cada frase. */
  function chunks(text) {
    const out = []; let cur = '';
    sentences(text).forEach(sn => { if (cur && (cur + ' ' + sn).length > 220) { out.push(cur); cur = sn; } else cur = cur ? cur + ' ' + sn : sn; });
    if (cur) out.push(cur);
    return out;
  }
  function sentences(text) {
    const parts = clean(text).split(/(?<=[.!?…])\s+/).filter(s => /[\p{L}\p{N}]/u.test(s));
    const out = [];
    parts.forEach(p => { if (p.length > 180) out.push(...p.split(/(?<=[,;:])\s+/)); else out.push(p); });
    return out;
  }
  const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ---------- Avaliação das vozes do aparelho ---------- */
  const FEMALE = /francisca|thalita|luciana|fernanda|raquel|vit[oó]ria|camila|maria|leila|joana|yara|brenda|giovanna|elza|manuela|let[ií]cia|helena|female|feminin/i;
  function quality(v) {
    const n = (v && v.name) || '';
    if (/natural|neural/i.test(n)) return 3;
    if (/enhanced|melhorad|premium|aprimorad|siri/i.test(n)) return 3;
    if (/x-[a-z]{3}-network/i.test(n)) return 3;                       // vozes de rede do Google no Android
    if (/google|online|wavenet|luciana|felipe|x-[a-z]{3}-local/i.test(n)) return 2;
    if (/compact|espeak|eloquence|mbrola|desktop/i.test(n)) return 0;
    return 1;
  }
  function score(v) {
    if (!/^pt/i.test(v.lang)) return -100;
    return quality(v) * 20 + (/pt[-_]BR/i.test(v.lang) ? 15 : 0) + (FEMALE.test(v.name) ? 5 : 0) + (v.localService ? 1 : 0);
  }
  function deviceVoices() {
    if (!('speechSynthesis' in window)) return [];
    return speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang)).sort((a, b) => score(b) - score(a));
  }
  function deviceVoice() { const vs = deviceVoices(); return (prefs.voiceName && vs.find(v => v.name === prefs.voiceName)) || vs[0] || null; }
  if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => speechSynthesis.getVoices()); }

  /* ---------- Síntese neural ---------- */
  const userRate = () => (prefs.speechRate || 0.9) / 0.9;          // 0.89 lenta · 1 normal · 1.11 rápida
  const userPitch = () => (prefs.pitch || 1.05) - 1.05;
  function cloudReady() {
    const p = cfg.provider, c = cfg[p] || {};
    if (p === 'device' || !c.key) return false;
    if (p === 'azure' && !c.region) return false;
    if (!navigator.onLine) return false;
    return true;
  }
  function voiceId() { const p = PROVIDERS[cfg.provider]; return (cfg.provider === 'elevenlabs' && cfg.elevenlabs.voiceId) || cfg.voice || (p.voices && p.voices[0]); }

  async function synth(text, b) {
    const p = cfg.provider, c = cfg[p], st = BANDS[b], v = voiceId();
    const rate = Math.round(st.cloudRate + (userRate() - 1) * 60), pitch = st.cloudPitch + Math.round(userPitch() * 40);
    const key = hashKey([p, v, b, rate, pitch, text].join('|'));
    const hit = await Cache.get(key);
    if (hit) return hit;
    let blob;
    if (p === 'azure') {
      const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR"><voice name="${v}"><prosody rate="${rate}%" pitch="${pitch >= 0 ? '+' : ''}${pitch}%">${xml(text)}</prosody></voice></speak>`;
      const r = await fetch(`https://${encodeURIComponent(c.region.trim())}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': c.key.trim(), 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3' }, body: ssml
      });
      if (!r.ok) throw new Error('Azure ' + r.status);
      blob = await r.blob();
    } else if (p === 'google') {
      const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(c.key.trim())}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: { text }, voice: { languageCode: 'pt-BR', name: v }, audioConfig: { audioEncoding: 'MP3', speakingRate: Math.max(0.5, 1 + rate / 100), pitch: pitch * 0.25 } })
      });
      if (!r.ok) throw new Error('Google ' + r.status);
      const j = await r.json();
      const bin = atob(j.audioContent); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      blob = new Blob([u8], { type: 'audio/mpeg' });
    } else if (p === 'openai') {
      const r = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST', headers: { Authorization: 'Bearer ' + c.key.trim(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: v, input: text, response_format: 'mp3', instructions: st.instr + (userRate() < 0.95 ? ' Fale um pouco mais devagar.' : userRate() > 1.05 ? ' Fale um pouco mais rápido.' : '') })
      });
      if (!r.ok) throw new Error('OpenAI ' + r.status);
      blob = await r.blob();
    } else if (p === 'elevenlabs') {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(v)}?output_format=mp3_44100_128`, {
        method: 'POST', headers: { 'xi-api-key': c.key.trim(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', language_code: 'pt', voice_settings: { stability: st.stability, similarity_boost: 0.8, style: st.style, use_speaker_boost: true, speed: Math.max(0.7, Math.min(1.2, (1 + st.cloudRate / 100) * userRate())) } })
      });
      if (!r.ok) throw new Error('ElevenLabs ' + r.status);
      blob = await r.blob();
    }
    if (!blob || !blob.size) throw new Error('áudio vazio');
    Cache.put(key, blob);
    return blob;
  }

  /* ---------- Reprodução ---------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function playBlob(blob, tk) {
    return new Promise(resolve => {
      const url = URL.createObjectURL(blob);
      const a = new window.Audio(url);
      a.volume = Math.min(1, 0.45 + prefs.volume * 0.55);
      current = { stop: () => { try { a.pause(); } catch (e) { } URL.revokeObjectURL(url); resolve(); } };
      a.onended = a.onerror = () => { URL.revokeObjectURL(url); resolve(); };
      a.play().catch(() => resolve());
    });
  }
  function speakDevice(text, b, tk) {
    return new Promise(resolve => {
      if (!('speechSynthesis' in window)) return resolve();
      const u = new SpeechSynthesisUtterance(text), v = deviceVoice(), st = BANDS[b];
      u.lang = v ? v.lang : 'pt-BR'; if (v) u.voice = v;
      u.rate = Math.max(0.5, Math.min(1.4, st.rate * userRate() * (quality(v || {}) >= 3 ? 1 : 0.96)));
      u.pitch = Math.max(0.6, Math.min(1.6, st.pitch + userPitch()));
      u.volume = Math.min(1, 0.55 + prefs.volume * 0.45);
      let done = false; const fin = () => { if (!done) { done = true; resolve(); } };
      u.onend = u.onerror = fin;
      // segurança: alguns navegadores não disparam onend
      setTimeout(fin, 1500 + text.length * 110 / u.rate);
      current = { stop: () => { try { speechSynthesis.cancel(); } catch (e) { } fin(); } };
      speechSynthesis.speak(u);
    });
  }

  /**
   * Fala um texto (frase a frase, com pausas). Devolve Promise resolvida ao terminar.
   * opts: { force (mesmo com narração desligada), band, pauseScale }
   */
  async function speak(text, opts = {}) {
    if (!text) return;
    if (typeof Gender !== 'undefined') text = Gender.t(text);
    lastText = text;
    stop();
    if ((!prefs.narration && !opts.force) || prefs.volume <= 0) return;
    const tk = ++token, b = opts.band || band;
    const useCloud = cloudReady() && Date.now() - cloudFailedAt > 60000;
    const list = useCloud ? sentences(text) : chunks(text);
    if (!list.length) return;
    emit(true);
    // pré-busca das frases em paralelo (voz neural)
    const jobs = useCloud ? list.map(s => synth(s, b).catch(err => { console.warn('Voz neural indisponível:', err.message); cloudFailedAt = Date.now(); status = 'fallback'; return null; })) : [];
    status = useCloud ? 'cloud' : 'device';
    try {
      for (let i = 0; i < list.length; i++) {
        if (tk !== token) return;
        const blob = useCloud ? await jobs[i] : null;
        if (tk !== token) return;
        if (blob) await playBlob(blob, tk); else await speakDevice(list[i], b, tk);
        if (tk !== token) return;
        if (i < list.length - 1) await sleep(BANDS[b].pause * (opts.pauseScale || 1) / Math.max(0.8, userRate()));
      }
    } finally { if (tk === token) { current = null; emit(false); } }
  }
  /** Fala com entonação definida (atividade "emoção pela voz"). Usa a voz do aparelho. */
  function speakStyled(text, o = {}) {
    stop();
    return new Promise(resolve => {
      if (!('speechSynthesis' in window) || prefs.volume <= 0) return resolve(false);
      const u = new SpeechSynthesisUtterance(text), v = deviceVoice();
      u.lang = v ? v.lang : 'pt-BR'; if (v) u.voice = v;
      u.rate = Math.max(0.5, Math.min(1.6, o.rate || 1)); u.pitch = Math.max(0.3, Math.min(2, o.pitch || 1));
      u.volume = Math.min(1, 0.55 + prefs.volume * 0.45);
      let done = false; const fin = () => { if (!done) { done = true; emit(false); resolve(true); } };
      u.onend = u.onerror = fin; setTimeout(fin, 2000 + text.length * 120);
      current = { stop: () => { try { speechSynthesis.cancel(); } catch (e) { } fin(); } };
      emit(true); speechSynthesis.speak(u);
    });
  }
  function stop() { token++; if (current) { const c = current; current = null; c.stop(); } try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { } emit(false); }
  function repeat() { return speak(lastText, { force: true }); }
  function emit(on) { listeners.forEach(f => { try { f(on); } catch (e) { } }); }

  /* ---------- Configuração ---------- */
  async function loadConfig() {
    try { const c = await DB.settings.get('voiceConfig'); if (c) cfg = Object.assign(cfg, c); } catch (e) { }
  }
  async function saveConfig(c) { cfg = Object.assign(cfg, c); try { await DB.settings.set('voiceConfig', cfg); } catch (e) { U.toast('Não foi possível salvar a configuração de voz.', 'err'); } }

  /** Testa o serviço neural configurado (sem usar cache). */
  async function test(c) {
    const old = cfg; cfg = Object.assign({}, cfg, c);
    try {
      if (!cloudReady()) throw new Error(navigator.onLine ? 'Preencha a chave (e a região, no Azure).' : 'Sem conexão com a internet.');
      const blob = await synth('Olá! Que bom ter você aqui. Vamos aprender juntos?' + ' ', band);
      await playBlob(blob, ++token);
      return { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
    finally { cfg = old; }
  }

  /** Dica de como conseguir uma voz mais natural neste aparelho */
  function upgradeTip() {
    const ua = navigator.userAgent || '';
    if (/android/i.test(ua)) return 'No Android: Configurações › Acessibilidade › Saída de texto para fala › Mecanismo do Google › Instalar dados de voz › Português (Brasil) › escolha uma voz e baixe. Depois reabra o jogo.';
    if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && 'ontouchend' in document)) return 'No iPhone/iPad: Ajustes › Acessibilidade › Conteúdo Falado › Vozes › Português (Brasil) › baixe a Luciana (Melhorada) ou (Premium). Depois escolha essa voz aqui.';
    if (/mac os/i.test(ua)) return 'No Mac: Ajustes do Sistema › Acessibilidade › Conteúdo Falado › Voz do Sistema › Gerenciar Vozes › Português (Brasil) › baixe a Luciana (Melhorada).';
    if (/windows/i.test(ua) && !/edg\//i.test(ua)) return 'No Windows: abra o jogo no navegador Microsoft Edge, que traz as vozes naturais Francisca e Antônio de graça.';
    return 'O responsável também pode ativar uma voz neural online na Área dos responsáveis › Voz.';
  }

  return { speakStyled, upgradeTip,
    speak, stop, repeat, BANDS, PROVIDERS, bandForAge, deviceVoices, deviceVoice, quality,
    setPrefs(p) { prefs = Object.assign({}, prefs, p || {}); if (!prefs.narration) stop(); },
    setBand(b) { if (BANDS[b]) band = b; }, band: () => band,
    config: () => JSON.parse(JSON.stringify(cfg)), loadConfig, saveConfig, test,
    clearCache: () => Cache.clear(), cacheCount: () => Cache.count(),
    status: () => (cloudReady() ? (Date.now() - cloudFailedAt > 60000 ? 'cloud' : 'fallback') : 'device'),
    canSayName: () => !(cfg.protectName && cloudReady()),
    onSpeaking: f => listeners.add(f), setLast: t => { lastText = t; }
  };
})();
