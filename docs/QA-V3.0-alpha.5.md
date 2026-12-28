# V3.0 Alpha.5 — 月度多习惯追踪验收

日期 2026-12-28；基线远端 64d6a8e（Alpha.4），PR #2。
Chromium 158.0.8127.0 headless；Playwright 1.58.2、sharp 0.34.5；1365×900 与 390×844。

## 测试

- `node --test tests/studio.test.cjs`：35/35 通过（新增真实月长度、闰年、习惯数、独立状态及连续天数统计）。
- `node tests/browser/verify-habits.cjs`：从主页进入，2028 年 2 月 29 天及 2027 年 2 月 28 天；1–5 项限制、不同习惯状态隔离、键盘空格、计数、实际下载单项和五项 1800×2400 PNG、五项图像像素核验、真实 JSON 下载/恢复、错误文件拒绝、取消覆盖/删除、确认删除、换月保持记录、模拟 localStorage 配额错误仍保留原稿、390px 无横向溢出、断网编辑及刷新持久化。检查桌面及单习惯成品图。
- `npm --prefix tests/browser test`：主编辑器完整回归通过，20 次单张 PNG、12 张 ZIP、12 页 PDF、6 页 300 DPI 拼版及作品库。
- `node tests/browser/verify-offline.cjs`、`node tests/browser/verify-time.cjs`、`node tests/browser/verify-wallpaper.cjs`、`node tests/browser/verify-memory.cjs`：通过，20 项静态资源、离线恢复及更新等待。

## 限制

每月独立，最多五项习惯，仅本月最长连续天数，不跨月趋势或自动复制；无通知、云同步、多标签并发合并。PNG 不含精确印刷 DPI。JSON 未加密，只含当前月。配额故障为模拟，不等同真实存储压力。未完成 Safari/Firefox 实机、真实触摸设备及受保护线上预览交互验收。保留 main，未发布完整 V3.0。
