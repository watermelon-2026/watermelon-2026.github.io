# lyc space

[打开个人主页](https://watermelon-2026.github.io/)。GitHub Pages 从 `main` 的根目录发布。手机和电脑共用一个网址和一套内容。

## 代码结构

| 文件或目录 | 用途 |
| --- | --- |
| `index.html`、`styles.css`、`app.js` | 共用页面、基础样式和轮播状态 |
| `assets/mobile/home-carousel.css` | 手机首页轮播控件的样式 |
| `assets/mobile/player.css`、`assets/mobile/player-controls.js` | 手机全屏播放器专用样式和控件显隐 |
| `viewer-danmaku.js` | 弹幕发送、取回和按视频时间显示 |
| `assets/carousel/`、`assets/logo/` | 轮播素材和标识 |
| `site-version.json` | 已发布的网站版本 |

## 维护和发布

- 不维护长期分离的手机、电脑分支。独立功能可从 `main` 建短期分支，测试后合并。内容、素材和公共逻辑只维护一份；手机轮播和全屏播放器的改动优先放进 `assets/mobile/`。
- 同步更新 `index.html` 中的 `personal-site-version` 与 `site-version.json`，将改动资源的 `?v=` 参数一起更新。发布后用原网址检查新版本。
- 新视频放到 `assets/carousel/`，并在 `index.html` 加入轮播项；同时配置独立的 `img.hero-poster` 和视频 `poster`（使用同一张轻量封面）。首页在等待视频起播时按约 3.5 秒轮换封面，已开始播放的那条播放完再切换。全屏里的选片按钮自动增减和编号，图片不计入。新视频如果也要显示弹幕，将它的稳定文件名加入 Worker 的允许名单。
- 首条视频的原片保留在 `assets/carousel/banner1.mp4`，首页引用 `assets/carousel/faststart/banner1.mp4`。快启副本只移动 MP4 播放索引，不重编码；同名文件可继续读取该视频的既有弹幕。
- 每次修改播放器，检查手机竖屏和横屏：进入全屏控件默认隐藏，轻点画面后出现；切换视频、声音、进度和弹幕正常。检查电脑轮播未受影响。

## 弹幕

GitHub Pages 只发布前端。公开匿名弹幕由 Cloudflare Worker 接收，D1 按视频文件名与播放秒数保存。前端只引用公开接口；Cloudflare 密钥和管理凭证不得写到仓库。
