# V3.0 Beta.1 — 统一创作工作台验收

日期：2026-12-28；基线远端 ee9f2bf（Alpha.6），PR #2。Chromium 158.0.8127.0 headless / Playwright 1.58.2。

## 实测

- `node --test tests/studio.test.cjs`：38/38 通过；新增六个编辑器白名单、非法标识和工作台入口唯一性。
- `node tests/browser/verify-create.cjs`：逐个真实点击六种创作入口并返回工作台，当前页标记、最近工具、键盘 Enter、非法本机标识拒绝、320/390/768/1365 宽度无横向溢出；断网后工作台与六个页面逐个真实往返，390px 页面无横向溢出；零页面 JS 错误。人工检查桌面和移动截图，修正移动预览缩略图裁切后复测通过。
- `npm --prefix tests/browser test`：完整主编辑器回归通过（20 次单张 PNG、12 张 ZIP、12 页 PDF、6 页 300 DPI 拼版、作品库、模板及移动布局）。
- `node tests/browser/verify-offline.cjs`：25 项同源资源、离线真实 PNG 恢复、键盘及等待更新通过。`verify-time.cjs`、`verify-wallpaper.cjs`、`verify-memory.cjs`、`verify-habits.cjs`、`verify-capsule.cjs`：全部通过。
- 本轮没有新增运行时依赖；Chromium 临时测试二进制安装在仓库外。

## 边界

工作台是入口而非统一作品库；原编辑器首页、URL、PWA 起始页、各模块存储格式保留。缩略图是原创静态示意，非真实作品，不读取敏感信息。最近打开记录仅是编辑器 ID，并非已有草稿指示。本轮未增加同步、通知或付费服务。未完成 Safari/Firefox 真机、线上预览互动或独立安全审计；不合并 main。
