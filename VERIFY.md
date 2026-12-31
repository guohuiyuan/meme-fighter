# 万梗大乱斗 · 月夜擂台验收

文中的 `reports/` 路径指向本地测试产物，复现步骤见 [README](README.md#测试)。

## 战斗与素材

本次参考用户指定的 D 盘 Hero Fighter X 普通对战规则，未修改参考目录。独立实现 60 Hz 战斗，未运行原 APK，未做原版逐帧一致性比对。出招、资源脉冲、打击停顿及位移规则见 [PRODUCT](PRODUCT.md)。35 秒实录 `reports/arena-x.mp4` 使用固定时钟驱动浏览器测试版，前四段为同机输入，最后一段为人机，音轨按同一次运行中的音效事件合成。

- 31 项测试 `reports/x-unit.txt` 通过。逐招验证 64 项技能消耗和命中，另覆盖持续防御后的三键招式、双方独立停顿、攻击相消、格挡破防、命中接技能、抓投、体力、红蓝条、起身和乱斗复活。
- 600 局模拟 `reports/x-balance.txt` 每种模式 200 局。四人乱斗固定 45 秒，双 AI 平均 57.11 秒，持续追击脚本平均 56.56 秒。最短 36.08 秒。持续向对手移动、按住攻击并定时尝试技能与必杀的脚本赢了 177 局。对连续前压的应对仍偏弱，不能从这些样本推出真人对战的时长和胜率。
- 20 人选角及出招 `reports/x-gallery.txt` 与 逐帧命中 `reports/x-contact.txt` 通过。对战截图 `reports/gallery` 每名角色一张，另有四页选角图。命中截图 `reports/contact` 对照起手、命中停顿、连招及击飞。
- 46 个源文件见 [美术索引](art.json)，[角色与实际采用的图集](art/map.json) 按仓库编号记录。每人 20 个完整姿势，各 3 种头像。打包共 41 张图片，解码 RGBA8 合计约 38.99 MiB，按场景和参战名单加载。角色立绘和头像来自指定仓库，战斗动作为 ImageGen 参考原设重绘。手部、衣褶及武器细节可能在不同帧间变化。战场与特效通过绘图代码实现，沿用项目字体和合成音效。
- 图集与归档检查 `reports/x-art.txt` 验证 400 帧边界与透明通道、20 份素材映射、Toy 包与预览文件一致性、抖音两份 ZIP 的 SHA-256。
- 仅做本地验证，未连接实体手机或投递审核。非商业美术改编及原作授权边界见 [来源](assets/credits.txt)。

## 平台验证

| 产物 | 字节 | 验证 |
| --- | ---: | --- |
| dist/bilibili.zip | 5573513 | Toy doctor `reports/toy.json` 通过，零发现。ZIP 内 57 个文件与预览目录逐字节一致 |
| dist/douyin.zip | 5351187 | 检查 `reports/check.json`、打包 `reports/pack.json`、十步交互和往返 `reports/arena-x.json`、详情冷启动 `reports/arena-x-cold.json` 均通过 |
| dist/landscape/douyin.zip | 5351203 | 检查 `reports/landscape-check.json`、打包 `reports/landscape-pack.json`、三步交互和往返 `reports/arena-x-wide.json`、横屏详情冷启动 `reports/arena-x-horizontal.json` 均通过 |

抖音主包压缩 1800762 字节，详情分包 3540669 字节。两种方向各保留两条 api.escape 静态提示，分别对应宿主对象和主画布的跨函数传递。四组官方预览未报告运行错误和不支持的 API。冷启动单独检查启动和稳定性，交互和往返由信息流入口测试覆盖。

Edge 测试 `reports/x-browser.txt` 使用测试构建检查多点触控、放招、暂停旋转、连击、重开、自动乱斗、双人、判定框、单步及受身相关移动。正式 Toy ZIP 在子路径以 390×844、360×640、844×390、1280×720 和 768×1024 启动并检查两侧血条，无外部请求、控制台或 HTTP 错误。未上传 Toy 远程预览。

## 先行兼容性验证

1. 先跑 tests/probe.mjs。最小 Phaser 3.90.0 Canvas 场景在 /toy/meme-fighter/ 完成绘制，点击后校验了角色移动像素。最小包 doctor 返回通过，早期标题和缓存命名提示在正式包已消除。
2. 同一发行包即使设置 noAudio，抖音小站CLI 的 check 和 pack 仍报 common.runtime-audio，原因是 Phaser 代码包含 createPanner、createStereoPanner。最小探针还未满足首屏就绪识别规则，未生成可预览包。结论限定在该发行包和这版 CLI。
3. 改用单 Canvas 2D、官方 SDK、独立 Feed 与详情入口。简版攻击三次归零再重开，在官方模拟器两个像素密度下通过。正式版复用同一套战斗和绘制代码。官方容器未提供 clip，使用构建阶段的圆形头像遮罩和绘制源矩形。
