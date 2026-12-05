"use strict";

const byId = (id) => document.getElementById(id);
const setText = (id, value) => { byId(id).textContent = value; };
const decimalKeys = ["boundary", "forbidden", "target", "other"];

function cellLabel(state) {
  return `第 ${Math.floor(state / Gridworld.size) + 1} 行，第 ${state % Gridworld.size + 1} 列`;
}

function createBoard(id, drawPolicy) {
  const contents = document.createDocumentFragment();
  contents.append(document.createElement("span"));
  const axisLabel = (index) => {
    const span = document.createElement("span");
    span.className = "axis-label";
    span.textContent = index + 1;
    span.setAttribute("aria-hidden", "true");
    return span;
  };
  for (let i = 0; i < Gridworld.size; i += 1) contents.append(axisLabel(i));
  const cells = Array.from({ length: Gridworld.size ** 2 }, (_, state) => {
    if (state % Gridworld.size === 0) contents.append(axisLabel(state / Gridworld.size));
    const cell = document.createElement("span");
    cell.className = "cell";
    cell.style.setProperty("--grid-diagonal", Math.floor(state / Gridworld.size) + state % Gridworld.size);
    const mark = document.createElement("span");
    const index = document.createElement("sup");
    index.className = "route-index";
    index.hidden = true;
    if (drawPolicy) {
      cell.classList.add("arrow-cell");
      if (Gridworld.forbidden.has(state)) cell.classList.add("forbidden");
      if (Gridworld.target === state) cell.classList.add("goal");
    }
    cell.append(mark, index);
    cell.setAttribute("role", "img");
    contents.append(cell);
    return { cell, mark, index };
  });
  byId(id).replaceChildren(contents);
  return cells;
}

const policyBoard = createBoard("policy-board", true);
const valueBoard = createBoard("value-board", false);
new IntersectionObserver(([entry]) => {
  entry.target.classList.toggle("is-in-view", entry.isIntersecting);
}, { threshold: 0.5 }).observe(byId("policy-board").closest(".boards"));

const heroTiles = policyBoard.map((_, state) => {
  const tile = document.createElement("span");
  tile.className = "hero-tile";
  tile.classList.toggle("is-forbidden", Gridworld.forbidden.has(state));
  tile.classList.toggle("is-goal", Gridworld.target === state);
  return tile;
});
byId("hero-tiles").replaceChildren(...heroTiles);

const path = new PolicyPath(byId("policy-path"), policyBoard.map(({ cell }) => cell));
const strategySlider = byId("strategy-position");
const playButton = byId("strategy-play");
const gridMotion = matchMedia("(prefers-reduced-motion: no-preference)");
const gridCellMotion = "grid-cell-motion";
let gridRun;
let gridParams;
let playTimer = 0;

gridMotion.addEventListener("change", () => {
  if (gridMotion.matches) return;
  document.getAnimations().forEach((animation) => {
    if (animation.id === gridCellMotion) animation.cancel();
  });
});

function animateGridCell(element, state, keyframes) {
  const x = state % Gridworld.size - Gridworld.target % Gridworld.size;
  const y = Math.floor(state / Gridworld.size) - Math.floor(Gridworld.target / Gridworld.size);
  element.getAnimations().find((animation) => animation.id === gridCellMotion)?.cancel();
  element.animate(keyframes, {
    id: gridCellMotion,
    duration: 380,
    delay: (Math.abs(x) + Math.abs(y)) * 15,
    easing: "cubic-bezier(.22,1,.36,1)",
  });
}

const arrowMotion = [
  { opacity: 0.3, transform: "translateY(4px) scale(.76)" },
  { opacity: 1, transform: "translateY(-2px) scale(1.14)" },
  { opacity: 1, transform: "none" },
];
const heatMotion = [
  { filter: "brightness(1.13)", transform: "scale(.95)" },
  { filter: "brightness(1.05)", transform: "scale(1.02)" },
  { filter: "none", transform: "none" },
];

