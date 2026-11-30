# Takumi 的个人网站

个人分享网站，域名 [xxxtakumi.com](https://xxxtakumi.com)：持续学习 AI，分享实用工具、收藏与 GitHub 星标。全中文，电脑和手机同一套页面。

## 页面

- 首页：个人介绍、文字 logo、拓海和 AE86 动图（已去掉原画中的品牌字标）。
- 关于 / 博客 / 笔记：同一页内的卡片列表，点卡片展开长文，不跳转新页；置顶的文章排在前面并带置顶标识。
- 分享：竖排 4 个入口（收藏、工具、开源、GitHub 收藏），点进去才看内容。
- GitHub 收藏：公开星标自动分类、带中文翻译，点仓库跳 GitHub；新类型自动新建分类。
- 网站数据：流量图表（浏览量 / 总请求 / 流量 / 安全拦截，7 / 30 / 180 天切换）与发布统计。

## 外观

macOS 风格窗口（红黄绿三点标题栏）+ 终端代码背景：经典代码片段逐字打出、模糊装饰，只在窗口内显示。全站等宽字体，导航英文。PC 端与手机端同一页、同一控件。

## 内容与后台

- 内容存在 `public/site.json`（含导航、介绍、文章、星标页配置）；`public/stars.json` 是星标数据的快照。
- 后台 `/admin` 是表单后台（密码登录）：发博客 / 发笔记（写新篇、改、删、上下移、置顶，日期默认当天，发布时间保存时自动记）、网站设置、网站数据。保存写回本仓库，自动部署。
- 文章正文支持：插链接、插图片（正文只留 `![图片](img:N)` 短引用，图片本体存在该篇数据里）、插代码（显示为可复制的代码卡片）。长文自动折叠，点展开。

## 自动刷新

Worker 定时任务每 5 小时（`17 */5 * * *`）刷新两样东西：GitHub 星标快照、Cloudflare 流量快照（存 KV）。后台「网站数据」页也可以手动立即同步星标和流量。

## 图片与快照

- 图片分离：文章图片不直接塞进 `site.json`，线上默认只发剥离版（图片换成 `imgHash`），图片按需走 `/img/<文章 id>/<图号>` 取；头像是用户本人照片，保留内联、首屏直接出。后台读写用 `/site.json?full=1` 完整版。
- 快照首屏：推送前先跑 `node scripts/bake-snapshot.js` 再跑 `node scripts/bake-body.js`，把数据快照和渲染好的页面壳烘进静态 HTML；`shell-ver.json` 戳记不一致时页面自动刷新一次。改动 GIF 图片时，`index.html` 里的地址要换 `?v=` 版本号，否则访客会拿到旧缓存。

## 结构

- `worker.js` / `wrangler.toml`：Cloudflare Worker（静态资源在 `public/`，`run_worker_first` 让 `/site.json` 先走 Worker 做剥离；KV 绑定 `ANALYTICS_KV` 存流量快照；定时触发器刷新星标与流量）。
- `public/`：页面与数据（`index.html`、`section.html`、`shares.html`、`stars.html`、`site.json`、`stars.json`、`site.js`、`site.css`、`macos.js`、`search.js`、`takumi-ae86-blink.b64`）。
- `public/admin.html`（与 `admin-form.html` 保持一致）、`admin.js`、`admin.css`：表单后台。
- `scripts/`：`bake-snapshot.js`、`bake-body.js`（快照烘焙）、`strip-images.js`（图片剥离）、`refresh_stars.py`（星标分类规则）。
- `public/ppt-render.js` 等为历史遗留代码，已停用。

## 部署

推到 `main` 分支，Cloudflare Workers 自动构建部署，绑定域名 xxxtakumi.com。推送后约 2 分钟新文件才生效，核对线上效果前先等一等、刷新一次。

## 安全

后台密码、GitHub 令牌、Cloudflare 令牌只存在 Cloudflare Secrets 里，绝不进仓库。公开仓库里只有密钥名字、没有值。
