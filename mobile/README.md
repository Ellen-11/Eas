# ESE 独立版安卓发布

`android-standalone` 存放安卓源码。`android-download` 是手机实际读取的发布渠道。网页主分支更新后，先将对应功能合并到安卓源码并验证。不要直接覆盖发布渠道或单独改版本号。

## 签名环境一键发布

使用签过 1.2.7 的受信环境。需要 Node 24、JDK 21、Python 3.10+、OpenSSL、Git、Android SDK Platform 36 和 build-tools 35.0.0。设置 ANDROID_HOME，Git 需要能推送 Ellen-11/Eas。核对已审查的 android-standalone 提交，保持工作区干净。通过安全配置提供 ESE_STORE（原密钥库绝对路径）、ESE_ALIAS、ESE_PASS，私钥口令不同时另设 ESE_KEY_PASS。不要将这些值发到聊天、打印到日志或提交到仓库。请在受信的加密存储中保留独立备份。

在源码根目录执行以下命令之一。

- `python3 mobile/publish.py check` 从 GitHub 拉取当前渠道，验证签名和摘要，不需要私钥。
- `python3 mobile/publish.py rehearse` 编译并签名，在临时目录完整验证，不推送。
- `python3 mobile/publish.py publish` 完整编译、签名并正常推送，再核对远端提交。仅接受与远端 android-standalone 分支头一致的源码。

独立版包名为 app.ese.chat.standalone。正式证书 SHA-256 为 `4b94027b42a31d7c56eee79b783c10b241fff6055f4c8f0a4f1daaf5f112ded8`。原签名不可用时停止，保留已安装应用和数据。正式 APK 不含私钥。

## GitHub Actions

工作流 ESE Android release 通过 main 手动触发。先在仓库设置中为 android-release 环境限制 main 分支和可信发布人，按需启用审批。通过受信环境为该环境设置 ESE_STORE_BASE64（原密钥库的 Base64）、ESE_ALIAS、ESE_PASS 和可选 ESE_KEY_PASS。Base64 只是编码，必须按私钥保护。只让受信维护者修改发布脚本及工作流。

输入已审查的 android-standalone 分支头完整提交 SHA。默认 rehearse 只验证。选择 publish 才会发布。编译任务无签名权限，签名任务单独执行。临时构建产物不能用来安装。若 GitHub 尚未启用工作流，可直接使用上面的签名环境命令。

## 版本与验证

每次完整更新同时增加 mobile/AndroidManifest.xml 中的 versionCode 和 mobile/release.json 中的 revision，保持 versionName 和 name 一致。发布脚本同时写入 APK、web 页面、签名清单和下载说明，保留原版 1.1.1 顶层字段与历史文件。独立版从签名 payload 读取版本。下载渠道有并发更新时需重新核对，禁止强推。

本机测试可以使用以下命令。测试密钥临时生成，仅用于离线测试。升级测试依赖 Python cryptography、Playwright 和 Chromium。

```sh
npm ci
npm run build
python3 mobile/build.py unsigned
python3 tests/cottage_apk.py
python3 mobile/build.py test
git clone --depth 1 --branch android-download https://github.com/Ellen-11/Eas.git dist/previous
ESE_PREVIOUS_APK="$PWD/dist/previous/ESE.apk" python3 tests/mobile_update.py
python3 tests/release_channel.py dist/previous
```

发布后核对手机使用的 [实际更新清单](https://raw.githubusercontent.com/Ellen-11/Eas/refs/heads/android-download/update.json)。在保留旧版的测试设备上检查更新，确认覆盖安装后能读取原有聊天、角色、设置和记忆。请勿清除数据或卸载旧版。
