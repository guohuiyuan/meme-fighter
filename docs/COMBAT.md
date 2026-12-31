# 强度和招式参数

## 模型与角色

以 [Text Arena 真人盲选榜](https://arena.ai/leaderboard/chat/text) 2026-12-28 快照中各家一个代表版本为参考。下表链接指向包含该版本的榜单或附近排名，实时名次会变动。同一家族的不同造型共用评分。分档与角色映射是本作设计，榜单只提供偏好分，未按角色编号或页码加成。仅列本作涉及的家族，不能据此比较厂商所有产品。

| 档 | 家族 | 样本版本 | 分数 | 角色 |
| --- | --- | --- | ---: | --- |
| SS | GPT | [GPT-6.3 Astra Max](https://arena.ai/leaderboard/chat/text/models/gpt-6.3-astra-max-uaqj) | 1551 | 白龙娘、小白龙 |
| SS | Gemini | [Gemini 4 Carbon High](https://arena.ai/leaderboard/chat/text/models/gpt-6.3-astra-max-uaqj) | 1531 | Gemini娘 |
| SS | Muse | [Muse Wonder Max](https://arena.ai/leaderboard/chat/text/models/gpt-6.3-astra-max-uaqj) | 1514 | Muse娘 |
| SS | Claude | [Claude Fable 5 High](https://arena.ai/leaderboard/chat/text/models/gpt-6.3-astra-max-uaqj) | 1504 | Claude娘 |
| S | Qwen | [Qwen3.8-Max](https://arena.ai/leaderboard/chat/text/models/mimo-v2.6-pro-5kse) | 1485 | 千问娘 |
| S | GLM | [GLM-5.3 Max](https://arena.ai/leaderboard/chat/text/models/mimo-v2.6-pro-5kse) | 1482 | 智谱娘 |
| S | Kimi | [Kimi K3.1 Pro Max](https://arena.ai/leaderboard/chat/text/models/mimo-v2.6-pro-5kse) | 1481 | Kimi娘 |
| S | MiMo | [MiMo-V2.6-Pro](https://arena.ai/leaderboard/chat/text/models/gpt-5.2-chat-20260210-ibzl) | 1481 | 机能兔、女仆兔 |
| A | Grok | [Grok 4.20 Beta 1](https://arena.ai/leaderboard/chat/text/models/gpt-5.5-instant-804j) | 1475 | Grok娘 |
| A | ERNIE | [ERNIE 5.1](https://arena.ai/leaderboard/chat/text/models/qwen3.5-max-preview-y5bw) | 1467 | 文心娘 |
| A | DeepSeek | [DeepSeek-V4-Pro High, 20260813](https://arena.ai/leaderboard/chat/text/models/qwen3.6-max-preview-yo05) | 1464 | 鲸鱼娘、冬装鲸、工牌鲸 |
| A | Seed | [Dola Seed 2.0 Pro](https://arena.ai/leaderboard/chat/text/models/qwen3.6-max-preview-yo05) | 1457 | 豆包娘 |
| A | MiniMax | [MiniMax-M4](https://arena.ai/leaderboard/chat/text/models/mimo-v2.6-flash-u5nc) | 1455 | 海螺娘 |
| B | Mistral | [Mistral 5 Flash Max](https://arena.ai/leaderboard/chat/text/models/deepseek-v4-flash-preview-high-kudm) | 1441 | 法棍娘 |
| B | LongCat | [LongCat-Flash-Chat](https://arena.ai/leaderboard/chat/text/models/qwen3-next-80b-a3b-instruct-mg5u) | 1400 | 龙猫娘 |
| B | Llama | [Llama 4 Maverick 17B 128E Instruct](https://arena.ai/leaderboard/chat/text/models/llama-4-maverick-17b-128e-instruct-64zn) | 1327 | 羊驼娘 |

[模型配置](../src/models.js) 在本地固定分数，开局无需联网。SS、S、A 的下限依次为 1500、1480、1450，其他为 B。基础血量和伤害乘以 `1 + 0.068 × tanh((评分 − 1464) / 67)`，另按角色校准生命、攻击系数和移速。护盾、招式距离和克制关系也影响实战。[换边模拟](../VERIFY.md) 统计的是多组对局，单场无胜负修正。

## 实战规则

- **正面防守**按伤害的 10% 向上取整扣血，推力约减半。背击绕防。格挡积累的破防值与 SP 独立，每约 33 毫秒消退 1 点，超过 180 时破防。
- **破防追投**有 14 帧受击停顿，接 58 帧眩晕。轻拳追击一、二次后分别刷新为 34、42 帧，出现「可抓」时松开攻击，朝对手走近。抓住后按方向和攻击投出。击飞技和远射不享受此追击保护。
- **抗打断**从起招算起，表内单位是 60 Hz 动作帧。有效期间仍扣血，较高优先级和强制破招攻击可以打断。招式收尾存在破绽。
- **反弹**要求正面、同一纵深且出招有效框接触飞行物，反弹等级至少等于弹体抗性。轻拳可打回泡泡，挑月斧可打回霜白吐息。普通防御只挡伤害。反弹切换归属、反转水平速度并清空命中记录，保留状态效果，返程抗性降至 1。
- 参考本地普通对战规则中 World.as 的防御、弹道归属和抓取条件，结合本作节奏独立调整动作帧和数值。浏览器回归见 [双人操作测试](../tests/defense.mjs)。

## 全部 64 招

蓝耗来自[出招表](../src/arts.js)，其余五项来自[逐招配置](../src/priorities.js)。破防值按每次成功格挡累计，反弹为 0 表示没有反弹窗口，弹抗为 0 表示没有可反弹的弹体。

| 角色 | 招式 | MP | 优先级 | 破防值 | 抗打断帧 | 反弹 | 弹抗 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 鲸鱼娘 | 回潮冲浪 | 80 | 2 | 86 | 3 | 0 | 0 |
| 鲸鱼娘 | 算力海啸 | 400 | 4 | 169 | 19 | 2 | 0 |
| 鲸鱼娘 | 鲸跃升流 | 100 | 3 | 105 | 12 | 3 | 0 |
| Claude娘 | 批注护页 | 80 | 2 | 74 | 12 | 2 | 0 |
| Claude娘 | 万卷星火 | 400 | 4 | 153 | 19 | 2 | 0 |
| Claude娘 | 删改重印 | 120 | 3 | 200 | 4 | 0 | 0 |
| 千问娘 | 追问弹幕 | 80 | 1 | 29 | 0 | 0 | 1 |
| 千问娘 | 千问连星 | 400 | 4 | 56 | 24 | 0 | 0 |
| 千问娘 | 反问升空 | 100 | 3 | 88 | 11 | 3 | 0 |
| 千问娘 | 折扇散射 | 140 | 2 | 39 | 0 | 0 | 1 |
| 冬装鲸 | 冬眠泡泡 | 80 | 1 | 39 | 0 | 0 | 1 |
| 冬装鲸 | 极夜冬眠 | 400 | 4 | 142 | 17 | 0 | 0 |
| Grok娘 | X 斧回旋 | 80 | 2 | 61 | 18 | 2 | 0 |
| Grok娘 | 蚀月交叉 | 400 | 4 | 106 | 33 | 3 | 0 |
| Grok娘 | 挑月斧 | 100 | 3 | 126 | 12 | 3 | 0 |
| Grok娘 | 裂地重斧 | 140 | 3 | 168 | 6 | 0 | 0 |
| 智谱娘 | 狐火折返 | 90 | 2 | 46 | 0 | 0 | 2 |
| 智谱娘 | 万象封卷 | 365 | 4 | 65 | 25 | 1 | 0 |
| 智谱娘 | 墨印断章 | 115 | 3 | 207 | 3 | 0 | 0 |
| 白龙娘 | 霜白吐息 | 100 | 2 | 118 | 3 | 0 | 3 |
| 白龙娘 | 天穹龙坠 | 400 | 4 | 194 | 19 | 0 | 0 |
| 白龙娘 | 振翼腾空 | 110 | 3 | 112 | 12 | 3 | 0 |
| 白龙娘 | 龙尾横扫 | 90 | 2 | 94 | 2 | 1 | 0 |
| 文心娘 | 轮侧突进 | 80 | 2 | 71 | 2 | 0 | 0 |
| 文心娘 | 六角共振 | 365 | 4 | 140 | 19 | 3 | 0 |
| 文心娘 | 急停反推 | 100 | 2 | 87 | 0 | 1 | 0 |
| Kimi娘 | 弦月回音 | 90 | 1 | 37 | 0 | 0 | 1 |
| Kimi娘 | 满月终章 | 390 | 4 | 48 | 24 | 0 | 0 |
| Kimi娘 | 三重泛音 | 125 | 2 | 43 | 0 | 0 | 1 |
| 豆包娘 | 闪念滑步 | 70 | 2 | 62 | 1 | 0 | 0 |
| 豆包娘 | 灵感爆发 | 345 | 4 | 42 | 24 | 1 | 0 |
| 豆包娘 | 星芒跃击 | 90 | 3 | 93 | 11 | 3 | 0 |
| 海螺娘 | 海螺收音 | 90 | 2 | 55 | 0 | 0 | 2 |
| 海螺娘 | 全域扩音 | 380 | 4 | 67 | 25 | 2 | 0 |
| 海螺娘 | 现场快讯 | 105 | 2 | 104 | 2 | 0 | 0 |
| Gemini娘 | 双星追击 | 90 | 1 | 38 | 0 | 0 | 1 |
| Gemini娘 | 双生星爆 | 395 | 4 | 60 | 24 | 0 | 0 |
| Gemini娘 | 猫步折返 | 100 | 2 | 65 | 0 | 1 | 0 |
| Gemini娘 | 星尾急袭 | 115 | 2 | 102 | 3 | 0 | 0 |
| 小白龙 | 奶龙喷嚏 | 80 | 1 | 34 | 0 | 0 | 1 |
| 小白龙 | 龙崽翻天 | 340 | 4 | 186 | 18 | 0 | 0 |
| 工牌鲸 | 打卡盖章 | 90 | 3 | 192 | 2 | 0 | 0 |
| 工牌鲸 | 准点下班 | 365 | 4 | 100 | 22 | 2 | 0 |
| 工牌鲸 | 工牌回收 | 85 | 2 | 45 | 0 | 0 | 2 |
| 机能兔 | 超频弹射 | 82 | 2 | 76 | 2 | 0 | 0 |
| 机能兔 | 极速连跳 | 370 | 4 | 54 | 23 | 1 | 0 |
| 机能兔 | 蹬地起跳 | 95 | 3 | 96 | 11 | 3 | 0 |
| 机能兔 | 急降制动 | 112 | 3 | 201 | 4 | 0 | 0 |
| 女仆兔 | 轻盈退步 | 74 | 2 | 59 | 0 | 1 | 0 |
| 女仆兔 | 午茶时刻 | 350 | 4 | 126 | 19 | 3 | 0 |
| 女仆兔 | 绒耳挑击 | 92 | 3 | 108 | 12 | 3 | 0 |
| 龙猫娘 | 飞奔送达 | 80 | 2 | 68 | 1 | 0 | 0 |
| 龙猫娘 | 全城直送 | 368 | 4 | 97 | 20 | 1 | 0 |
| 龙猫娘 | 甩尾清场 | 93 | 2 | 93 | 2 | 1 | 0 |
| 法棍娘 | 焦脆突刺 | 85 | 3 | 184 | 0 | 0 | 0 |
| 法棍娘 | 千层连刺 | 380 | 4 | 51 | 23 | 2 | 0 |
| 法棍娘 | 麦浪上挑 | 108 | 3 | 111 | 12 | 3 | 0 |
| 法棍娘 | 断棍重劈 | 125 | 3 | 218 | 5 | 0 | 0 |
| Muse娘 | 灵感快照 | 104 | 1 | 35 | 0 | 0 | 1 |
| Muse娘 | 无限取景 | 390 | 4 | 49 | 24 | 0 | 0 |
| Muse娘 | 闪光后撤 | 85 | 2 | 76 | 0 | 1 | 0 |
| 羊驼娘 | 绒球弹开 | 92 | 2 | 73 | 6 | 1 | 0 |
| 羊驼娘 | 云团雪崩 | 365 | 4 | 190 | 20 | 0 | 0 |
| 羊驼娘 | 蓬松震波 | 112 | 2 | 110 | 3 | 0 | 0 |
