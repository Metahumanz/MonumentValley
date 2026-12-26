# 纪念碑谷 · Monument Valley（Three.js 仿制版）

[本机启动与交接](HANDOFF.md) · [本轮任务书](NEXT_SESSION.md) · [通关后查看验收记录（含解法）](VALIDATION.md)

基于 Three.js（r128，本地 `libs/three.min.js`）与原生 ES Module 的《纪念碑谷》完整十章仿制作品：
等轴测正交投影、视错觉空间缝合、多幕转场、可骑乘图腾与乌鸦守卫，以及 Web Audio 实时合成调式配乐。

---

## 🎮 操作方式

**常规章节操作对象是场景中的建筑机关本身，部分非欧几何高塔章节支持 90° 旋转场景视角以显露错视通路，始终无键盘控制机关。**

| 操作 | 效果 |
| :--- | :--- |
| **点击石块 / 石门** | 艾达自动寻路前往并穿越秘门（行进中支持随时点击新目标无缝改道） |
| **拖动手柄 / 图腾** | 机关 1:1 跟随指针连续转动或滑动，松手自动吸附档位（金色圆环可站人随行，灰铁方形需先离台） |
| **拖动塔扣、水闸** | 顺着竖杆拖动，松手到位才生效。第八章站上踏板即可直接拖闸板，浮筏停在哪一站都能调水位。翻桥可拖桥身，残拱可拖拱石。 |
| **横拖背景或固定路面** | 在支持旋转的章节（第 4、5、9、10 章）中按 90° 旋转视角，第四章也可拖动水环手柄，令不同高度的石阶在等轴测下接缝连通 |
| **章节解锁与报幕** | 首次游玩按第 1→10 章顺序逐关解锁；10 章全通后解锁自由选关与重复游玩选关。入关点击画面继续并开始计时 |
| **界面控制** | `R` 重来 · `M` 静音 · `Esc` 选关；支持主界面、10 章总用时结算与浅色/深色（默认跟随系统）主题切换 |

---

## 🧱 核心架构与几何检查

```
MonumentValley/
├── index.html               # 主界面、章节报幕、选关与十章结算 UI
├── style.css                # 石灰岩/黄铜主题与浅色/深色自适应样式
├── server.py / start.sh     # 一键启动与心跳自动退出本地服务
├── MonumentValley.command   # macOS 访达双击启动器
├── libs/                    # 本地 Three.js (r128) 与 Tween.js
└── src/
    ├── main.js              # 入口引导
    ├── game.js              # 兼容重导出（GameApp）
    ├── app/                 # GameApp 组合根与 GameLoop 主循环
    ├── systems/             # CameraRig、Picker、Input、RiderSync、LevelFlow、ActDirector
    ├── ui/                  # Screens、LevelSelect、RunStats、ThemeControls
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
        ├── registry.js      # 十个章节注册表
        └── level1..10.js    # 第 1–10 章完整关卡定义
```

1. **几何与支撑校验（`Builder.validate()`）**：
   - 所有可行走地形、楼梯、拱门立柱与装饰物均在世界空间声明精确 AABB（拱门拆分为左右门柱与上拱冠，门洞留空）。
   - 所有旋转舵轮（`dial`）与升降手柄（`sliderHandle`）均安装在构件侧面或下方，不侵占顶面步道；且锁定/解锁以手柄收起与弹出反馈。
   - 行走时双脚轮流承重，按踏面中心安排落脚点。跨越视错觉接缝时沿前景深度平面行走，前景遮住角色时仅在被遮挡的部分显示浅金色剪影。
2. **世界法线四阶平坦着色（`src/core/materials.js`）**：
   - `+Y` 高光顶面、`+X` 受光侧面、`+Z` 背光暗面、`-Y` 底部核心暗部，配合纵向环境光遮蔽与远景雾化，机关旋转时明暗实时更新。

---

## 🗺️ 十个完整章节

