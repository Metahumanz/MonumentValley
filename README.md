# 纪念碑谷 · Monument Valley（Three.js 仿制版）

基于 Three.js（r128，本地 `libs/three.min.js`）与原生 ES Module 的《纪念碑谷》十章项目，另含两章原创海岸谜题。
等轴测正交投影、视错觉空间缝合、多幕水平转场、可骑乘图腾与乌鸦守卫，以及 Web Audio 实时合成调式配乐。

---

## 🎮 操作方式

从主界面进入「选关」，可直接试玩第十一章和第十二章。转盘、渡船和配重升降台停稳后才能通行。

| 操作 | 效果 |
| :--- | :--- |
| **点击石块 / 石门** | 艾达自动寻路前往并穿越秘门（行进中支持随时点击新目标无缝改道） |
| **拖动或点击手柄 / 图腾** | 机关 1:1 跟随指针连续转动或滑动，松手自动吸附档位（金色圆环可站人随行，灰铁方形需先离台） |
| **章节报幕** | 入关时展示章节报幕，点击画面任意位置开始关卡并计时 |
| **悬停在可操作的机关上** | 按 Q 或 E 向前或向后切换一档 |
| **界面控制** | `R` 重来 · `M` 静音 · `Esc` 选关；支持主界面、12 章总用时结算与浅色/深色（默认跟随系统）主题切换 |

---

## 🧱 核心架构与几何检查

```
MonumentValley/
├── index.html               # 主界面、章节报幕、选关与十二章结算 UI
├── style.css                # 石灰岩/黄铜主题与浅色/深色自适应样式
├── server.py / start.sh     # 一键启动与心跳自动退出本地服务
├── MonumentValley.command   # macOS 访达双击启动器
├── libs/                    # 本地 Three.js (r128) 与 Tween.js
└── src/
    ├── main.js              # 入口、主题切换、章节目录与结算界面控制
    ├── app/ 与 systems/     # 主循环、等轴测取景、多幕转场、拖拽投影与骑乘同步
    ├── audio.js             # 教堂卷积混响、调式和弦演进与旋律交互音效
    ├── entities.js          # 艾达（含视错觉前景深度跨越）、可骑乘图腾、乌鸦
    ├── mechanisms.js        # 旋转枢轴（Rotator）、升降台（Elevator）、滑轨渡船（Ferry）
    ├── heartbeat.js         # 客户端心跳与关闭信标
    ├── core/
    │   ├── builder.js       # 整数格地形构建器、分幕管理与零穿模校验器
    │   ├── graph.js         # 动态条件边走图与 A* 寻路
    │   ├── materials.js     # 世界空间法线四阶平坦着色 Shader
    │   └── props.js         # 拱门、穹顶、尖塔、四向舵轮、铜环与水体等构件
    └── levels/
        ├── registry.js      # 十二章注册表
        ├── level1..10.js    # 前十章关卡定义
        └── coast.js         # 原创海岸双章
```

1. **几何与支撑校验（`Builder.validate()`）**：
   - 所有可行走地形、楼梯、拱门立柱与装饰物均在世界空间声明精确 AABB（拱门拆分为左右门柱与上拱冠，门洞留空）。
   - 所有旋转舵轮（`dial`）与升降手柄（`sliderHandle`）均安装在构件侧面或下方，不侵占顶面步道；且锁定/解锁以手柄收起与弹出反馈。
   - 艾达上下阶梯带有踏步抬升弧线，跨越等轴测视错觉缝合边时自动切换至前景深度层，消除悬崖遮挡与穿模。
2. **世界法线四阶平坦着色（`src/core/materials.js`）**：
   - `+Y` 高光顶面、`+X` 受光侧面、`+Z` 背光暗面、`-Y` 底部核心暗部，配合纵向环境光遮蔽与远景雾化，机关旋转时明暗实时更新。

---

## 🗺️ 十二个章节

