import assert from 'node:assert/strict';
import test from 'node:test';
import { EDITIONS } from '../editions.ts';
import {
  applyForJob,
  buyDurable,
  buyStoreItem,
  createNewGame,
  endPlayerTurn,
  enrollCourse,
  getActivePlayer,
  getAdjustedPrice,
  getBestClothingTier,
  getGoalProgress,
  getJobHireChance,
  getLessonsRequiredForDegree,
  getShortestRingPath,
  getTravelHours,
  leaveLocation,
  moveAndEnterLocation,
  studyDegree,
  tradeStock,
  visitBroker,
  workShift,
} from '../engine.ts';
import { runAITurn } from '../ai.ts';

test('Classic 1991 and Modern editions both define 13 locations, 11 degrees, and 39 jobs', () => {
  for (const edId of ['classic', 'modern'] as const) {
    const ed = EDITIONS[edId];
    assert.equal(ed.locationOrder.length, 13);
    assert.equal(ed.degreeOrder.length, 11);
    assert.equal(ed.jobs.length, 39);
    assert.equal(ed.stockOrder.length, 6);
  }
});

test('Economy price scaling spans 50% at -30 reading to 250% at +90 reading', () => {
  assert.equal(getAdjustedPrice(100, -30), 50);
  assert.equal(getAdjustedPrice(100, 0), 100);
  assert.equal(getAdjustedPrice(100, 90), 250);
});

test('Core loop: move, apply for Cook, work shift, study degree, computer reduces lessons to 9', () => {
  let state = createNewGame({
    edition: 'classic',
    mode: 'solo',
    players: [
      {
        id: 'p1',
        name: 'Nick',
        avatarId: 'avatar_player2',
        accentColor: '#0f766e',
        isAI: false,
        goals: { wealth: 50, happiness: 50, education: 50, career: 50 },
      },
      {
        id: 'ai',
        name: 'Jones',
        avatarId: 'jones_rival',
        accentColor: '#b45309',
        isAI: true,
        goals: { wealth: 50, happiness: 50, education: 50, career: 50 },
      },
    ],
  });

  assert.equal(getTravelHours('low_cost_housing', 'low_cost_housing'), 0);
  assert.ok(getTravelHours('low_cost_housing', 'hitech_u') > 0);

  // Move to Employment Office and take Monolith Cook (always accepted)
  let r = moveAndEnterLocation(state, 'employment_office');
  assert.equal(r.ok, true);
  state = r.state;
  r = applyForJob(state, 'mb_cook');
  assert.equal(r.ok, true);
  state = r.state;
  assert.equal(getActivePlayer(state).job?.id, 'mb_cook');

  // Leave Employment, go to Monolith Burgers, work 2 shifts
  state = leaveLocation(state).state;
  state = moveAndEnterLocation(state, 'monolith_burgers').state;
  const cashBefore = getActivePlayer(state).cash;
  r = workShift(state, 2);
  assert.equal(r.ok, true);
  state = r.state;
  assert.ok(getActivePlayer(state).cash > cashBefore);
  assert.ok(getActivePlayer(state).experience >= 2);

  // Buy Fast Food
  r = buyStoreItem(state, EDITIONS.classic.fastFoodItems[2]);
  assert.equal(r.ok, true);
  state = r.state;
  assert.equal(getActivePlayer(state).ateFastFoodThisTurn, true);

  // Study Junior College & check Computer reduces lessons from 10 to 9
  assert.equal(getLessonsRequiredForDegree(getActivePlayer(state)), 10);
  state.players[0].cash = 3000;
  state = leaveLocation(state).state;
  state = moveAndEnterLocation(state, 'socket_city').state;
  r = buyDurable(state, 'computer', 'socket_city');
  assert.equal(r.ok, true);
  state = r.state;
  assert.equal(getLessonsRequiredForDegree(getActivePlayer(state)), 9);

  // Enroll & study once at Hi-Tech U
  state = leaveLocation(state).state;
  state = moveAndEnterLocation(state, 'hitech_u').state;
  state = enrollCourse(state).state;
  r = studyDegree(state, 'junior_college');
  assert.equal(r.ok, true);
  state = r.state;
  assert.equal(getActivePlayer(state).courseProgress.junior_college, 1);

  // Buy T-Bills at Bank
  state = leaveLocation(state).state;
  state = moveAndEnterLocation(state, 'bank').state;
  state = visitBroker(state).state;
  r = tradeStock(state, 'tbills', 'buy', 5);
  assert.equal(r.ok, true);
  state = r.state;
  assert.equal(getActivePlayer(state).stocks.tbills, 5);
  assert.ok(getGoalProgress(getActivePlayer(state), state.stocks).liquidAssets > 1000);
});

test('Clothes decay down to wooden barrel after 6 weeks & AI plays multi-week turns cleanly', () => {
  let state = createNewGame({
    edition: 'modern',
    mode: 'solo',
    players: [
      {
        id: 'p1',
        name: 'Sister',
        avatarId: 'avatar_player1',
        accentColor: '#be123c',
        isAI: false,
        goals: { wealth: 40, happiness: 40, education: 40, career: 40 },
      },
      {
        id: 'ai',
        name: 'Avery',
        avatarId: 'jones_rival',
        accentColor: '#0369a1',
        isAI: true,
        goals: { wealth: 40, happiness: 40, education: 40, career: 40 },
      },
    ],
  });

  // Simulate 7 weeks of player skipping clothes while AI plays each turn
  for (let w = 0; w < 7; w++) {
    state.players[0].cash = 500; // prevent charity override
    state.players[0].ateFastFoodThisTurn = true;
    state = endPlayerTurn(state).state; // now AI's turn
    assert.equal(getActivePlayer(state).isAI, true);
    state = runAITurn(state); // back to player
    assert.equal(getActivePlayer(state).id, 'p1');
  }

  assert.equal(getBestClothingTier(state.players[0]), 'none');
  assert.ok(state.week >= 7);
});

test('getJobHireChance returns 100% for Cook, 0% with reasons when unqualified, and luck % when qualified', () => {
  const state = createNewGame({
    edition: 'classic',
    mode: 'solo',
    players: [
      {
        id: 'p1',
        name: 'Nick',
        avatarId: 'avatar_player2',
        accentColor: '#0f766e',
        isAI: false,
        goals: { wealth: 50, happiness: 50, education: 50, career: 50 },
      },
    ],
  });

  const p = getActivePlayer(state);
  const cook = EDITIONS.classic.jobs.find((j) => j.id === 'mb_cook')!;
  const gm = EDITIONS.classic.jobs.find((j) => j.id === 'fa_gm')!;
  const clerk = EDITIONS.classic.jobs.find((j) => j.id === 'zm_clerk')!;

  assert.equal(getJobHireChance(state, p, cook).chance, 100);
  const gmAssess = getJobHireChance(state, p, gm);
  assert.equal(gmAssess.chance, 0);
  assert.ok(gmAssess.reasons.length >= 2);

  p.experience = 10;
  p.dependability = 10;
  const clerkAssess = getJobHireChance(state, p, clerk);
  assert.ok(clerkAssess.chance > 0 && clerkAssess.chance < 100);

  const path = getShortestRingPath('low_cost_housing', 'zmart');
  assert.deepEqual(path, ['pawn_shop', 'zmart']);
});

