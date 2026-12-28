# V2.4 本地验收记录

日期：2026-12-27。基线 V2.3 远端 fcb5f4f，PR #2。

## 测试环境与复现

Chromium 158.0.8127.0 headless、Playwright 1.58.2、sharp 0.34.5；桌面 1365×900、390×844 窄屏（离线场景 hasTouch）。合成图片，隔离外部字体和 Analytics。

- `node --test tests/studio.test.cjs`
- `npm --prefix tests/browser ci`、`npm --prefix tests/browser test`
- `node tests/browser/verify-templates.cjs`；`node tests/browser/verify-offline.cjs`。可用 CALENDAR_CHROMIUM_PATH 指定 Chromium。普通回归禁用 Service Worker，离线回归启用真实 Service Worker。

## 结果

- 26/26 单元测试及完整浏览器旧版回归：20 单张 PNG、12 ZIP PNG、12 普通 PDF 页、6 页 300 DPI 拼版、12 张成品总览，作品库与模板管理。
- 实际 Service Worker：首次联网注册及缓存 11 项同源静态资源；切断网络后刷新，恢复已保存的 2028 年 2 月草稿和颜色；实际下载 600×900、150 DPI PNG；非白名单 URL 不缓存且断网不可访问。
- 390px 触屏视口无横向溢出；离线全年总览 12 张真实内容，Tab/Shift+Tab 限制焦点在弹窗内，Escape 关闭总览、取消批处理，焦点返回触发按钮。
- 模拟新版本 worker 更新：新缓存就绪后 waiting，旧缓存仍可用且旧编辑不被刷新，页面显示保存并关闭旧页的提示。
- 安装清单解析 display=standalone；未测试系统安装入口、实际手机桌面图标或新版本关闭全部旧页后的真实生产切换。未用真实网络字体。

## 边界
- 缓存仅为应用壳，不缓存原始照片、文件下载、外部字体、分析脚本；本地 IndexedDB/localStorage 仍可能被浏览器清除，需 JSON 自行备份。
- 首次打开必须联网，HTTPS 或 localhost；浏览器支持、存储配额和驱逐策略可能限制离线。
- 生产 Vercel 实际离线、PWA 安装、Safari/Firefox 真机无障碍与触屏未验证；未完成全面 WCAG 审计。
- 保留生产 main。后续每次静态壳变动必须更新 SHELL_VERSION。
