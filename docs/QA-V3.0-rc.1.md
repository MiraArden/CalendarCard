# V3.0 RC.1 · 发布候选验收

日期：2026-12-28。分支：feat/calendar-studio-v1.1；PR #2。仅修改测试与文档，不更改 Beta.2 应用运行代码、存储格式或 Service Worker 壳版本；不修改 main。

## 复现

```sh
npm --prefix tests/browser ci
npm --prefix tests/browser run install-browser
npm --prefix tests/browser run test:release
# 安装其他引擎后，可设置 CALENDAR_BROWSER=firefox 或 webkit
```

测试会启动临时本地 HTTP 服务、使用合成照片并隔离外部网络。启动预检不通过则明确阻塞；不存在静默浏览器回退。每组测试独立运行并限时；任意失败返回非零退出。

## 验收矩阵

| 套件 | Chromium 158 | Firefox 146.0.1 |
|---|---|---|
| 单元测试（40 项） | 通过 | 通过 |
| 主编辑器、像素、物理尺寸、全年 ZIP/PDF | 通过 | 通过 |
| 样式模板 | 通过 | 通过 |
| 离线、更新等待、键盘 | 通过 | 通过（源站不可达） |
| 六模块工作台 | 通过 | 通过（源站不可达） |
| 100 天挑战卡 | 通过 | 通过 |
| 日历壁纸 | 通过 | 通过 |
| 年度记忆 | 通过 | 通过 |
| 月度习惯 | 通过 | 通过 |
| 时间胶囊 | 通过 | 通过 |
| 合计 | 10/10 | 10/10 |

Firefox 的 Playwright 断网开关会在 Service Worker 响应前返回 NS_ERROR_OFFLINE，因此使用源站拒绝 HTTP 连接模拟不可达；验证缓存与本机功能，不声称测试了系统断网。Chromium 使用浏览器断网模拟。新单元测试检查静态离线白名单的文件及页面依赖是否存在、无重复，防止漏加应用资源。

## 阻塞与限制

- WebKit 26.0 已下载，但浏览器启动预检失败：缺少 libgtk-4.so.1、libgraphene-1.0.so.0、libwoff2dec.so.1.0.2。未运行 WebKit 功能测试；Linux WebKit 也不是实际 Safari。
- 真实 iOS/Android、PWA 安装、系统级断网、远程字体、受登录保护的 Vercel Preview 页面尚未验收。
- 高负载 12 张大图与不同设备存储配额仍需压力测试；时间胶囊未获独立安全审查。
- 构建成功不代表 UI 远程验收通过；发布前需核验 PR 检查状态及预览。正式生产发布须仓库所有者确认。

参见 [发布检查清单](RELEASE-CHECKLIST.md)。
