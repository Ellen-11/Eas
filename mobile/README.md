# ESE 小屋 1.2.8.1 并装测试版

[下载 APK](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/cottage-download/ESE-Cottage-1.2.8.1.apk) · [下载 ZIP](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/cottage-download/ESE-Cottage-1.2.8.1.zip)

适用于 Android 8.0 及以上。包名为 app.ese.chat.cottage，和独立版分开保存数据。请保留已安装的独立版。此测试版只支持手动安装。

## 构建

本标签对应小屋测试版。使用 Node 24、JDK 21、Python 3、Android SDK Platform 36 和 build-tools 35.0.0。配置 ANDROID_HOME。使用自己的测试密钥，通过本地环境提供 ESE_STORE、ESE_ALIAS 和 ESE_PASS，私钥口令不同时另设 ESE_KEY_PASS。不要使用独立版发布密钥。

```sh
npm ci
npm run build
python3 mobile/build_cottage.py
```

输出为 dist/cottage/ESE.apk。音乐组件源码和许可见 [music](music/README.md)。
