// render.js — draws Lantern Tide as layered DOM: a night-river backdrop
// with drifting lanterns, a felt table, parchment cards with big readable
// numbers, and overlays for the title and the two endings. It only reads
// state; every rule lives in engine.js and every click lands in main.js.

import { CARD_BY_ID, SUITS, TITLE_FAN } from './cards.js';
import { effectiveCard, canAfford, MAX_LIFE } from './engine.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// One card face. Cost gem top-left, suit glyph and name across the top,
// a painted art window in the suit's colours, the promise in plain
// words, and the big numbers (damage / shield / heal) along the foot so
// a hand can be read at thumbnail size.
export function cardFace(card, opts = {}) {
  const suit = SUITS[card.suit];
  const eff = opts.eff || card;
  const stats = [];
  if (eff.dmg) stats.push(`<span class="stat dmg" title="damage">⚔ ${eff.dmg}${eff.hits ? '×' + eff.hits : ''}</span>`);
  if (eff.shield) stats.push(`<span class="stat shd" title="shield">⛨ ${eff.shield}</span>`);
  if (eff.heal) stats.push(`<span class="stat heal" title="heal">✚ ${eff.heal}</span>`);
  if (eff.draw) stats.push(`<span class="stat draw" title="draw">▤ ${eff.draw}</span>`);
  if (eff.energy) stats.push(`<span class="stat nrg" title="energy">◆ ${eff.energy}</span>`);
  const chainTag = eff.chained ? '<span class="chain-tag">CHAIN +2</span>' : '';
  return `
  <div class="card suit-${card.suit}${opts.cls ? ' ' + opts.cls : ''}" style="--hue:${suit.hue};--deep:${suit.deep};--glow:${suit.glow}">
    <div class="card-top">
      <span class="cost" title="energy cost">${card.cost}</span>
      <span class="card-name">${esc(card.name)}</span>
      <span class="suit-glyph" title="${suit.name}">${suit.glyph}</span>
    </div>
    <div class="card-art"><span class="art-glyph">${suit.glyph}</span><span class="art-ring"></span></div>
    <div class="card-suit">${suit.name}${chainTag}</div>
    <p class="card-text">${esc(card.text)}</p>
    <div class="card-stats">${stats.join('')}</div>
    <p class="card-flavor">${esc(card.flavor)}</p>
    ${opts.key ? `<span class="key-hint">${opts.key}</span>` : ''}
  </div>`;
}

// The Tidekeeper's hand: identical lantern backs, fanned, count visible.
function cardBack(cls = '') {
  return `<div class="card-back ${cls}"><span class="back-lantern">★</span><span class="back-word">LANTERN<br>TIDE</span></div>`;
}

// A duelist panel: portrait medallion, name, a life bar with the number
// in it (never colour alone), shield badge and energy pips.
function duelistPanel(who, side, active) {
  const pct = Math.max(0, Math.round((who.hp / who.maxHp) * 100));
  const low = who.hp <= 8 ? ' low' : '';
  const pips = Array.from({ length: who.maxEnergy }, (_, i) =>
    `<span class="pip${i < who.energy ? ' on' : ''}"></span>`).join('');
  const portrait = side === 'enemy'
    ? '<div class="portrait foe-portrait"><span class="hood"></span><span class="lantern-eye left"></span><span class="lantern-eye right"></span></div>'
    : '<div class="portrait you-portrait"><span class="hood"></span><span class="lantern-eye left"></span><span class="lantern-eye right"></span></div>';
  return `
  <div class="panel ${side}-panel${active ? ' active' : ''}">
    ${portrait}
    <div class="panel-body">
      <div class="panel-name">${esc(who.name)}${active ? ' <span class="turn-dot">● acting</span>' : ''}</div>
      <div class="life-bar${low}"><div class="life-fill" style="width:${pct}%"></div>
        <span class="life-num">♥ ${who.hp} / ${who.maxHp}</span></div>
      <div class="panel-row">
        <span class="shield-badge${who.shield ? ' up' : ''}">⛨ Shield ${who.shield}</span>
        <span class="energy" title="energy">${pips}<span class="energy-num">${who.energy}/${who.maxEnergy}</span></span>
      </div>
      <div class="panel-row small">
        <span>▤ Deck ${who.deck.length}</span><span>Discard ${who.discard.length}</span><span>Hand ${who.hand.length}</span>
      </div>
    </div>
  </div>`;
}

