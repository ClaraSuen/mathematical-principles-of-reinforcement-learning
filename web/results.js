"use strict";

const byId = (id) => document.getElementById(id);

function rowOf(values) {
  const row = document.createElement("tr");
  values.forEach((value, column) => {
    const cell = document.createElement(column === 0 ? "th" : "td");
    if (column === 0) cell.scope = "row";
    cell.textContent = value;
    row.append(cell);
  });
  return row;
}

const pathCase = byId("path-case");
const gridRows = new Map(gridExperimentData.map((result) => {
  const caption = Gridworld.cases.find(({ id }) => id === result.case)?.caption ?? result.case;
  pathCase.add(new Option(caption, result.case));
  const row = rowOf([caption, format(Number(result.value_at_4_1), 8), result.gamma,
    result.boundary_reward, result.forbidden_reward, result.target_reward, result.other_reward,
    result.iterations, result.tied_states, result.route_steps, result.forbidden_visits,
    result.route_result === "reached_target" ? "到达目标" : "进入循环"]);
  byId("grid-results-body").append(row);
  return [result.case, { row, path: result.route.replaceAll(" -> ", " → ") }];
}));

function showResultPath() {
  const selected = gridRows.get(pathCase.value);
  byId("result-path").textContent = selected.path;
  gridRows.forEach(({ row }) => row.classList.toggle("selected-row", row === selected.row));
}

pathCase.addEventListener("change", showResultPath);
showResultPath();

const historyCase = byId("history-case");
const historyBody = byId("history-body");
const historyViewport = historyBody.closest(".table-wrap");
const historyHeader = historyBody.parentElement.tHead;
const iterationField = byId("history-iteration");
const pageSize = 50;
const chart = new FitChart(byId("fit-chart"), (iteration) => showHistory(iteration));
const previous = byId("history-prev");
const next = byId("history-next");
let page = 0;

fitExperimentData.forEach(({ id, initialStep, decay, seed, runs }) => {
  const caption = fitCaptions[id] ?? id;
  historyCase.add(new Option(caption, id));
  Object.entries(runs).forEach(([name, run]) => {
    byId("fit-results-body").append(rowOf([
      caption, name === "Robbins-Monro" ? "罗宾斯–门罗" : name, initialStep, decay, seed,
      ...run.weights.map((weight) => format(weight, 9)), run.iterations,
      format(run.mse.at(-1), 10), format(run.rmse.at(-1), 10),
      run.stopReason === "small_updates" ? "连续更新低于阈值" : "达到迭代上限",
    ]));
  });
});

function showHistory(requested) {
  const { runs } = fitExperimentData.find(({ id }) => id === historyCase.value);
  const rm = runs["Robbins-Monro"];
  const sgd = runs.SGD;
  const limit = Math.max(rm.iterations, sgd.iterations);
  const iteration = Math.max(0, Math.min(limit, Math.round(requested)));
  const pages = Math.floor(limit / pageSize) + 1;
  page = Math.floor(iteration / pageSize);
  iterationField.max = limit;
  iterationField.value = iteration;
  previous.disabled = page === 0;
  next.disabled = page === pages - 1;
  byId("history-page").textContent = `${page + 1} / ${pages}`;
  const start = page * pageSize;
  const rows = Array.from({ length: Math.min(pageSize, limit - start + 1) }, (_, index) => {
    const step = start + index;
    const row = rowOf([step, ...[rm.mse, sgd.mse, rm.rmse, sgd.rmse].map((series) => format(series[step], 10))]);
    if (step === iteration) row.classList.add("selected-row");
    return row;
  });
  historyBody.replaceChildren(...rows);
  if (historyViewport.scrollHeight > historyViewport.clientHeight) {
    const viewportTop = historyViewport.getBoundingClientRect().top + historyViewport.clientTop;
    const rowTop = rows[iteration - start].getBoundingClientRect().top;
    historyViewport.scrollTop += rowTop - viewportTop - historyHeader.offsetHeight;
  }
  chart.show([
    { values: rm.rmse, tone: "--teal", dash: [] },
    { values: sgd.rmse, tone: "--purple", dash: [5, 6] },
  ], iteration);
}

historyCase.addEventListener("change", () => showHistory(0));
iterationField.addEventListener("change", () => showHistory(iterationField.valueAsNumber || 0));
previous.addEventListener("click", () => showHistory((page - 1) * pageSize));
next.addEventListener("click", () => showHistory((page + 1) * pageSize));
showHistory(0);
