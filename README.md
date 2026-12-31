# ESE 安卓下载

[下载 ESE 独立版 1.2.7](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/ESE.apk?v=12)

独立版用户可在「设置 → 应用更新」中检查更新，按安卓系统提示确认安装。请保留旧版，直接覆盖安装。

一起听歌新增网易云音乐和 QQ 音乐。打开播放列表，点在线音乐即可扫码登录、搜索歌曲、查看歌单和播放推荐。保留本地音乐和心动连线。

[本版源码](https://github.com/Ellen-11/Eas/tree/b08bcd3a9b01dffd15cd2f78ab11a8498da3c5df) · [音乐服务与开源许可](https://github.com/Ellen-11/Eas/blob/b08bcd3a9b01dffd15cd2f78ab11a8498da3c5df/mobile/music/README.md)

独立版使用 app.ese.chat.standalone 包名和单独的签名。构建时将安卓清单和 Java 源码中的 app.ese.chat 替换为该包名，将应用名称设为 ESE 独立版，并在签名校验处使用对应证书的 SHA-256 指纹。

## 原版

[下载 ESE 原版 1.1.1](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/legacy/ESE-1.1.1.apk)

原版和独立版使用不同的包名和签名，可以同时安装。两边的数据独立保存。请保留原版以便访问原来的聊天记录。

## 更新清单

独立版验证 update.json 中的签名并读取 payload。顶层的 versionCode、versionName、size 和 sha256 保留给原版 1.1.1，避免将独立版作为原版更新推送。
