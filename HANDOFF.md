# 十章游戏交接

## 本轮交付

- 本轮源码改动在当前工作区。下方基线、旧路线和待开发条目供追溯。
- 第六章只走齐平、双向的路。按用户最新回复允许拼手速。不得恢复单向跳落、斜坡、控制乌鸦的按钮或自动撤桥。转折桥后等乌鸦踏上长桥再抬桥，等它踏上外台再降台。金印旁必须由玩家看准落脚点升走外台。拖早了会带走乌鸦，可以重新接路。西桥首次接通后保持开放。
- 第六章现有三幕，录像路线54格。可以站在桥端随桥转向，搜索所得最短路线50格。双钟庭的金、青踏板各管同色桥，每次踩下转90°，停留不连转，离开不复位。玩家可以点击桥面行走，不能手动转这两座桥。归潮港的横移桥可运乌鸦和玩家，点亮侧塔后要将桥移回中间接通上层。第二幕约02:51开始，第三幕约03:21开始。
- 第一幕路灯归入本幕，避免在双钟庭和归潮港悬空。回归测试覆盖路灯归属、模拟触摸、连续五次踩下和长时间停留。
- [直进第六章](C:/Users/metahumanz/.codex/visualizations/2026/12/21/01a2996e-c217-7411-9937-6de7045a4c1a/turn.html) · [十关操作回放](C:/Users/metahumanz/.codex/visualizations/2026/12/21/01a2996e-c217-7411-9937-6de7045a4c1a/turn.mp4)。新第六章约 02:17 开始，其他九章沿用上一版录制。终章仍由玩家走完最后一步，十章全程戴帽。
- 新第六章 Chrome 鼠标测试见 `dist/rookery-turn3`，包括被吓退、提前升桥和错误带回、经过踏板后折返、断路、重新接路再通关。搜索 277,928 个状态，无死局和机关绕过。完整旅程存档和终章缩放测试为上一轮记录。

## 接手与试玩（无剧透）

当前任务见 [NEXT_SESSION.md](NEXT_SESSION.md)。用户最新决定取消十章回望，要求十关结算帽子留在头上，并重做第六关。三项都已完成，当前结果见上方。

- Windows 工作区为 `C:\VScodework\MonumentValley`，分支 `feat/late-game-puzzle-depth`。游戏基线 `f884d1e` 已在本地提交，未推送或部署。之前的两个节点为 `b294477` 和 `7ccafac`。
- 先检查 `git status -sb` 和 `git log -3 --oneline`。从根目录运行 `python -X utf8 -B server.py --no-browser --port 8196`。以实际输出端口为准。
- [逐章旅程](http://127.0.0.1:8196/?journey) 用独立浏览器配置，保留用户存档。[选关试玩](http://127.0.0.1:8196/?preview) 可直接选第六关，不保存进度。源码改动需在本机服务刷新验证。
- 上一版 [离线试玩](C:/Users/metahumanz/.codex/visualizations/2026/12/20/01a2916f-a9f7-7e63-9b62-1cbc38012af5/echo/play.html) · [分章验收](C:/Users/metahumanz/.codex/visualizations/2026/12/20/01a2916f-a9f7-7e63-9b62-1cbc38012af5/echo/index.html) · [完整录像](C:/Users/metahumanz/.codex/visualizations/2026/12/20/01a2916f-a9f7-7e63-9b62-1cbc38012af5/echo/journey.mp4)。这些是旧版快照，含待删除的回望，不会随源码变化。第六关从 02:17 开始，第八关进港约 04:24，第十关从 05:57 开始，收场约 06:49。
- 先玩再读下文和脚本。记录从画面能推断什么、第一次误判在哪里、如何恢复。旧版文档可用 `git show f884d1e:HANDOFF.md` 和 `git show f884d1e:NEXT_SESSION.md` 查看。旧时限、发布授权和目标已过期。PROGRESS.md 和 VALIDATION.md 为历史记录。

## 历史需求与回归记录（旧版，含机关信息）

### 第六关要从道路规则重做

上一轮只解决了分流点静止。上层转盘与北侧支路仍有隐形巡逻范围，踩到目标还会自行断路。代码使用同一张图并不等于通行规则相同。

- 在 `src/levels/level6.js` 查 `calls`、`createPatrolCrow`、`ctrl.roam`、`next.owner!==n.owner`、`raiseSeat`、`syncA2State`。当前寻路指定目的格，巡逻按所属机关筛边，落座直接写入 isolated。排查 `src/core/graph.js` 的边重建和占位、`src/systems/LevelFlow.js` 的受阻处理。保留其他章节需要的共用能力。
- 先设计玩家能看到的分路、断路和恢复动作。建议用同一个通行判定服务双方，分开处理建筑连通、临时占位和避让。检查是否预占整条未来路径。转动中的载人平台要带着乌鸦走，避免瞬移、悬空及穿过主角。玩家暂时挡路不应算建筑封闭。
- 反例验收：道路接通时让乌鸦越过原边界，经过仍有出路的机关不停车。只改变建筑，观察同一只乌鸦改道、被隔离、重新接路后离开。不同时间操作都能解，错误分流有恢复路径。检查主角被吓退，空路可走。重做后同步更新路线、等待条件、状态恢复和反例测试，避免测试强制旧解。
- 涉及 `scripts/routes.txt`、`routes.mjs`、`replay.mjs`、`journey.mjs`、`visual.mjs`、`search.mjs`、`milestones.mjs`。旧断言中有明确的转盘三格和北侧两格巡逻检查。

### 终章与全关动作

- `src/levels/level10.js` 的 lastStep、withdraw 与 `src/systems/LevelFlow.js` 的截断路径、锁定和重新点击要保留。只移除回望播放链，清理 Album.js、专用 src/album 下十张图及录像合成分支。保留正常胜利事件、存档、计时、重玩、完整旅程最终结算。检查重启和窗口缩放。
- `src/entities.js` 的 celebrate 将 hatRig.position.y 从 0.10 单独抬到 0.30，且淡出帽檐阴影。处理该位移及关联 tween、阴影和注释，保留帽子正常随头部运动。对十关都抽查胜利开始、中段、结束。
- 近期转场涉及 ActDirector、CameraRig、Screens 与第八关 breakwater。回归第八关渡台驶过后拱桥才升起，检查转场中改变窗口尺寸，防止背景和建筑再次错位。

## 验证与交付

上一轮 39 项测试通过，检查 2369 个稳定视图，第六关搜索 5436 个状态未发现死局。浏览器鼠标重点复测第六、十关，十关录像为浏览器输入回放，未做手机真机验证。旧数字仅为基线。

```powershell
npm run check
$env:MV_AUDIT='1'
npm test
Remove-Item Env:MV_AUDIT
node scripts/search.mjs 6
git diff --check
```

录像可复用 scripts/smoke.mjs 和 scripts/visual.mjs。环境变量 MV_NATIVE_GL、MV_MOTION、MV_POINTER、MV_MOVIE 设为 1，MV_VIEWPORT 设为 1280x720，MV_VIEWS 指向 dist/cinema 下的新目录。按需指定 CHROME_PATH。旧版编码辅助脚本 dist/cinema/encode.py 仅在本机，参数为新目录名。先核对文件存在，再录制、编码、完整解码并检查首尾及音画。dist 被 Git 忽略，旧构建脚本会清空它，先保留需要的素材。新试玩和录像用新路径，避免旧快照混入。
