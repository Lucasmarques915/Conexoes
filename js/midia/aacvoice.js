/* =========================================================
   aacvoice.js — voz gravada pelos responsáveis na prancha
   Cada perfil guarda suas gravações em settings
   ('aacvoice:<id>' → { '<categoria>|<rótulo>': dataURL }).
   Ficam só no aparelho e entram no backup automaticamente.
   ========================================================= */
'use strict';

const AacVoice = (() => {
  const MAX_MS = 5000;
  const cache = {};
  const key = pid => 'aacvoice:' + pid;
  const symKey = s => `${s.cat}|${s.label}`;
  let current = null;

  async function load(pid) {
    if (!cache[pid]) cache[pid] = (await DB.settings.get(key(pid), {})) || {};
    return cache[pid];
  }
  async function save(pid) { await DB.settings.set(key(pid), cache[pid] || {}); }
  async function has(pid, s) { const m = await load(pid); return !!m[symKey(s)]; }
  async function count(pid) { return Object.keys(await load(pid)).length; }

  /** Toca a gravação do símbolo. Retorna true se havia gravação. */
  async function play(pid, s) {
    if (!pid || !s) return false;
    const m = await load(pid); const url = m[symKey(s)];
    if (!url) return false;
    try {
      if (current) { current.pause(); current = null; }
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
      current = new window.Audio(url); await current.play(); return true;
    } catch (e) { return false; }
  }
  /** Toca uma sequência de símbolos; os sem gravação voltam null (para a voz do aparelho falar o resto). */
  async function playAll(pid, list) {
    const m = await load(pid);
    if (!list.length || !list.every(s => m[symKey(s)])) return false;
    for (const s of list) {
      await new Promise(res => { try { const a = new window.Audio(m[symKey(s)]); a.onended = res; a.onerror = res; a.play().catch(res); } catch (e) { res(); } });
    }
    return true;
  }

  const supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined');
  const blobToUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

  /** Grava até 5 s. Chame stop() para encerrar antes. */
  async function record(onTick) {
    if (!supported()) throw Object.assign(new Error('Este navegador não permite gravar áudio.'), { code: 'unsupported' });
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { throw Object.assign(new Error('O microfone não foi liberado.'), { code: e && e.name === 'NotAllowedError' ? 'denied' : 'nomic' }); }
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    const type = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
    const chunks = [];
    rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    const t0 = Date.now();
    const done = new Promise(res => { rec.onstop = res; });
    rec.start();
    const tick = setInterval(() => { const ms = Date.now() - t0; if (onTick) onTick(ms); if (ms >= MAX_MS && rec.state === 'recording') rec.stop(); }, 100);
    return {
      stop: () => { if (rec.state === 'recording') rec.stop(); },
      result: done.then(async () => {
        clearInterval(tick); stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
        if (blob.size < 800) throw Object.assign(new Error('A gravação ficou vazia. Tente de novo, falando perto do microfone.'), { code: 'empty' });
        return blobToUrl(blob);
      })
    };
  }

  async function set(pid, s, url) { const m = await load(pid); m[symKey(s)] = url; await save(pid); }
  async function remove(pid, s) { const m = await load(pid); delete m[symKey(s)]; await save(pid); }
  function forget(pid) { delete cache[pid]; }

  return { play, playAll, has, count, record, set, remove, load, forget, supported, symKey, MAX_MS };
})();
