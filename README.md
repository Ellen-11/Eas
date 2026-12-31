# ESE 安卓下载

[下载 ESE 独立版 1.2.2](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/ESE.apk?v=6)

已安装独立版 1.2.1 的用户可在应用设置中检查更新，按安卓系统提示确认安装。无需卸载旧版。

1.2.2 为每个 MCP 服务增加了独立的鉴权设置，支持 Bearer Token、API Key 和自定义请求头。

## 原版

[下载 ESE 原版 1.1.1](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/legacy/ESE-1.1.1.apk)

原版和独立版使用不同的包名和签名，可以同时安装。两边的数据独立保存。请保留原版以便访问原来的聊天记录。

## 更新清单

独立版验证 update.json 中的签名并读取 payload。顶层的 versionCode、versionName、size 和 sha256 保留给原版 1.1.1，避免将独立版作为原版更新推送。
