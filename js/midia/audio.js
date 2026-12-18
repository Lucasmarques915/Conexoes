/* =========================================================
   audio.js — narração, efeitos sonoros e músicas de fundo
   Tudo é gerado no próprio navegador (funciona offline):
   - Narração: escolhe automaticamente a voz feminina mais
     natural disponível em português (vozes "Natural",
     "Neural", "Melhorada"...), fala em frases curtas, com
     velocidade e tom suaves, e abaixa a música enquanto fala.
   - Efeitos: sons curtos e suaves, com leve reverberação.
   - Músicas: 4 trilhas calmas sintetizadas em tempo real.
   ========================================================= */
'use strict';

const Audio = (() => {
  let prefs = { volume: 0.6, sfx: true, music: true, musicTrack: 'piano', musicVolume: 0.35, narration: true, speechRate: 0.9, pitch: 1.05, voiceName: '' };
  let ctx = null, master, sfxBus, musicBus, reverb, reverbSend, noiseBuf;
  let speaking = false;

  /* ================= Contexto de áudio ================= */
  function ensureCtx() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = prefs.volume;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = prefs.musicVolume; musicBus.connect(master);
    // reverberação gerada (sala pequena e macia)
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    reverb.buffer = ir;
    reverbSend = ctx.createGain(); reverbSend.gain.value = 0.28;
    reverbSend.connect(reverb); reverb.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /**
   * Nota genérica. o: { type, gain, attack, release, bus, filter, glide, vibrato, wet }
   */
  function note(freq, t, dur, o = {}) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + dur);
    if (o.vibrato) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vibrato; lg.gain.value = freq * 0.03; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + .1); }
    const peak = o.gain ?? 0.15, a = o.attack ?? 0.01, r = o.release ?? dur;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + r);
    let node = osc;
    if (o.filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.filter; osc.connect(f); node = f; }
    node.connect(g);
    g.connect(o.bus || sfxBus);
    if (o.wet !== 0) { const w = ctx.createGain(); w.gain.value = o.wet ?? 1; g.connect(w); w.connect(reverbSend); }
    osc.start(t); osc.stop(t + a + r + 0.1);
  }
  /** Timbre de piano suave (duas camadas). */
  function piano(freq, t, dur, gain = 0.1, bus) {
    note(freq, t, dur, { type: 'triangle', gain, attack: 0.008, release: dur, bus, filter: 2400 });
    note(freq * 2, t, dur * 0.6, { type: 'sine', gain: gain * 0.25, attack: 0.008, release: dur * 0.6, bus });
  }
  /** Timbre de sino / caixinha de música. */
  function bell(freq, t, dur = 1.2, gain = 0.08, bus) {
    note(freq, t, dur, { type: 'sine', gain, attack: 0.004, release: dur, bus });
    note(freq * 2.76, t, dur * 0.4, { type: 'sine', gain: gain * 0.25, attack: 0.004, release: dur * 0.4, bus });
    note(freq * 5.4, t, dur * 0.2, { type: 'sine', gain: gain * 0.1, attack: 0.002, release: dur * 0.2, bus });
  }
  function noise(t, dur, o = {}) {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.ftype || 'bandpass'; f.frequency.setValueAtTime(o.from || 800, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain ?? 0.08, t + (o.attack ?? dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    s.start(t); s.stop(t + dur + 0.05);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

  /* ================= Efeitos sonoros ================= */
  const SFX = {
    tap: t => note(880, t, .07, { gain: .06, wet: .3 }),
    select: t => { note(660, t, .09, { gain: .07 }); note(990, t + .04, .1, { gain: .05 }); },
    back: t => note(520, t, .1, { gain: .06, glide: 390 }),
    whoosh: t => noise(t, .35, { from: 400, to: 2400, gain: .05, q: .8 }),
    toggle: t => note(740, t, .06, { gain: .06, type: 'triangle' }),
    expected: t => [72, 76, 79, 84].forEach((m, i) => bell(N(m), t + i * .09, 1, .07)),
    other: t => { piano(N(69), t, .5, .07); piano(N(71), t + .18, .6, .06); },
    star: t => [88, 91, 96].forEach((m, i) => bell(N(m), t + i * .07, .6, .045)),
    reward: t => { [60, 64, 67, 72].forEach((m, i) => piano(N(m), t + i * .13, .8, .09)); [76, 79, 84].forEach((m, i) => bell(N(m), t + .55 + i * .08, 1.2, .06)); },
    unlock: t => { for (let i = 0; i < 8; i++) bell(N(84 + [0, 4, 7, 12, 7, 12, 16, 19][i]), t + i * .05, .7, .04); },
    medal: t => { bell(N(79), t, 1.6, .08); bell(N(84), t + .25, 1.8, .07); bell(N(88), t + .5, 2, .06); },
    aac: t => { note(N(76), t, .12, { type: 'triangle', gain: .07, filter: 2000 }); },
    speak: t => note(N(84), t, .08, { gain: .03 })
  };
  function sfx(name) {
    if (!prefs.sfx || prefs.volume <= 0 || !ensureCtx()) return;
    try { (SFX[name] || SFX.tap)(ctx.currentTime + 0.01); } catch (e) { /* opcional */ }
  }

  /* Sons que acompanham a animação de cada emoção (suaves) */
  const EMO = {
    alegria: t => { [72, 76, 79, 84, 88].forEach((m, i) => bell(N(m), t + i * .1, .9, .05)); },
    tristeza: t => { [69, 67, 64].forEach((m, i) => piano(N(m), t + i * .5, 1.4, .07)); },
    raiva: t => { note(90, t, .9, { type: 'sawtooth', gain: .05, filter: 260, attack: .15, wet: .2 }); note(95, t + .9, .8, { type: 'sawtooth', gain: .04, filter: 240, attack: .1, wet: .2 }); },
    medo: t => { note(N(81), t, 1.6, { gain: .035, vibrato: 9, attack: .2 }); note(N(76), t + .4, 1.4, { gain: .03, vibrato: 11, attack: .2 }); },
    surpresa: t => { note(300, t, .45, { glide: 950, gain: .07, attack: .03 }); bell(N(88), t + .45, .8, .05); },
    nojo: t => { note(420, t, .6, { glide: 190, gain: .06, vibrato: 7, type: 'triangle', filter: 1200 }); },
    confusao: t => { note(N(67), t, .35, { gain: .06, type: 'triangle' }); note(N(71), t + .4, .5, { gain: .06, type: 'triangle', glide: N(74) }); },
    orgulho: t => { [67, 72, 76, 79].forEach((m, i) => piano(N(m), t + i * .12, i === 3 ? 1.4 : .5, .08)); },
    ansiedade: t => { for (let i = 0; i < 4; i++) { note(62, t + i * .55, .15, { gain: .14, wet: .1 }); note(58, t + i * .55 + .17, .15, { gain: .1, wet: .1 }); } },
    cansaco: t => note(520, t, 1.6, { glide: 200, gain: .05, attack: .4, type: 'triangle', filter: 900 }),
    tedio: t => { note(N(62), t, 1.2, { gain: .05, glide: N(57), attack: .2 }); note(N(57), t + 1.4, 1.2, { gain: .04, glide: N(55), attack: .2 }); },
    calma: t => { noise(t, 2.6, { ftype: 'lowpass', from: 500, to: 900, gain: .035, attack: 1.2 }); [60, 64, 67, 71].forEach(m => note(N(m), t + .3, 3, { gain: .025, attack: 1 })); },
    empatia: t => { [65, 69, 72, 76].forEach((m, i) => note(N(m), t + i * .06, 2.2, { gain: .035, attack: .3, type: 'triangle', filter: 1800 })); },
    neutro: () => { }
  };
  function emotion(emo) {
    if (!prefs.sfx || prefs.volume <= 0 || !ensureCtx()) return;
    try { (EMO[emo] || EMO.neutro)(ctx.currentTime + 0.02); } catch (e) { }
  }

  /* ================= Músicas de fundo ================= */
  const TRACKS = {
    piano: {
      name: 'Piano calmo', stepDur: 60 / 68 / 2,
      chords: [[48, 60, 64, 67, 72], [45, 57, 60, 64, 69], [41, 53, 57, 60, 65], [43, 55, 59, 62, 67]],
      step(i, t) {
        const bar = Math.floor(i / 16) % 4, s = i % 16, c = this.chords[bar];
        if (s === 0) note(N(c[0]), t, 6, { gain: .06, attack: .05, bus: musicBus, filter: 600 });
        const pat = [1, 2, 3, 4, 3, 2, 1, 2, 1, 2, 3, 4, 3, 2, 3, 2];
        piano(N(c[pat[s]]), t, 1.6, s % 4 === 0 ? .05 : .035, musicBus);
        if (s === 8 && Math.random() < .5) bell(N(c[4] + 12), t, 1.5, .02, musicBus);
      }
    },
    caixinha: {
      name: 'Caixinha de música', stepDur: 60 / 92 / 2,
      melody: [76, 79, 81, 79, 76, 74, 72, 74, 76, 76, 74, 72, 74, -1, 72, -1, 72, 76, 79, 84, 81, 79, 76, 74, 72, 74, 76, 79, 76, -1, -1, -1],
      bass: [48, 55, 53, 55],
      step(i, t) {
        const m = this.melody[i % 32];
        if (m > 0) bell(N(m + 12), t, 1.3, .035, musicBus);
        if (i % 8 === 0) note(N(this.bass[Math.floor(i / 8) % 4] + 12), t, 2.2, { gain: .035, attack: .03, bus: musicBus, type: 'triangle', filter: 900 });
      }
    },
    natureza: {
      name: 'Natureza tranquila', stepDur: 0.5,
      start() {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
        const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency);
        const g = ctx.createGain(); g.gain.value = .05;
        s.connect(f); f.connect(g); g.connect(musicBus); s.start(); lfo.start();
        this.nodes = [s, lfo];
      },
      stop() { (this.nodes || []).forEach(n => { try { n.stop(); } catch (e) { } }); this.nodes = []; },
      pads: [[60, 64, 67, 71], [53, 57, 60, 64], [55, 59, 62, 66], [57, 60, 64, 67]],
      step(i, t) {
        if (i % 16 === 0) this.pads[Math.floor(i / 16) % 4].forEach(m => note(N(m), t, 9, { gain: .018, attack: 2.5, bus: musicBus, type: 'triangle', filter: 900 }));
        if (Math.random() < .06) { const f0 = 2600 + Math.random() * 1400; for (let k = 0; k < 3; k++) note(f0, t + k * .11, .08, { glide: f0 * 1.25, gain: .012, bus: musicBus, wet: .6 }); }
        if (i % 4 === 2 && Math.random() < .15) bell(N([84, 86, 88, 91][Math.floor(Math.random() * 4)]), t, 2, .012, musicBus);
      }
    },
    lofi: {
      name: 'Lo-fi para estudar', stepDur: 60 / 76 / 2,
      chords: [[50, 62, 65, 69, 72], [43, 59, 62, 65, 69], [48, 60, 64, 67, 71], [45, 60, 64, 67, 69]],
      step(i, t) {
        const bar = Math.floor(i / 8) % 4, s = i % 8, c = this.chords[bar];
        if (s === 0) { c.slice(1).forEach(m => note(N(m), t, 3.2, { type: 'triangle', gain: .022, attack: .05, bus: musicBus, filter: 1100 })); note(N(c[0]), t, 1.4, { gain: .07, bus: musicBus, filter: 300, wet: 0 }); }
        if (s === 4) note(N(c[0] + 7), t, .8, { gain: .05, bus: musicBus, filter: 300, wet: 0 });
        if (s === 0 || s === 5) note(110, t, .25, { glide: 45, gain: .09, bus: musicBus, wet: 0 });
        if (s % 2 === 1) noise(t, .05, { ftype: 'highpass', from: 7000, gain: .012, attack: .005, bus: musicBus, q: .5 });
        if (s === 6 && Math.random() < .4) piano(N(c[3] + 12), t, 1, .025, musicBus);
      }
    }
  };
  let music = { timer: null, track: null, step: 0, next: 0 };
  function startMusic() {
    if (!prefs.music || !ensureCtx()) return;
    const tr = TRACKS[prefs.musicTrack] || TRACKS.piano;
    if (music.timer && music.track === tr) return;
    stopMusic();
    music.track = tr; music.step = 0; music.next = ctx.currentTime + 0.15;
    if (tr.start) tr.start();
    music.timer = setInterval(() => {
      if (!ctx) return;
      while (music.next < ctx.currentTime + 0.6) { try { tr.step(music.step, music.next); } catch (e) { } music.step++; music.next += tr.stepDur; }
    }, 120);
  }
  function stopMusic() {
    if (music.timer) clearInterval(music.timer);
    if (music.track && music.track.stop) music.track.stop();
    music = { timer: null, track: null, step: 0, next: 0 };
  }
  function duck(on) {
    if (!musicBus || !ctx) return;
    const v = prefs.musicVolume * (on ? 0.35 : 1);
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(v, ctx.currentTime, 0.25);
  }

  /* ================= Narração =================
     A fala humanizada fica em voice.js (vozes neurais + aparelho).
     Aqui só repassamos, mantendo a mesma API usada pelo jogo. */
  function speak(text, force = false) { if (typeof Voice !== 'undefined') return Voice.speak(text, { force }); }
  function repeat() { if (typeof Voice !== 'undefined') return Voice.repeat(); }
  function stopSpeech() { if (typeof Voice !== 'undefined') Voice.stop(); }
  function hasSpeech() { return 'speechSynthesis' in window || (typeof Voice !== 'undefined' && Voice.status() !== 'device'); }
  const voices = () => (typeof Voice !== 'undefined' ? Voice.deviceVoices() : []);
  const currentVoice = () => (typeof Voice !== 'undefined' ? Voice.deviceVoice() : null);
  document.addEventListener('DOMContentLoaded', () => { if (typeof Voice !== 'undefined') Voice.onSpeaking(on => { speaking = on; duck(on); }); });

  /* ================= Sons do módulo sensorial (suaves, sem picos) ================= */
  const TONES = {
    chuva: t => { noise(t, 2.6, { ftype: 'lowpass', from: 1800, gain: .05, attack: .6, q: .3 }); for (let i = 0; i < 14; i++) note(1800 + Math.random() * 1600, t + .2 + Math.random() * 2.2, .05, { gain: .012, type: 'sine' }); },
    sino: t => { bell(N(76), t, 2.2, .07); bell(N(83), t + .7, 2.2, .05); },
    tambor: t => { [0, .45, .9, 1.15].forEach(d => note(110, t + d, .35, { gain: .14, glide: 55, type: 'sine', attack: .005, release: .3 })); },
    passaro: t => { [0, .3, .55, 1.1, 1.35].forEach(d => note(2600 + Math.random() * 600, t + d, .12, { gain: .04, glide: 3400, type: 'sine', attack: .01 })); },
    coracao: t => { [0, .8, 1.6].forEach(d => { note(62, t + d, .16, { gain: .2, type: 'sine', attack: .01, release: .14 }); note(56, t + d + .22, .14, { gain: .14, type: 'sine', attack: .01, release: .12 }); }); },
    vento: t => noise(t, 2.6, { ftype: 'bandpass', from: 300, to: 1200, gain: .06, attack: 1, q: .7 }),
    campainha: t => { bell(N(79), t, 1.4, .07); bell(N(74), t + .55, 1.6, .07); },
    pop: t => note(N(84), t, .08, { gain: .05, glide: N(91), type: 'sine' })
  };
  function tone(name) { ensureCtx(); if (!ctx || !TONES[name]) return; TONES[name](ctx.currentTime + .05); }

  /* Ambiente contínuo do Espaço de Tranquilidade (chuva, mar, vento, silêncio) */
  let amb = null;
  function ambient(type, vol = 0.5) {
    ensureCtx(); stopAmbient(); if (!ctx || !type || type === 'silencio') return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); const g = ctx.createGain(); g.gain.value = 0.0001;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    if (type === 'chuva') { f.type = 'lowpass'; f.frequency.value = 1400; lfo.frequency.value = .2; lg.gain.value = 200; }
    else if (type === 'mar') { f.type = 'lowpass'; f.frequency.value = 600; lfo.frequency.value = .09; lg.gain.value = 420; }
    else { f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .6; lfo.frequency.value = .06; lg.gain.value = 260; }
    lfo.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); g.connect(master);
    const target = 0.02 + vol * 0.1;
    g.gain.exponentialRampToValueAtTime(target, ctx.currentTime + 2.5);   // entra devagar, sem susto
    s.start(); lfo.start();
    amb = { s, lfo, g, setVol: v => g.gain.setTargetAtTime(0.02 + v * 0.1, ctx.currentTime, .4) };
  }
  function stopAmbient() {
    if (!amb || !ctx) return; const a = amb; amb = null;
    a.g.gain.setTargetAtTime(0.0001, ctx.currentTime, .5);
    setTimeout(() => { try { a.s.stop(); a.lfo.stop(); } catch (e) { } }, 1800);
  }

  /* ================= Preferências ================= */
  function setPrefs(p) {
    const old = prefs;
    prefs = Object.assign({}, prefs, p || {});
    if (ctx) { master.gain.value = prefs.volume; duck(speaking); }
    if (!prefs.music) stopMusic();
    else if (ctx && (old.musicTrack !== prefs.musicTrack || !music.timer)) { stopMusic(); startMusic(); }
    if (typeof Voice !== 'undefined') Voice.setPrefs(prefs);
  }

  // Navegadores só liberam o som após o primeiro toque
  document.addEventListener('pointerdown', () => { ensureCtx(); startMusic(); }, { once: true });

  return {
    setPrefs, stopMusic, resumeMusic: () => setPrefs({}), sfx, emotion, tone, ambient, stopAmbient, ambientVolume: v => amb && amb.setVol(v), speak, repeat, stopSpeech, hasSpeech, voices, currentVoice,
    setLast: t => { if (typeof Voice !== 'undefined') Voice.setLast(t); }, TRACKS: Object.fromEntries(Object.entries(TRACKS).map(([k, v]) => [k, v.name])),
    previewTrack(k) { prefs.musicTrack = k; prefs.music = true; stopMusic(); startMusic(); }
  };
})();
