# 万梗大乱斗 · Meme Fighter

20 名 AI 娘，65 个招式，4 张地图。支持最多 12 名角色自由组队、四队混战、同机双人和四人 AI 乱斗。B 站版另接入 Toy 房间和公开连胜榜。

![鲸鱼娘与 Claude 娘的近身对战](docs/combat.png)

[玩法](PRODUCT.md) · [任务状态](TODO.md) · [验收报告](VERIFY.md) · [角色来源](art.json) · [动作图集对照](art/map.json)

角色美术取自 [lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets)，出处及改编记录见 [credits](assets/credits.txt)。

[在 B 站 Toy 游玩](https://www.bilibili.com/toy/meme-fighter/index.html)。单挑、双人、乱斗共用独立 JS 战斗逻辑，参考本地 Hero Fighter X 普通对战规则。B 站 Toy 和小红书小工具采用 Phaser 3，抖音小站使用官方 SDK 和 Canvas 2D。

## 本地试玩与构建

安装 Node.js 22 后，在项目根目录执行以下命令即可本地试玩。此方式无需安装抖音小站 CLI。

```powershell
npm ci
node scripts/build.mjs --local
npm start
```

打开[本机试玩](http://127.0.0.1:4173/toy/meme-fighter/)。Q / E 翻页，数字 1–5 选当前页角色。点名牌或按 F 切换要选的一方，Enter 进入人机布阵，Z 开同机双人，P 开关出招表，Esc 暂停或返回。WASD 移动，J/K/L 攻跳防，H 翻滚，Y/U/I 分别为主招、上招和下招，O 必杀。2P 用方向键、Z/X/C 攻跳防，V 翻滚，B/M/逗号放招，N 必杀。选角或暂停时按 Tab 或点「键位」，再点动作并按下新键。占用的键会自动互换，点保存后在本机生效。也可以用方向键和回车编辑，Tab 跳到保存，Esc 取消。按 F2 显示判定框，F3 暂停，F4 单步。绿框是受击范围，红框是攻击范围，地面色带表示纵深。

- 在选角或单机对战中打开「出招表」，按 1 看技能数值，按 2 看连招教学。左右切换，Enter 看慢放，Esc 逐级返回，P 关闭。手机直接点击对应按钮。详见[20 名角色的实战手册](docs/GUIDE.md)。
- 点任意招式行或按 Y、U、I、O 看单招慢放。连招教学会按实战逻辑依次点亮按键并累计伤害。首键从第 1 帧算起，每秒 60 帧，慢放只改变演示速度。数值是固定距离下的实测样本，距离、翻滚和连击保护会影响实战结果。
- 手机横过来后，游戏随可用窗口调整。B 站或浏览器仍保持竖屏时，点暂停左边的「横屏」，把手机顶部朝左。点「竖屏」切回。抖音由宿主控制方向，横屏对战使用 `dist/landscape/douyin.zip`，信息流仍为竖屏。
- 手机战斗会自动切换高清、均衡、流畅三档。24 人及以上从均衡档开局，连续掉帧时降低内部渲染分辨率、远景和天气细节，帧率稳定后逐档恢复。三档共用 60 Hz 战斗逻辑，技能范围、无敌提示、命中停顿、震屏和音效保持一致。暂停和查看出招表时恢复高清。
- 点选人页右上角或按 C 循环切换简单、普通、困难、极难。左上角喇叭控制总静音，音符单独控制配乐。单人可用 M 切换战斗曲《月夜疾斗》。
- 20 名主将统一 1500 生命、600 法力、300 体力、基础速度和普攻伤害。Kimi 和海螺按 I 可留下三拍持续压防，羊驼按 Y 可用橙盾反制近身轻击。详见[招牌打法](docs/COMBAT.md)。
- B 级全员免费。开局可在选角页免费领取 A、S 级各一名，点「免费自选」再确认。名额可以保留，每档每份存档限领一次。其余 A、S、SS 级依次为 6、12、24 分，兑换后随存档保留。人机可提前挑战所有角色。分档恢复到最早的模型偏好表，同家族同级。已兑换角色和已用名额保留。选角不影响 Elo 匹配。见[20 人招牌打法与 65 招配置](docs/COMBAT.md)。
- B 站专属规则在 [access.js](platform/bilibili/access.js) 顶部修改，改完重新构建。冬装鲸、小白龙和工牌鲸可以通过「检测关注」在本次会话免费使用，不占自选、不扣分，刷新后需重新检测。默认 `mode: 'follow'` 只查关注，`'open'` 开放三名 Q 版，`'triple'` 需填写 `bvid`，同时核验关注和该视频的点赞、投币、收藏。抖音及本地浏览器可直接走积分和自选。
- 金色光弧和「无敌」下方的短条随剩余保护时间缩短。起身后可以走位、防守或跳开，出拳、抓人或放技能会立即结束起身保护。翻滚收尾时光弧消失，此时可以被打中。
- 大招蓄力时，地面光纹预示第一击的覆盖范围，箭头表示出招方向，金色内圈表示高伤区。脚下出现红色尖角表示当前在对方大招范围内。及时换线或翻滚可以躲开，多段招式的后续落点可能变化。
- 困难和极难电脑会根据招式选连段，躲开多段光雨、换位夹击，抓住收招空当反打。极难电脑反应更快，仍需消耗正常的法力和体力。
- 普攻连按派生连段，贴近踉跄的对手可抓住。方向加攻击投掷。双击方向跑动，跑动中可以攻击、防御或冲跳，空中再按跳可前冲或反向后撤，击飞下落且失衡低于 170 时按跳受身，倒地按上或下加防侧滚。
- 轻点攻击键左下方的「翻滚」（1P 按 H，2P 按 V），原地按会向前滚，推左右选方向，上下换线。长按只滚一次，收尾时再点可续滚。地面翻滚消耗 36 体力，末段能被打中，体力不足时破绽更长。
- 同向双推左右进入跑动，按防御仍可翻滚。保持水平方向，在收尾时重新按防御可续滚。走动时连按防御仍为格挡。落地按防御也能滚，倒地双推方向可脱身。
- 技能按钮标出 MP 消耗。收招完成后重新按键才会再次施放。开局满蓝，蓝量和出招状态允许即可施放，不用等技能冷却。完整规则见 PRODUCT.md。
- Claude 娘按 U（2P 按 M）或点「分身」，消耗 300 MP 召唤一名分身，最多同时两名。分身只有本体 15% 的生命，其余基础属性相同，能独立施放本体的三招，无法再召唤。分身被击倒后可补召。本体放万卷星火时，每个存活分身在自己所在处打出一次基础伤害 110 的合著。
- Gemini 娘按 U 反弹光波或顶住攻击，第二爪打出平时 2.5 倍的伤害。按 O 和镜像交换位置，反向打回，专抓一直防守的对手。Y 两发打中同一人，按 I 追到背后。
- 白龙娘近身按 Y 冻住对手，收招接 U 挑空砸落，远处可再按 Y 碎冰。Muse 娘用 Y 三连追射，近敌贴身时按 U 定格再按 O 召唤三轮光雨。
- 正面防御可减伤，连续格挡可能破防。破防后有约 1.28 秒硬直，可补一拳，松攻击靠近抓住。摇杆回中，点两次攻击再按技能，第三拳会让对手掉落。跳与技能可同时按，砸地类招式会留到落地时释放。面对霜白吐息，可用 Grok 娘的挑月斧在弹体碰到前反弹。

- 安装抖音小站 CLI 后执行 `npm run build`，输出 `dist/bilibili/`、`dist/bilibili.zip`、`dist/douyin/`、`dist/douyin.zip`。Toy 的入口必须在 ZIP 根目录。抖音交付用 CLI 生成的 ZIP，不能直接压缩 H5 工作目录。
- 如需抖音外竖里横版，执行 `node scripts/build.mjs --landscape`，输出到 `dist/landscape/`。此选项只改容器方向声明。构建会重建对应的生成目录，勿在其中编辑。
- 抖音工具按[官方指南](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md)准备。可用环境变量 DY_CLI 指定路径。只开发网页时可执行 `node scripts/build.mjs --local`，跳过抖音校验与 ZIP 生成。
- 开启抖音官方预览，用 `douyin-interact-bridge-cli preview dist/douyin.zip --scene feed --no-open`。只在当前进程存活时有效。
- 小红书小工具需要 Python 3 和 `fonttools[woff]`。执行 `npm run build:xhs` 生成 `dist/xiaohongshu/` 和 `dist/xiaohongshu.zip`。此包使用 WOFF2 字体，素材署名和许可在 `licenses.json`。受离线资源格式限制，该版静音，隐藏声音按钮，保留人机、乱斗和本地积分，不包含 Toy 关注或联机功能。
- 执行 `node tests/publish.mjs bilibili` 或 `node tests/publish.mjs xiaohongshu` 核对 ZIP 与预览目录，并在五种窗口尺寸下测试选角、布阵、返回与开战。
- 所有构建和测试命令都不上传、投稿或提交审核。

## 人机布阵

选「人机对战」进入对战房间。默认一名玩家和一名电脑，可直接开战。点「加入电脑」或按 R，每次加一人，最多 12 名角色。点电脑头像换角色，点队色在绿、红、金、白四队之间切换，点 × 移除电脑。至少两队才可开战。

- **一打三**　默认阵容再加两名电脑即可。新电脑默认站在玩家对面。
- **二打二**　再把其中一名电脑切换到玩家队色。自己倒下后可观战，队友仍能为全队取胜。
- **四队混战**　默认房间点「四队混战」可快速填入四名不同队的角色。可继续加入电脑并为每位角色分队。

点「小兵」或按 B 进入兵力设置。每队的主将共用一支小兵队伍，最后一名主将倒下才撤军。限时结束时比较各队主将剩余生命之和占开局总生命的比例，最高分相同算平局。点击地图名切换朱雀神社、月夜擂台、极光冰港、霓虹天街。

人机、同机双人、AI 乱斗和联机默认不限时，计时器显示 ∞。主将阵亡后不复活，最后存活的队伍获胜。人机可手动选择限时，再来一局沿用所选设置。

步兵近身格挡，骑兵长枪冲锋，弓箭手后排射击。每队最多 10 步兵、4 骑兵、10 弓箭手。最多同时出战 4 步、2 骑、4 弓，余下 14 名按兵种补位。四队满编共 96 名士兵，其中最多 40 人同时在场，主将和分身另计。

- 数字 1–3 增加当前左队步、骑、弓，4–6 增加右队。配合 Shift 减少。
- Q 清空小兵，E 每队各一套，再按 E 满编，F 将当前左队配置同步给全部队伍。C 切换难度，T 在不限时、30 秒、60 秒、90 秒间循环切换。Enter 开战，Esc 返回选角。

## B 站联机 PK

选好自己的斗士再点「联机 PK」。使用随包 [Toy SDK](https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js)，房间要求宿主支持 `toy.isSupport('room')`。未开通房间时仍可单独读榜。本地普通浏览器无法连接 B 站房间。

- **实力匹配**为不限时真人单挑，强制无兵。按玩家 Elo 匹配，优先选相差不超过 75 分的最近对手。60 秒未匹配则返回大厅，不填机器人。
- **好友房**最多 4 名真人，含电脑最多 12 个角色。进入房间后房主可加减电脑、切换电脑角色并给每位成员分队。房主选地图及每队 0、3、6、9、12 或 24 名小兵，24 人档为满编。房间不公开匹配，不计榜。
- **PK 连胜榜**通过 [Toy 排行榜](https://www.bilibili.com/toy/publish/sdk) 的榜位 1 展示本作品所有玩家的历史最高连胜前 100 名，游客可看，登录玩家可查个人排名。只有匹配获胜才上报，平局、失败和主动退出中断当前连胜。榜单有数秒缓存。
- 联机通过房间转发输入，各端运行同一套 60 Hz 战斗并核对结果。评分与当前连胜存入玩家独立云存档。客户端结算不具备独立裁判服务器的防作弊能力。实际宿主权限、真机网络体验及账号间可见性待线上测试。

## 测试

以下命令在 Windows PowerShell 中执行。完整验收需要先构建两个平台的正式包。测试记录和视频在本地生成。

```powershell
npm.cmd test
node tests/balance.mjs
node tests/ladder.mjs rank 28 0
node tests/ladder.mjs claude 28 0
node tests/ladder.mjs claude 28 0 --all-levels
node tests/ladder.mjs rank 14
node tests/ladder.mjs rank 14 14
node tests/ladder.mjs cpu 19
node tests/protection.mjs
node tests/protection.mjs --player
node tests/audio.mjs
node tests/archive.mjs
node tests/toy-sdk.mjs
node tests/record.mjs
npm.cmd run e2e
node scripts/build.mjs --test
node tests/mobile-clock.mjs
node tests/roll-button.mjs
node tests/challenge.mjs
node tests/combat-signals.mjs
node tests/guide.mjs
node scripts/guide.mjs --check
node tests/signatures.mjs
node tests/claude.mjs
node tests/pk.mjs
node tests/formation.mjs
node tests/crowd.mjs
node tests/adaptive.mjs
node tests/ranges.mjs
./scripts/verify.ps1 -Name arena-x-skills -Actions tests/actions-ranges.json
node tests/unlocks.mjs
node tests/redeem.mjs
node tests/gallery.mjs
node tests/contact.mjs
node tests/defense.mjs --record
node tests/rotate.mjs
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
- src/rig.js 负责动作和头像，src/stage.js 直接绘制擂台。没有外部场景贴图。字体为 Noto Sans SC 子集，战斗曲及打击音效由 Sound 生成。打击音效经剪辑分层和峰值控制，由 src/audio.js 统一混音，MP3 随包提供。scripts/sfx.mjs 只把旧版合成效果写到 .cache/legacy-sfx 用于对比。
- 三种小兵使用用户提供的奶龙图片作为参考，由 ImageGen 生成[动作图集和提示词](art/troops)。运行 `node scripts/troops.mjs` 生成绿红金白四套配色。相关角色形象权利归原权利人，公开分发前需另行确认授权。
- 普通构建直接使用 assets、battle 和 sounds，无需联网取素材。重建头像时执行 node scripts/fetch-sheets.mjs 和 node scripts/sheets.mjs --all，按仓库固定版本核对 46 张源图。战斗图集通过 node scripts/atlas.mjs 从 [ImageGen 原始输出及提示词](art/keys) 提取，每个编号 20 张完整动作，按脚底锚点绘制。原始输出与参考图不进入 ZIP。为避免常驻全部角色，src/loadout.js 只保留当前选角页和已选人物，开战后保留参战人物及头像。

## 许可证

本项目原创代码采用 [GNU Affero General Public License v3.0](LICENSE)（`AGPL-3.0-only`）。

- 角色设定补全和相应美术改编按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 共享。原始立绘和角色形象的权利归各自权利人，部分原作授权尚待核实。使用前请查阅[素材署名](assets/credits.txt)和[上游授权记录](https://github.com/lmy414/ai-chan-sheets/blob/bb4b344e8f31cf577d90bde6b9612259561fd638/版权与授权.md)。
- Noto Sans SC 字体子集采用 [SIL Open Font License 1.1](assets/OFL-NotoSansSC.txt)。[B 站 Toy SDK](https://www.bilibili.com/toy/publish/sdk)（[官方脚本](https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js)随 Toy 包提供）、抖音 SDK、平台模板和第三方依赖各自沿用原许可条款。
