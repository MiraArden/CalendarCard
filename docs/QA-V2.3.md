# V2.3 本地验收记录

日期：2026-12-27；基线 V2.2 远端提交 5968e06，PR #2。

## 环境与复现
- Chromium 158.0.8127.0 headless，Playwright 1.58.2、sharp 0.34.5；桌面 1365×900 和 390×844。使用合成照片、不访问用户文件、隔离外部字体和 Analytics。
- `node --test tests/studio.test.cjs`；`npm --prefix tests/browser ci`；`npm --prefix tests/browser test`。
- 独立模板回归：`node tests/browser/verify-templates.cjs`（已有 Chromium 可设置 CALENDAR_CHROMIUM_PATH）。

## 验收
- 26/26 单元测试：新增白名单、隐私字段排除、尺寸方向、错误数据和同名策略。
- 实际浏览器下载 style.json，解析确认无 uploadedImg、ov-text、events 字段；导入同名模板生成副本，拒绝错误颜色，原模板未覆盖。
- 应用模板保留照片、年月及个人纪念日，改变配色可撤销/重做；刷新模板库恢复。
- 独立浏览器验证重命名、全年模式当前月份隔离、撤销后月份切换保留状态、390px 宽度未溢出、无效 localStorage 原数据完整保留且阻止新增。
- 既有 V2.2 全部浏览器回归通过：20 次单张 PNG、12 张 ZIP PNG、12 页普通 PDF、6 页 300 DPI 拼版与 12 张总览、作品库及其它交互。独立模板回归补验最终版存储保护。

## 设计决定与边界
- 文件格式 CalendarCardStyle v1、严格白名单和当前编辑器参数校验，最高 64 KiB，最多 30 套本机模板。保持原有本地预设独立兼容。
- 不包含图片源（含渐变）、滤镜、年月、文字内容、纪念日或 DPI；当前布局模式保持，尺寸按模式归一。模板名称仍由用户填写，可能包含个人信息。
- 损坏的模板库不覆盖旧数据，可导出仍合法的模板。未进行 30 套极限填充、跨浏览器真实导入、存储配额错误注入及受保护 Vercel Preview 实际交互测试。正式 main 未修改。
