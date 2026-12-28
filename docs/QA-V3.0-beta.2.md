# V3.0 Beta.2 — 月度连续使用和兼容性验收

日期：2026-12-28；基线远端 57d2e5c（Beta.1），PR #2。Chromium 158.0.8127.0、Firefox 146.0.1、Playwright 1.58.2；实际 headless 浏览器。

## 实测

- `node --test tests/studio.test.cjs`：39/39 通过；新增跨月、闰年、年界、支持年段及复制隔离。
- `node tests/browser/verify-habits.cjs`：原有 PNG、JSON、闰年、键盘和持久化测试；新增 2028-02 → 03（31 天、5 个习惯初始打卡皆 false）、源 JSON 字节一致、已有下月有实际打卡时拒绝覆盖、上月/下月切换、12 月跨年、2000-01/2099-12 边界禁用，模拟配额错误时留在源月。通过。
- `npm --prefix tests/browser test`：完整 Chromium 主编辑器回归通过（20 个单张 PNG、12 张 ZIP、12 页 PDF、6 页 300 DPI 拼版、作品库与模板）。
- `node tests/browser/verify-create.cjs`、`verify-capsule.cjs`、`verify-offline.cjs`、`verify-time.cjs`、`verify-wallpaper.cjs`、`verify-memory.cjs`：Chromium 通过，25 项同源壳不变、等待更新正常。
- Firefox 146.0.1：`CALENDAR_BROWSER=firefox node tests/browser/verify-create.cjs`、`verify-habits.cjs`、`verify-capsule.cjs` 三组通过，包括实际 PNG/JSON、密文恢复、六模块导航与源站不可达时的缓存往返。设置 PLAYWRIGHT_BROWSERS_PATH 可指向预装浏览器。首次直接使用 Playwright Firefox context.setOffline 后 reload 返回 NS_ERROR_OFFLINE；改用测试源站主动销毁 HTTP 连接，确保服务端不可达且无需禁用浏览器网络栈，缓存测试通过。两种条件不同，不能等同物理设备断网。

## 边界

不引入跨月趋势、自动复制或同步；已有下月记录不覆盖（包括无法读取的记录），写入失败保留源月。localStorage 不支持跨标签事务竞争保护，避免同一工具多标签并行编辑。Firefox 仅三组专项，非主编辑器完整导出矩阵；Safari/WebKit、真机、受保护线上预览交互和独立安全审计仍未完成。保留 main。
