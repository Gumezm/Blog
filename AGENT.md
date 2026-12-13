# AGENT.md — AI 代码审查指南（MD3 次主题功能）

> 本文档写给负责代码审查的 AI 助手（NPC）。请先读完本文再开始审查。
> 项目：jekyll-theme-chirpy v7.6.0 源码模式（Jekyll + Sass + webpack）。
> 本次变更：新增「风格次主题」体系（多主题并存、访客可切换），并落地第一个 MD3 主题。

---

## 1. 变更背景（为什么这样设计）

- 两个**正交**维度：明暗走 Chirpy 原生 `data-bs-theme`（**本次未改动其逻辑**）；风格走新增的 `data-subtheme` 属性 + localStorage 键 `subtheme`。
- 组合共 6 组：Default 亮/暗、MaterialDesign3 亮/暗（本次可用），EndField 亮/暗（仅占位）。
- MaterialDesign3 主题色值由官方 `@material/material-color-utilities` 以种子色 `#5c6bc0`、**Fidelity 保真变体**离线生成（light/dark 各 49 角色），映射到 Chirpy 既有变量名；无对应角色的变量（语法高亮、语义色）**回退原版值**。
- 设计约束（来自设计文档，视为验收标准）：
  1. 不破坏明暗切换与 `theme_mode` 锁定行为；
  2. 不改动 Rouge 语法高亮 / Mermaid / 评论 iframe / `meta theme-color`；
  3. 不引入新构建工具（仍用 Chirpy 自带 `npm run build`）；
  4. 选 Default 时行为必须与改动前完全一致。

## 2. 本次变更文件清单

修改（git 可见 diff）：

| 文件 | 变更内容 |
|---|---|
| `_includes/sidebar.html` | `#mode-toggle` 右侧新增 `#subtheme-toggle` 按钮 + `#subtheme-menu` 三态菜单 |
| `_sass/base/_base.scss` | 新增 `@use '../themes/MaterialDesign3'` 与三段风格注入（见 §3.1） |
| `_sass/layout/_sidebar.scss` | `.sidebar-bottom` 加 `position: relative`；新增 `#subtheme-toggle` / `#subtheme-menu` 样式；新增 `> button:not(:last-child)` 间距规则 |
| `_javascript/modules/components.js` | 导出 `subthemeWatcher` |
| `_javascript/modules/layouts/sidebar.js` | `initSidebar()` 内注册 `subthemeWatcher()`（每个页面入口都会调用） |

新增（未跟踪，需 `git add` 后可见）：

| 文件 | 说明 |
|---|---|
| `_javascript/modules/components/subtheme.js` | 风格切换逻辑（`data-subtheme` + localStorage + 旧值映射） |
| `_sass/themes/MaterialDesign3/` | `_light.scss` / `_dark.scss` / `_index.scss`（`@forward ... as light-*/dark-*`） |

已删除：`_sass/themes/md3-default/`、`_sass/themes/md3-custom/`（前者内容已迁移至 MaterialDesign3 且经逐字节比对一致）。

## 3. 审查方向与要点（按优先级）

### 3.1 SCSS 注入正确性（`_base.scss`）— 最高优先
- 三段注入的选择器是否与原版**零冲突**：原版分支 `:root[data-bs-theme=...]` 与 `:root:not([data-bs-theme])` 未被改动；新分支全部带 `data-subtheme='MaterialDesign3'` 条件。
- **dual 分支必须存在**：`:root[data-subtheme='MaterialDesign3']:not([data-bs-theme])` 覆盖"跟随系统"场景（此时 `data-bs-theme` 属性不存在），内部用 `mx.color-scheme(light/dark)`（即 `prefers-color-scheme` 媒体查询）包裹。漏掉它会导致跟随系统的访客切换风格无效。
- `@use '../themes/MaterialDesign3'` 的默认命名空间是否与 `@include MaterialDesign3.light-styles` 一致；`_index.scss` 的 `@forward 'light' as light-*` 是否正确解决两个 `_*.scss` 同名 `@mixin styles` 的冲突。
- 注入块位置：必须位于原版 `$enable-dual` 块**之后**、顶层（不能嵌套在任何 `:root` 块内部，否则编译出「自身套自身」的后代选择器导致永不匹配——这是开发中真实踩过的坑，请专门核查最终代码已避免）。