function logPanel(state) {
  const lines = state.log.slice(-6).map(
    (l) => `<div class="log-line ${l.kind}">${esc(l.text)}</div>`).join('');
  return `<div class="log"><div class="log-title">River log</div>${lines}</div>`;
}

// The chain ribbon over the table centre: whose suit is hot, and the
// reminder that matching it grows the next card by 2.
function chainRibbon(state) {
  if (!state.chainSuit) {
    return '<div class="chain-ribbon dim">Play a card, then match its suit: <b>Tide Chain +2</b></div>';
  }
  const suit = SUITS[state.chainSuit];
  const count = state.chainCount > 0 ? ` ×${state.chainCount + 1}` : '';
  return `<div class="chain-ribbon" style="--hue:${suit.hue};--glow:${suit.glow}">
    <span class="chain-glyph">${suit.glyph}</span> ${suit.name} chain${count} — next ${suit.name} card gets <b>+2</b></div>`;
}

function floaters(ui) {
  return (ui.floaters || []).map((f) =>
    `<div class="floater ${f.kind} at-${f.at}">${esc(f.text)}</div>`).join('');
}

function splash(ui) {
  if (!ui.splash) return '';
  const card = CARD_BY_ID[ui.splash.id];
  return `<div class="splash ${ui.splash.side}">${cardFace(card, { cls: 'splash-card' })}
    <div class="splash-who">${ui.splash.side === 'player' ? 'You play' : 'The Tidekeeper plays'}</div></div>`;
}

// How far each hand card tucks under its neighbour, so five cards sit
// open and seven still fit the row without shrinking the type.
function handOverlap(n) {
  if (n <= 4) return 16;
  return Math.max(16, Math.min(78, Math.round((n * 158 - 646) / (n - 1))));
}

// The full table: enemy hand and panel up top, the felt and chain ribbon
// in the middle, your fanned hand and controls along the bottom.
export function tableHtml(state, ui) {
  const enemyHand = state.enemy.hand.map((_, i) =>
    cardBack(`tilt-${Math.max(-3, Math.min(3, i - (state.enemy.hand.length - 1) / 2))}`)).join('');
  const myTurn = state.phase === 'player' && !state.winner;
  const hand = state.player.hand.map((id, i) => {
    const card = CARD_BY_ID[id];
    const eff = effectiveCard(state, card);
    const afford = canAfford(state.player, card);
    const cls = [
      'hand-card',
      afford && myTurn ? 'playable' : 'dimmed',
      eff.chained && afford ? 'chained' : '',
      ui.selected === i ? 'selected' : '',
    ].join(' ');
    return `<button class="hand-slot" data-play="${i}" ${myTurn && afford ? '' : 'disabled'}
      aria-label="Play ${esc(card.name)}">${cardFace(card, { eff, cls, key: i + 1 })}</button>`;
  }).join('');

  return `
  <div class="table-scene">
    <div class="enemy-row">
      ${duelistPanel(state.enemy, 'enemy', state.phase === 'enemy')}
      <div class="enemy-hand">${enemyHand || '<div class="empty-hand">no cards</div>'}</div>
      <div class="turn-badge">TURN<span>${state.turn}</span></div>
    </div>
    <div class="felt">
      <div class="felt-ring"></div>
      <div class="felt-emblem">★</div>
      <div class="felt-suits"><span class="fs-ember">▲</span><span class="fs-tide">●</span><span class="fs-gale">✦</span><span class="fs-stone">■</span></div>
      ${chainRibbon(state)}
      <div class="versus"><span class="vs-hp foe-hp">♥ ${state.enemy.hp}</span>
        <span class="vs-word">— the night water between you —</span>
        <span class="vs-hp you-hp">♥ ${state.player.hp}</span></div>
      ${splash(ui)}
      ${floaters(ui)}
    </div>
    <div class="player-row">
      ${duelistPanel(state.player, 'player', myTurn)}
      <div class="hand" style="--overlap:${handOverlap(state.player.hand.length)}px">${hand || '<div class="empty-hand">your hand is empty</div>'}</div>
      <div class="controls">
        <button class="end-turn" data-end-turn ${myTurn ? '' : 'disabled'}>
          ${state.phase === 'enemy' ? 'Tidekeeper…' : 'End Turn ⏎'}</button>
        <div class="controls-hint">Click a card, or press <b>1–7</b> to select,<br><b>Enter</b> to play it, <b>Space</b> to end turn</div>
        ${logPanel(state)}
      </div>
    </div>
  </div>`;
}

