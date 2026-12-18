// EMBERFALL — Duel of the Four Courts.
// A complete original card game: climb a ladder of five duellists, draft a
// new card after every victory, and bend four elemental courts to your will.
//
// How a duel works
//   * Both duellists have life (♥) and Guard (🛡-style shield points that
//     absorb damage, then halve at the start of their owner's turn).
//   * On your turn you draw up to 5 cards and gain Aether (3, +1 every two
//     rounds, max 6). Cards cost Aether; unplayed cards stay in hand.
//   * Burn ticks at the foe's turn start and fades; Venom ticks forever;
//     Weak cuts the foe's next attack; Pierce ignores Guard; Drain heals
//     for the damage dealt.
//   * RESONANCE: play cards of three different courts in one turn and the
//     courts answer together — 6 damage, 6 Guard, draw 1, once per turn.
//   * The foe's intent is always telegraphed, so every turn is a decision:
//     race, block, heal, or set up next turn's Resonance.
// Modes: Campaign (5 duels + draft), Endless Ladder (scaling foes, streak),
// Daily Duel (same seed for everyone today), and a Codex of every card.
// Keyboard: 1–7 play a card, Space/Enter end turn, H help, M mute, Esc menu.

import { CARDS, CARD_BY_ID, COURTS, OPPONENTS, PLAYER, RARITY, STARTER_DECK } from './cards.js';
import { isMuted, setMuted, sfx, startMusic } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const app = $('#app');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // title | battle | victory | defeat (screenshots)

// ---------- deterministic randomness (seeded runs & daily duel) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(1);
const rand = () => rng();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function dailySeed() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

// ---------- persistent records ----------
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('emberfall-' + key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem('emberfall-' + key, JSON.stringify(value)); } catch { /* private mode */ } },
};
const records = {
  bestStreak: store.get('bestStreak', 0),
  crowns: store.get('crowns', 0),
  duelsWon: store.get('duelsWon', 0),
};

// ---------- game state ----------
const G = {
  screen: 'title',        // title | battle | draft | end | codex | help
  mode: 'campaign',       // campaign | endless | daily
  stage: 0,               // campaign ladder index / endless streak
  deck: [],               // player's run deck (card ids)
  player: null, foe: null,
  round: 1, busy: false, log: [], courtsThisTurn: new Set(), resonanceUsed: false,
  stats: { played: 0, damage: 0, resonances: 0, turns: 0 },
  draftChoices: [], lastResult: null, selected: -1,
};

function makeDuellist(name, title, crest, court, hp, deckIds) {
  return {
    name, title, crest, court, hp, maxHp: hp, guard: 0,
    burn: 0, venom: 0, weak: 0, aether: 0, maxAether: 3,
    deck: shuffle(deckIds), hand: [], discard: [],
  };
}

function startRun(mode) {
  G.mode = mode;
  G.stage = 0;
  G.deck = [...STARTER_DECK];
  G.stats = { played: 0, damage: 0, resonances: 0, turns: 0 };
  rng = mulberry32(mode === 'daily' ? dailySeed() : (Math.random() * 2 ** 31) | 0);
  startDuel();
}

function foeForStage(stage) {
  if (G.mode === 'endless' && stage >= OPPONENTS.length) {
    const base = OPPONENTS[stage % OPPONENTS.length];
    const tier = Math.floor(stage / OPPONENTS.length);
    return { ...base, name: `${base.name} ${'I'.repeat(tier + 1)}`, hp: base.hp + tier * 14 };
  }
  return OPPONENTS[Math.min(stage, OPPONENTS.length - 1)];
}

function startDuel() {
  const spec = foeForStage(G.stage);
  G.player = makeDuellist(PLAYER.name, 'Challenger of the Ashen Stair', PLAYER.crest, 'relic', PLAYER.hp, G.deck);
  G.foe = makeDuellist(spec.name, spec.title, spec.crest, spec.court, spec.hp, spec.deck);
  G.foe.taunt = spec.taunt;
  G.round = 1;
  G.busy = false;
  G.log = [`<span class="gold">${spec.name}</span> — “${spec.taunt}”`];
  G.screen = 'battle';
  drawCards(G.player, 5, true);
  drawCards(G.foe, 5, true);
  beginPlayerTurn(true);
  render();
}

function drawCards(who, n, silent = false) {
  for (let i = 0; i < n; i++) {
    if (who.hand.length >= 7) return;
    if (who.deck.length === 0) {
      if (who.discard.length === 0) return;
      who.deck = shuffle(who.discard);
      who.discard = [];
      if (!silent) log(who === G.player ? 'Your discard reshuffles into a fresh deck.' : 'The foe reshuffles.');
    }
    who.hand.push(who.deck.pop());
  }
  if (!silent && who === G.player) sfx.draw();
}

