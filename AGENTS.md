# 给安装或维护一瞬的 AI

目标环境是 Windows 用户桌面和 Microsoft Edge 的常用配置。优先读 [README](README.md)，需要细节再看 [先读我](先读我.md)。不要上传本机生成的文件、聊天内容或真实屏幕截图。

## 安装顺序

1. 在长期保留的本地目录解压或克隆。核对 `Edge/manifest.json` 和 `Codex/id.txt`。已有安装时先核对扩展路径、版本、当前用户的 Native Messaging 注册路径和启动快捷方式。更新原目录，避免重复加载。保留 `Codex/launch.cmd`、`Codex/host.json` 和已有偏好。更新前保存未发送的图片和文字，刷新小窗会丢图片，重载扩展会清除会话草稿。
2. 在用户实际使用的 Edge 配置中打开 `edge://extensions/`，开启开发人员模式，加载项目的 `Edge` 目录。也可运行 `Start.cmd` 打开文件夹和管理页。浏览器确认由用户在授权界面完成。无需调试端口、登录令牌或额外服务器。
3. 只看网页任务时可止于此。需要全局快捷键、置顶或 Codex 时，检查 `node --version`（18+）和 `Codex/BuildPin.cmd` 指向的 .NET Framework C# 编译器。用 `node Codex/register.cjs check` 预览，不写配置。用户同意连接器后运行 `Codex\Connect.cmd`。非交互部署可依次运行下面的命令，某一步失败就先解决该步。已有相同版本且可用的助手无需重新编译。

```powershell
.\Codex\BuildPin.cmd
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
node .\Codex\register.cjs add
if ($LASTEXITCODE -ne 0) { throw 'Registration failed' }
```

4. Alt + K 打开面板，点图钉允许本机通信。全局键只在挂件置顶期间注册。打开底部小键盘，检查 F8 和 Alt + 数字的实际注册状态。组合冲突时可切换 Ctrl + Alt 模式。Edge 的 Alt + K、Alt + J 在 `edge://extensions/shortcuts` 配置。用户已有组合时不要强改。
5. 本机 Codex 记录需要单独启用。普通窗口「设置」里打开「连接本机 Codex」。仅访问近期会话日志和标题索引，主会话可跳转，子智能体和 Guardian review 会被过滤。无需授权读取整个浏览器历史。

## 可选项和验收

- **登录启动** 默认关闭。先用 `edge://version` 中配置文件路径的最后一段确认配置目录名，只记录目录名。下方示例使用 Default。先运行 Status，再按用户的选择执行 Enable 或 Disable。Status 的 LocalSettingsSeen 只表示发现本地扩展数据，启用状态还要在 Edge 扩展管理页确认。若系统不允许运行脚本，请按 [手动设置](先读我.md#随-windows-登录打开) 放置快捷方式，无需更改执行策略。
- **临时隐藏** 右键点侧边小猫，也可在小键盘面板点「隐藏一次」。自动隐藏默认关闭，可在同一处开启。只在唤回键确实可用时最小化，不关闭挂件。
- **12 小时休眠** 新配置默认关闭。只有用户选择时才开启小叶子。升级会保留已保存的开关，以及旧版已执行检查的默认状态。不要为演示休眠而操作真实标签。
- **验收** 先用离线试玩页检查布局。真实环境用 F8 收起和唤回，确认草稿保留。按用户需要核对常看顺序和小键盘 Num Lock。测试自启动可直接双击 `shell:startup` 里的一瞬快捷方式，重复启动只应有一个挂件。无需重启、重置配置或发送测试消息。

```powershell
.\tools\Startup.ps1 -Action Status -Profile 'Default'
# 仅在用户选择登录启动时执行
.\tools\Startup.ps1 -Action Enable -Profile 'Default'
# 取消时使用同一配置名称和 -Action Disable
```

## 排障与移除

- 找不到小猫时先查任务栏或按 Alt + K。置顶失败时核对当前加载的扩展 ID、`Codex/id.txt`、生成的 host.json 中唯一的允许来源和注册路径。不要手改 Edge 的 Preferences 文件。
- 快捷方式只负责打开 `Edge/login.html`，启动页面复用已有挂件或新建独立小窗。不依赖网页先打开。更新路径前取消登录启动，关闭本机 Codex 选项，保存草稿，关闭挂件，从原目录执行 `Codex\Disconnect.cmd`。再移除扩展或迁移并重新注册。

## 修改代码后

- `Edge/widget.js` 管理窗口，`keys.js` 管理键位，`board.js` 管理编号，`trail.js` 管理前进后退。发送和休眠都要在操作前复查当前目标，保留现有的输入保护。
- `Codex/native.cjs` 是本机连接器，`Pin.cs` 与 `Hotkeys.cs` 是窗口助手。不要把扩展消息扩展成任意命令或任意文件读取接口。
- UI 或试玩数据改动后运行 `node demo/build.cjs`，更新单文件试玩页。`node tools/test.cjs --unit` 只需 Node。全量测试需另装 Playwright 和 Chromium，可用 `npm install --no-save --package-lock=false playwright`、`npx playwright install chromium`，再运行 `node tools/test.cjs`。测试使用模拟页面和合成日志。
- 发布前用 `git status --short` 核对待上传清单。不要提交 host.json、launch.cmd、编译产物、浏览器配置、账号文件、本机路径、备份和真实会话。示例数据统一放在 `demo/mock.js`。
