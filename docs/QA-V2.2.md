# V2.2 本地验收记录

日期：2026-12-27。基线：PR #2，V2.1 远端提交 1507e54。

## 环境
- Chromium 158.0.8127.0 headless，Playwright 1.58.2、sharp 0.34.5，桌面 1365×900 与窄屏 390×844。
- `node --test tests/studio.test.cjs`；`npm --prefix tests/browser ci`，可用 CALENDAR_CHROMIUM_PATH 指定浏览器，CALENDAR_QA_ARTIFACT_DIR 保存合成文件。
- 合成照片，无用户图片，外部字体和 Analytics 隔离。

## 实测通过
- 24/24 单元测试：新增拼版页数、原尺寸、混合尺寸非重叠、拒绝过大、PDF xref 和可选裁切线。
- 20/20 单张 PNG 导出、12/12 全年 ZIP PNG、12/12 普通 PDF 页及 12 张总览、作品库/迁移/复制/取消/窄屏交互。
- 300 DPI 实际拼版 PDF：12 张 4×6 英寸竖版月历共 6 页 A4 横向，每页两张。独立 PyMuPDF 检查全部页面尺寸 297×210 mm、每张图片 288×432 pt（4×6 英寸）及 1200×1800 像素、无重叠、每页 16 段矢量裁切线，并渲染全部页面。
- 独立 zipfile/Pillow 验证 12 张 600×900 PNG 的 CRC 与 150 DPI；普通 PDF 12 页 4×6 英寸独立解析渲染。
- 浏览器回归验证拼版完成后原月历状态不变。背景 RGB 最大通道误差 2/255。

## 边界
- 固定 8 mm 边距及间隙，原尺寸逐行排版，不旋转缩放。A3 和混合尺寸几何在单元测试验证，未做实际纸张打印或四种方向全部 PDF 下载回归。
- 卡片本身仍为 JPEG 栅格，裁切线为矢量；未提供出血、CMYK、PDF/X 或打印机驱动校验。
- 300 DPI 测试为 4×6 英寸，12 张 A4 300 DPI 峰值内存、180 MiB 阈值和配额故障压力场景仍待验证。
- Vercel 构建另查 PR；受登录保护的 Preview 和 Safari/Firefox 真机未验收。生产 main 未动。
