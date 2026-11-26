# xxxtakumi.com

个人网站试版：首页只放 GitHub 星标分类（白色背景），以后再加其他内容。

- `index.html`：白色背景页面，左上角菜单打开分类抽屉，点分类只显示该类仓库，点仓库跳 GitHub。
- `stars.json`：星标数据（中文介绍、原文、语言、星数、分类），由定时任务更新。
- `.github/workflows/refresh-stars.yml`：每 5 小时拉一次公开星标，已有的保留中文介绍和分类，新类型按关键词归类、未命中的进新分类，取消星标的自动去掉。
- `scripts/refresh_stars.py`：刷新脚本。

部署：Cloudflare Pages 里选 Git 集成、连这个仓库，构建输出用仓库根目录，绑定域名 xxxtakumi.com。
