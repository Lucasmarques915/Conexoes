/* =========================================================
   app.js — inicialização, navegação entre telas, perfil
   ativo e aplicação das preferências de acessibilidade.
   ========================================================= */
'use strict';

const App = {
  profile: null,
  stack: [],
  unlockAll: false,
  _greeted: false,

  routes: {
    splash: (r, p) => Screens.splash(r, p),
    profiles: (r, p) => Screens.profiles(r, p),
    newProfile: (r, p) => Screens.newProfile(r, p),
    editProfile: (r, p) => Screens.editProfile(r, p),
    avatar: (r, p) => Screens.avatar(r, p),
    menu: (r, p) => UI.home(r, p),
    activities: (r, p) => UI.activities(r, p),
    challenges: (r, p) => UI.challenges(r, p),
    progress: (r, p) => UI.progress(r, p),
    profile: (r, p) => UI.profile(r, p),
    stories: (r, p) => Stories.list(r, p),
    story: (r, p) => Stories.play(r, p),
    situations: (r, p) => Situations.list(r, p),
    situation: (r, p) => Situations.play(r, p),
    journey: (r, p) => Journey.list(r, p),
    mission: (r, p) => Journey.mission(r, p),
    calm: (r, p) => Calm.screen(r, p),
    diary: (r, p) => Diary.screen(r, p),
    agenda: (r, p) => Agenda.screen(r, p),
    realm: (r, p) => RealMissions.screen(r, p),
    wardrobe: (r, p) => Wardrobe.screen(r, p),
    module: (r, p) => Screens.module(r, p),
    activity: (r, p) => Screens.activity(r, p),
    reward: (r, p) => Screens.reward(r, p),
    assess: (r, p) => Assess.screen(r, p),
    mystories: (r, p) => MyStories.screen(r, p),
    vmodel: (r, p) => VideoModel.screen(r, p),
    achievements: (r, p) => Screens.achievements(r, p),
    aac: (r, p) => Screens.aac(r, p),
    characters: (r, p) => Screens.characters(r, p),
    settings: (r, p) => Screens.settings(r, p),
    parent: (r, p) => Parent.screen(r, p),
    pro: (r, p) => Pro.screen(r, p),
    acesso: (r, p) => AssinaturaTela.screen(r, p)
  },
  /* Telas que exigem um jogador selecionado */
  needsProfile: ['characters', 'menu', 'activities', 'challenges', 'progress', 'profile', 'stories', 'story', 'situations', 'situation', 'journey', 'mission', 'calm', 'wardrobe', 'module', 'activity', 'reward', 'assess', 'mystories', 'vmodel', 'achievements', 'aac', 'avatar'],

  defaultPrefs(level) {
    return { volume: 0.6, music: true, musicTrack: level === 4 ? 'lofi' : level === 1 ? 'caixinha' : 'piano', musicVolume: 0.3, sfx: true, narration: level <= 3, voiceName: '', pitch: 1.05, speechRate: level === 1 ? 0.8 : 0.9, anim: 'normal', lowStim: false, highContrast: false, fontSize: level === 1 ? 'lg' : 'normal', lockSettings: false };
  },

  async init() {
    window.addEventListener('error', ev => { console.error(ev.error || ev.message); });
    window.addEventListener('unhandledrejection', ev => { console.error(ev.reason); U.toast('Algo não saiu como esperado. Tente novamente.', 'err'); });
    const ok = await DB.open();
    if (!ok) U.toast('Não foi possível usar o armazenamento local. O progresso não será salvo.', 'err', 6000);
    DB.requestPersistence();
    try { this.unlockAll = await DB.settings.get('unlockAll', false); } catch (e) { }
    if (typeof ContaTela !== 'undefined' && Nuvem.ativa()) {
      ContaTela.aoAbrir();          // volta do link do e-mail (não bloqueia a abertura)
      AssinaturaTela.aoAbrir();     // volta da página de pagamento
      await Assinatura.carregar();  // última confirmação guardada (vale 7 dias sem internet)
      Assinatura.atualizar().catch(() => { });
      if (typeof Sinc !== 'undefined') Sinc.ligar();   // sincronização automática (Etapa 7)
      setTimeout(() => ContaTela.conferirAceites(), 2500);   // novo aceite quando os textos mudam
    }
    await Voice.loadConfig();
    await Illu.load();
    U.$('#btn-back').innerHTML = Icons.get('back'); U.$('#btn-repeat').innerHTML = Icons.get('sound'); U.$('#btn-settings').innerHTML = Icons.get('settings'); U.$('#btn-calm').innerHTML = Icons.get('leaf');
    U.$('#btn-calm').onclick = () => { const c = this.stack[this.stack.length - 1]; if (c && c.name !== 'calm') this.go('calm'); };
    U.$('#backdrop').innerHTML = '<span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span>';
    UI.initNav();
    U.$('#btn-back').onclick = () => this.back();
    U.$('#btn-repeat').onclick = () => Audio.repeat();
    U.$('#btn-settings').onclick = () => this.openSettings();
    // Botão "voltar" do aparelho/navegador volta uma tela dentro do jogo
    try { history.pushState({ g: 1 }, ''); } catch (e) { }
    window.addEventListener('popstate', () => { this.back(); try { history.pushState({ g: 1 }, ''); } catch (e) { } });
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker não registrado', err));
    }
    this.go('splash', {}, { reset: true });
  },

  /** Navega para uma tela. opts: { replace, reset } */
  async go(name, params = {}, opts = {}) {
    if (!this.routes[name]) name = 'splash';
    if (this.needsProfile.includes(name) && !this.profile) name = 'profiles';
    // Sem versão gratuita: onde há conta na nuvem, jogar exige plano ou convite (a Área dos responsáveis fica sempre aberta)
    if (typeof Assinatura !== 'undefined' && Nuvem.ativa() && !['splash', 'parent', 'acesso'].includes(name)) {
      const criar = name === 'newProfile';
      const perfil = this.needsProfile.includes(name) ? this.profile : null;
      if (!Assinatura.permitidoAgora(perfil, { criar })) name = 'acesso';
    }
    const cur = this.stack[this.stack.length - 1];
    if (cur && cur.name === 'activity' && name !== 'reward') await Engine.abort();
    if (opts.reset) this.stack = [];
    else if (opts.replace) this.stack.pop();
    this.stack.push({ name, params });
    Audio.stopSpeech();
    Audio.sfx('whoosh');
    this.render();
  },

  back() {
    const cur = this.stack[this.stack.length - 1];
    if (cur && cur.name === 'activity') Engine.abort();
    Audio.sfx('back');
    if (this.stack.length > 1) this.stack.pop();
    else if (!cur || cur.name !== 'splash') this.stack = [{ name: 'splash', params: {} }];
    Audio.stopSpeech();
    this.render();
  },

  render() {
    const { name, params } = this.stack[this.stack.length - 1];
    if (typeof VideoModel !== 'undefined') VideoModel.cleanup();
    const root = U.$('#app');
    root.innerHTML = '';
    U.$('#topbar').classList.toggle('hidden', name === 'splash');
    document.body.dataset.screen = name;
    U.$('#btn-settings').classList.toggle('hidden', !this.profile || name === 'parent' || name === 'pro');
    U.$('#btn-back').classList.toggle('hidden', UI.ROOTS.includes(name) && !!this.profile);
    U.$('#btn-calm').classList.toggle('hidden', !this.profile || name === 'parent' || name === 'pro' || name === 'calm');
    UI.updateNav(name);
    this.updateTopbar();
    window.scrollTo(0, 0);
    try {
      const r = this.routes[name](root, params);
      if (r && r.catch) r.catch(err => { console.error(err); U.toast('Erro ao abrir a tela.', 'err'); });
    } catch (err) { console.error(err); U.toast('Erro ao abrir a tela.', 'err'); }
    root.focus({ preventScroll: true });
  },

  async setProfile(p) {
    p.prefs = Object.assign(this.defaultPrefs(p.level), p.prefs || {});
    Personal.ensure(p);
    Wardrobe.ensure(p);
    p.lastActive = Date.now();
    this.profile = p;
    if (typeof Mastery !== 'undefined') Mastery.refresh(p);
    if (typeof Goals !== 'undefined') Goals.refresh(p);
    this._greeted = false;
    this.applyPrefs(p.prefs);
    document.body.classList.toggle('teen', p.level === 4);
    document.body.classList.toggle('lvl1', p.level === 1);
    Personal.apply(p);
    Voice.setBand(Voice.bandForAge(p.age));
    try { await DB.profiles.save(p); } catch (e) { }
    this.updateTopbar();
  },

  applyPrefs(prefs) {
    const b = document.body.classList;
    b.toggle('low-stim', !!prefs.lowStim);
    b.toggle('high-contrast', !!prefs.highContrast);
    b.toggle('anim-slow', prefs.anim === 'slow');
    b.toggle('anim-off', prefs.anim === 'off');
    b.toggle('anim-force', prefs.anim === 'normal' || prefs.anim === 'slow');
    b.toggle('font-lg', prefs.fontSize === 'lg');
    b.toggle('font-xl', prefs.fontSize === 'xl');
    Audio.setPrefs(prefs);
  },

  updateTopbar() {
    const el = U.$('#topbar-player');
    const p = this.profile;
    const cur = this.stack[this.stack.length - 1];
    if (cur && cur.name === 'parent') { el.innerHTML = '<span class="name">Área dos responsáveis</span>'; return; }
    if (cur && cur.name === 'pro') { el.innerHTML = '<span class="name">Área do profissional</span>'; return; }
    const sub = cur && cur.name === 'menu' ? 'Que bom ver você!' : `Nível ${p ? Engine.playerLevel(p.xp) : 1} · ${p ? p.stars || 0 : 0} estrelas`;
    el.innerHTML = p
      ? `<div class="mini-avatar">${Wardrobe.photo(p, { headOnly: true })}<span class="online" aria-hidden="true"></span></div><div style="min-width:0"><div class="name">${U.esc(p.avatar.charName || p.name)}</div><div class="stats">${sub}</div></div>`
      : '<span class="name">Conexões</span>';
  },

  async openSettings() {
    if (!this.profile) return;
    if (this.profile.prefs && this.profile.prefs.lockSettings && !(await Parent.verify())) return;
    this.go('settings');
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
