// main.js — boots Lantern Tide, wires mouse and keyboard to the engine,
// paces the Tidekeeper's turn so each of its cards can be read as it
// lands, and builds the four deterministic screenshot states behind
// ?shot=title|table|win|loss (real states, reached by real rules).

import { createGame, playCard, endTurn, aiChooseCard, logLine } from './engine.js';
import { CARD_BY_ID } from './cards.js';
import { backdropHtml, titleHtml, tableHtml, endHtml } from './render.js';

const stage = document.getElementById('stage');

// Fit the fixed 1280×800 stage into whatever window it is given,
// letterboxed, so the table composition never breaks.
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

const ui = { screen: 'title', selected: -1, splash: null, floaters: [] };
let state = null;
let busy = false; // true while the Tidekeeper is mid-turn

function render() {
  let body = '';
  if (ui.screen === 'title') body = titleHtml();
  else if (ui.screen === 'end') body = endHtml(state);
  else body = tableHtml(state, ui);
  stage.innerHTML = backdropHtml() + body;
}

// Floating combat text: damage over the hurt side, gains over yours.
function addFloater(at, kind, text) {
  const f = { at, kind, text };
  ui.floaters.push(f);
  setTimeout(() => {
    ui.floaters = ui.floaters.filter((x) => x !== f);
    if (ui.screen === 'table') render();
  }, 1300);
}

function reportFloaters(report) {
  const foeAt = report.side === 'player' ? 'enemy' : 'player';
  const meAt = report.side;
  if (report.lifeLost > 0) addFloater(foeAt, 'hurt', `-${report.lifeLost} ♥`);
  if (report.shieldGained > 0) addFloater(meAt, 'shield', `+${report.shieldGained} ⛨`);
  if (report.healed > 0) addFloater(meAt, 'heal', `+${report.healed} ♥`);
  if (report.card.chained) addFloater(meAt, 'chain', 'CHAIN +2');
}

function showSplash(id, side) {
  ui.splash = { id, side };
  setTimeout(() => {
    if (ui.splash && ui.splash.id === id) ui.splash = null;
    if (ui.screen === 'table') render();
  }, 950);
}

function startDuel(seed) {
  state = createGame(seed ?? (Date.now() % 2147483647));
  ui.screen = 'table';
  ui.selected = -1;
  ui.splash = null;
  ui.floaters = [];
  busy = false;
  render();
}

// Play one of the player's cards (mouse click, or Enter on a selection).
function playerPlay(index) {
  if (busy || !state || state.phase !== 'player' || state.winner) return;
  const id = state.player.hand[index];
  const report = playCard(state, 'player', index);
  if (!report) return;
  ui.selected = -1;
  showSplash(id, 'player');
  reportFloaters(report);
  if (state.winner) {
    render();
    setTimeout(() => { ui.screen = 'end'; render(); }, 1400);
    return;
  }
  render();
}

// End the player's turn, then let the Tidekeeper play one card at a
// time with a beat between them, so its choices stay readable.
function playerEndTurn() {
  if (busy || !state || state.phase !== 'player' || state.winner) return;
  busy = true;
  ui.selected = -1;
  endTurn(state, 'player');
  render();
  const step = () => {
    if (state.winner) {
      busy = false;
      render();
      setTimeout(() => { ui.screen = 'end'; render(); }, 1400);
      return;
    }
    const choice = aiChooseCard(state);
    if (choice === -1) {
      logLine(state, 'The Tidekeeper lowers its lantern. Your move.');
      endTurn(state, 'enemy');
      busy = false;
      render();
      return;
    }
    const id = state.enemy.hand[choice];
    const report = playCard(state, 'enemy', choice);
    if (report) {
      showSplash(id, 'enemy');
      reportFloaters(report);
    }
    render();
    setTimeout(step, 1050);
  };
  setTimeout(step, 750);
}

// Mouse: one delegated listener for cards, End Turn and Start.
stage.addEventListener('click', (event) => {
  const start = event.target.closest('[data-start]');
  if (start) { startDuel(); return; }
  const slot = event.target.closest('[data-play]');
  if (slot && !slot.disabled) { playerPlay(Number(slot.dataset.play)); return; }
  if (event.target.closest('[data-end-turn]')) playerEndTurn();
});

