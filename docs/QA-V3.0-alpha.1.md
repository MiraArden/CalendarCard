# V3.0 Alpha.1 — 100 天挑战卡验收

日期：2026-12-27。基线 V2.4 远端 cc5ec87，PR #2。

## 测试环境与复现
- Chromium 158.0.8127.0 headless、Playwright 1.58.2、sharp 0.34.5；1365×900 与 390×844；合成数据、隔离外部字体和 Analytics。
- `node --test tests/studio.test.cjs`；`npm --prefix tests/browser ci`，`npm --prefix tests/browser test`。
- `node tests/browser/verify-time.cjs`（可通过 CALENDAR_QA_ARTIFACT_DIR 保存挑战卡 PNG 和桌面截图）；`node tests/browser/verify-offline.cjs`。

## 已核验
- 27/27 单元测试，其中新增跨年/闰日日期与数据校验。主编辑器完整 Chromium 回归通过：20 单张 PNG、12 张 ZIP PNG、12 页 PDF、6 页 300 DPI 拼版、12 张总览与旧版项目及模板交互。
- 从主编辑器入口进入挑战页面，100 个可聚焦打卡按钮；点击和键盘 Space 切换；日期跨闰日，计数与进度更新。
- 实际 Canvas PNG 下载 1800×2400；截图检查桌面版森林风格文字、日期、进度与 100 个格子均清晰。
- 独立 localStorage 保存，刷新恢复；实际 JSON 下载、确认清除与导入恢复、无效 JSON 拒绝且不修改挑战状态。
- 390px 窄屏不横向溢出，断网刷新挑战页面恢复状态；新版 14 个壳资源缓存、原编辑器离线刷新与导出、键盘总览/取消、等待更新回归通过。

## 边界
- 一个本机挑战，100 天固定，单个每日行动，可计划性标记未来日期。开始日期修改经确认保留序号；无账户、云同步、多习惯、跨设备或历史统计。
- PNG 1800×2400，未写入精确 DPI 元数据；手工打印可选 6×8 英寸。不保证所有浏览器默认字体一致。
- 每格可触控和键盘操作，窄屏测试为模拟设备；无全面 WCAG 和真机 Safari/Firefox、PWA 安装及受保护线上预览验收。
- 尚未实现 V3.0 正式版的壁纸、年度记忆、多习惯、时间胶囊。正式 main 未修改。
