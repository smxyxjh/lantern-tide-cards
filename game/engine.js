// engine.js — the rules of Lantern Tide, with no DOM in sight. main.js
// drives it, render.js draws it, and the AI opponent (the Tidekeeper)
// thinks here too, so a whole duel can be reasoned about as data.
//
// The duel: both sides start at 30 life with a 30-card deck and a hand
// of five. Energy refills each turn and its cap grows 3, 4, 5 ... to 8.
// Shield soaks damage before life does. The signature rule is the Tide
// Chain: play a card whose suit matches the previous card you played
// this turn and its numbers grow by 2 — so the order of a hand matters
// as much as its contents.

import { CARD_BY_ID, SUITS, buildDeck } from './cards.js';

export const MAX_LIFE = 30;
export const HAND_LIMIT = 7;
export const SHIELD_CAP = 24;
export const CHAIN_BONUS = 2;

// Small deterministic rng (mulberry32) so seeded games and screenshot
// states reproduce exactly, while a fresh duel seeds from the clock.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function newDuelist(name, deck) {
  return {
    name,
    hp: MAX_LIFE,
    maxHp: MAX_LIFE,
    shield: 0,
    energy: 0,
    maxEnergy: 3,
    hand: [],
    deck,
    discard: [],
    turnsTaken: 0,
  };
}

// A fresh duel. The player moves first; the Tidekeeper draws one extra
// card to make up for it, the oldest courtesy on the river.
export function createGame(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'over'
    player: newDuelist('You', buildDeck(rng)),
    enemy: newDuelist('The Tidekeeper', buildDeck(rng)),
    chainSuit: null, // suit of the last card played this turn
    chainCount: 0,    // how many chained cards in a row this turn
    log: [],
    winner: null,
    stats: { dealt: 0, taken: 0, played: 0, bestChain: 0 },
  };
  drawCards(state, state.player, 5);
  drawCards(state, state.enemy, 6);
  beginTurn(state, 'player');
  logLine(state, 'The lanterns are lit. Your move, keeper of the near shore.');
  return state;
}

export function logLine(state, text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// Draw n cards, reshuffling the discard pile into the deck when it runs
// dry. Cards drawn past the hand limit burn away like wet paper.
export function drawCards(state, who, n) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (who.deck.length === 0) {
      if (who.discard.length === 0) break;
      who.deck = who.discard;
      who.discard = [];
      for (let k = who.deck.length - 1; k > 0; k--) {
        const j = Math.floor(state.rng() * (k + 1));
        [who.deck[k], who.deck[j]] = [who.deck[j], who.deck[k]];
      }
      logLine(state, `${who.name} reshuffles the discard pile into the deck.`);
    }
    const id = who.deck.pop();
    if (who.hand.length < HAND_LIMIT) {
      who.hand.push(id);
      drawn++;
    } else {
      who.discard.push(id);
      logLine(state, `${who.name}'s hand is full — ${CARD_BY_ID[id].name} drifts away.`, 'warn');
    }
  }
  return drawn;
}

// Start of a side's turn: energy cap grows toward 8, energy refills,
// the chain resets, and (after the very first turn) a card is drawn.
export function beginTurn(state, side) {
  const who = state[side];
  who.turnsTaken++;
  who.maxEnergy = Math.min(8, 2 + who.turnsTaken);
  who.energy = who.maxEnergy;
  state.chainSuit = null;
  state.chainCount = 0;
  state.phase = side;
  if (who.turnsTaken > 1) drawCards(state, who, 1);
}

// What a card would actually do right now, chain bonus included. The
// bonus lands on damage first, then shield, then healing — one number
// grows, so a chained card is stronger but never a different card.
export function effectiveCard(state, card) {
  const chained = state.chainSuit === card.suit;
  const bonus = chained ? CHAIN_BONUS : 0;
  const eff = { ...card, chained, bonus };
  if (bonus > 0) {
    if (card.dmg) eff.dmg = card.dmg + bonus;
    else if (card.shield) eff.shield = card.shield + bonus;
    else if (card.heal) eff.heal = card.heal + bonus;
  }
  return eff;
}

export function canAfford(who, card) {
  return who.energy >= card.cost;
}

// Damage soaks into shield first. Returns how much life was lost.
function dealDamage(state, target, amount, sourceSide) {
  const soaked = Math.min(target.shield, amount);
  target.shield -= soaked;
  const through = amount - soaked;
  target.hp = Math.max(0, target.hp - through);
  if (sourceSide === 'player') state.stats.dealt += through;
  if (target === state.player) state.stats.taken += through;
  return through;
}

