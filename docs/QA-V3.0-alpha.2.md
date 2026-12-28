# V3.0 Alpha.2 — 手机日历壁纸验收

日期：2026-12-28。基线 V3.0 Alpha.1 远端 9d0b114，PR #2。

## 环境与复现

Chromium 158.0.8127.0 headless，Playwright 1.58.2、sharp 0.34.5；桌面 1365×900、窄屏 390×844；仅合成照片，外部字体和 Analytics 隔离。

- `node --test tests/studio.test.cjs`
- `npm --prefix tests/browser ci`；`npm --prefix tests/browser test`
- `node tests/browser/verify-wallpaper.cjs`；`node tests/browser/verify-offline.cjs`；`node tests/browser/verify-time.cjs`。可设置 CALENDAR_CHROMIUM_PATH；设置 CALENDAR_QA_ARTIFACT_DIR 可保留测试 PNG 与截图。

## 专项实测通过

- 29/29 单元测试，新增闰年与周起始日、等比裁剪边界测试。完整主编辑器 Chromium 回归通过：20 次单张 PNG、12 ZIP 内 PNG、12 页普通 PDF、6 页 300 DPI 拼版、12 张总览和作品库/模板交互。
- 从主编辑器进入壁纸页，实际下载 1080×1920、1170×2532、1440×3200 三种 PNG，sharp 独立读取精确像素。
- 时钟参考区开关前后成品 PNG 字节完全一致，辅助区不进入导出。
- 合成照片本地解码与缩放，导出像素验证图片背景；错误图片无法解码时保留之前照片。设置中不存照片，刷新后照片消失，年月、尺寸等恢复。
- 390px 窄屏不横向溢出，断网重新打开并实际导出 PNG。缓存 16 项静态壳，旧版离线编辑、等待更新、全年弹窗、100 天挑战卡回归通过。
- 检查导出的晨雾玫瑰长屏与照片背景预览实际渲染图。

## 限制

- 选择 JPEG/PNG/WebP，文件不超过 15 MiB，解码后不超过 4000 万像素；图像仅内存保存，刷新需重新加载。设置为独立 localStorage 键，不影响主作品或挑战卡。
- 锁屏时钟参考区是近似布局辅助，不对应某款设备实际时钟、通知、底部手势区；未实测真机壁纸裁切和系统安装。不提供手机操作系统自动设置壁纸权限。
- PNG 为像素尺寸输出，非专业印刷；字体使用系统回退。未测试 Safari/Firefox 真机、受保护线上预览以及大照片极限内存。
- Alpha.2 尚非完整 V3.0；年度记忆、多习惯与时间胶囊仍待迭代。main 保持不变。
