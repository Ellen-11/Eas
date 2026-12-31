# ESE 安卓下载

[下载 ESE 独立版 1.2.4](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/ESE.apk?v=8)

已安装独立版 1.2.1 至 1.2.3 的用户可在应用设置中检查更新，按安卓系统提示确认安装。无需卸载旧版。

设置新增全局请求日志，可筛选、复制和清空模型、联网搜索、MCP 和应用更新的记录。访问令牌、API 密钥和自定义请求头可点眼睛显示或隐藏。

## 原版

[下载 ESE 原版 1.1.1](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/legacy/ESE-1.1.1.apk)

原版和独立版使用不同的包名和签名，可以同时安装。两边的数据独立保存。请保留原版以便访问原来的聊天记录。

## 更新清单

独立版验证 update.json 中的签名并读取 payload。顶层的 versionCode、versionName、size 和 sha256 保留给原版 1.1.1，避免将独立版作为原版更新推送。