function log(html) {
  G.log.push(html);
  if (G.log.length > 3) G.log.shift();
}

// ---------- turn engine ----------
function beginPlayerTurn(first = false) {
  const p = G.player;
  p.guard = Math.floor(p.guard / 2);
  p.maxAether = Math.min(6, 3 + Math.floor((G.round - 1) / 2));
  p.aether = p.maxAether;
  G.courtsThisTurn = new Set();
  G.resonanceUsed = false;
  G.selected = -1;
  if (!first) drawCards(p, Math.max(0, 5 - p.hand.length));
  G.stats.turns++;
  planIntent();
}

function planIntent() {
  // The foe commits to a plan from its hand; the table shows it honestly.
  const foe = G.foe;
  foe.maxAether = Math.min(6, 3 + Math.floor((G.round - 1) / 2));
  let budget = foe.maxAether;
  const plan = [];
  const scored = foe.hand
    .map((id, i) => ({ id, i, card: CARD_BY_ID[id], score: aiScore(CARD_BY_ID[id], foe, G.player) }))
    .sort((a, b) => b.score - a.score);
  for (const entry of scored) {
    if (entry.card.cost <= budget && entry.score > 0) {
      plan.push(entry.i);
      budget -= entry.card.cost;
    }
  }
  foe.plan = plan;
  const cards = plan.map((i) => CARD_BY_ID[foe.hand[i]]);
  const dmg = cards.reduce((s, c) => s + (c.fx.dmg || 0) * (c.fx.hits || 1), 0);
  const guard = cards.reduce((s, c) => s + (c.fx.guard || 0), 0);
  const heal = cards.reduce((s, c) => s + (c.fx.heal || 0), 0);
  const dots = cards.reduce((s, c) => s + (c.fx.burn || 0) + (c.fx.venom || 0), 0);
  foe.intent = { cards, dmg, guard, heal, dots };
}

function aiScore(card, me, enemy) {
  const fx = card.fx;
  let score = 0;
  score += (fx.dmg || 0) * (fx.hits || 1) * 1.15;
  if (fx.pierce && enemy.guard > 4) score += 3;
  score += (fx.burn || 0) * 1.6 + (fx.venom || 0) * 2.1;
  score += Math.min(fx.guard || 0, 12) * (me.hp < me.maxHp * 0.55 ? 0.85 : 0.5);
  score += Math.min(fx.heal || 0, me.maxHp - me.hp) * 1.05;
  score += (fx.draw || 0) * 2.2 + (fx.aether || 0) * 2.4 + (fx.weak || 0) * 0.7;
  score -= (fx.self || 0) * 0.9;
  if ((fx.dmg || 0) * (fx.hits || 1) >= enemy.hp + (fx.pierce ? 0 : enemy.guard)) score += 40; // lethal
  return score - card.cost * 0.35;
}

function dealDamage(target, amount, pierce = false) {
  let dealt = amount;
  if (!pierce && target.guard > 0) {
    const absorbed = Math.min(target.guard, amount);
    target.guard -= absorbed;
    dealt = amount - absorbed;
  }
  target.hp = Math.max(0, target.hp - dealt);
  return dealt;
}

function applyCard(card, actor, target) {
  const fx = card.fx;
  const events = [];
  let totalDealt = 0;
  const hits = fx.hits || 1;
  if (fx.dmg) {
    for (let h = 0; h < hits; h++) {
      const dealt = dealDamage(target, fx.dmg, fx.pierce);
      totalDealt += dealt;
      events.push({ kind: 'dmg', who: target, amount: dealt, blocked: fx.dmg - dealt });
    }
    if (actor === G.player) G.stats.damage += totalDealt;
  }
  if (fx.burn) { target.burn += fx.burn; events.push({ kind: 'burn', who: target, amount: fx.burn }); }
  if (fx.venom) { target.venom += fx.venom; events.push({ kind: 'venom', who: target, amount: fx.venom }); }
  if (fx.weak) { target.weak += fx.weak; events.push({ kind: 'weak', who: target, amount: fx.weak }); }
  if (fx.guard) { actor.guard += fx.guard; events.push({ kind: 'guard', who: actor, amount: fx.guard }); }
  let healed = 0;
  if (fx.heal) healed += Math.min(fx.heal, actor.maxHp - actor.hp);
  if (fx.drain) healed += Math.min(totalDealt, actor.maxHp - actor.hp - healed);
  if (healed > 0) { actor.hp += healed; events.push({ kind: 'heal', who: actor, amount: healed }); }
  if (fx.aether) actor.aether += fx.aether;
  if (fx.draw) drawCards(actor, fx.draw, actor !== G.player);
  if (fx.self) {
    actor.hp = Math.max(0, actor.hp - fx.self);
    events.push({ kind: 'self', who: actor, amount: fx.self });
  }
  return events;
}