function renderGrid(result, trace, animate) {
  const steps = new Map();
  trace.states.forEach((state, index) => {
    if (!steps.has(state)) steps.set(state, index);
  });
  const showRoute = byId("show-route").checked;
  const useMotion = animate && gridMotion.matches;
  const low = Math.min(...result.values);
  const high = Math.max(...result.values);
  result.values.forEach((value, state) => {
    const actions = result.choices[state];
    const step = steps.get(state);
    const policy = policyBoard[state];
    const heat = valueBoard[state];
    const tile = heroTiles[state];

    const arrow = Gridworld.arrows[actions[0]];
    if (policy.mark.textContent !== arrow) {
      policy.mark.textContent = arrow;
      if (useMotion) animateGridCell(policy.mark, state, arrowMotion);
    }
    policy.cell.classList.toggle("active-route", step != null && showRoute);
    policy.index.hidden = step == null || !showRoute;
    policy.index.textContent = step ?? "";
    const actionLabel = result.converged ? "最优动作" : "当前候选动作";
    policy.cell.title = `${cellLabel(state)} · ${actionLabel}：${actions.map((action) => Gridworld.labels[action]).join("、")}`;
    policy.cell.setAttribute("aria-label", policy.cell.title);

    const fraction = high === low ? 0 : (value - low) / (high - low);
    heat.cell.style.backgroundColor = `hsl(${213 - fraction * 49}, ${30 + fraction * 7}%, ${96 - fraction * 20}%)`;
    const displayedValue = Math.abs(value) >= 1000 ? value.toExponential(1) : String(Number(value.toFixed(1)));
    if (heat.mark.textContent !== displayedValue) {
      heat.mark.textContent = displayedValue;
      if (useMotion) animateGridCell(heat.cell, state, heatMotion);
    }
    heat.cell.title = `${cellLabel(state)} · 状态值 ${format(value, 8)}`;
    heat.cell.setAttribute("aria-label", heat.cell.title);

    tile.classList.toggle("is-route", step != null && showRoute);
    tile.style.setProperty("--energy", fraction);
    tile.style.setProperty("--route-step", step ?? 0);
  });
  path.show(showRoute ? trace.states : [], trace.reached, animate);
}

function viewStrategy(index, animate = true) {
  const result = gridRun.frames[index];
  const isFinal = index === gridRun.frames.length - 1;
  const trace = Gridworld.trace(result.choices, gridParams);
  const label = isFinal
    ? (result.converged ? "收敛" : "迭代上限")
    : `第 ${result.iteration} 轮`;
  strategySlider.value = index;
  strategySlider.setAttribute("aria-valuetext", isFinal ? `${label}，第 ${result.iteration} 轮` : label);
  setText("strategy-iteration", label);
  setText("policy-caption", isFinal && result.converged ? "最优策略" : "当前策略");
  setText("start-value", format(result.values[Gridworld.start], 6));
  setText("route-steps", trace.states.length - 1);
  setText("forbidden-visits", trace.forbiddenVisits);
  setText("route-status", trace.reached ? "到达目标" : "进入循环");
  byId("route-status").classList.toggle("loop", !trace.reached);
  renderGrid(result, trace, animate);
}

function setPlayback(playing) {
  if (!playing) {
    clearTimeout(playTimer);
    playTimer = 0;
  }
  playButton.firstElementChild.textContent = playing ? "Ⅱ" : "▶";
  setText("strategy-play-label", playing ? "暂停策略" : "播放策略");
}

function scheduleStrategy() {
  playTimer = setTimeout(() => {
    const next = strategySlider.valueAsNumber + 1;
    viewStrategy(next);
    if (next < gridRun.frames.length - 1) scheduleStrategy();
    else setPlayback(false);
  }, 660);
}

function showGrid(animate = true) {
  setPlayback(false);
  const gamma = byId("grid-gamma").valueAsNumber;
  setText("gamma-value", gamma.toFixed(2));
  const fields = decimalKeys.map((key) => byId(`reward-${key}`));
  const invalid = fields.some((field) => !field.validity.valid);
  playButton.disabled = invalid;
  strategySlider.disabled = invalid;
  byId("grid-note").hidden = !invalid;
  setText("grid-note", invalid ? "奖励须在 −100 到 100 之间。" : "");
  if (invalid) return;
  gridParams = { gamma };
  decimalKeys.forEach((key, index) => { gridParams[key] = fields[index].valueAsNumber; });
  gridRun = Gridworld.solve(gridParams, true);
  strategySlider.max = gridRun.frames.length - 1;
  viewStrategy(gridRun.frames.length - 1, animate);
}