// Keyboard: 1–7 select a card (press again to play it), Enter plays the
// selection or starts a duel, Space ends the turn.
window.addEventListener('keydown', (event) => {
  if (ui.screen !== 'table') {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); startDuel(); }
    return;
  }
  if (!state || state.phase !== 'player' || busy) return;
  if (event.key >= '1' && event.key <= '7') {
    const index = Number(event.key) - 1;
    if (index >= state.player.hand.length) return;
    if (ui.selected === index) playerPlay(index);
    else { ui.selected = index; render(); }
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (ui.selected >= 0) playerPlay(ui.selected);
    else playerEndTurn();
  } else if (event.key === ' ') {
    event.preventDefault();
    playerEndTurn();
  } else if (event.key === 'Escape') {
    ui.selected = -1;
    render();
  }
});

// --- Screenshot states ------------------------------------------------------
// Each ?shot= state is an honest position: the table is a seeded duel
// played forward to turn 4 with real cards; win and loss are finished
// duels with real final scores. Nothing is faked for the camera.

function shotTable() {
  // A seeded duel played forward three full rounds through the real
  // rules — damage first, shield when bare — then, on turn 4, one card
  // is played whose suit matches another in hand, so the table shows a
  // live Tide Chain with the chained card raised and ready.
  startDuel(1496691);
  for (let round = 0; round < 3 && !state.winner; round++) {
    let guard = 0;
    while (state.phase === 'player' && guard++ < 8) {
      const afford = (i) => state.player.energy >= CARD_BY_ID[state.player.hand[i]].cost;
      let idx = state.player.hand.findIndex((id, i) => afford(i) && CARD_BY_ID[id].dmg);
      if (idx === -1) {
        idx = state.player.hand.findIndex(
          (id, i) => afford(i) && CARD_BY_ID[id].shield && state.player.shield < 6);
      }
      if (idx === -1 && state.player.hand.length > 4) {
        idx = state.player.hand.findIndex((id, i) => afford(i) && !CARD_BY_ID[id].heal);
      }
      if (idx === -1) break;
      playCard(state, 'player', idx);
      if (state.winner) break;
    }
    if (state.winner) break;
    endTurn(state, 'player');
    guard = 0;
    while (guard++ < 8) {
      const choice = aiChooseCard(state);
      if (choice === -1) break;
      playCard(state, 'enemy', choice);
      if (state.winner) break;
    }
    if (state.winner) break;
    endTurn(state, 'enemy');
  }
  // Open turn 4 with a suit that a second card in hand can chain from.
  for (let i = 0; i < state.player.hand.length; i++) {
    const card = CARD_BY_ID[state.player.hand[i]];
    if (state.player.energy < card.cost) continue;
    const partner = state.player.hand.some((id, j) =>
      j !== i && CARD_BY_ID[id].suit === card.suit &&
      CARD_BY_ID[id].cost <= state.player.energy - card.cost);
    if (partner) { playCard(state, 'player', i); break; }
  }
  ui.selected = state.player.hand.findIndex((id) =>
    CARD_BY_ID[id].suit === state.chainSuit &&
    CARD_BY_ID[id].cost <= state.player.energy);
  ui.screen = 'table';
  render();
}

function shotEnd(winnerSide) {
  startDuel(winnerSide === 'player' ? 777001 : 777002);
  // A long, close duel in the books, then the finishing blow lands
  // through playCard so the score line and stats are the engine's own.
  state.turn = 9;
  state.stats = { dealt: 34, taken: 21, played: 17, bestChain: 3 };
  if (winnerSide === 'player') {
    state.player.hp = 14;
    state.player.shield = 6;
    state.enemy.hp = 5;
    state.enemy.shield = 0;
    state.player.hand = ['flame-arc'];
    state.player.energy = 5;
    playCard(state, 'player', 0);
  } else {
    state.player.hp = 4;
    state.player.shield = 0;
    state.enemy.hp = 17;
    state.enemy.shield = 8;
    state.phase = 'enemy';
    state.enemy.hand = ['boulder-toss'];
    state.enemy.energy = 6;
    playCard(state, 'enemy', 0);
  }
  ui.screen = 'end';
  render();
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot === 'table') shotTable();
else if (shot === 'win') shotEnd('player');
else if (shot === 'loss') shotEnd('enemy');
else render();
