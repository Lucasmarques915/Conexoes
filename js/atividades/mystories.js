/* =========================================================
   mystories.js — CRIADOR DE HISTÓRIAS COM FOTOS
   Tipos (o que ainda não existia no jogo: histórias montadas pela
   família/terapeuta ou pela própria criança, com fotos reais):
   • História social          • Antecipação / roteiro visual (TEACCH)
   • Regulação emocional e resolução de problemas
   • Narrativa interativa com escolhas
   Privacidade:
   • Fotos e áudios ficam só neste aparelho, num banco separado
     ('dh-historias'), fora do backup comum. Nada vai para servidor.
   • As fotos são reduzidas e regravadas (sai GPS, data e modelo).
   • Foto só com consentimento do responsável, registrado com data.
   • Backup das histórias só quando o adulto escolher, com aviso.
   ========================================================= */
'use strict';

const MyStories = (() => {
  const e = U.esc;
  const DBNAME = 'dh-historias' + (typeof window !== 'undefined' && window.CONEXOES_ENV && window.CONEXOES_ENV.dbSuffix ? window.CONEXOES_ENV.dbSuffix : '');
  let dbp = null;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- Banco separado (fora do backup comum) ---------- */
  const mem = {};
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(res => {
      try {
        const r = indexedDB.open(DBNAME, 1);
        r.onupgradeneeded = () => { const s = r.result.createObjectStore('stories', { keyPath: 'id' }); s.createIndex('profileId', 'profileId'); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (err) { res(null); }
    });
    return dbp;
  }
  const wrap = q => new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  async function store(mode) { const d = await db(); return d ? d.transaction('stories', mode).objectStore('stories') : null; }
  async function all(pid) {
    const s = await store('readonly');
    const list = s ? await wrap(s.index('profileId').getAll(pid)) : Object.values(mem).filter(x => x.profileId === pid);
    return list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }
  async function everything() { const s = await store('readonly'); return s ? wrap(s.getAll()) : Object.values(mem); }
  async function get(id) { const s = await store('readonly'); return s ? wrap(s.get(id)) : mem[id]; }
  async function put(st) { st.updatedAt = Date.now(); const s = await store('readwrite'); if (s) await wrap(s.put(st)); else mem[st.id] = st; return st; }
  async function del(id) { const s = await store('readwrite'); if (s) await wrap(s.delete(id)); else delete mem[id]; }
  async function removeProfile(pid) { for (const st of await all(pid)) await del(st.id); try { await DB.settings.set('photoConsent:' + pid, null); } catch (err) { } }

  /* ---------- Consentimento ---------- */
  const consent = async pid => { try { return await DB.settings.get('photoConsent:' + pid, null); } catch (err) { return null; } };
  async function askConsent(p) {
    const body = U.el(`<div>
      <p>Para usar fotos nas histórias de <b>${e(p.name)}</b>, confirme:</p>
      <ul class="small">
        <li>As fotos ficam guardadas <b>somente neste aparelho</b>. Não são enviadas para servidores, nuvem ou inteligência artificial.</li>
        <li>As fotos são reduzidas e as informações escondidas do arquivo (localização, data, modelo do celular) são apagadas.</li>
        <li>O uso é só para o acompanhamento e as atividades do jogador.</li>
        <li>Prefira fotos de lugares e objetos. Fotos de outras pessoas (professora, colegas, familiares) só com a autorização delas.</li>
        <li>O backup das histórias com fotos só é feito se você escolher. Você pode retirar este consentimento quando quiser e apagar as fotos.</li>
      </ul>
      <div class="field"><label for="cby">Nome de quem autoriza (responsável legal ou profissional com autorização da família)</label><input id="cby" maxlength="80"></div>
      <label class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="cok" style="margin-top:3px"> Sou responsável legal pela criança ou tenho a autorização dela para usar as imagens desta forma.</label></div>`);
    const r = await U.modal({ title: 'Autorização para usar fotos', body, buttons: [{ label: 'Agora não', value: null, cls: 'secondary' }, {
      label: 'Autorizar', cls: 'success',
      validate: b => { if (!U.$('#cby', b).value.trim()) { U.toast('Escreva o nome de quem autoriza.', 'err'); return false; } if (!U.$('#cok', b).checked) { U.toast('Marque a confirmação.', 'err'); return false; } return true; },
      value: b => U.$('#cby', b).value.trim() }] });
    if (!r) return null;
    const c = { ts: Date.now(), by: r, version: 1 };
    await DB.settings.set('photoConsent:' + p.id, c);
    return c;
  }

  /* ---------- Fotos e voz ---------- */
  /** Reduz e regrava a foto em JPEG (o canvas descarta EXIF: GPS, data, aparelho). */
  function photoFrom(file, max = 1024) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('tipo'));
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); resolve(cv.toDataURL('image/jpeg', 0.8));
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
      im.src = url;
    });
  }
  const pickFile = () => new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => res(inp.files && inp.files[0]); inp.click();
  });
  const recSupported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined');
  async function recordVoice(maxMs = 20000) {
    if (!recSupported()) { U.toast('Este navegador não permite gravar áudio.', 'err'); return null; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (err) { U.toast('O microfone não foi liberado.', 'err'); return null; }
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    const type = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
    const chunks = []; rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    const done = new Promise(r => { rec.onstop = r; });
    const body = U.el(`<div style="text-align:center"><p style="font-size:40px;margin:0">🎙️</p><p>Gravando… fale a frase da página.</p><p class="small muted" id="rt">0 s de ${maxMs / 1000} s</p></div>`);
    rec.start(); const t0 = Date.now();
    const tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); const el = U.$('#rt', body); if (el) el.textContent = `${s} s de ${maxMs / 1000} s`; if (Date.now() - t0 >= maxMs && rec.state === 'recording') rec.stop(); }, 250);
    const modalP = U.modal({ title: 'Gravar voz', body, buttons: [{ label: 'Cancelar', value: false, cls: 'secondary' }, { label: 'Parar e salvar', value: true, cls: 'success' }] });
    const ok = await Promise.race([modalP, done.then(() => true)]);
    if (rec.state === 'recording') rec.stop();
    await done; clearInterval(tick); stream.getTracks().forEach(t => t.stop());
    const mr = document.querySelector('.modal-backdrop:last-child'); if (mr && mr.contains(body)) mr.remove();
    if (!ok) return null;
    const blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
    if (blob.size < 800) { U.toast('A gravação ficou vazia. Tente de novo.', 'err'); return null; }
    return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  }
  let playing = null;
  function playPage(pg) {
    try { if (playing) { playing.pause(); playing = null; } } catch (err) { }
    Audio.stopSpeech && Audio.stopSpeech();
    if (pg.audio) { try { playing = new window.Audio(pg.audio); playing.play().catch(() => Audio.speak(pageSpeech(pg), true)); return; } catch (err) { } }
    Audio.speak(pageSpeech(pg), true);
  }

  /* ---------- Tipos, estratégias e modelos ---------- */
  const TYPES = {
    social: { name: 'História social', icon: '📘', desc: 'Explica uma situação, o que as pessoas sentem e o que eu posso fazer.' },
    antecipacao: { name: 'Antecipação / roteiro visual', icon: '🗓️', desc: 'Mostra passo a passo o que vai acontecer: primeiro, depois, por último.' },
    regulacao: { name: 'Regulação emocional e resolução de problemas', icon: '🌈', desc: 'O que acontece, o que eu sinto e o que posso fazer para me acalmar e resolver.' },
    interativa: { name: 'Narrativa interativa com escolhas', icon: '🔀', desc: 'A história para numa pergunta e a criança escolhe o que fazer.' }
  };
  const STRATS = [['respirar', 'Respirar fundo devagar', '🌬️'], ['contar', 'Contar até 10', '🔢'], ['ajuda', 'Pedir ajuda a um adulto', '🙋'], ['apertar', 'Apertar uma almofada', '🧸'], ['calma', 'Ir ao cantinho calmo', '🍃'],
    ['fones', 'Usar fones de ouvido', '🎧'], ['agua', 'Beber água', '💧'], ['desenhar', 'Desenhar ou rabiscar', '✏️'], ['abraco', 'Pedir um abraço', '🤗'], ['falar', 'Dizer como me sinto', '🗣️'], ['pausa', 'Pedir uma pausa', '✋'], ['mover', 'Mexer o corpo / pular', '🤸']];
  const T = (text, emoji, extra) => Object.assign({ kind: 'texto', text, emoji: emoji || '' }, extra || {});
  const S = (text, emoji) => ({ kind: 'passo', text, emoji: emoji || '' });
  const TEMPLATES = {
    social: [
      { title: 'Ir ao dentista', pages: [T('Às vezes eu vou ao dentista para cuidar dos meus dentes.', '🦷'), T('A sala tem uma cadeira grande que deita e uma luz forte.', '💺'), T('O dentista usa luvas e máscara. Ele pode usar um espelhinho e uma escova que faz barulho.', '🪥'), T('Muitas crianças sentem um pouco de medo no dentista. Tudo bem sentir isso.', '😟'), T('Eu posso segurar um brinquedo, respirar devagar e levantar a mão se precisar de uma pausa.', '✋'), T('Quando termina, meus dentes ficam limpos e eu posso ficar {orgulhoso|orgulhosa} de mim.', '⭐')] },
      { title: 'Cortar o cabelo', pages: [T('Quando meu cabelo fica grande, eu vou cortar o cabelo.', '💇'), T('A pessoa coloca uma capa em mim para os cabelinhos não caírem na roupa.', '🧥'), T('A tesoura faz "tec, tec" e a máquina pode fazer um barulho de zumbido.', '✂️'), T('Os cabelinhos podem fazer cócegas. Eu posso pedir para limpar.', '🪶'), T('Eu posso ficar {sentado|sentada}, olhar meu brinquedo ou ouvir uma música.', '🎵'), T('Quando acaba, eu me olho no espelho com meu cabelo novo.', '🪞')] },
      { title: 'Tomar vacina', pages: [T('Às vezes eu preciso tomar vacina para proteger meu corpo.', '💉'), T('A enfermeira limpa um pedacinho do meu braço. Fica geladinho.', '🧴'), T('A picada é rápida e pode doer um pouquinho.', '🩹'), T('Eu posso apertar a mão de quem está comigo e contar até 3.', '🤝'), T('Depois, eu ganho um curativo e o adulto fica orgulhoso de mim.', '⭐')] },
      { title: 'Barulhos fortes em casa', pages: [T('Em casa, alguns aparelhos fazem barulho forte, como o liquidificador, o secador e o aspirador.', '🔊'), T('O barulho pode incomodar meus ouvidos.', '👂'), T('O barulho não machuca e termina logo.', '⏱️'), T('Eu posso pedir para avisarem antes, usar fones ou ir para outro cômodo.', '🎧'), T('Quando o aparelho desliga, a casa fica calma de novo.', '🏠')] }
    ],
    antecipacao: [
      { title: 'Viagem de carro', pages: [S('Primeiro, eu arrumo minha mochila com brinquedos e lanche.', '🎒'), S('Depois, eu entro no carro e coloco o cinto.', '🚗'), S('A viagem demora. Eu posso ouvir música, olhar a janela ou brincar.', '🎵'), S('Podemos parar para ir ao banheiro e comer.', '🚻'), S('Por último, chegamos ao lugar da viagem.', '🏁')] },
      { title: 'Passeio da escola', pages: [S('Hoje o dia na escola vai ser diferente: tem passeio!', '🚌'), S('Primeiro, eu chego na escola e encontro minha turma.', '🏫'), S('Depois, entramos no ônibus com a professora.', '🚌'), S('No passeio, eu fico perto do grupo e da professora.', '🧑‍🏫'), S('Por último, voltamos para a escola e alguém vem me buscar.', '🏠')] },
      { title: 'Consulta médica', pages: [S('Primeiro, eu chego e espero na sala de espera.', '🪑'), S('Depois, chamam meu nome e eu entro na sala.', '🚪'), S('O médico pode medir minha altura, meu peso e escutar meu coração.', '🩺'), S('Eu posso fazer perguntas e dizer se alguma coisa dói.', '🗣️'), S('Por último, a consulta acaba e eu volto para casa.', '🏠')] },
      { title: 'Dormir fora de casa', pages: [S('Hoje eu vou dormir em outra casa.', '🌙'), S('Primeiro, eu levo meu pijama, minha escova e meu objeto preferido.', '🧸'), S('Depois do jantar, eu tomo banho e escovo os dentes.', '🪥'), S('A cama e o quarto vão ser diferentes. Tudo bem estranhar.', '🛏️'), S('Por último, eu durmo e amanhã volto para casa.', '☀️')] }
    ],
    regulacao: [
      { title: 'Quando eu perco no jogo', pages: [T('Às vezes eu perco no jogo.', '🎲'), { kind: 'emocao', text: 'Eu posso sentir raiva ou tristeza.', emotion: 'raiva', emoji: '' }, T('Meu corpo pode ficar quente e minhas mãos podem apertar.', '🔥'), { kind: 'estrategias', text: 'Eu posso escolher o que fazer para me acalmar:', strategies: ['respirar', 'contar', 'apertar', 'falar'], emoji: '' }, T('Perder faz parte. Na próxima rodada eu posso tentar de novo.', '🔁'), T('Quando eu me acalmo, a brincadeira continua legal.', '😊')] },
      { title: 'Quando o barulho incomoda', pages: [T('Às vezes tem muito barulho perto de mim.', '🔊'), { kind: 'emocao', text: 'Eu posso sentir medo ou ficar {nervoso|nervosa}.', emotion: 'medo', emoji: '' }, { kind: 'estrategias', text: 'Eu posso:', strategies: ['fones', 'pausa', 'calma', 'ajuda'], emoji: '' }, T('Quando o barulho diminui, eu me sinto melhor.', '😌')] },
      { title: 'Quando algo quebra', pages: [T('Às vezes um brinquedo ou objeto quebra.', '💔'), { kind: 'emocao', text: 'Eu posso sentir tristeza ou raiva.', emotion: 'tristeza', emoji: '' }, { kind: 'estrategias', text: 'Primeiro eu me acalmo:', strategies: ['respirar', 'abraco', 'falar'], emoji: '' }, T('Depois eu posso pedir ajuda para consertar ou guardar com cuidado.', '🛠️'), T('Nem tudo dá para consertar, e tudo bem ficar triste um pouquinho.', '🫶')] }
    ],
    interativa: [
      { title: 'Um colega pegou meu brinquedo', pages: [T('Eu estava brincando com meu carrinho.', '🚗'), T('Um colega chegou e pegou o carrinho da minha mão.', '✋'),
        { kind: 'escolha', text: 'O que eu posso fazer?', emoji: '', options: [{ t: 'Dizer: "Eu estava brincando. Pode devolver?"', i: '🗣️', good: true, out: 'O colega devolveu e disse que queria brincar também.' }, { t: 'Puxar o carrinho com força', i: '💥', good: false, out: 'O carrinho caiu e os dois ficaram chateados.' }, { t: 'Pedir ajuda a um adulto', i: '🙋', good: true, out: 'O adulto ajudou vocês a combinarem a vez de cada um.' }] },
        T('Combinar a vez ajuda todo mundo a brincar.', '🤝')] },
      { title: 'A fila do lanche', pages: [T('Na hora do lanche, tem uma fila.', '🍎'), T('Eu estou com muita fome.', '😋'),
        { kind: 'escolha', text: 'O que eu faço?', emoji: '', options: [{ t: 'Esperar no fim da fila', i: '🧍', good: true, out: 'Logo chegou a minha vez e eu peguei meu lanche.' }, { t: 'Passar na frente de todos', i: '🏃', good: false, out: 'Os colegas reclamaram e a professora pediu para eu voltar.' }, { t: 'Dizer à professora que estou com muita fome', i: '🗣️', good: true, out: 'A professora explicou que falta pouco e me ajudou a esperar.' }] }] }
    ]
  };

  const pageSpeech = pg => {
    if (pg.kind === 'emocao') { const em = Content.emo(pg.emotion); return [pg.text, em ? em.label + '.' : ''].join(' '); }
    if (pg.kind === 'estrategias') return [pg.text, ...(pg.strategies || []).map(id => (STRATS.find(s => s[0] === id) || [])[1]).filter(Boolean)].join(' ');
    if (pg.kind === 'escolha') return [pg.text, ...(pg.options || []).map(o => o.t)].join(' ');
    return pg.text || '';
  };
  const blank = (type, by, pid) => ({ id: 's' + uid(), profileId: pid, type, title: '', pages: [], createdBy: by, createdAt: Date.now(), reads: 0 });
  const fromTemplate = (type, tpl, by, pid) => Object.assign(blank(type, by, pid), { title: tpl.title, pages: JSON.parse(JSON.stringify(tpl.pages)).map(p => Object.assign({ id: 'p' + uid(), photo: null, audio: null }, p)) });
  const EMOS = () => Content.EMOTIONS.filter(x => Char3D.has(x.id));

  /* =========================================================
     Editor (adulto e criança)
     ========================================================= */
  async function editor(container, p, st, opts = {}) {
    const child = opts.mode === 'child';
    const hasConsent = !!(await consent(p.id));
    const ty = TYPES[st.type];
    const addKinds = st.type === 'regulacao' ? [['texto', '➕ Página'], ['emocao', '😊 Emoção'], ['estrategias', '🧰 Estratégias']]
      : st.type === 'interativa' ? [['texto', '➕ Página'], ['escolha', '🔀 Pergunta de escolha']]
      : st.type === 'antecipacao' ? [['passo', '➕ Passo']] : [['texto', '➕ Página']];
    const thumb = pg => pg.photo ? `<img src="${pg.photo}" alt="Foto da página" style="width:100%;max-height:180px;object-fit:cover;border-radius:12px">` : `<div style="font-size:54px;text-align:center;padding:8px;background:var(--border);border-radius:12px">${e(pg.emoji || (pg.kind === 'emocao' ? (Content.emo(pg.emotion) || {}).emoji || '🙂' : '🖼️'))}</div>`;
    const kindExtra = (pg, i) => {
      if (pg.kind === 'emocao') return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${EMOS().map(em => `<button class="pill ${pg.emotion === em.id ? 'ok' : ''}" data-emo="${em.id}" data-i="${i}" style="cursor:pointer">${em.emoji} ${e(em.label)}</button>`).join('')}</div>`;
      if (pg.kind === 'estrategias') return `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">${STRATS.map(s => `<button class="pill ${(pg.strategies || []).includes(s[0]) ? 'ok' : ''}" data-st="${s[0]}" data-i="${i}" style="cursor:pointer">${s[2]} ${e(s[1])}</button>`).join('')}</div>`;
      if (pg.kind === 'escolha') return `<div style="margin-top:6px">${(pg.options || []).map((o, k) => `<div class="card" style="padding:10px;margin:6px 0">
          <div class="row" style="gap:6px"><input data-oe="${k}" data-i="${i}" value="${e(o.i || '')}" maxlength="4" style="width:52px" aria-label="Emoji da opção"><input data-ot="${k}" data-i="${i}" value="${e(o.t || '')}" maxlength="90" placeholder="Opção ${k + 1}" style="flex:1"></div>
          <input data-oo="${k}" data-i="${i}" value="${e(o.out || '')}" maxlength="160" placeholder="O que acontece depois desta escolha" style="width:100%;margin-top:6px">
          <label class="small" style="display:flex;gap:6px;margin-top:4px"><input type="checkbox" data-og="${k}" data-i="${i}" ${o.good ? 'checked' : ''}> ${child ? 'Boa escolha' : 'Escolha esperada'}</label>
          ${(pg.options || []).length > 2 ? `<button class="btn secondary small" data-odel="${k}" data-i="${i}">Remover opção</button>` : ''}</div>`).join('')}
          ${(pg.options || []).length < 3 ? `<button class="btn secondary small" data-oadd="${i}">➕ Opção</button>` : ''}</div>`;
      return '';
    };
    const draw = () => {
      container.innerHTML = `<section class="${child ? 'screen' : ''}">
        <div class="card"><h3>${ty.icon} ${e(ty.name)}</h3><p class="small muted">${e(ty.desc)}</p>
          <div class="field"><label for="stt">Título</label><input id="stt" maxlength="70" value="${e(st.title)}" placeholder="Ex.: Ir ao dentista"></div>
          ${hasConsent ? '<p class="small muted">🔒 As fotos ficam só neste aparelho e são salvas sem localização nem dados do celular.</p>' : `<p class="small muted">📷 ${child ? 'Para usar fotos, peça a um adulto para liberar na área dos responsáveis. Você pode usar emojis.' : 'Fotos ainda não autorizadas para este jogador. Ao tocar em "Foto", o jogo pede a autorização.'}</p>`}</div>
        ${st.pages.map((pg, i) => `<div class="card" style="margin-top:12px" data-pg="${i}">
          <div class="row" style="justify-content:space-between;align-items:center"><b>${st.type === 'antecipacao' ? `Passo ${i + 1}` : `Página ${i + 1}`}${pg.kind === 'emocao' ? ' · emoção' : pg.kind === 'estrategias' ? ' · estratégias' : pg.kind === 'escolha' ? ' · escolha' : ''}</b>
            <span class="row" style="gap:4px"><button class="btn secondary small" data-a="up" ${i === 0 ? 'disabled' : ''} aria-label="Subir">⬆️</button><button class="btn secondary small" data-a="down" ${i === st.pages.length - 1 ? 'disabled' : ''} aria-label="Descer">⬇️</button><button class="btn danger small" data-a="del" aria-label="Apagar página">🗑️</button></span></div>
          <div style="margin:8px 0">${thumb(pg)}</div>
          <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn secondary small" data-a="photo">📷 Foto</button>${pg.photo ? '<button class="btn secondary small" data-a="nophoto">Remover foto</button>' : ''}<input data-emoji="${i}" value="${e(pg.emoji || '')}" maxlength="4" placeholder="Emoji" style="width:70px" aria-label="Emoji da página">
            <button class="btn secondary small" data-a="rec">🎙️ ${pg.audio ? 'Gravar de novo' : 'Gravar voz'}</button>${pg.audio ? '<button class="btn secondary small" data-a="play">▶️ Ouvir</button><button class="btn secondary small" data-a="noaudio">Apagar voz</button>' : ''}</div>
          <textarea data-text="${i}" rows="2" maxlength="220" style="width:100%;margin-top:8px" placeholder="${pg.kind === 'escolha' ? 'Pergunta (ex.: O que eu posso fazer?)' : 'Frase curta da página'}">${e(pg.text || '')}</textarea>
          ${kindExtra(pg, i)}</div>`).join('')}
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">${addKinds.map(([k, l]) => `<button class="btn secondary" data-add="${k}">${l}</button>`).join('')}</div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:16px"><button class="btn success" id="ssave">💾 Salvar</button><button class="btn secondary" id="sprev">👀 Ver como a criança vê</button><button class="btn secondary" id="scancel">Cancelar</button></div>
      </section>`;
      bind();
    };
    const sync = () => {
      const t = U.$('#stt', container); if (t) st.title = t.value.trim();
      U.$$('[data-text]', container).forEach(x => { st.pages[+x.dataset.text].text = x.value.trim(); });
      U.$$('[data-emoji]', container).forEach(x => { st.pages[+x.dataset.emoji].emoji = x.value.trim(); });
      U.$$('[data-ot]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.ot].t = x.value.trim(); });
      U.$$('[data-oe]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.oe].i = x.value.trim(); });
      U.$$('[data-oo]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.oo].out = x.value.trim(); });
      U.$$('[data-og]', container).forEach(x => { st.pages[+x.dataset.i].options[+x.dataset.og].good = x.checked; });
    };
    function bind() {
      U.$$('[data-add]', container).forEach(b => b.onclick = () => {
        sync(); const k = b.dataset.add;
        const pg = { id: 'p' + uid(), kind: k, text: '', emoji: '', photo: null, audio: null };
        if (k === 'emocao') { pg.emotion = 'alegria'; pg.text = 'Eu posso sentir…'; }
        if (k === 'estrategias') { pg.strategies = []; pg.text = 'Eu posso:'; }
        if (k === 'escolha') { pg.text = 'O que eu posso fazer?'; pg.options = [{ t: '', i: '', good: true, out: '' }, { t: '', i: '', good: false, out: '' }]; }
        st.pages.push(pg); draw();
        const last = container.querySelector(`[data-pg="${st.pages.length - 1}"]`); if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      U.$$('[data-emo]', container).forEach(b => b.onclick = () => { sync(); st.pages[+b.dataset.i].emotion = b.dataset.emo; draw(); });
      U.$$('[data-st]', container).forEach(b => b.onclick = () => { sync(); const pg = st.pages[+b.dataset.i]; pg.strategies = pg.strategies || []; const k = pg.strategies.indexOf(b.dataset.st); if (k >= 0) pg.strategies.splice(k, 1); else pg.strategies.push(b.dataset.st); draw(); });
      U.$$('[data-oadd]', container).forEach(b => b.onclick = () => { sync(); st.pages[+b.dataset.oadd].options.push({ t: '', i: '', good: false, out: '' }); draw(); });
      U.$$('[data-odel]', container).forEach(b => b.onclick = () => { sync(); st.pages[+b.dataset.i].options.splice(+b.dataset.odel, 1); draw(); });
      U.$$('[data-pg]', container).forEach(card => card.addEventListener('click', async ev => {
        const b = ev.target.closest('[data-a]'); if (!b) return;
        sync(); const i = +card.dataset.pg, pg = st.pages[i];
        if (b.dataset.a === 'up' && i > 0) { [st.pages[i - 1], st.pages[i]] = [st.pages[i], st.pages[i - 1]]; draw(); }
        else if (b.dataset.a === 'down' && i < st.pages.length - 1) { [st.pages[i + 1], st.pages[i]] = [st.pages[i], st.pages[i + 1]]; draw(); }
        else if (b.dataset.a === 'del') { if (await U.confirm('Apagar página', 'Apagar esta página (com a foto e a voz dela)?', 'Apagar', 'danger')) { st.pages.splice(i, 1); draw(); } }
        else if (b.dataset.a === 'photo') {
          let c = await consent(p.id);
          if (!c) { if (child) return U.toast('Peça a um adulto para liberar as fotos na área dos responsáveis.'); c = await askConsent(p); if (!c) return; }
          const f = await pickFile(); if (!f) return;
          try { pg.photo = await photoFrom(f); draw(); } catch (err) { U.toast('Não foi possível ler a imagem.', 'err'); }
        }
        else if (b.dataset.a === 'nophoto') { pg.photo = null; draw(); }
        else if (b.dataset.a === 'rec') { const a = await recordVoice(); if (a) { pg.audio = a; draw(); } }
        else if (b.dataset.a === 'play') playPage(pg);
        else if (b.dataset.a === 'noaudio') { pg.audio = null; draw(); }
      }));
      U.$('#ssave', container).onclick = async () => {
        sync();
        if (!st.title) return U.toast('Escreva o título da história.', 'err');
        if (!st.pages.length) return U.toast('Adicione pelo menos uma página.', 'err');
        const badChoice = st.pages.find(pg => pg.kind === 'escolha' && (pg.options.filter(o => o.t).length < 2));
        if (badChoice) return U.toast('Cada pergunta de escolha precisa de pelo menos 2 opções.', 'err');
        st.pages.forEach(pg => { if (pg.kind === 'escolha') pg.options = pg.options.filter(o => o.t); });
        try { await put(st); U.toast('História salva.', 'ok'); if (opts.onDone) opts.onDone(st); }
        catch (err) { console.error(err); U.toast('Não foi possível salvar. O aparelho pode estar sem espaço.', 'err'); }
      };
      U.$('#sprev', container).onclick = () => { sync(); if (!st.pages.length) return U.toast('Adicione uma página primeiro.'); preview(p, st); };
      U.$('#scancel', container).onclick = () => { if (opts.onDone) opts.onDone(null); };
    }
    draw();
  }

  /* =========================================================
     Leitura (criança)
     ========================================================= */
  function viewerHtml() { return '<div class="mys-view"></div>'; }
  function viewer(container, p, st, opts = {}) {
    let i = 0;
    const done = new Set();
    const stepIdx = idx => st.pages.slice(0, idx + 1).filter(x => x.kind === 'passo').length;
    const nSteps = st.pages.filter(x => x.kind === 'passo').length;
    const stepLabel = idx => { const n = stepIdx(idx); return n === 1 ? 'Primeiro' : n === nSteps ? 'Por último' : 'Depois'; };
    const end = async () => {
      container.innerHTML = `<div class="card" style="text-align:center;max-width:600px;margin:0 auto"><div style="font-size:60px" aria-hidden="true">⭐</div><h2 class="screen-title">Fim da história!</h2>
        <p>${e(st.title)}</p><div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap"><button class="btn accent" id="again">🔁 Ler de novo</button><button class="btn secondary" id="out">Sair</button></div></div>`;
      U.$('#again', container).onclick = () => { i = 0; done.clear(); draw(); };
      U.$('#out', container).onclick = () => opts.onExit && opts.onExit();
      Audio.speak('Fim da história!', true);
      if (!opts.preview) {
        try { const cur = await get(st.id); if (cur) { cur.reads = (cur.reads || 0) + 1; cur.lastRead = Date.now(); await put(cur); } } catch (err) { }
        Engine.logEvent(p.id, { type: 'mystory', module: 14, activityId: 'mystory-' + st.id, skill: 'História personalizada', prompt: st.title, choice: TYPES[st.type].name });
      }
    };
    function draw() {
      const pg = st.pages[i];
      if (!pg) return end();
      const em = pg.kind === 'emocao' ? Content.emo(pg.emotion) : null;
      const media = pg.photo ? `<img src="${pg.photo}" alt="" style="width:100%;max-height:46vh;object-fit:contain;border-radius:18px;background:#fff">`
        : em && Char3D.has(em.id) ? `<div style="display:flex;justify-content:center">${Char3D.html('guia', em.id, { controls: true, label: em.label })}</div>`
        : `<div style="font-size:110px;text-align:center;line-height:1.2" aria-hidden="true">${e(pg.emoji || (em ? em.emoji : pg.kind === 'estrategias' ? '🧰' : pg.kind === 'escolha' ? '🤔' : '📖'))}</div>`;
      container.innerHTML = `<div class="card" style="max-width:760px;margin:0 auto">
        ${ActKit.head(st.title, { index: i, total: st.pages.length })}
        ${media}
        ${pg.kind === 'passo' ? `<p class="pr-tag" style="margin-top:10px">${stepLabel(i)}</p>` : ''}
        <div class="prompt" style="margin-top:10px"><div class="pr-body"><p class="pr-q" style="font-size:1.25em">${e(pg.text || '')}</p>${em ? `<p class="pr-sit">${em.emoji} ${e(em.label)}</p>` : ''}</div><button class="icon-btn speak" aria-label="Ouvir">${Icons.get('sound')}</button></div>
        ${pg.kind === 'estrategias' ? `<p class="small muted">Toque no que você quer fazer:</p><div class="options" id="strs">${(pg.strategies || []).map(id => { const s = STRATS.find(x => x[0] === id); return s ? ActKit.option({ data: { s: id }, icon: s[2], text: s[1] }) : ''; }).join('')}</div>` : ''}
        ${pg.kind === 'escolha' ? `<div class="options" id="chs">${pg.options.map((o, k) => ActKit.option({ data: { k }, icon: o.i, text: o.t })).join('')}</div><div id="fb"></div>` : ''}
        ${pg.kind === 'passo' ? `<button class="btn ${done.has(i) ? 'success' : 'secondary'}" id="stepok" style="margin-top:10px">${done.has(i) ? '✔ Feito' : 'Marcar como feito'}</button>` : ''}
        <div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn secondary" id="prev" ${i === 0 ? 'disabled' : ''}>⬅️ Voltar</button><button class="btn accent" id="next" ${pg.kind === 'escolha' ? 'disabled' : ''}>${i === st.pages.length - 1 ? 'Terminar' : 'Avançar'} ➡️</button></div></div>`;
      U.$('.speak', container).onclick = () => playPage(pg);
      U.$('#prev', container).onclick = () => { if (i > 0) { i--; draw(); } };
      U.$('#next', container).onclick = () => { Audio.sfx('tap'); i++; draw(); };
      const so = U.$('#stepok', container); if (so) so.onclick = () => { if (done.has(i)) done.delete(i); else { done.add(i); Audio.sfx('expected'); } draw(); };
      U.$$('#strs .option', container).forEach(b => b.onclick = () => {
        U.$$('#strs .option', container).forEach(x => x.classList.toggle('chosen-expected', x === b));
        const s = STRATS.find(x => x[0] === b.dataset.s); Audio.sfx('select'); Audio.speak(`Boa escolha: ${s[1]}.`, true);
        if (!opts.preview) Engine.logEvent(p.id, { type: 'mystory-choice', module: 14, activityId: 'mystory-' + st.id, skill: 'Estratégia de regulação', prompt: st.title, choice: s[1] });
      });
      U.$$('#chs .option', container).forEach(b => b.onclick = () => {
        const o = pg.options[+b.dataset.k];
        b.classList.add(o.good ? 'chosen-expected' : 'chosen-other');
        Audio.sfx(o.good ? 'expected' : 'other');
        U.$('#fb', container).innerHTML = `<div class="feedback ${o.good ? 'expected' : 'other'}" role="status"><div class="f-icon">${Icons.get(o.good ? 'star' : 'bulb')}</div><div><div>${e(o.out || (o.good ? 'Boa escolha!' : 'Vamos pensar em outra ideia?'))}</div>${o.good ? '' : '<div class="f-actions"><button class="btn small" id="otra">Tentar outra</button></div>'}</div></div>`;
        Audio.speak(o.out || '', true);
        U.$('#next', container).disabled = false;
        const ot = U.$('#otra', container); if (ot) ot.onclick = () => { U.$('#fb', container).innerHTML = ''; b.disabled = true; b.classList.add('dim'); };
        if (!opts.preview) Engine.logEvent(p.id, { type: 'mystory-choice', module: 14, activityId: 'mystory-' + st.id, skill: 'Escolha em história personalizada', prompt: `${st.title}: ${pg.text}`, choice: o.t, expected: !!o.good });
      });
      if (!document.hidden) setTimeout(() => { if (container.isConnected) playPage(pg); }, 250);
    }
    draw();
  }
  function preview(p, st) {
    const box = U.el('<div></div>');
    const m = U.modal({ title: 'Prévia', body: box, buttons: [{ label: 'Fechar', value: true, cls: 'secondary' }] });
    viewer(box, p, st, { preview: true, onExit: () => { const bd = box.closest('.modal-backdrop'); if (bd) bd.remove(); } });
    return m;
  }

  /* =========================================================
     Tela da criança: "Minhas histórias"
     ========================================================= */
  async function screen(root, params = {}) {
    const p = App.profile; if (!p) return App.go('profiles');
    if (params.read) { const st = await get(params.read); if (st && st.profileId === p.id) { root.innerHTML = '<section class="screen" id="mv"></section>'; return viewer(U.$('#mv', root), p, st, { onExit: () => App.back() }); } }
    if (params.create) {
      const tp = params.create;
      root.innerHTML = '<div id="ed"></div>';
      return editor(U.$('#ed', root), p, blank(tp, 'crianca', p.id), { mode: 'child', onDone: () => App.go('mystories', {}, { replace: true }) });
    }
    const list = await all(p.id);
    root.innerHTML = `<section class="screen">
      <h2 class="screen-title">📸 Minhas histórias</h2>
      <p class="screen-sub">Histórias feitas para você, com fotos dos seus lugares. Você também pode criar as suas!</p>
      <div class="act-list" id="ml"></div>
      <div class="card" style="margin-top:16px"><h3>Criar uma história</h3><div class="grid grid-2" id="mc">${Object.entries(TYPES).map(([k, t]) => `<button class="btn secondary" data-t="${k}" style="text-align:left;white-space:normal">${t.icon} ${e(t.name)}</button>`).join('')}</div></div>
    </section>`;
    const ml = U.$('#ml', root);
    if (!list.length) ml.innerHTML = '<div class="card"><p class="muted">Ainda não tem histórias aqui. Peça para um adulto criar uma ou crie a sua!</p></div>';
    list.forEach(st => {
      const pg = st.pages.find(x => x.photo) || st.pages[0] || {};
      const b = U.el(`<div class="card" style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
        ${pg.photo ? `<img src="${pg.photo}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:12px">` : `<span style="font-size:44px;width:72px;text-align:center" aria-hidden="true">${e(pg.emoji || TYPES[st.type].icon)}</span>`}
        <span style="flex:1;min-width:0"><b>${e(st.title)}</b><br><span class="small muted">${TYPES[st.type].icon} ${e(TYPES[st.type].name)}${st.createdBy === 'crianca' ? ' · feita por você' : ''}</span></span>
        <span class="row" style="gap:6px"><button class="btn accent small" data-r>Ler</button>${st.createdBy === 'crianca' ? '<button class="btn secondary small" data-e aria-label="Editar">✏️</button><button class="btn danger small" data-d aria-label="Apagar">🗑️</button>' : ''}</span></div>`);
      U.$('[data-r]', b).onclick = () => App.go('mystories', { read: st.id });
      const be = U.$('[data-e]', b); if (be) be.onclick = () => { root.innerHTML = '<div id="ed"></div>'; editor(U.$('#ed', root), p, st, { mode: 'child', onDone: () => screen(root) }); };
      const bd = U.$('[data-d]', b); if (bd) bd.onclick = async () => { if (await U.confirm('Apagar história', `Apagar "${st.title}"? As fotos dela também serão apagadas.`, 'Apagar', 'danger')) { await del(st.id); screen(root); } };
      ml.appendChild(b);
    });
    U.$$('#mc [data-t]', root).forEach(b => b.onclick = () => App.go('mystories', { create: b.dataset.t }));
    Narrator.say(['Minhas histórias.']);
  }

  /* =========================================================
     Área dos responsáveis
     ========================================================= */
  async function parentTab(body, p, root) {
    const c = await consent(p.id);
    const list = await all(p.id);
    const redraw = () => parentTab(body, p, root);
    body.innerHTML = `
      <div class="card"><h3>📸 Histórias com fotos</h3>
        <p class="small muted">Monte histórias personalizadas com fotos reais da rotina de ${e(p.name)}. Elas aparecem para a criança em "Minhas histórias", com narração ou com a sua voz gravada. A criança também pode criar as próprias histórias.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">${Object.entries(TYPES).map(([k, t]) => `<button class="btn secondary" data-new="${k}">${t.icon} ${e(t.name)}</button>`).join('')}</div></div>
      <div class="card" style="margin-top:16px;border-left:4px solid ${c ? '#3fa57a' : '#f2b84b'}"><h3>🔒 Privacidade das fotos</h3>
        ${c ? `<p class="small">Fotos autorizadas por <b>${e(c.by)}</b> em ${U.fmtDate(c.ts)}.</p>` : '<p class="small">Fotos ainda não autorizadas para este jogador. O jogo pede a autorização na primeira foto.</p>'}
        <ul class="small muted"><li>Fotos e gravações ficam só neste aparelho, num espaço separado do backup comum.</li><li>Ao salvar, a foto é reduzida e perde localização, data e dados do celular.</li><li>Apagar uma história apaga as fotos dela. Excluir o perfil apaga todas as histórias do jogador.</li></ul>
        <div class="row" style="gap:8px;flex-wrap:wrap">${c ? '<button class="btn secondary small" id="crevoke">Retirar autorização</button>' : '<button class="btn secondary small" id="cgive">Autorizar fotos</button>'}</div></div>
      ${list.length ? list.map(st => `<div class="card" style="margin-top:12px" data-s="${st.id}">
        <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${TYPES[st.type].icon} ${e(st.title)}</b><span class="small muted">${st.pages.length} página${st.pages.length === 1 ? '' : 's'} · ${st.pages.filter(x => x.photo).length} foto(s) · lida ${st.reads || 0} vez(es)${st.lastRead ? ' · última em ' + U.fmtDate(st.lastRead) : ''}${st.createdBy === 'crianca' ? ' · criada pela criança' : ''}</span></div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn secondary small" data-a="view">👀 Ver</button><button class="btn secondary small" data-a="edit">✏️ Editar</button><button class="btn secondary small" data-a="dup">📄 Duplicar</button><button class="btn secondary small" data-a="pdf">🖨️ PDF</button><button class="btn danger small" data-a="del">🗑️ Excluir</button></div></div>`).join('')
        : '<div class="card" style="margin-top:12px"><p class="muted">Nenhuma história criada ainda.</p></div>'}
      <div class="card" style="margin-top:16px"><h3>💾 Backup das histórias (opcional)</h3>
        <p class="small muted">O backup comum do jogo <b>não</b> leva as fotos. Se quiser guardar ou levar as histórias para outro aparelho, gere este arquivo separado. Atenção: ele contém fotos e gravações da criança; guarde em local seguro e não compartilhe.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn secondary small" id="sbk">⬇️ Baixar histórias deste jogador</button><input type="file" id="sfile" accept="application/json,.json" class="hidden"><button class="btn secondary small" id="simp">⬆️ Restaurar histórias</button></div></div>`;

    U.$$('[data-new]', body).forEach(b => b.onclick = () => chooseTemplate(body, p, b.dataset.new, redraw));
    const cg = U.$('#cgive', body); if (cg) cg.onclick = async () => { if (await askConsent(p)) redraw(); };
    const cr = U.$('#crevoke', body); if (cr) cr.onclick = async () => {
      const n = list.reduce((a, st) => a + st.pages.filter(x => x.photo).length, 0);
      const r = await U.modal({ title: 'Retirar autorização', body: `<p>Novas fotos deixarão de ser aceitas.</p>${n ? `<p>Existem <b>${n} foto(s)</b> nas histórias deste jogador. Deseja apagá-las também? (Os textos e as histórias continuam.)</p>` : ''}`,
        buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }, ...(n ? [{ label: 'Retirar e manter fotos', value: 'keep', cls: 'secondary' }, { label: 'Retirar e apagar fotos', value: 'wipe', cls: 'danger' }] : [{ label: 'Retirar', value: 'keep', cls: 'danger' }])] });
      if (!r) return;
      await DB.settings.set('photoConsent:' + p.id, null);
      if (r === 'wipe') for (const st of list) { st.pages.forEach(x => { x.photo = null; }); await put(st); }
      U.toast('Autorização retirada.', 'ok'); redraw();
    };
    U.$$('[data-s]', body).forEach(card => card.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-a]'); if (!b) return;
      const st = await get(card.dataset.s); if (!st) return;
      if (b.dataset.a === 'view') preview(p, st);
      else if (b.dataset.a === 'edit') editor(body, p, st, { onDone: redraw });
      else if (b.dataset.a === 'dup') { const cp = JSON.parse(JSON.stringify(st)); Object.assign(cp, { id: 's' + uid(), title: st.title + ' (cópia)', reads: 0, lastRead: null, createdAt: Date.now(), createdBy: 'adulto' }); await put(cp); redraw(); }
      else if (b.dataset.a === 'pdf') exportPdf(p, st);
      else if (b.dataset.a === 'del') { if (await U.confirm('Excluir história', `Excluir "${st.title}"? As fotos e gravações dela serão apagadas deste aparelho.`, 'Excluir', 'danger')) { await del(st.id); U.toast('História excluída.', 'ok'); redraw(); } }
    }));
    U.$('#sbk', body).onclick = async () => {
      if (!list.length) return U.toast('Não há histórias para salvar.');
      if (!(await U.confirm('Backup com fotos', 'Este arquivo contém fotos e gravações da criança. Guarde em local seguro e não compartilhe em grupos. Continuar?', 'Baixar'))) return;
      const data = { app: 'desenvolvendo-habilidades', kind: 'historias', version: 1, exportedAt: new Date().toISOString(), profileName: p.name, stories: list };
      if (await U.download(`historias-${p.name.replace(/[^\w-]+/g, '_')}-${U.dayKey()}.json`, JSON.stringify(data))) U.toast('Backup das histórias gerado.', 'ok');
    };
    U.$('#simp', body).onclick = () => U.$('#sfile', body).click();
    U.$('#sfile', body).onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data || data.kind !== 'historias' || !Array.isArray(data.stories)) throw new Error('arquivo');
        if (!(await U.confirm('Restaurar histórias', `Adicionar ${data.stories.length} história(s) para ${p.name}? As histórias atuais continuam.`, 'Restaurar'))) return;
        for (const st of data.stories) { if (!TYPES[st.type] || !Array.isArray(st.pages)) continue; await put(Object.assign({}, st, { id: (await get(st.id)) ? 's' + uid() : st.id, profileId: p.id })); }
        U.toast('Histórias restauradas.', 'ok'); redraw();
      } catch (err) { U.toast('Este arquivo não é um backup de histórias válido.', 'err'); }
    };
  }

  async function chooseTemplate(body, p, type, redraw) {
    const tpls = TEMPLATES[type] || [];
    const box = U.el(`<div><p class="small muted">Comece por um modelo (você pode mudar tudo) ou em branco.</p>
      <div class="options">${tpls.map((t, k) => ActKit.option({ data: { k }, icon: (t.pages.find(x => x.emoji) || {}).emoji || TYPES[type].icon, text: t.title })).join('')}${ActKit.option({ data: { k: 'blank' }, icon: '➕', text: 'Em branco' })}</div></div>`);
    let pick = null;
    const m = U.modal({ title: TYPES[type].name, body: box, buttons: [{ label: 'Cancelar', value: null, cls: 'secondary' }] });
    U.$$('.option', box).forEach(b => b.onclick = () => { pick = b.dataset.k; const bd = box.closest('.modal-backdrop'); if (bd) bd.remove(); open(); });
    const open = () => {
      const st = pick === 'blank' ? blank(type, 'adulto', p.id) : fromTemplate(type, tpls[+pick], 'adulto', p.id);
      if (pick === 'blank') st.pages.push({ id: 'p' + uid(), kind: type === 'antecipacao' ? 'passo' : 'texto', text: '', emoji: '', photo: null, audio: null });
      editor(body, p, st, { onDone: redraw });
    };
    await m;
  }

  /* ---------- PDF ---------- */
  async function exportPdf(p, st) {
    if (st.pages.some(x => x.photo) && !(await U.confirm('PDF com fotos', 'O PDF vai conter as fotos desta história. Envie só para quem acompanha a criança (família, escola, equipe).', 'Gerar PDF'))) return;
    const html = `<div class="report"><h1>${e(st.title)}</h1><div class="r-meta">${e(TYPES[st.type].name)} · ${e(p.name)} · ${U.fmtDate(Date.now())}</div>
      ${st.pages.map((pg, i) => {
        const em = pg.kind === 'emocao' ? Content.emo(pg.emotion) : null;
        const lab = st.type === 'antecipacao' ? `Passo ${i + 1}` : `Página ${i + 1}`;
        return `<h3>${lab}</h3>${pg.photo ? `<img src="${pg.photo}" alt="">` : ''}<p>${e(pg.text || '')}${em ? ` (${e(em.label)})` : ''}</p>
          ${pg.kind === 'estrategias' ? `<ul>${(pg.strategies || []).map(id => { const s = STRATS.find(x => x[0] === id); return s ? `<li>${e(s[1])}</li>` : ''; }).join('')}</ul>` : ''}
          ${pg.kind === 'escolha' ? `<ul>${pg.options.map(o => `<li><b>${e(o.t)}</b>${o.out ? ' — ' + e(o.out) : ''}</li>`).join('')}</ul>` : ''}`;
      }).join('')}
      <div class="disclaimer">História personalizada criada no jogo Conexões – Desenvolvendo Habilidades. Contém imagens de uso restrito ao acompanhamento da criança; não compartilhe publicamente.</div></div>`;
    PdfReport.save(html, `historia-${st.title}`);
  }

  return { screen, parentTab, all, get, put, del, removeProfile, everything, consent, TYPES, TEMPLATES, STRATS, viewer, editor, photoFrom };
})();