function describePlay(card, actor, events) {
  const who = actor === G.player ? 'You play' : `${actor.name} plays`;
  const parts = events.map((e) => {
    if (e.kind === 'dmg') return e.amount > 0
      ? `<span class="${e.who === G.player ? 'hurt' : 'gold'}">${e.amount} damage</span>${e.blocked ? ` (${e.blocked} guarded)` : ''}`
      : 'fully guarded';
    if (e.kind === 'guard') return `<span class="good">+${e.amount} Guard</span>`;
    if (e.kind === 'heal') return `<span class="good">heals ${e.amount}</span>`;
    if (e.kind === 'burn') return `<span class="hurt">${e.amount} Burn</span>`;
    if (e.kind === 'venom') return `<span class="hurt">${e.amount} Venom</span>`;
    if (e.kind === 'weak') return `Weak −${e.amount}`;
    if (e.kind === 'self') return `takes ${e.amount}`;
    return '';
  }).filter(Boolean);
  return `${who} <span class="gold">${card.name}</span>${parts.length ? ' — ' + parts.join(', ') : ''}.`;
}

async function playFromHand(index) {
  if (G.busy || G.screen !== 'battle') return;
  const p = G.player;
  const id = p.hand[index];
  if (!id) return;
  const card = CARD_BY_ID[id];
  if (card.cost > p.aether) {
    sfx.denied();
    log(`Not enough Aether for <span class="gold">${card.name}</span> (needs ${card.cost}).`);
    render();
    return;
  }
  G.busy = true;
  startMusic();
  p.aether -= card.cost;
  p.hand.splice(index, 1);
  p.discard.push(id);
  G.stats.played++;
  sfx.play(card.court);
  const events = applyCard(card, p, G.foe);
  log(describePlay(card, p, events));
  if (events.some((e) => e.kind === 'dmg' && e.amount >= 10)) sfx.hit(true);
  else if (events.some((e) => e.kind === 'dmg')) sfx.hit();
  if (events.some((e) => e.kind === 'guard')) sfx.guard();
  if (events.some((e) => e.kind === 'heal')) sfx.heal();
  render();
  floatEvents(events);
  await wait(420);
  // Resonance: three different courts in one turn.
  if (card.court !== 'relic') G.courtsThisTurn.add(card.court);
  if (!G.resonanceUsed && G.courtsThisTurn.size >= 3 && G.foe.hp > 0) {
    G.resonanceUsed = true;
    G.stats.resonances++;
    const dealt = dealDamage(G.foe, 6);
    p.guard += 6;
    drawCards(p, 1);
    sfx.resonance();
    log(`<span class="gold">RESONANCE!</span> Three courts answer together — <span class="gold">${dealt} damage</span>, <span class="good">+6 Guard</span>, draw 1.`);
    render();
    floatNum(G.foe, `-${dealt}`, '#f2c14e');
    await wait(520);
  }
  G.busy = false;
  if (checkEnd()) return;
  planIntent();
  render();
}

async function endTurn() {
  if (G.busy || G.screen !== 'battle') return;
  G.busy = true;
  sfx.turn();
  render();
  await wait(360);
  await foeTurn();
  if (checkEnd()) return;
  G.round++;
  // Start-of-turn ticks for the player: Burn fades, Venom does not.
  await tickDots(G.player);
  if (checkEnd()) return;
  beginPlayerTurn();
  log(`Round ${G.round}. Your move — the foe intends <span class="gold">${intentText(G.foe.intent)}</span>.`);
  G.busy = false;
  render();
}

async function tickDots(who) {
  let total = 0;
  if (who.burn > 0) { total += who.burn; who.burn = Math.max(0, who.burn - 1); }
  if (who.venom > 0) total += who.venom;
  if (total > 0) {
    const dealt = dealDamage(who, total);
    sfx.burn();
    log(`${who === G.player ? 'You suffer' : who.name + ' suffers'} <span class="hurt">${dealt} damage</span> from Burn &amp; Venom.`);
    render();
    floatNum(who, `-${dealt}`, '#ffb37a');
    await wait(480);
  }
}