| 章节 | 标题 | 核心机制与调式 |
| :--- | :--- | :--- |
| **01** | 折角花园 · *The Garden* | 旋转旋臂、视错觉连廊与两段踏板升台（Lydian） |
| **02** | 双门回廊 · *The Cloister* | 双层横移滑台、折桥半转与双门穿梭（Major / Lydian） |
| **03** | 水宫 · *Water Palace* | 先敲响西塔，再切换棱镜前往东塔，双印点亮后登顶（Mystic） |
| **04** | 衡塔 · *The Spire* | 东印升起钟楼并开放西柱顶档，离合锁住西柱并抬起东侧接台，转动视角跨上白廊，再乘东塔登顶（Suspended） |
| **05** | 迷城 · *The Labyrinth* | 两座桥经四枚齿轮反向传动，踩离合让中间两轮退出，再独转直桥、换视角接高台（Dorian） |
| **06** | 鸦巢 · *The Rookery* | 观察巡逻鸦探身抬翼，在它停驻时撤走渡台或升降柱。钟楼的两只乌鸦都被截住后翻桥（Mystic） |
| **07** | 同行者 · *The Companion* | 图腾与屋顶踏板分担重量，两翼配重托起对岸接台，借图腾回到高廊（Lydian / Major） |
| **08** | 潮汐匣 · *The Box* | 双闸互为配重。退潮后借筏调拱、放塔，在中泊位接上浮筒。涨水后用筏托住浮闸，过桥再退筏抬升末台（Dorian / Suspended） |
| **09** | 观星台 · *The Observatory* | 沿星盘转到墙面，改变浮岛的高度和远近。末幕上下转鼓同轴，重力转向后再借回程托起北岸，收翼接上天台（Suspended / Celestial） |
| **10** | 风鸣庭 · *The Wind Organ* | 乘偏心臂渡水，借风箱回程抬起高台。末幕太阳轮牵动墙沿与悬盘，西桥回转托起东路。悬盘先作踏板，再补齐通往塔顶的拐角。十支簧管随终曲展开（Celestial） |

---

## 🎵 Web Audio 实时配乐与音效（`src/audio.js`）

基于 Web Audio API 纯代码合成，搭载程序生成的教堂卷积混响（`ConvolverNode`），各章独立调式（`Lydian`、`Major`、`Dorian`、`Mystic`、`Suspended`、`Celestial`）：

- **调式和弦呼吸铺底**：在当前章节调式和弦进行间平缓交叠演进。
- **稀疏高音旋律织体**：带长尾回响与调制混响的钢片琴 / 竖琴乐句。
- **音阶对齐交互声**：行进步音、机关旋转卡位、踏板触发与通关琶音均按当前章节根音与调式音阶实时奏响。

---

## 🚀 启动方式

Windows 在仓库根目录用 PowerShell 启动本机版。

```powershell
python -X utf8 -B server.py --no-browser --port 8196
```

