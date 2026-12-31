# ESE 安卓更新

适用于 GitHub 的 ESE v1.1.1（`app.ese.chat`，版本号 3）。保留原应用标识、WebView 地址 `https://appassets.androidplatform.net/ESE.html` 和 IndexedDB 的 `keyval-store/keyval/tide-duet`。不要卸载旧版，也不要清除应用数据。

## 首次发布

使用给 v1.1.1 签名的 RSA 私钥。证书 SHA-256 为 `4706f96447ed19da698de49107352029637d7e2ccb7f7ccc6454c072e6702bb7`。签名不符会停止构建。APK 里的公开证书无法代替私钥。请在有签名权限的本机或 CI 中使用密钥库，勿把密钥库和密码提交到仓库或发到聊天里。

构建环境需要 Node 22.12+、Python 3、JDK 21、Android SDK 和 ANDROID_HOME。默认使用 platforms/android-36 和 build-tools/35.0.0。由安全环境设置 ESE_STORE（密钥库路径）、ESE_ALIAS、ESE_PASS，私钥密码不同时另设 ESE_KEY_PASS。

```sh
npm ci
npm run build
python mobile/build.py apk
```

在专用测试机验证升级，确认旧聊天、记忆、人设、美化、模型设置正常后，把 dist/channel 的内容合并到 Ellen-11/Eas 的 android-download 分支根目录。将 ESE.apk、web/5.html 和 update.json 放进同一个提交。若也使用 GitHub Releases 更新源，同步发布相同的 ESE.apk 和 update.json。构建命令本身不会上传文件。

## 后续版本

- 纯网页改动时，递增 mobile/release.json 里的 revision，更新 name 和 notes。ESE_CHANNEL 指向当前 android-download 分支的本地检出目录。执行 `npm run build` 和 `python mobile/build.py web`。保留原 APK，只发布新增 web 文件和更新清单。清单按原生版本选择安装包或网页。
- 改动 Java、权限或原生桥接协议时，同时递增 AndroidManifest.xml 中的 versionCode 并修改 versionName，递增 revision。运行首次发布的打包流程。所有历史原生版本和网页版本共用单调递增的 revision。
- 网页更新需保持存档向后兼容。下载在私有目录完成，校验通过后下次冷启动试运行。30 秒内未收到界面就绪通知，或试运行中退出，下次加载恢复上一个可用页面。失败版本需要提高 revision 才能重新分发。回退页面不会回滚用户数据库。
- 原生安装交给系统确认。下载失败、校验不通过、拒绝授权或取消安装均不卸载现有应用。系统已成功覆盖安装后的原生故障，需要发布更高版本修复。
- 模型密钥和自定义请求头由 Android Keystore 加密保存在应用私有目录。v1.1.1 只在内存中留存的密钥需要重填并保存一次。网页单文件仍然只在当前会话保留密钥。

## 本地验证

```sh
npm run build
python mobile/build.py test
ESE_PREVIOUS_APK=/path/to/v1.1.1/ESE.apk python tests/mobile_update.py
```

测试使用临时签名、Chromium、Playwright 和 Python cryptography。不要发布 dist/test-channel，也不要用它覆盖已安装的 ESE。测试检查更新清单签名和篡改、文件摘要、旧版聊天读取、启动与手动检查消息、安装按钮。系统安装弹窗、密钥库和冷启动回退仍需在安卓设备上验证。