// Title screen: the name in lantern light, five hero cards fanned (one
// per suit, values readable), the three rules that matter, and Start.
export function titleHtml() {
  const fan = TITLE_FAN.map((id, i) =>
    `<div class="fan-slot fan-${i}">${cardFace(CARD_BY_ID[id], { cls: 'fan-card' })}</div>`).join('');
  return `
  <div class="title-scene">
    <div class="title-kicker">A CARD DUEL ON THE NIGHT WATER</div>
    <h1 class="title-name">Lantern <span>Tide</span></h1>
    <p class="title-sub">Out-duel the Tidekeeper: 30 life each, a growing tide of energy,
      and one golden rule — <b>match the suit of your last card and the next one grows by +2</b>.</p>
    <div class="title-fan">${fan}</div>
    <div class="title-rules">
      <div class="rule"><span class="rule-num">30</span> life each.<br>Shield soaks damage first.</div>
      <div class="rule"><span class="rule-num">3→8</span> energy each turn.<br>Spend it or lose it.</div>
      <div class="rule"><span class="rule-num">+2</span> Tide Chain bonus<br>for matching suits.</div>
      <div class="rule"><span class="rule-num">1–7</span> keys select cards,<br>Enter plays, Space ends.</div>
    </div>
    <button class="start-btn" data-start>▶ &nbsp;Light the lanterns — Start duel</button>
    <div class="title-foot">Mouse or keyboard · plays offline · a new shuffle every duel</div>
  </div>`;
}

// Win and loss share one stage: the verdict in lantern light, the final
// score line, what the duel cost and earned, and a way back in.
export function endHtml(state) {
  const won = state.winner === 'player';
  const s = state.stats;
  return `
  <div class="end-scene ${won ? 'won' : 'lost'}">
    <div class="end-kicker">${won ? 'THE RIVER IS YOURS TONIGHT' : 'THE TIDE KEEPS WHAT IT CATCHES'}</div>
    <h1 class="end-name">${won ? '★ Victory ★' : 'Defeat'}</h1>
    <div class="end-score">
      <span class="end-side you">You <b>♥ ${state.player.hp}</b></span>
      <span class="end-vs">—</span>
      <span class="end-side foe">The Tidekeeper <b>♥ ${state.enemy.hp}</b></span>
    </div>
    <p class="end-line">${won
      ? 'The Tidekeeper bows from the far shore and every lantern on the water burns in your name.'
      : 'Your last lantern gutters out, but the river is patient. Shuffle, and cross again.'}</p>
    <div class="end-stats">
      <div class="end-stat"><span>${state.turn}</span>turns</div>
      <div class="end-stat"><span>${s.dealt}</span>damage dealt</div>
      <div class="end-stat"><span>${s.taken}</span>damage taken</div>
      <div class="end-stat"><span>${s.played}</span>cards played</div>
      <div class="end-stat"><span>${Math.max(1, s.bestChain)}</span>best chain</div>
    </div>
    <button class="start-btn" data-start>↻ &nbsp;${won ? 'Duel again' : 'Try again'} — new shuffle</button>
    <div class="title-foot">Press Enter to ${won ? 'duel again' : 'try again'}</div>
  </div>`;
}

// Ambient backdrop shared by every screen: gradient sky-water, a moon,
// and a scatter of glowing lanterns at fixed, hand-placed spots.
export function backdropHtml() {
  const spots = [
    [4, 12, 26], [11, 68, 18], [18, 30, 14], [27, 82, 22], [38, 10, 15],
    [52, 88, 17], [63, 16, 24], [72, 74, 14], [82, 26, 20], [90, 60, 16],
    [95, 14, 28], [46, 55, 11], [7, 44, 12], [88, 86, 22],
  ];
  const lanterns = spots.map(([x, y, s], i) =>
    `<span class="bg-lantern" style="left:${x}%;top:${y}%;width:${s}px;height:${Math.round(s * 1.25)}px;animation-delay:${(i % 5) * 0.7}s"></span>`).join('');
  return `<div class="backdrop"><div class="moon"></div>${lanterns}<div class="water-shine"></div></div>`;
}

export { MAX_LIFE };