async function foeTurn() {
  const foe = G.foe;
  foe.guard = Math.floor(foe.guard / 2);
  await tickDots(foe);
  if (foe.hp <= 0) return;
  foe.aether = foe.maxAether;
  drawCards(foe, Math.max(0, 5 - foe.hand.length), true);
  planIntent();
  const plan = [...(foe.plan || [])].sort((a, b) => b - a);
  if (plan.length === 0) log(`${foe.name} watches, and waits.`);
  for (const index of plan) {
    const id = foe.hand[index];
    if (!id) continue;
    const card = CARD_BY_ID[id];
    if (card.cost > foe.aether) continue;
    foe.aether -= card.cost;
    foe.hand.splice(index, 1);
    foe.discard.push(id);
    // Weak blunts the foe's first damaging card.
    let effective = card;
    if (foe.weak > 0 && card.fx.dmg) {
      effective = { ...card, fx: { ...card.fx, dmg: Math.max(0, card.fx.dmg - foe.weak) } };
      foe.weak = 0;
    }
    sfx.play(card.court);
    const events = applyCard(effective, foe, G.player);
    log(describePlay(card, foe, events));
    if (events.some((e) => e.kind === 'dmg' && e.amount > 0)) sfx.hit(events.some((e) => e.amount >= 10));
    render();
    floatEvents(events);
    await wait(640);
    if (G.player.hp <= 0) return;
  }
}

function intentText(intent) {
  if (!intent || intent.cards.length === 0) return 'to wait';
  const bits = [];
  if (intent.dmg) bits.push(`attack for ${intent.dmg}`);
  if (intent.dots) bits.push(`apply ${intent.dots} Burn/Venom`);
  if (intent.guard) bits.push(`gain ${intent.guard} Guard`);
  if (intent.heal) bits.push(`heal ${intent.heal}`);
  return bits.join(', ') || 'to scheme';
}

function checkEnd() {
  if (G.foe.hp <= 0) { duelWon(); return true; }
  if (G.player.hp <= 0) { duelLost(); return true; }
  return false;
}

function duelWon() {
  G.busy = false;
  records.duelsWon++;
  store.set('duelsWon', records.duelsWon);
  sfx.victory();
  const finalStage = G.mode === 'campaign' && G.stage >= OPPONENTS.length - 1;
  const dailyDone = G.mode === 'daily' && G.stage >= 2;
  if (finalStage || dailyDone) {
    if (finalStage) { records.crowns++; store.set('crowns', records.crowns); }
    G.lastResult = { won: true, crown: finalStage };
    G.screen = 'end';
  } else {
    // Draft: one of three, weighted toward rarer cards as the ladder climbs.
    const pool = CARDS.filter((c) => c.rarity !== 'common' || rand() < 0.5);
    G.draftChoices = shuffle(pool).slice(0, 3).map((c) => c.id);
    G.screen = 'draft';
  }
  render();
}

function duelLost() {
  G.busy = false;
  sfx.defeat();
  if (G.mode === 'endless' && G.stage > records.bestStreak) {
    records.bestStreak = G.stage;
    store.set('bestStreak', records.bestStreak);
  }
  G.lastResult = { won: false, crown: false };
  G.screen = 'end';
  render();
}

function chooseDraft(id) {
  G.deck.push(id);
  sfx.resonance();
  G.stage++;
  if (G.mode === 'endless' && G.stage > records.bestStreak) {
    records.bestStreak = G.stage;
    store.set('bestStreak', records.bestStreak);
  }
  startDuel();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, SHOT ? 0 : ms));

// ---------- rendering ----------
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function cardHTML(card, { playable = false, keyHint = null, draft = false } = {}) {
  const court = COURTS[card.court];
  const rarity = RARITY[card.rarity];
  const afford = !playable || card.cost <= G.player.aether;
  const text = esc(card.text).replace(/(\d+)/g, '<b>$1</b>');
  return `<button class="card ${playable ? 'playable' : ''} ${afford ? '' : 'unaffordable'}"
    style="--frame:${rarity.frame};--courtglow:${court.hue}88"
    ${draft ? `data-draft="${card.id}"` : ''} aria-label="${esc(card.name)}, cost ${card.cost}, ${esc(card.text)}">
    <span class="cost" title="Aether cost">${card.cost}</span>
    <span class="court-tag" style="color:${court.hue}">${court.glyph} ${court.name}</span>
    <span class="cname">${esc(card.name)}</span>
    <span class="art" style="background:radial-gradient(circle at 50% 30%, ${court.hue}cc, ${court.deep} 72%)">${esc(card.art)}</span>
    <span class="ctext">${text}</span>
    <span class="flavour">${esc(card.flavour)}</span>
    ${keyHint ? `<span class="key-hint">${keyHint}</span>` : ''}
    <span class="rarity" style="color:${rarity.frame}">${rarity.label}</span>
  </button>`;
}

function badgesHTML(who) {
  const bits = [];
  if (who.guard > 0) bits.push(`<span class="badge guard">⛨ Guard ${who.guard}</span>`);
  if (who.burn > 0) bits.push(`<span class="badge burn">▲ Burn ${who.burn}</span>`);
  if (who.venom > 0) bits.push(`<span class="badge venom">◆ Venom ${who.venom}</span>`);
  if (who.weak > 0) bits.push(`<span class="badge weak">✦ Weak −${who.weak}</span>`);
  return bits.length ? `<div class="badges">${bits.join('')}</div>` : '';
}

