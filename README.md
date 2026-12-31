# 万梗大乱斗 · Meme Fighter

20 名 AI 娘，64 个招式。支持人机对战、同机双人和四人 AI 乱斗，可用键盘或触屏操作。

![鲸鱼娘与 Claude 娘的近身对战](docs/combat.png)

[玩法](PRODUCT.md) · [任务状态](TODO.md) · [验收报告](VERIFY.md) · [角色来源](art.json) · [动作图集对照](art/map.json)

角色美术取自 [lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets)，出处及改编记录见 [credits](assets/credits.txt)。

单挑、双人、乱斗共用独立 JS 战斗逻辑，参考本地 Hero Fighter X 普通对战规则。B 站 Toy 采用 Phaser 3，抖音小站使用官方 SDK 和 Canvas 2D。

## 本地试玩与构建

安装 Node.js 22 后，在项目根目录执行以下命令即可本地试玩。此方式无需安装抖音小站 CLI。

```powershell
npm ci
node scripts/build.mjs --local
npm start
```

打开[本机试玩](http://127.0.0.1:4173/toy/meme-fighter/)。Q / E 翻页，数字 1–5 选当前页角色。点名牌或按 F 切换要选的一方，Enter 人机，Z 双人，I 出招表，P 暂停。WASD 移动，J/K/L 攻跳防，按住 U 连滚。O、H、R、T 按角色招式表放招。2P 用方向键、Z/X/C 攻跳防，按住 V 连滚，B、N、M、逗号对应招式。按 F2 显示判定框，F3 暂停，F4 单步。青框是受击范围，红框是攻击范围，地面色带表示纵深。

- 点选人页右上角或按 C 循环切换简单、普通、困难、极难。左上角喇叭控制总静音，音符单独控制配乐。单人可用 M 切换战斗曲《月夜疾斗》。
- 初始开放五人。人机出招并完成一局，胜利按难度分别得 2 / 3 / 4 / 6 分，平负得 1 分。累计 2 分解锁智谱娘，37 分起解锁 SS 级，60 分集齐。可以直接选择锁定角色作为电脑对手。
- 普攻连按派生连段，贴近踉跄的对手可抓住。方向加攻击投掷。双击方向跑动，跑动中可以攻击、防御或冲跳，空中再按跳可前冲或反向后撤，击飞后按跳受身，倒地按上或下加防侧滚。
- 按住「闪」连续翻滚，上下换线，左右决定下一滚的方向。跑动时也可按住方向和防御连滚。倒地双推方向可脱身。翻滚末段能被打中，体力不足时破绽更长。
- 技能按钮标出 MP 消耗。开局满蓝，蓝量和出招状态允许即可施放，不用等技能冷却。完整规则见 PRODUCT.md。

- 安装抖音小站 CLI 后执行 `npm run build`，输出 `dist/bilibili/`、`dist/bilibili.zip`、`dist/douyin/`、`dist/douyin.zip`。Toy 的入口必须在 ZIP 根目录。抖音交付用 CLI 生成的 ZIP，不能直接压缩 H5 工作目录。
- 如需抖音外竖里横版，执行 `node scripts/build.mjs --landscape`，输出到 `dist/landscape/`。此选项只改容器方向声明。构建会重建对应的生成目录，勿在其中编辑。
- 抖音工具按[官方指南](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md)准备。可用环境变量 DY_CLI 指定路径。只开发网页时可执行 `node scripts/build.mjs --local`，跳过抖音校验与 ZIP 生成。
- 开启抖音官方预览，用 `douyin-interact-bridge-cli preview dist/douyin.zip --scene feed --no-open`。只在当前进程存活时有效。
- 所有构建和测试命令都不上传、投稿或提交审核。

## 测试

以下命令在 Windows PowerShell 中执行。完整验收需要先构建两个平台的正式包。测试记录和视频在本地生成。

```powershell
npm.cmd test
node tests/balance.mjs
node tests/ladder.mjs rank 14
node tests/ladder.mjs cpu 19
node tests/archive.mjs
node tests/record.mjs
npm.cmd run e2e
node scripts/build.mjs --test
node tests/unlocks.mjs
node tests/gallery.mjs
node tests/contact.mjs
node tests/roll-camera.mjs --record
node tests/art.mjs
./scripts/verify.ps1
./scripts/verify.ps1 -Name cold -Cold
./scripts/verify.ps1 -Zip dist/landscape/douyin.zip -Name wide -Actions tests/actions-wide.json
./scripts/verify.ps1 -Zip dist/landscape/douyin.zip -Name horizontal -Cold
```

录制脚本需要 ffmpeg，生成 reports/arena-x.mp4。浏览器测试默认使用已安装的 Edge。通过 BROWSER_CHANNEL 指定其他 Playwright Chromium 渠道。测试构建会暴露调试接口，交付包编译时已移除。抖音官方截图和报告保存在 reports 下。Toy ZIP 用 [官方 doctor](https://github.com/bilibili/toy/blob/main/skills/toy/scripts/toy_doctor.py) 执行 `python toy_doctor.py dist/bilibili.zip --require-root-index --slug meme-fighter --json`。

## 代码和资源

- src/x-world.js 管理状态、攻击判定、失衡、碰撞、AI 及命中停顿。src/duel.js 转换输入、投影坐标并处理恢复和结算事件。src/arts.js 是角色招式表。旧闯关没有入口。
- src/rig.js 负责动作和头像，src/stage.js 直接绘制擂台。没有外部场景贴图。字体为 Noto Sans SC 子集，scripts/sfx.mjs 离线合成短音效。战斗曲由 Sound 生成，MP3 随包提供。
- 普通构建直接使用 assets、battle 和 sounds，无需联网取素材。重建头像时执行 node scripts/fetch-sheets.mjs 和 node scripts/sheets.mjs --all，按仓库固定版本核对 46 张源图。战斗图集通过 node scripts/atlas.mjs 从 [ImageGen 原始输出及提示词](art/keys) 提取，每个编号 20 张完整动作，按脚底锚点绘制。原始输出与参考图不进入 ZIP。为避免常驻全部角色，src/loadout.js 只保留当前选角页和已选人物，开战后保留参战人物及头像。

## 许可证

本项目原创代码采用 [GNU Affero General Public License v3.0](LICENSE)（`AGPL-3.0-only`）。

- 角色设定补全和相应美术改编按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 共享。原始立绘和角色形象的权利归各自权利人，部分原作授权尚待核实。使用前请查阅[素材署名](assets/credits.txt)和[上游授权记录](https://github.com/lmy414/ai-chan-sheets/blob/bb4b344e8f31cf577d90bde6b9612259561fd638/版权与授权.md)。
- Noto Sans SC 字体子集采用 [SIL Open Font License 1.1](assets/OFL-NotoSansSC.txt)。抖音 SDK、平台模板和第三方依赖各自沿用原许可条款。
