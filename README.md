# ESE 安卓下载

[下载 ESE 独立版 1.2.6](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/ESE.apk?v=10)

已安装独立版 1.2.1 至 1.2.5 的用户可在应用设置中检查更新，按安卓系统提示确认安装。无需卸载旧版。

聊天现可调用 MCP 工具。请在「＋ → MCP 设置」中手动开启所需服务。标记为只读的工具自动执行，其他工具调用前需确认。「设置 → 系统设置」新增本机时间感知，默认开启。改进模型列表拉取和报错提示。

## 原版

[下载 ESE 原版 1.1.1](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/legacy/ESE-1.1.1.apk)

原版和独立版使用不同的包名和签名，可以同时安装。两边的数据独立保存。请保留原版以便访问原来的聊天记录。

## 更新清单

独立版验证 update.json 中的签名并读取 payload。顶层的 versionCode、versionName、size 和 sha256 保留给原版 1.1.1，避免将独立版作为原版更新推送。