// Play the card at handIndex for `side`. Returns a small report of what
// happened (for floating numbers and the splash), or null if illegal.
export function playCard(state, side, handIndex) {
  if (state.phase !== side || state.winner) return null;
  const me = state[side];
  const foe = state[side === 'player' ? 'enemy' : 'player'];
  const id = me.hand[handIndex];
  if (!id) return null;
  const card = CARD_BY_ID[id];
  if (!canAfford(me, card)) return null;

  const eff = effectiveCard(state, card);
  me.energy -= card.cost;
  me.hand.splice(handIndex, 1);
  me.discard.push(id);
  if (side === 'player') state.stats.played++;

  if (eff.chained) {
    state.chainCount++;
    if (side === 'player') {
      state.stats.bestChain = Math.max(state.stats.bestChain, state.chainCount + 1);
    }
  } else {
    state.chainCount = 0;
  }
  state.chainSuit = card.suit;

  const report = { card: eff, side, lifeLost: 0, healed: 0, shieldGained: 0, drew: 0 };
  const hits = eff.hits || 1;
  if (eff.dmg) {
    for (let h = 0; h < hits; h++) {
      report.lifeLost += dealDamage(state, foe, eff.dmg, side);
      if (foe.hp <= 0) break;
    }
  }
  if (eff.shield) {
    const before = me.shield;
    me.shield = Math.min(SHIELD_CAP, me.shield + eff.shield);
    report.shieldGained = me.shield - before;
  }
  if (eff.heal) {
    const before = me.hp;
    me.hp = Math.min(me.maxHp, me.hp + eff.heal);
    report.healed = me.hp - before;
  }
  if (eff.energy) me.energy += eff.energy;
  if (eff.draw) report.drew = drawCards(state, me, eff.draw);

  const chainNote = eff.chained ? ` Tide Chain +${CHAIN_BONUS}!` : '';
  logLine(
    state,
    `${side === 'player' ? 'You play' : 'Tidekeeper plays'} ${card.name} ${SUITS[card.suit].glyph}.${chainNote}`,
    side === 'player' ? 'you' : 'foe',
  );
  if (report.lifeLost > 0) {
    logLine(state, `${side === 'player' ? 'Tidekeeper' : 'You'} lose${side === 'player' ? 's' : ''} ${report.lifeLost} ♥ (${foe.hp} left).`, 'hit');
  }

  if (foe.hp <= 0) finishGame(state, side);
  return report;
}

function finishGame(state, winnerSide) {
  state.winner = winnerSide;
  state.phase = 'over';
  logLine(
    state,
    winnerSide === 'player'
      ? 'The Tidekeeper bows. Every lantern on the river is yours tonight.'
      : 'Your last lantern gutters out. The tide keeps what it catches.',
    'end',
  );
}

// Hand the turn over. The round counter advances when play returns to
// the player, so "Turn 4" means both sides have had three full turns.
export function endTurn(state, side) {
  if (state.winner) return;
  if (side === 'player') {
    beginTurn(state, 'enemy');
    logLine(state, '— The Tidekeeper stirs —', 'turn');
  } else {
    state.turn++;
    beginTurn(state, 'player');
    logLine(state, `— Turn ${state.turn}: your move —`, 'turn');
  }
}

// --- The Tidekeeper's mind -------------------------------------------------
// Greedy but readable: it values damage, healing (more when hurt),
// shield and card draw in one currency, takes lethal on sight, and
// prefers plays that keep its own Tide Chain alive. Watching its log
// tells you exactly what it is about to value next.

function aiCardValue(state, card) {
  const me = state.enemy;
  const foe = state.player;
  const eff = effectiveCard(state, card);
  let value = 0;
  if (eff.dmg) {
    const total = eff.dmg * (eff.hits || 1);
    value += total * 1.0;
    if (total >= foe.hp + foe.shield) value += 100; // lethal: take it
    else if (total > foe.shield) value += 1.5;      // punching through
  }
  if (eff.heal) {
    const missing = me.maxHp - me.hp;
    value += Math.min(eff.heal, missing) * (me.hp <= 12 ? 1.3 : 0.7);
  }
  if (eff.shield) value += Math.min(eff.shield, SHIELD_CAP - me.shield) * 0.75;
  if (eff.draw) value += eff.draw * 2.6;
  if (eff.energy) value += eff.energy * 1.4;
  if (eff.chained) value += 1.2; // keep the chain fed
  value -= card.cost * 0.55;     // prefer efficient turns
  return value;
}

// Index of the next card the Tidekeeper wants to play, or -1 to pass.
// A card must be worth more than a shrug, so it sometimes holds a heal
// at full life instead of wasting it — counterplay you can read.
export function aiChooseCard(state) {
  const me = state.enemy;
  let best = -1;
  let bestValue = 0.4;
  me.hand.forEach((id, i) => {
    const card = CARD_BY_ID[id];
    if (!canAfford(me, card)) return;
    const v = aiCardValue(state, card);
    if (v > bestValue) {
      bestValue = v;
      best = i;
    }
  });
  return best;
}