function duellistHTML(who, side) {
  const court = COURTS[who.court] || COURTS.relic;
  const pct = Math.max(0, Math.round((who.hp / who.maxHp) * 100));
  return `<div class="side">
    <div class="portrait" id="portrait-${side}"
      style="background:radial-gradient(circle at 50% 32%, ${court.hue}dd, ${court.deep} 75%);color:#fff">${who.crest}</div>
    <div class="who">
      <div class="name">${esc(who.name)}</div>
      <div class="title">${esc(who.title)}</div>
      <div class="hpbar"><div class="fill" style="width:${pct}%"></div>
        <div class="num">♥ ${who.hp} / ${who.maxHp}</div></div>
      ${badgesHTML(who)}
    </div>
    ${side === 'foe' ? `<div class="taunt">“${esc(who.taunt || '')}”</div>
      <div class="intent"><div class="lbl">Foe intent</div>
        <div class="what">${esc(intentText(who.intent))}</div>
        <div class="sub">${who.intent && who.intent.cards.length
          ? who.intent.cards.map((c) => esc(c.name)).join(' · ') : 'no cards planned'}</div></div>` : ''}
  </div>`;
}

function topbarHTML() {
  const modeLabel = { campaign: 'Campaign', endless: 'Endless Ladder', daily: 'Daily Duel' }[G.mode];
  return `<div class="topbar">
    <div class="brand">EMBERFALL<small>DUEL OF THE FOUR COURTS</small></div>
    <span class="chip">${modeLabel} · <b>${G.screen === 'battle' || G.screen === 'draft'
      ? `Duel ${G.stage + 1}${G.mode === 'campaign' ? ' of ' + OPPONENTS.length : ''}` : 'Main menu'}</b></span>
    <span class="chip">Deck <b>${G.deck.length || STARTER_DECK.length} cards</b></span>
    <span class="chip">Crowns <b>${records.crowns}</b> · Best streak <b>${records.bestStreak}</b></span>
    <div class="spacer"></div>
    <button class="iconbtn" data-act="codex">Codex</button>
    <button class="iconbtn" data-act="help">How to play (H)</button>
    <button class="iconbtn" data-act="mute">${isMuted() ? 'Sound off (M)' : 'Sound on (M)'}</button>
    <button class="iconbtn" data-act="menu">Menu (Esc)</button>
  </div>`;
}

function titleHTML() {
  const ladder = OPPONENTS.map((o, i) => `<div class="foe-chip ${i < records.crowns ? '' : ''}">
    <span class="crest" style="color:${COURTS[o.court].hue}">${o.crest}</span><b>${esc(o.name)}</b>
    <i>${esc(o.title)} · ♥ ${o.hp} · ${COURTS[o.court].name} court</i></div>`).join('');
  return `${topbarHTML()}
  <div class="title-wrap">
    <div class="courts-row">
      <span style="color:#ff7a3c">▲</span><span style="color:#39c6d8">●</span>
      <span style="color:#7ed957">◆</span><span style="color:#b78bff">✦</span>
    </div>
    <h1 class="game-title">EMBERFALL</h1>
    <div class="subtitle">Duel of the Four Courts</div>
    <p class="tagline">An original deckbuilding card duel. Climb five duellists of the Ember Court,
      draft a new card after every victory, read the foe's telegraphed intent, and trigger
      <b style="color:var(--gold)">Resonance</b> by playing three courts in one turn.
      Burn, Venom, Guard, Pierce and Drain — every card tells its cost, court and power at a glance.</p>
    <div class="menu">
      <button class="btn" data-act="campaign">Campaign<small>5 duels · draft after each win</small></button>
      <button class="btn" data-act="endless">Endless Ladder<small>scaling foes · chase the streak</small></button>
      <button class="btn" data-act="daily">Daily Duel<small>today's seed · 3 duels, same for all</small></button>
      <button class="btn ghost" data-act="codex">Card Codex<small>all ${CARDS.length} cards</small></button>
    </div>
    <div class="ladder">${ladder}</div>
    <div class="keys-hint">Play cards with <b>click</b> or keys <b>1–7</b> · End turn <b>Space</b> ·
      Help <b>H</b> · Mute <b>M</b> · Menu <b>Esc</b></div>
  </div>`;
}