打开 [从标题开始](http://127.0.0.1:8196/?journey) 或 [本机自由选关](http://127.0.0.1:8196/?preview)。端口被占用时按终端提示修改端口。独立试玩建议用全新的浏览器配置，选关预览不写入关卡进度。

macOS 和 Linux 也可以用启动脚本。

```bash
./start.sh          # 或 npm start / python3 -B server.py
```

macOS 上也可直接在访达（Finder）中双击 **`MonumentValley.command`** 启动。

---

## 🧪 回归测试

**请在独立副本中使用支持 POSIX 命令的 shell 运行 `npm run build`。** 构建会清空所在项目的 `dist/`。本机原有截图、日志和验收资料都在这里，开发目录不执行这条命令。

```bash
npm run check                        # 全模块语法与 package.json 校验
npm run audit:states                 # 十章离散状态搜索，可追加章节号，如 npm run audit:states -- 4 8 9 10
npm run audit:motion                 # 逐帧检查接驳、支撑、移动与遮挡，在支持 POSIX 语法的 shell 下运行
npm test                             # 地形建模测试、10 章确定性路径回放与边界检查
npm run smoke                        # Headless Chrome CDP 冒烟测试
python3 -B scripts/heartbeat_test.py # 本地服务刷新防误退出测试
```

PowerShell 可在单独进程设置 `$env:MV_AUDIT='1'` 后运行 `node scripts/replay.mjs`，等价于上述运动审计。Windows 上的心跳测试可用 `python -B scripts/heartbeat_test.py`。

常规冒烟用回车揭幕，在首个落脚点检查音频设备运行状态和新点击音的时间。另有三组独立 Chrome 实测。每次使用新输出目录，串行运行。Windows 先把 `CHROME_PATH` 指向本机 chrome.exe，按 PowerShell 的 `$env:变量名='值'` 写法在各自进程设置环境变量。

```sh
MV_NATIVE_GL=1 MV_JOURNEY=dist/journey npm run smoke
MV_NATIVE_GL=1 MV_JOURNEY=dist/journey-touch MV_TOUCH=1 MV_VIEWPORT=844x390 npm run smoke
MV_NATIVE_GL=1 MV_INTERRUPTS=dist/interruptions npm run smoke
MV_COLD_TAP=1 npm run smoke
```

- `MV_JOURNEY` 从空白存档的 `/?journey` 标题页开始，以真实时钟走完十章。脚本读取已知路线、画面投影和巡逻状态，依次点击开始、幕布和下一章。逐次核对抓取、档位、视角、幕内落点和跨幕入口，每章验证解锁和音频时钟，刷新后逐项比对存档。输出包含界面的截图、`path.jsonl` 和 `complete.json`。属于知情复测。
  默认用 938×702 的浏览器鼠标输入。加 `MV_TOUCH=1` 会启用手机视口和浏览器触摸输入，默认尺寸 844×390，可用 `MV_VIEWPORT` 覆盖。两种模式都经过页面命中检测，手机模拟不能替代物理设备。
  加 `MV_LATE_PATROL=1` 可在第六章两幕故意错过五次巡逻时机。脚本等乌鸦自然离开再返回，核对人物和机关没动，按原操作通关。逐次的鸟位、玩家位置、档位和浏览器时钟写入 `patrol.jsonl`，另存每次的三张画面。
- `MV_INTERRUPTS` 直接载入测试场景，覆盖拖动切标签、连拖、楼梯改道、吸附时重开、过幕时点击与旋屏。另在载具过幕时重开，检查旧回调没有改变新场景。用 Chrome 触摸事件检查图腾转弯与中途取消、侧栏旁的滑台和方屏选项菜单。
- `MV_COLD_TAP` 保留程序直接撤幕、点路时才唤醒音频的冷设备测试。设备启动超过 150 毫秒时游戏会丢弃过期点音，该测试会报错。

### 视觉检查

下列命令通过 Chrome 输出场景原图。文件名按章节、分幕和视角编号，视角 0 到 3 分别对应 0°、90°、180° 和 270°。分幕截图使用直接切幕后的初始布局，不包含通关过程中的全部机关组合。

```bash
MV_VIEWS=/tmp/mv-review npm run smoke
MV_VIEWS=/tmp/mv-review MV_CHAPTERS=8,9,10 npm run smoke
MV_VIEWS=/tmp/mv-review MV_WALK=1 npm run smoke
# 角色八方向、旋转手柄与手机画面
MV_FACING=1 MV_VIEWS=/tmp/mv-look npm run smoke
# 手柄回弹与独立音效（44.1 kHz 单声道 Float32 LE）
MV_FEEDBACK=1 MV_VIEWS=/tmp/mv-feedback npm run smoke
```

第三条命令在 `walk/` 下输出第一章从起点到楼梯下方的 40 张近景。每条路径边等分为十帧，便于逐帧检查落脚位置和衣摆。再加 `MV_WALK_BACK=1` 可继续拍摄转身、上楼回到起点的 40 张近景，并核对往返落脚位置。标准交互测试仍单独运行 `npm run smoke`。

### 机关运动与停靠回归

```bash
npm run audit:motion
MV_MOTION=1 MV_VIEWS=/tmp/mv-motion npm run smoke
# 在 Chrome 画布上发送触摸事件，点地行走、拖动机关和旋转场景，全十章依次通关
MV_POINTER=1 MV_MOTION=1 MV_VIEWS=/tmp/mv-touch npm run smoke
# 每次停稳后轮换视角，测试地块中心、断路点击、把手和可折返路段
MV_EXPLORE=1 MV_DETOURS=1 MV_POINTER=1 MV_MOTION=1 MV_VIEWS=/tmp/mv-explore npm run smoke
# 第八章退潮、拼拱、倒塔与过桥，逐帧采样 10 fps
MV_TIDE=1 MV_LAST_FRAME=79 MV_VIEWS=/tmp/mv-tide npm run smoke
MV_TIDE=1 MV_FIRST_FRAME=80 MV_VIEWS=/tmp/mv-tide npm run smoke
MV_ACTORS=1 MV_VIEWS=/tmp/mv-actors npm run smoke
```

- 第一条命令回放十章主线、同路操作变体与误操作恢复路线，以 20 毫秒间隔推进动画。它检查移动桥板、底边和图腾主体与石柱、阶梯及其他平台的交叠，检查从角色头部朝镜头的遮挡，并在停靠后校验可通行连接。碰撞容差为 0.005 格，停靠中心的投影偏差容差为 0.02 格。运动中的平台不可作为寻路节点。
- 第二条命令保存每个机关首次运动时的一张场景图，联动机关同屏记录。可用 `MV_CHAPTERS=6,7,10` 指定章节。
- 在 `MV_MOTION=1 MV_POINTER=1` 下设置 `MV_STROKES=1` 可增加每次拖动中段、吸附后和幕间交接截图。设置 `MV_MOUSE=1` 改用鼠标，`MV_VIEWPORT=390x844` 或 `844x390` 模拟手机尺寸。
- `MV_EXPLORE` 按章保存 JSON。地块按下次数计入 `attempts`，断路实际松手计入 `blocked`，安全往返计入 `walks`。检查 `misses` 与 `overlap-` 截图。把手中心未命中时，`alternateGrips` 记录实际命中的侧边或其他操作面。
- 同一份 JSON 的 `hud.overlaps` 列出人物头部、晶体、可走格中心和主把手与界面按钮区的投影重叠。`MV_POINTER=1 MV_HUD=1 MV_VIEWPORT=667x375 MV_VIEWS=dist/hud npm run smoke` 输出带界面的各幕定帧以及 `layout.json` 的实际按钮尺寸。移动尺寸默认模拟触屏，`MV_MOUSE=1` 保持鼠标。
- 两条 `MV_TIDE` 命令分段录制第八章内庭，使用同一个输出目录。文件从 `0000.jpg` 开始，按每秒 10 帧播放。
- `MV_ACTORS` 分别采集第一章转角、第六章乌鸦过桥和第七章图腾载人的近景，每段 12 帧。

### 桌面动态性能复测

在同一台电脑上串行运行，前后使用不同的输出目录。先检查 `device.json`，确认 GPU、画布尺寸、像素比和抗锯齿一致。

```sh
MV_NATIVE_GL=1 MV_PLAYBENCH=dist/live-run npm run smoke
```

- 浏览器按正常时间渲染，脚本用画布指针事件操作机关、移动角色和旋转视角。每章预热 1.2 秒，再从第一次操作记录到通关后约 700 毫秒。截图在计时结束后保存。
- `timings.json` 汇总逐章和分类数据。每章 JSON 数组依次为操作序号、操作名、阶段、相邻渲染提交结束的间隔（ms）、Draw Call、渲染函数用时（ms）。帧率按提交间隔估算，不代表实际显示帧率。慢帧阈值为 1000/60 ms。
- `memory.json` 保存第十章基准和六轮切关记录。每次加载后等待两次动画帧回调，每轮末尾等待 1.1 秒并请求垃圾回收。`usedSize` 和 `backingStorageSize` 单位为字节，`retainedBuilders` 统计仍可通过弱引用访问的旧关卡构建对象。它们不能衡量整个浏览器进程或显存占用。
- 单独定位时可指定 `MV_CHAPTERS=4,9,10` 跳过切关测试，或用 `MV_MEMORY_ONLY=1` 只测切关。可用 `MV_SWITCH_ROUNDS=30` 连续切换 300 次。用 `MV_FRAME_DETAIL=1` 另存超过 8 ms 的帧，按地块、幕、总时长、上一帧结束到本帧开始、补间和共享时间更新、含绘制的游戏更新顺序记录，含加载预热。桌面鼠标探索可在上面的 `MV_EXPLORE` 命令中加入 `MV_MOUSE=1`。
- 默认用浏览器鼠标输入解锁音频，并验证音频时钟前进。加入 `MV_LOCKED_AUDIO=1` 可跳过解锁，用 `memory.json` 的 `audioState` 和 `audioSeconds` 确认浏览器实际行为。
- 单独运行 `MV_NATIVE_GL=1 MV_PLAYBENCH=dist/organ MV_CHAPTERS=10 MV_CADENCE=1 npm run smoke` 核对终曲。`10-organ.json` 对照十个音符的 Web Audio 排程与十支簧管开始伸出的首帧，记录声卡报告的延迟和管头投影。时差按音频时钟计算，不等于扬声器和屏幕实测延迟。常规性能对照不加此选项。
- 设置 `MV_HEAP_SNAPSHOTS=1` 后，切关测试保留起点、中点、终点的 Chrome 堆快照，按类型汇总浅大小和原生音频节点数到 `memory.json`。快照只供本地分析，请勿提交。后备存储、JS 堆、原生对象与快照分类的统计口径有重叠，不能直接相加。
- 例如 `MV_NATIVE_GL=1 MV_PLAYBENCH=dist/trace MV_CHAPTERS=1,2,3,4,5,6,6 MV_FRAME_TRACE=6 npm run smoke` 连续试玩前六章，仅为两次第六章记录 Chrome 时间线和慢帧明细。文件名分别以 `6` 和 `6-2` 开头。时间线记录有额外开销，适合定位尖峰。


十章通关回放均模拟触摸拖动。手机竖屏与横屏检查拾取与取消，桌面尺寸检查松手停靠。同一章的回放必须按相同顺序经过必经地块。反向转动对称桥、折返和修正误操作可以保留。逐个跳过手动机关并重跑主线，同时重试第 5、6、8、10 章的旧旁路，均不得通关。第 8、10 章还会分别省略主线中的每一次手动机关操作或视角切换，检查剩余步骤能否通关。

每一步停靠后遍历当前幕的可走图，可旋转章节遍历四个视角。检查所有连通分量是否存在环路，并从角色所在位置排除下一个必经点，检查是否仍能抵达后续地标。

这些检查只覆盖回放经过的状态。装饰构件、逐像素遮挡、手动拖拽的任意反转和全部机关组合仍需另行验证。


### 状态搜索的口径

`scripts/search.mjs` 从各章初始位置独立展开，使用实际关卡的通路、机关回调和锁定规则，不读取通关脚本。一次转移为走到相邻格、操作到一个可用档位或让一只乌鸦走完下一段。自动传送与落地触发随这一步结算。可自由旋转的视角合并为当前可选择的边，结果中的 `@数字` 记录可用视角之一。

- 从所有胜利状态反向遍历，剩余的可达状态计为死锁。失败时 `trap` 给出一条进入死锁的操作记录。
- 分别禁用每个操作和每个联动组，逐个移除必经地块，检查是否还能取胜或提前踏上后续地块。双闸、配重柱可从任意端操作，单个把手可替代时列在 `bypass` 中，整组被绕开才计入 `shortcuts`。
- 第七至十章还从所有首次抵达指定位置的状态继续搜索，禁止再次调整指定机关。如果提前预置或后续绕行能越过下一处关键接缝，计入 `shortcuts`。详见 `scripts/milestones.mjs` 的 `returnStrokes`。
- `shortestRoutes` 按步行落点所属的固定地块或活动机关去重。比如先走到渡台另一端再移动渡台，和先移动渡台再走到另一端，走过的地块相同，落脚时的世界坐标不同。最短路线数不为 1 时检查失败。
- `shortestWalks` 在最少离散步数的取胜路径上，对人物步行落点的坐标序列去重。旋转视角、同一处站立时的操作顺序及对称桥端编号不单独计数。
- `requiredSteps` 是从搜索找到的第一条最短解中提取的承重面访问次数，包含重复落脚。`scripts/walk-order.mjs` 在完整状态图中检查每条通关路径是否按顺序包含这些访问，允许额外折返。走更长的路回到同一状态时，如果此前匹配的落脚次数更少，就继续向后检查。发现省略或换序会输出 `alternateWalk` 复现步骤并让检查失败。指定两处落点间必须重新经过的地块还用 `revisits` 单独验证。
- 模型仅检查停稳状态。连续拖动的中间帧、同时操作、真实巡逻节拍和屏幕遮挡另用运动审计与浏览器触控回放检查。
