# V3.0 Alpha.4 — 年度记忆便携备份验收

日期：2026-12-28，基线远端 50d9aa7（Alpha.3），PR #2。

## 本地测试

Chromium 158.0.8127.0 headless，Playwright 1.58.2、sharp 0.34.5；合成照片，无外网。

- `node --test tests/studio.test.cjs`：33/33 通过；新增格式、版本、月数、字段、Base64 上限及 JPEG 头尺寸预检。
- `node tests/browser/verify-memory.cjs`：真实 JSON 下载、两张照片备份回读、无效格式及错误照片拒绝、取消覆盖保留原稿、确认覆盖恢复、跨年导入、12 张压缩照片导入/刷新/完整 JSON 逐字段比对、原有 PNG 尺寸与像素、移动布局、离线恢复及删除确认均通过。
- `npm --prefix tests/browser test`：完整主编辑器 Chromium 回归通过，20 次单张 PNG、12 张 ZIP、12 页 PDF、6 页 300 DPI 拼版、作品库与模板。
- `node tests/browser/verify-offline.cjs`、`node tests/browser/verify-time.cjs`、`node tests/browser/verify-wallpaper.cjs`：通过，18 项同源壳资源和等待更新行为不变。

## 数据与边界

备份保留当前年份的 12 月压缩 JPEG，不包含原始照片、其他年度或主编辑器作品。文件上限 34 MiB，单照片最多 2 MiB、边长不超过 1200 像素。先完整验证并解码，再事务写入，成功才替换页面；同年覆盖及未保存切换需确认。未加密，需用户妥善保管。

12 张实测使用两种合成照片重复填满，未做每张 2 MiB 的极限内存测试、实际配额耗尽、并行写入、Safari/Firefox 真机和受保护线上交互验收。未改变生产 main。
