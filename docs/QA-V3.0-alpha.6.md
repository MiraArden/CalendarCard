# V3.0 Alpha.6 — 时间胶囊验收

日期：2026-12-28；基线远端 9e5a944（Alpha.5），PR #2。
Chromium 158.0.8127.0 headless、Playwright 1.58.2；1365×900、390×844。Node Web Crypto 单元测试。

## 实测

- `node --test tests/studio.test.cjs`：37/37 通过；真实加解密、随机盐/IV、错误口令、篡改日期/密文拒绝、最大长度转义内容、日期合法性与口令校验。
- `node tests/browser/verify-capsule.cjs`：从主编辑器进入、口令确认、封存后存储与下载 JSON 不含测试明文或口令、刷新后须输入口令、提前开启确认、错误口令、正确读取/隐藏、篡改文件导入拒绝且原密文不变、取消导入、验证导入、取消新建保留旧胶囊、390px 窄屏、断网解密、全新浏览器上下文导入相同密文并正确读取。人工检查实际桌面截图。
- `npm --prefix tests/browser test`：完整主编辑器回归通过（20 次单张 PNG、12 张 ZIP、12 页 PDF、6 页 300 DPI 拼版及作品库）。
- `node tests/browser/verify-offline.cjs`、`node tests/browser/verify-time.cjs`、`node tests/browser/verify-wallpaper.cjs`、`node tests/browser/verify-memory.cjs`、`node tests/browser/verify-habits.cjs`：通过，22 项静态壳与等待更新行为。

## 边界与隐私

AES-GCM-256 + PBKDF2 SHA-256（310000 次），随机盐/IV；日期、版本等非秘密元数据作为 AAD 认证，不加密。口令不在应用持久化记录；明文草稿不自动保存。忘记口令无法恢复，弱口令仍可能被离线猜测。每浏览器只保存一个胶囊；替换需确认，验证导入或封存成功后才替换。可导出密文 JSON，不导出明文 PNG。密文备份依然应保存在可信位置。

日期仅为仪式性约定，主动确认可提前解封，不是不可绕过时间锁。浏览器扩展、恶意同源脚本、设备受损、截图与弱口令不在保护范围；JavaScript 不保证内存安全擦除。未经过独立安全审计；非高敏感秘密或密码管理器。Safari/Firefox、真机与受保护线上交互未验收。保留生产 main。
