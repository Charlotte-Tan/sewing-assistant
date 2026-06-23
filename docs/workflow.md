# Codex 与 Multica 协作流程

更新时间：2026-04-15

## 协作原则

- 所有需求统一在 Codex 会话内提交。
- Codex 负责需求拆解、代码实现、文档同步与本地校验。
- Multica 负责项目看板、任务可视化与进度跟踪。
- 只有关键产品方向和验收口径需要人工确认。

## 本仓库中的执行载体

- `agents/`：多角色模板，模拟 `awesome-codex-subagent` 的职责分工。
- `.multica/tasks/backlog.json`：任务结构化清单。
- `.multica/project.json`：当前目标工作区与项目 ID。
- `scripts/sync_multica.py`：任务推送脚本。

## 推荐推进方式

1. 新需求进入 Codex 会话。
2. Codex 判断是否属于新 Epic、已有任务补充或缺陷修复。
3. 更新产品文档和 `.multica/tasks/backlog.json`。
4. 使用 `python3 scripts/sync_multica.py --dry-run` 预览。
5. 确认 `.multica/project.json` 指向正确项目后，执行 `python3 scripts/sync_multica.py --push`。
6. 在 Multica 看板中跟踪任务状态。

## 当前关键依赖

- `multica` CLI
- Multica 账户登录态
- 微信开发者工具
- 真实小程序 `appid`

## 当前限制

- `codex-multica-pm-bridge` 未在本机发现，当前先用仓库内脚本替代桥接层。
- 当前任务状态默认单向输出到 Multica，未实现自动回写。