function battleHTML() {
  const p = G.player; const foe = G.foe;
  const foeBacks = foe.hand.map(() => `<div class="card back" title="Foe card">${foe.crest}</div>`).join('');
  const hand = p.hand.map((id, i) => cardHTML(CARD_BY_ID[id], { playable: !G.busy, keyHint: i + 1 })).join('');
  const gems = Array.from({ length: p.maxAether }, (_, i) =>
    `<span class="gem ${i < p.aether ? 'full' : ''}"></span>`).join('');
  const courts = [...G.courtsThisTurn].map((c) =>
    `<span style="color:${COURTS[c].hue}">${COURTS[c].glyph} ${COURTS[c].name}</span>`).join(' ');
  return `${topbarHTML()}
  <div class="table">
    ${duellistHTML(foe, 'foe')}
    <div class="hand foe" aria-label="Opponent hand, ${foe.hand.length} cards face down">${foeBacks}</div>
    <div class="midline"><div class="rule"></div>
      <div class="turn-banner">Round ${G.round} — ${G.busy ? 'Foe is acting…' : 'Your turn'}</div>
      <div class="rule"></div></div>
    <div class="log" role="status" aria-live="polite">${G.log.map((l) => `<div>${l}</div>`).join('')}</div>
    ${duellistHTML(p, 'player')}
    <div class="hand" aria-label="Your hand">${hand || '<div class="chip">Hand empty — end the turn to draw.</div>'}</div>
    <div class="controls">
      <div class="aether">Aether ${gems} <b style="color:var(--gold)">${p.aether}/${p.maxAether}</b></div>
      <div class="resonance">Resonance: ${G.resonanceUsed
        ? '<b>triggered ✓</b>' : `${courts || 'play 3 courts'} <b>${G.courtsThisTurn.size}/3</b>`}</div>
      <button class="btn" data-act="end" ${G.busy ? 'disabled' : ''}>End Turn (Space)</button>
      <div class="piles">
        <span class="chip">Draw pile <b>${p.deck.length}</b></span>
        <span class="chip">Discard <b>${p.discard.length}</b></span>
        <span class="chip">Foe deck <b>${foe.deck.length}</b></span>
      </div>
    </div>
  </div>`;
}

function campaignMapHTML() {
  if (G.mode !== 'campaign') return '';
  const nodes = OPPONENTS.map((o, i) => {
    const cls = i < G.stage ? 'done' : i === G.stage ? 'now' : '';
    const glyph = i < G.stage ? '✓' : o.crest;
    return `${i ? '<div class="node-link"></div>' : ''}<div class="node ${cls}" title="${esc(o.name)}">${glyph}</div>`;
  }).join('');
  return `<div class="campaign-map">${nodes}</div>`;
}

function draftHTML() {
  const cards = G.draftChoices.map((id) => cardHTML(CARD_BY_ID[id], { draft: true })).join('');
  return `${topbarHTML()}${battleBackdrop()}
  <div class="overlay"><div class="panel">
    <h2>VICTORY</h2>
    <div class="sub">${esc(G.foe.name)} yields the stair. Your life is restored for the next duel.<br>
      <b style="color:var(--gold)">Draft one card</b> into your deck (${G.deck.length} cards) — or skip to keep it lean.</div>
    ${campaignMapHTML()}
    <div class="draft">${cards}</div>
    <button class="btn ghost" data-act="skip-draft">Skip draft — keep the deck lean</button>
  </div></div>`;
}

function battleBackdrop() {
  // Keep the finished table visible behind draft/end overlays when we have one.
  return G.player && G.foe ? `<div class="table" style="opacity:.35;filter:saturate(.6)">
    ${duellistHTML(G.foe, 'foe')}<div class="log"></div>${duellistHTML(G.player, 'player')}</div>` : '';
}

function endHTML() {
  const r = G.lastResult || { won: false };
  const heading = r.crown ? '👑 THE CROWN IS YOURS' : r.won ? 'VICTORY' : 'DEFEAT';
  const sub = r.crown
    ? 'The Ember Sovereign bows. All four courts — Ember, Tide, Thorn and Storm — answer to the Ashen Challenger now.'
    : r.won
      ? `You conquered the ${G.mode === 'daily' ? 'Daily Duel' : 'ladder'} in ${G.stats.turns} turns.`
      : `${esc(G.foe ? G.foe.name : 'The foe')} holds the stair… this time. Study the intent, draft for Resonance, and climb again.`;
  return `${topbarHTML()}${battleBackdrop()}
  <div class="overlay"><div class="panel">
    <h2 class="${r.won ? '' : 'defeat'}">${heading}</h2>
    <div class="sub">${sub}</div>
    ${campaignMapHTML()}
    <div class="stats-row">
      <span class="chip">Duels won <b>${G.mode === 'endless' ? G.stage : Math.min(G.stage + (r.won ? 1 : 0), OPPONENTS.length)}</b></span>
      <span class="chip">Cards played <b>${G.stats.played}</b></span>
      <span class="chip">Damage dealt <b>${G.stats.damage}</b></span>
      <span class="chip">Resonances <b>${G.stats.resonances}</b></span>
      <span class="chip">Deck size <b>${G.deck.length}</b></span>
      <span class="chip">Crowns <b>${records.crowns}</b></span>
    </div>
    <div class="menu">
      <button class="btn" data-act="${G.mode}">Play again</button>
      <button class="btn ghost" data-act="menu">Main menu</button>
      <button class="btn ghost" data-act="codex">Card Codex</button>
    </div>
  </div></div>`;
}

