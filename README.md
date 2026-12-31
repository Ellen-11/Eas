# ESE 安卓下载

[下载 ESE 独立版 1.2.5](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/ESE.apk?v=9)

已安装独立版 1.2.1 至 1.2.4 的用户可在应用设置中检查更新，按安卓系统提示确认安装。无需卸载旧版。

MCP 改用安卓原生 HTTPS 直连，解决网页跨域限制导致的初始化和会话读取失败。请求日志可区分域名解析、证书、连接超时、重定向和鉴权错误。

## 原版

[下载 ESE 原版 1.1.1](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/legacy/ESE-1.1.1.apk)

原版和独立版使用不同的包名和签名，可以同时安装。两边的数据独立保存。请保留原版以便访问原来的聊天记录。

## 更新清单

独立版验证 update.json 中的签名并读取 payload。顶层的 versionCode、versionName、size 和 sha256 保留给原版 1.1.1，避免将独立版作为原版更新推送。