| 章节 | 标题 | 核心机制与调式 |
| :--- | :--- | :--- |
| **01** | 折角花园 · *The Garden* | 旋转旋臂、视错觉连廊与两段踏板升台（Lydian） |
| **02** | 双门回廊 · *The Cloister* | 双向升降滑台、双门穿梭与两幕水平转场（Major / Lydian） |
| **03** | 水宫 · *Water Palace* | 舵轮旋臂与秘门棱镜换向，两幕水宫解谜（Mystic） |
| **04** | 衡塔 · *The Spire* | 配重联动双升降塔、离合切换与高层旋臂（Suspended） |
| **05** | 迷城 · *The Labyrinth* | 潘洛斯视错觉回廊、反向耦合双齿轮与钟楼内室（Dorian） |
| **06** | 鸦巢 · *The Rookery* | 乌鸦巡逻高垣、升降梯与栖木旋桥（Mystic） |
| **07** | 同行者 · *The Totem* | 两幕水道与海底神殿：L 形滑轨拖拽两代可骑乘黄石图腾（Lydian / Major） |
| **08** | 潮汐匣 · *The Box* | 水闸提拉、浮舟渡水与两幕潮汐切换（Dorian / Suspended） |
| **09** | 观星台 · *The Observatory* | 星盘翻转、多门棱镜切换与内环星盘（Suspended / Celestial） |
| **10** | 终殿 · *The Summit* | 三幕挑战，耦合双旋桥、天平双梯乌鸦引路与穹顶错视长桥（Celestial / Mystic / Celestial） |
| **11** | 双星港 · *Twin Beacons* | 站上单臂转盘，往返两塔点亮透镜，放下末桥（Celestial） |
| **12** | 风盐场 · *The Salt Works* | 配重双台、弯道渡船与空船压板（Suspended） |

---

## 🎵 Web Audio 实时配乐与音效（`src/audio.js`）

基于 Web Audio API 纯代码合成，搭载程序生成的教堂卷积混响（`ConvolverNode`），各章独立调式（`Lydian`、`Major`、`Dorian`、`Mystic`、`Suspended`、`Celestial`）：

- **调式和弦呼吸铺底**：在当前章节调式和弦进行间平缓交叠演进。
- **稀疏高音旋律织体**：带长尾回响与调制混响的钢片琴 / 竖琴乐句。
- **音阶对齐交互声**：行进步音、机关旋转卡位、踏板触发与通关琶音均按当前章节根音与调式音阶实时奏响。

---

## 🚀 启动方式

```bash
./start.sh          # 或 npm start / python3 -B server.py
```

macOS 上也可直接在访达（Finder）中双击 **`MonumentValley.command`** 启动。

## 回归测试

使用 Node 22+ 和 Python 3。在项目根目录运行以下命令。浏览器验证使用支持 WebGL 的 Chromium，无需登录。非默认路径可通过环境变量 `CHROME_PATH` 指定。

```sh
npm run check
npm test
npm run build
npm run smoke
python -B scripts/heartbeat_test.py
python -m pip install playwright
python -m playwright install chromium
python scripts/play.py 1 11 12
python scripts/bench.py
```

- `python -B scripts/heartbeat_test.py` 复现刷新中旧页面的关闭信号迟到，检查入口、脚本、心跳及自动退出状态。
- `npm test` 用真实关卡、角色、寻路和机关逻辑执行 `scripts/routes.txt`。每行是一章，井号开头代表让对应机关走一档，其余为点击的目的地。测试替代 WebGL 和帧调度，推进补间动画，检查终点、步数、重置、进度与几何报告。
- `scripts/play.py` 通过本地 `server.py` 启动游戏，从首页用鼠标或触屏仿真进入，依据三维投影和命中检测定位，检查每步和通关记录并输出截图。第 12 章开启减少动态效果。
- `scripts/bench.py` 在第一章预热 14 帧，采集 24 个帧间隔和 200 次连续拖动后取消的耗时。单独运行，避免其他 WebGL 任务争用资源。移动配置为触屏仿真和四倍 CPU 降速。
- 画布分辨率会随负载变化。连续六帧超过 38 毫秒会降低分辨率，连续 180 帧低于 20 毫秒才尝试恢复。CSS 和指针使用同一视口坐标。系统开启减少动态效果后会停止装饰漂移、取消运镜与庆祝旋转，并保留机关终态。