### 3.2 JS 逻辑（`subtheme.js`）— 高优先
- 与明暗逻辑正交：不得触碰 `theme.js` / `mode-toggle.js` 的任何状态。
- localStorage：键 `subtheme`；旧值兼容映射 `LEGACY_VALUES = { 'md3-default': 'MaterialDesign3' }` 是否覆盖所有历史值；`default` 时应 `delete dataset.subtheme`。
- 事件处理：按钮 click 与菜单 click 的 `stopPropagation` 是否与 document 级关闭监听配合正确（点击菜单项后菜单应关闭且不误触 document 监听）；`EndField` 项 disabled 后点击应无任何效果。
- 安全：无 innerHTML 注入、无 eval；`dataset.subthemeValue` 仅作白名单值写入 `data-subtheme` 属性——请确认不存在任意字符串写入导致选择器注入的可能。
- 注册点：`initSidebar()` 每个页面入口（home/post/page/commons/categories/misc）都会调用，确认重复调用无副作用（重复绑定监听器？——当前实现每次调用会 `addEventListener`，若同一页面多次调用 initSidebar 是否会重复注册，请评估）。

### 3.3 HTML / 无障碍（`sidebar.html`）— 中优先
- `#subtheme-toggle` 沿用 `btn btn-link nav-link` 样式类；`aria-label="Switch Style"`、菜单项 `disabled` + `title="下次实现"`。
- 菜单初始 `hidden` 属性；`data-subtheme-value` 三值：`default` / `MaterialDesign3` / `EndField`。
- 按钮位于 `{% unless site.theme_mode == 'light' or ... %}` 块内（与明暗按钮同生共死）——评估：theme_mode 锁定时风格按钮随之消失是否符合预期（设计文档未明确，可提建议）。

### 3.4 样式（`_sidebar.scss`）— 中优先
- `.sidebar-bottom { position: relative }` 是菜单 `position: absolute` 的定位上下文，确认未影响其他子元素。
- `#subtheme-menu` 的 `&[hidden] { display: none }`（因基础样式为 flex，需显式覆盖 UA 的 hidden 行为）。
- `> button:not(:last-child)` 与 `> a:not(:last-child)` 间距一致性（同为 `$sb-btn-gap` / `$sb-btn-gap-lg`）。
- stylelint 已通过（`color-hex-length: long` 等），可复核。

### 3.5 主题文件（`MaterialDesign3/`）— 中优先
- 两套 `@mixin styles` 的变量名集合应与原版 `_light.scss`/`_dark.scss` **完全一致**（多一个少一个都是问题）。
- Rouge 语法高亮块（`.highlight ...`）应与原版逐行一致；`var(...)` 引用型变量未被替换成硬编码。
- light 版含 `.dark { display: none }`，dark 版含 `color-scheme: dark` 与 `.light { display: none }`。

### 3.6 回归风险清单 — 请逐项确认代码层面成立
1. 明暗切换按钮行为与改动前一致（`mode-toggle.js` 未改动）。
2. 未选风格时（无 `data-subtheme`）页面样式与改动前完全相同。
3. `EndField` 空目录不影响构建（无文件即不参与 @use）。
4. PWA service worker 可能缓存旧 JS——已知运维问题，非代码缺陷，勿报。

## 4. 已完成的验证基线（不需要重复执行，可作为结论参照）

- `npm run build`（webpack）EXIT=0；`stylelint` EXIT=0；`sass` 编译通过。
- 编译产物核对：`data-subtheme=MaterialDesign3` 选择器正确输出、无 `md3-default`/`md3-custom` 残留。
- 浏览器实测：四象限（Default 亮/暗、MD 亮/暗）配色正确、文字可读；切换后刷新保持（localStorage）；EndField 灰置不可点；明暗与风格切换互不干扰。

## 5. 产出要求

请按以下分级输出审查结论：
- **必须修复**：会导致功能失效、回归、安全问题的项；
- **建议改进**：健壮性/可维护性/无障碍的优化项；
- **可忽略**：风格偏好类。

若某项无法从代码确认（需运行时验证），请标注"待人工验证"并说明验证步骤，不要臆断。
