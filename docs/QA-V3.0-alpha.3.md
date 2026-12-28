# V3.0 Alpha.3 — 年度记忆海报验收

日期：2026-12-28。基线远端 8be3406（Alpha.2），PR #2。

## 环境与复现

Chromium 158.0.8127.0 headless、Playwright 1.58.2、sharp 0.34.5；桌面 1365×900、窄屏 390×844；合成照片，外部网络隔离。

- `node --test tests/studio.test.cjs`：31/31 通过。
- `npm --prefix tests/browser ci` 后运行 `npm --prefix tests/browser test`：主编辑器完整回归通过，包含 20 次单张 PNG、12 张 ZIP、12 页 PDF、6 页 300 DPI 打印拼版、12 张成品总览及库与模板。
- `node tests/browser/verify-memory.cjs`：创建两个不同尺寸、颜色的合成照片，独立读取实导 PNG 2400×3200 并核验照片像素；月份点击、刷新恢复、错误图片保留旧稿、年份隔离、390px 窄屏无横向溢出、断网重开及确认移除照片均通过。
- `node tests/browser/verify-offline.cjs`、`node tests/browser/verify-time.cjs`、`node tests/browser/verify-wallpaper.cjs`：通过。壳缓存 18 项资源。设置 CALENDAR_CHROMIUM_PATH 可使用现有 Chromium；CALENDAR_QA_ARTIFACT_DIR 可保留专项截图及 PNG。
- 首次专项浏览器测试发现预览参数错误、月份点击区域重叠，修复后专项通过；人工检查修复后桌面截图。

## 限制

- 本机存储且缩小照片（长边最多 1200 像素，不保存原始文件），无云同步、可编辑 JSON 备份、并发编辑合并；浏览器清理、配额限制及数据驱逐可能导致丢失。
- 合成照片实测两张，尚未执行 12 张高分辨率照片压力测试、极端存储失败或真实移动设备/Safari/Firefox 测试。
- PNG 输出为精确像素尺寸，不带精确印刷 DPI；照片固定居中裁剪，不支持每月独立裁剪调整。
- 线上受保护预览未完整交互验收；生产 main 不合并。V3.0 正式版仍待便携备份、多习惯及时间胶囊。