function setGridCase(id, animate = true) {
  const preset = Gridworld.cases.find((item) => item.id === id);
  byId("grid-case").value = preset.id;
  byId("grid-gamma").value = preset.gamma;
  decimalKeys.forEach((key) => { byId(`reward-${key}`).value = preset[key]; });
  showGrid(animate);
}

const gridSelect = byId("grid-case");
Gridworld.cases.forEach(({ id, caption }) => gridSelect.add(new Option(caption, id)));
gridSelect.add(new Option("自定义参数", "custom"));
gridSelect.querySelector('option[value="custom"]').disabled = true;
gridSelect.addEventListener("change", () => setGridCase(gridSelect.value));
byId("grid-reset").addEventListener("click", () => {
  byId("show-route").checked = true;
  setGridCase("baseline");
});
[byId("grid-gamma"), ...decimalKeys.map((key) => byId(`reward-${key}`))].forEach((field) => {
  field.addEventListener("input", () => {
    gridSelect.value = "custom";
    showGrid();
  });
});
byId("show-route").addEventListener("change", () => {
  if (gridRun) viewStrategy(strategySlider.valueAsNumber, false);
});
strategySlider.addEventListener("input", () => {
  setPlayback(false);
  viewStrategy(strategySlider.valueAsNumber);
});
playButton.addEventListener("click", () => {
  if (playTimer) {
    setPlayback(false);
    return;
  }
  if (strategySlider.valueAsNumber === gridRun.frames.length - 1) viewStrategy(0);
  setPlayback(true);
  scheduleStrategy();
});
setGridCase("baseline", false);

const fitSelect = byId("fit-case");
const iterationSlider = byId("fit-iteration");
const iterationField = byId("fit-step");
const baseline = fitExperimentData.find(({ id }) => id === "baseline");
const chart = new FitChart(byId("fit-chart"), setIteration);

function setIteration(iteration) {
  const bound = Number(iterationSlider.max);
  const selected = Math.max(0, Math.min(bound, Math.round(iteration)));
  iterationSlider.value = selected;
  iterationField.value = selected;
  showFit();
}

function showFit() {
  const group = fitExperimentData.find(({ id }) => id === fitSelect.value);
  const rm = group.runs["Robbins-Monro"];
  const sgd = group.runs.SGD;
  const metric = byId("fit-metric").value;
  const reference = byId("show-reference");
  reference.disabled = group.id === "baseline";
  byId("reference-toggle").hidden = reference.disabled;
  const showReference = reference.checked && !reference.disabled;
  const baselineValues = baseline.runs["Robbins-Monro"][metric];
  const limit = Math.max(rm.iterations, sgd.iterations, showReference ? baselineValues.length - 1 : 0);
  const iteration = Math.min(Number(iterationSlider.value), limit);
  iterationSlider.max = limit;
  iterationField.max = limit;
  iterationSlider.value = iteration;
  iterationField.value = iteration;
  setText("fit-initial-step", group.initialStep);
  setText("fit-decay", group.decay);
  setText("fit-seed", group.seed);
  setText("rm-error", format(rm[metric][iteration], 6));
  setText("sgd-error", format(sgd[metric][iteration], 6));
  setText("baseline-error", showReference ? format(baselineValues[iteration], 6) : "—");
  byId("baseline-readout").hidden = !showReference;
  byId("baseline-legend").hidden = !showReference;
  const series = [
    { values: rm[metric], tone: "--teal", dash: [] },
    { values: sgd[metric], tone: "--purple", dash: [5, 6] },
  ];
  if (showReference) series.unshift({ values: baselineValues, tone: "--reference", dash: [] });
  chart.show(series, iteration);
}

fitExperimentData.forEach(({ id }) => fitSelect.add(new Option(fitCaptions[id] ?? id, id)));
[fitSelect, byId("fit-metric"), byId("show-reference")].forEach((control) => control.addEventListener("change", showFit));
iterationSlider.addEventListener("input", showFit);
iterationField.addEventListener("change", () => {
  setIteration(iterationField.valueAsNumber || 0);
});
showFit();