function codexHTML() {
  const groups = Object.keys(COURTS).map((court) => {
    const cards = CARDS.filter((c) => c.court === court)
      .map((c) => cardHTML(c)).join('');
    return `<h3 style="color:${COURTS[court].hue};letter-spacing:3px;margin:14px 0 8px">
      ${COURTS[court].glyph} ${COURTS[court].name.toUpperCase()} — ${esc(COURTS[court].motto)}</h3>
      <div class="codex-grid">${cards}</div>`;
  }).join('');
  return `${topbarHTML()}
  <div class="overlay"><div class="panel" style="max-width:1180px">
    <h2 style="font-size:34px">CARD CODEX</h2>
    <div class="sub">All ${CARDS.length} cards of the four courts and the relics between them.
      Cost is the blue Aether gem; the frame shows rarity.</div>
    ${groups}
    <div class="menu" style="margin-top:18px"><button class="btn" data-act="back">Back</button></div>
  </div></div>`;
}

function helpHTML() {
  return `${topbarHTML()}
  <div class="overlay"><div class="panel">
    <h2 style="font-size:34px">HOW TO PLAY</h2>
    <div class="help-cols">
      <div><b>Goal.</b> Reduce the foe's ♥ life to zero before yours falls. Win duels to climb the ladder and draft new cards.</div>
      <div><b>Aether.</b> Cards cost Aether (blue gem). You refill each turn: 3, growing to 6 as rounds pass.</div>
      <div><b>Intent.</b> The foe's next move is always shown. Block big attacks with Guard, race small ones.</div>
      <div><b>Guard ⛨</b> absorbs damage, then halves at the start of its owner's turn. <b>Pierce</b> ignores it.</div>
      <div><b>Burn ▲</b> ticks at the foe's turn start, then fades by 1. <b>Venom ◆</b> ticks forever. <b>Weak ✦</b> blunts the next attack.</div>
      <div><b>Resonance.</b> Play three different courts (▲ Ember, ● Tide, ◆ Thorn, ✦ Storm) in one turn: 6 damage, +6 Guard, draw 1.</div>
      <div><b>Draft.</b> After each victory choose 1 of 3 cards. A lean deck draws its best cards more often — skipping is a real choice.</div>
      <div><b>Keys.</b> 1–7 play a card · Space end turn · H help · M mute · Esc menu. Everything also works by mouse.</div>
    </div>
    <button class="btn" data-act="back">Back to the duel</button>
  </div></div>`;
}

let returnScreen = 'title';
function render() {
  const views = { title: titleHTML, battle: battleHTML, draft: draftHTML, end: endHTML, codex: codexHTML, help: helpHTML };
  app.innerHTML = (views[G.screen] || titleHTML)();
  $('#status').textContent = G.log[G.log.length - 1]?.replace(/<[^>]+>/g, '') || 'Emberfall';
  // Wire hand cards by position.
  if (G.screen === 'battle') {
    app.querySelectorAll('.hand:not(.foe) .card').forEach((el, i) => {
      el.addEventListener('click', () => playFromHand(i));
    });
  }
  app.querySelectorAll('[data-draft]').forEach((el) => {
    el.addEventListener('click', () => chooseDraft(el.dataset.draft));
  });
  app.querySelectorAll('[data-act]').forEach((el) => {
    el.addEventListener('click', () => act(el.dataset.act));
  });
}

function act(action) {
  sfx.click();
  startMusic();
  if (action === 'campaign' || action === 'endless' || action === 'daily') startRun(action);
  else if (action === 'end') endTurn();
  else if (action === 'skip-draft') { G.stage++; startDuel(); }
  else if (action === 'codex' || action === 'help') {
    if (G.screen !== 'codex' && G.screen !== 'help') returnScreen = G.screen;
    G.screen = action; render();
  } else if (action === 'back') { G.screen = returnScreen; render(); }
  else if (action === 'mute') { setMuted(!isMuted()); render(); }
  else if (action === 'menu') { G.screen = 'title'; G.busy = false; render(); }
}

