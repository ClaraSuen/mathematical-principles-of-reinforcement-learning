"use strict";

// 网格坐标、奖励规则和默认对照组与 experiment_1_gridworld.py 对应。
const Gridworld = (() => {
  const size = 5;
  const target = 17;
  const start = 15;
  const forbidden = new Set([6, 7, 12, 16, 18, 21]);
  const moves = [[0, 0], [0, 1], [1, 0], [0, -1], [-1, 0]];
  const arrows = ["○", "→", "↓", "←", "↑"];
  const labels = ["停留", "向右", "向下", "向左", "向上"];
  const baseline = { gamma: 0.9, boundary: -1, forbidden: -1, target: 1, other: 0 };
  const cases = [
    { id: "baseline", caption: "教材基准 · γ = 0.90" },
    { id: "gamma_05", caption: "教材对照 · γ = 0.50", gamma: 0.5 },
    { id: "gamma_00", caption: "教材对照 · γ = 0", gamma: 0 },
    { id: "forbidden_minus10", caption: "教材对照 · 禁区奖励 −10", forbidden: -10 },
    { id: "gamma_07", caption: "折扣因子 γ = 0.70", gamma: 0.7 },
    { id: "forbidden_minus3", caption: "禁区奖励 −3", forbidden: -3 },
    { id: "target_2", caption: "目标奖励 +2", target: 2 },
    { id: "affine_rewards", caption: "统一变换奖励 · 2r + 0.5", boundary: -1.5, forbidden: -1.5, target: 2.5, other: 0.5 },
  ].map((preset) => ({ ...baseline, ...preset }));

  function transition(state, action, params) {
    const [dr, dc] = moves[action];
    const row = Math.floor(state / size) + dr;
    const column = state % size + dc;
    if (Math.min(row, column) < 0 || Math.max(row, column) >= size) {
      return { next: state, reward: params.boundary };
    }
    const next = row * size + column;
    if (forbidden.has(next)) return { next, reward: params.forbidden };
    if (next === target) return { next, reward: params.target };
    return { next, reward: params.other };
  }

  function solve(params, recordPolicies = false) {
    const transitions = Array.from({ length: size ** 2 }, (_, state) =>
      moves.map((_, action) => transition(state, action, params)));
    const qValues = (options, values) => options.map(({ next, reward }) =>
      reward + params.gamma * values[next]);
    const choose = (values) => transitions.map((options) => {
      const candidates = qValues(options, values);
      const best = Math.max(...candidates);
      return candidates.flatMap((value, action) => {
        const tolerance = 32 * Number.EPSILON * Math.max(Math.abs(value), Math.abs(best));
        return best - value <= tolerance ? [action] : [];
      });
    });
    const frames = [];
    let values = Array(size ** 2).fill(0);
    let iteration = 0;
    let converged = false;
    if (recordPolicies) frames.push({ iteration, values, choices: choose(values) });
    while (iteration < 10000) {
      const updated = transitions.map((options) => Math.max(...qValues(options, values)));
      const difference = Math.max(...updated.map((value, state) => Math.abs(value - values[state])));
      const magnitude = Math.max(...updated.map(Math.abs));
      values = updated;
      iteration += 1;
      converged = difference <= 1e-10 * Math.min(1, magnitude);
      if (converged) break;
      if (recordPolicies) {
        const choices = choose(values);
        if (choices.some((actions, state) => actions[0] !== frames.at(-1).choices[state][0])) {
          frames.push({ iteration, values, choices });
        }
      }
    }
    const final = { iteration, values, choices: choose(values), converged };
    if (recordPolicies) frames.push(final);
    return { ...final, frames };
  }

  function trace(choices, params) {
    const states = [start];
    const seen = new Set(states);
    let state = start;
    let forbiddenVisits = 0;
    while (state !== target) {
      state = transition(state, choices[state][0], params).next;
      states.push(state);
      if (forbidden.has(state)) forbiddenVisits += 1;
      if (seen.has(state)) return { states, forbiddenVisits, reached: false };
      seen.add(state);
    }
    return { states, forbiddenVisits, reached: true };
  }

  return { size, start, target, forbidden, arrows, labels, cases, solve, trace };
})();
