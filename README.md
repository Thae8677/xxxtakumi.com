# xxxtakumi.com

Takumi 的个人分享网站：持续学习 AI，分享实用工具、收藏与 GitHub 星标。黑底，全中文，电脑和手机同一套页面。

- 首页：个人介绍；关于 / 博客 / 笔记：单独成页；分享：竖排 4 个入口（收藏、工具、开源、GitHub 收藏），点进去才看内容。
- GitHub 收藏：公开星标自动分类、带中文翻译，点仓库跳 GitHub；每 5 小时由 Worker 定时刷新一次，新类型自动新建分类，取消星标的自动去掉。
- 内容存在 `public/site.json`；后台 `/admin` 是 PPT 式可视化编辑器：每页一张幻灯片，可拖放、旋转、调大小，电脑和手机版面分开存，页头页脚走母版；保存写回仓库，自动部署。

## 结构

- `worker.js` / `wrangler.toml`：Cloudflare Worker，静态资源在 `public/`，定时刷新星标。
- `public/`：页面与数据（`index.html`、`section.html`、`shares.html`、`stars.html`、`site.json`、`stars.json`、`site.js`、`site.css`、`ppt-render.js`）。
- `public/admin.html`：PPT 式编辑器后台（密码登录）。
- `scripts/refresh_stars.py`：星标分类规则。

## 部署

推到 main 分支，Cloudflare Workers 自动构建部署，绑定域名 xxxtakumi.com。