// Floating combat numbers anchored to a duellist's portrait.
function floatNum(who, text, colour) {
  const side = who === G.player ? 'player' : 'foe';
  const el = document.getElementById('portrait-' + side);
  if (!el) return;
  const r = el.getBoundingClientRect();
  const span = document.createElement('div');
  span.className = 'float-num';
  span.textContent = text;
  span.style.color = colour;
  span.style.left = `${r.left + r.width / 2 - 24 + (Math.random() * 36 - 18)}px`;
  span.style.top = `${r.top - 6}px`;
  document.body.appendChild(span);
  el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  setTimeout(() => span.remove(), 1100);
}
function floatEvents(events) {
  for (const e of events) {
    if (e.kind === 'dmg' && e.amount > 0) floatNum(e.who, `-${e.amount}`, e.who === G.player ? '#ff9a7a' : '#ffe9c4');
    if (e.kind === 'heal') floatNum(e.who, `+${e.amount} ♥`, '#b6f09a');
    if (e.kind === 'guard') floatNum(e.who, `+${e.amount} ⛨`, '#9fd8ff');
  }
}

// ---------- ambient embers ----------
function startEmbers() {
  const canvas = $('#embers');
  const ctx2d = canvas.getContext('2d');
  let w; let h;
  const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; };
  resize();
  addEventListener('resize', resize);
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2,
    s: 0.00022 + Math.random() * 0.0006, drift: Math.random() * Math.PI * 2,
    hue: pick(['#ff7a3c', '#f2c14e', '#39c6d8', '#b78bff']),
  }));
  (function frame(t) {
    ctx2d.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.y -= m.s; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const x = (m.x + Math.sin(t / 1600 + m.drift) * 0.008) * w;
      ctx2d.beginPath();
      ctx2d.arc(x, m.y * h, m.r, 0, Math.PI * 2);
      ctx2d.fillStyle = m.hue;
      ctx2d.globalAlpha = 0.35 + 0.3 * Math.sin(t / 700 + m.drift);
      ctx2d.fill();
    }
    ctx2d.globalAlpha = 1;
    requestAnimationFrame(frame);
  })(0);
}

// ---------- keyboard ----------
addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { setMuted(!isMuted()); render(); return; }
  if (e.key === 'Escape') { G.screen = 'title'; G.busy = false; render(); return; }
  if (e.key === 'h' || e.key === 'H') { act('help'); return; }
  if (G.screen === 'battle' && !G.busy) {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endTurn(); }
    const n = Number(e.key);
    if (n >= 1 && n <= 7) playFromHand(n - 1);
  } else if (G.screen === 'title' && e.key === 'Enter') {
    startRun('campaign');
  }
});
addEventListener('pointerdown', () => startMusic(), { once: true });

// ---------- screenshot staging (?shot=…) ----------
// Real renders of the game's own code in a deterministic mid-duel state,
// exactly as shots.json requests them. No mock-ups, no compositing.
function stageShot(kind) {
  rng = mulberry32(Number(params.get('seed') || 7));
  G.mode = 'campaign';
  G.deck = [...STARTER_DECK, 'pyre-strike', 'chain-lightning', 'venom-bloom'];
  if (kind === 'title') { G.screen = 'title'; render(); return; }
  G.stage = kind === 'battle' ? 2 : 4;
  startDuel();
  if (kind === 'battle') {
    // A readable mid-duel: damage taken, Guard up, Burn ticking, Resonance live.
    G.round = 4;
    G.player.hp = 31; G.player.guard = 8; G.player.aether = 4; G.player.maxAether = 5;
    G.foe.hp = 27; G.foe.guard = 5; G.foe.burn = 3; G.foe.venom = 2;
    G.player.hand = ['pyre-strike', 'wave-slap', 'bark-shield', 'gale-cut', 'sap-mend'];
    G.foe.hand = ['static-snap', 'gale-cut', 'chain-lightning', 'tailwind'];
    G.courtsThisTurn = new Set(['ember', 'tide']);
    G.log = [
      'You play <span class="gold">Kindle</span> — <span class="hurt">3 Burn</span> on Captain Vex.',
      'Captain Vex plays <span class="gold">Gale Cut</span> — <span class="hurt">6 damage</span>, Pierce.',
      'Round 4. Your move — one more court triggers <span class="gold">Resonance</span>.',
    ];
    planIntent();
    G.screen = 'battle';
    render();
  } else if (kind === 'victory') {
    G.foe.hp = 0; G.player.hp = 24; G.player.guard = 6;
    G.stats = { played: 23, damage: 118, resonances: 3, turns: 14 };
    G.lastResult = { won: true, crown: true };
    G.screen = 'end';
    render();
  } else if (kind === 'defeat') {
    G.player.hp = 0; G.foe.hp = 18; G.foe.guard = 4;
    G.stats = { played: 17, damage: 74, resonances: 1, turns: 11 };
    G.lastResult = { won: false, crown: false };
    G.screen = 'end';
    render();
  }
}

startEmbers();
if (SHOT) stageShot(SHOT);
else render();
