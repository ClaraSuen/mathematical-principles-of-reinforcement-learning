"use strict";

const fitCaptions = {
  baseline: "基准组",
  smaller_step: "较小的初始步长",
  larger_step: "较大的初始步长",
  faster_decay: "更快的步长衰减",
  different_seed: "不同的采样种子",
};

function format(value, digits = 4) {
  if (value == null) return "—";
  if (value !== 0 && Math.abs(value) < 10 ** -digits) return value.toExponential(2);
  return Number(value.toFixed(digits)).toString();
}
