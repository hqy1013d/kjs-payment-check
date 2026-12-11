线下支付核对（GitHub Pages静态发布文件）

此目录只包含核对工具、价目表和浏览器本机OCR组件，不包含知识库、客户截图、桌面安装包、密码或账号凭据。
index.html位于仓库根目录。启用GitHub Pages时，选择部署来源codex/github-pages分支、根目录 /。
全部资源均采用相对路径，适用于 https://hqy1013d.github.io/<仓库名>/ 的项目站点。
公开发布后，访客无需登录GitHub或ChatGPT。代码及内置价目表也公开。
首次截图识别需下载模型；点击准备离线使用后可以在该设备上断网使用。
截图在浏览器本机处理，不上传到GitHub。
GitHub Pages须遵守平台用途和配额规定，同事所在网络的访问情况需实测。

维护：修改 offline-ocr.js、browser-ocr.js、parser.js、paste.js 或 install.js 后，运行 python3 tools/build-web-app.py，再发布 index.html。
页面启动脚本内嵌以减少网络请求；OCR库仅首次粘贴截图时加载。
