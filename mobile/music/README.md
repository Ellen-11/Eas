# ESE 安卓在线音乐

ESE 的「一起听歌」通过一个仅在安卓安装包内加载的音乐服务访问网易云音乐和 QQ 音乐。歌曲播放使用 ESE 原有的 Audio 对象。应用无需用户配置代理、API 地址或单独的音乐服务器。网页版和旧版安卓没有此服务，继续提供本机导入和播放。

## 代码来源和许可

音乐服务采用 [CoCo Music 590fd443](https://github.com/markcxx/cocomusic/tree/590fd443781c1a2b724329a517c40b94cb645819/src/server/music) 的部分 TypeScript 源码。原作者 markcxx 和 CoCo Music 贡献者，许可为 [GPL-3.0-only](coco/LICENSE)。2026-12-31 的 ESE 移植保留了两个平台的账号、推荐、歌单、搜索、播放地址、歌词和喜欢操作，裁剪了未接入的功能，改用浏览器兼容库、Android 网络层及独立加密存储。音乐服务的适配代码沿用 GPL-3.0-only。APK 的 assets/music-notices.txt 包含许可证和音乐服务所用依赖的声明。

音乐服务为第三方实现。歌曲、歌词、封面与平台商标归相应权利人所有。若对外分发包含这些代码的 APK，请同时审查组合应用的许可兼容性、对应源码提供义务、平台条款和内容授权。

## 数据流

- 安卓宿主首次收到音乐命令时加载 assets/music.html。该页面在独立 WebView 内运行，第二条 MessageChannel 只给这个本地页面。聊天界面不能使用它发送网络请求或读取登录凭据。
- MusicService 限制请求的 HTTPS 域名、方法和请求头。QQ 登录中的跳转逐次校验。登录凭据由 Android Keystore 保护，存放在独立的 ese.music.v1 私有配置中。两家平台分别登录和退出。
- src/musicProtocol.ts 列出界面支持的命令。界面只接收供展示、播放与操作的结果。流地址按需请求，不写入聊天存档。独立模式默认只分享当前歌名。开启 [AI 陪听](../../README.md#ai-陪听设置) 后，按开关分享歌词、进度和歌曲记忆。
- 从结果页点歌会直接播放，点加号只排队。播放全部使用已经载入的曲目。在线队列仅当前会话有效。退出某平台清除该平台的会话和排队曲目。用户自行导入的封面与歌词继续存储于本机。
- 音乐平台可能更改第三方接口、要求重新授权、限制地区或仅允许试听。试听片段按平台时间偏移对齐歌词。

## 构建和验证

根目录执行 npm ci、npm run build。构建安卓包还需 JDK 21、Python 3、Android SDK 36 和 Build Tools 35.0.0。按 [安卓说明](../README.md) 设置 ANDROID_HOME。安卓构建会自动运行 npm run build:music。此版本包含新的原生桥，需要安装新版 APK。

在项目根目录执行以下命令生成独立包名的临时签名预览版。它与正式版的应用数据隔离，禁用正式更新。每次运行都会生成新签名，请勿用它覆盖正式安装。重新构建前先执行 npm run build。

```sh
ESE_MUSIC_PREVIEW=1 python3 mobile/build.py test
node tests/companion.mjs
python3 tests/companion.py
python3 tests/online_music.py
python3 tests/mobile_update.py
python3 tests/listen_ui.py
python3 tests/music_library.py
```

在线回归测试读取 dist/test-channel/ESE.apk 中的两份页面，使用模拟的安卓消息端口、账号和平台响应，以及项目内置音频。测试不访问真实账号。真机验收需分别检查扫码确认、重启后恢复账号、可播放歌曲、受限歌曲、歌词、切至聊天、通话打断与退出账号。
