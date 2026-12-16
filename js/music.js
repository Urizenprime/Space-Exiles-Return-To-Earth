'use strict';
// ============================================================
//  MUSIC: original doom-metal + synth soundtrack (music/*.ogg)
//  Each scene picks a track; the same track keeps playing across
//  scenes, a new one crossfades in. Loops are seamless.
//  Uses the Sfx AudioContext (made on the first key/click/pad press).
//  Optional: window.MUSIC_URLS = { name: url } overrides file paths.
// ============================================================
const Music = {
  // which track plays in which scene (null = silence)
  SCENE_TRACK: {
    title: 'return-to-earth', controls: 'return-to-earth',
    opening: 'ghost-unleashed', escape: 'ghost-unleashed',
    wake: 'artemis', puzzle: 'artemis', deadline: 'artemis',
    quest1space: 'moon-base-assault',
    landing: 'grainwraith-tunnels', surface: 'grainwraith-tunnels', dungeon: 'grainwraith-tunnels',
    flyout: 'return-to-earth', ending: 'return-to-earth',
    complete: 'ship-repaired',
  },
  ONE_SHOT: { 'ship-repaired': true },
  LEVEL: { 'artemis': 1.0, 'ship-repaired': 0.9 },   // per-track trim
  volume: 0.45, fade: 1.6,
  on: true, bufs: {}, loading: {}, cur: null, curName: null, out: null, started: {},

  init() {
    try { this.on = localStorage.getItem('se-music') !== 'off'; } catch (e) { }
  },
  url(name) { return (window.MUSIC_URLS && window.MUSIC_URLS[name]) || ('music/' + name + '.ogg'); },
  load(name) {
    if (this.bufs[name] || this.loading[name] || !Sfx.ac) return;
    this.loading[name] = fetch(this.url(name)).then(r => r.arrayBuffer())
      .then(a => new Promise((ok, no) => Sfx.ac.decodeAudioData(a, ok, no)))
      .then(b => { this.bufs[name] = b; })
      .catch(e => console.warn('music', name, e));
  },
  wanted() {
    const sc = Game.scene; if (!sc) return null;
    let t = this.SCENE_TRACK[sc.name];
    // boss fight: once the Dune Colossus wakes, switch to the heavy track
    if (sc.name === 'dungeon' && sc.boss && sc.boss.hp > 0 && sc.boss.state !== 'sleep' && sc.flags && sc.flags.arena) t = 'ghost-unleashed';
    return t === undefined ? null : t;
  },
  update() {
    if (!Sfx.ac) return;
    if (!this.out) {
      this.out = Sfx.ac.createGain(); this.out.gain.value = this.on ? this.volume : 0;
      this.out.connect(Sfx.ac.destination);
      // fetch everything in the background so scene changes are instant
      for (const k of new Set(Object.values(this.SCENE_TRACK))) if (k) this.load(k);
    }
    const want = this.wanted();
    const sceneKey = Game.scene ? Game.scene : null;
    if (want === this.curName) {
      // a one-shot (victory tune) plays once per visit to its scene
      if (want && this.ONE_SHOT[want] && this.started[want] !== sceneKey && this.bufs[want]) this.start(want, sceneKey);
      return;
    }
    if (want && !this.bufs[want]) { this.load(want); return; }    // wait until decoded, keep the old track meanwhile
    this.stop();
    if (want) this.start(want, sceneKey);
  },
  start(name, sceneKey) {
    const ac = Sfx.ac, t = ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = this.bufs[name];
    src.loop = !this.ONE_SHOT[name];
    const g = ac.createGain(); const lvl = this.LEVEL[name] || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(lvl, t + (this.ONE_SHOT[name] ? 0.05 : this.fade));
    src.connect(g); g.connect(this.out); src.start(t);
    this.cur = { src, g }; this.curName = name; this.started[name] = sceneKey;
  },
  stop() {
    if (!this.cur) { this.curName = null; return; }
    const { src, g } = this.cur, t = Sfx.ac.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + this.fade);
    try { src.stop(t + this.fade + 0.05); } catch (e) { }
    this.cur = null; this.curName = null;
  },
  toggle() {
    this.on = !this.on;
    try { localStorage.setItem('se-music', this.on ? 'on' : 'off'); } catch (e) { }
    if (this.out) this.out.gain.setTargetAtTime(this.on ? this.volume : 0, Sfx.ac.currentTime, 0.15);
  },
};
Music.init();
