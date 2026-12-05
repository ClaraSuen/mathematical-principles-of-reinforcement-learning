# 《强化学习的数学原理》实验 H5 架构

## 页面路由

| 路由 | 页面 | 支持的定位点 |
| --- | --- | --- |
| `/` 或 `/index.html` | 实验台 | `#gridworld`、`#fitting` |
| `/data/` 或 `/data/index.html` | 实验数据 | `#grid-results`、`#fit-results`、`#iteration-history` |

路由以站点的发布目录为基准。页面和脚本用相对路径加载，适用于 GitHub Pages 的仓库子目录，也可直接打开本地 HTML。网格导航定位到实验卡片，短视口会重排卡片内的棋盘、读数和控件。

## 模块与数据流

```mermaid
flowchart LR
  Params["网格参数"] --> Solve["gridworld.js · 值迭代与路径追踪"]
  Solve --> App["app.js · 策略快照与读数"]
  App --> Policy["policy-motion.js · 网格路径动画"]
  Fit["rm-sgd-data.js · 拟合参数与误差序列"] --> App
  Fit --> Results["results.js · 汇总与分页"]
  Grid["gridworld-data.js · 网格实验汇总"] --> Results
  App --> Chart["fit-chart.js · Canvas 收敛曲线"]
  Results --> Chart
```

- `web/gridworld.js` 实时计算自定义网格的状态值和最优动作。策略回放保留初始帧、显示动作发生变化的轮次和最终帧。
- `web/app.js` 管理参数输入、回放进度和实验页渲染。`web/motion.js` 管理首屏视差、数字粒子和导航状态。`web/styles.css` 提供两页共用的雾面拟态、响应式和减少动态效果样式。
- `web/results.js` 读取已生成的实验数据，渲染汇总、路径、分页误差表和可选迭代的图表。绘图逻辑由 `web/fit-chart.js` 共用，组名与数值格式由 `web/labels.js` 共用。
- `web/data/gridworld-data.js` 保存 8 组实验的参数、起点值和实际路径。`web/data/rm-sgd-data.js` 保存 5 组拟合中两种算法的结果，误差数组从第 0 轮开始索引。

## 预览与维护

在浏览器打开 `index.html` 进行离线预览。修改实验算法后，在实验工作区重新生成结果，再运行数据导出脚本并更新 `web/data/`。在首页验证策略回放与路径，在数据页核对汇总和逐轮记录。

## 发布

Pages 从专用发布分支的根目录读取静态文件，`.nojekyll` 使其直接发布 HTML、CSS 和 JavaScript。发布清单由两个 HTML 入口、`web/`、README、本文档及 `.nojekyll` 组成。实验数据仅含公开展示所需的模型参数和计算结果。
