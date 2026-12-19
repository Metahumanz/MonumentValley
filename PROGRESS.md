# 十章深化进度
用户于北京时间 2026-12-20 02:18:19 将剩余时间改为两小时。按更早的 04:18:00 截止，03:18 全流程复验，03:48 仅小修，04:03 冻结，04:13 停测。覆盖原 08:00 截止。分支 feat/late-game-puzzle-depth 从干净 81f168e 起。保留旧 dist 与原分支。未发布。
## P0
00:32–00:34，核读交接前三节。npm run check 退出 0，54 文件加 package。沙箱冷启失败，已停止 43704/30556/52340。独立 Chrome 159，Windows，960×760 DPR1 画布同尺寸，/?journey 标题正常。旧 Apple meta 警告，首次探针未开扩展产生 INVALID_ENUM。证据均相对 dist/depth19/，首屏 title.png。
## P1
已完成首轮。限时管理进程 28608，Chrome 41704，Python 36884，端口 9319/8196，first.stop 关闭，已核实退出 0。
- 首轮为看图自主决定的 CDP 鼠标输入，非脚本答案。初次 CDP 断开后恢复 938×702，RTX 5060 Laptop D3D11。1 先点低台被橙环拒绝，下楼两转，误拖远墙，回转蓝轮过桥，试点高处失败再乘升降台。01in/err/stairs/turn-mid/two/win/bridge/turnb-mid/clear/high-mid/out。两次扩景中段需补。
- 2 双台同向，先抵右端穿门，踩盘后转两次。上台拉至最左仍断路，站在折角时上把手被挡，从下台推至中位才接通。02err-mid/door/switch/r2x/elbow/center/up。
- 2 第二幕误点右侧断路，先穿金门再原路回，蓝门接载人升降。02mid/b/block/key/return/blue/top-mid/out。
- 3 先转失去路，逆转后站中轴，踩低盘显新路。黄门去左塔，回起点踩棱镜后试走北侧遇立桥，原门已改通右塔，双塔亮后走北侧。03gap-mid/rot/pivot/key/branch/swap/prism/lip/violet/two/top-mid/out。
- 4 04in/err-mid/r1/r2/r3/r0 全视角。第一盘后误以为左升降到顶，实际中档手柄换侧，04re/hoist/unlock。第二盘后右台单动，调回中档转至 1 可跨，04detail/midjoin 同接缝横杆需核验。上升转桥后白塔转至 3 通关，04after/out。未重开。
- 5 首幕看四向后从投影接台进桥心，换向穿门，盘后金路升起。05in/err-mid/r1/r2/r3/home/stairs/cut/b。第二幕空转一次仍断，二转至白台再逆转，离合后独转浅桥，借两个视角接终点。05bin/miss-mid/meet/switch/free/br1/br2/br3/ledge/out。
- 6 先点高盘无路，走橙盘，滑台送鸟，过早尝试从上方走向笼子失败。撤台后升笼，鸟在笼后几乎看不到。撤笼错过后重试，双盘开桥，再坐滑台。06err/walk/slide-mid/crow/trap/hold/up-mid/other/d2/turn/return/ride/ferry/route。二幕误点中盘，升降联动，右下笼回位锁左鸟。中鸟踏盘又返回，约一秒间隔连续试拖才留住，属脚本辅助巡逻，非纯手动。06b/bmiss-mid/bsafe/bbird/bmove/b5/b6/b12/bopen/bcarry/out/done。两幕间需补帧。
- 7 一幕误拖黑柱，图腾接人，先占红盘黑柱被孤立，召回过低翼再上升，红盘接高路。07ride-mid/board/weight/fold/key/lift/align/arch/cut。二幕仿照放翼后抽回图腾，低路有效；高处回青盘才有末轮，灯遮轮心。07b/bgap/bc/bweight/bhidden/bkey/bhigh/bcyan/bcontact/handoff/trans。三幕黄盘先试、红盘至黑台误以为接低翼，召回绕行，过右桥后空升回退。中央图腾部分被起点遮挡，可拖眼部；末墙右拖不动左拖有效。07c/cerr/clift/cinspect/cswitch/ce/ch/ci/ck/cwall/done。
- 8 首幕误拉左闸，右闸接门，倒塔踩盘，回门开左闸上楼。08err-mid/board/door/tower/key/other/active/last。二幕筏反拖无效，载人左行穿门退潮。绕廊右闸高差，拉筏回右升闸，转拱后中档放桥；踩绿盘后各档无法涨潮，恢复右档沿廊返回青盘才涨潮。涨潮后筏移左再穿门倒塔升台。08b/bmiss/btide-mid/bdoor/bebb-mid/bgate/bpost/bbridge-mid/bmiddle/bpull/bdetail/bret/btideback/bpass/btower/bup/out。未重开。需补转场。
- 9 首幕屋顶误点，踩墙弯转小轮上星盘，再从背面走青盘。09walk/foot-mid/r1/r2/r3/corner/twist/orbit/yellow/try/end/transition。二幕直点门断路，转下桥穿门走墙解上桥，两桥影响浮岛平移和高度，取近且高后侧视过。09berr-mid/br1/br2/br3/bclimb/bview/bg0–6/balign/bcut。三幕过早转轮未动，再试成功，过门背面登塔，收来路、转下桥、侧视接岛。09cwall/crot/cup/cdoor/cr1/cr2/cr3/cfall/cspire/cclose/cnew/cjoin/win。cnew 顶部图标盖住终点。
- 10 一号先试断路，拉下升门，乘滑台及转臂，侧看过青台放倒塔。10err-mid/ride/on/carry/plate/r1/r2/r3/east2/second/bridge/door/transition。二幕双升降与桥一转即过，误以为红臂需要下层调平，近端自动弹射，远台拉回接人。10berr-mid/blift/brot/btop/br1/br2/br3/bdetail/bfoot/bferry/bcut。末幕复用走墙一次，双桥各一转，中层先试走断，降台接人，右盘后回桥心再转，升台即终点。10cerr-mid/ctop/cplate/clower/cr1/cr2/cr3/cgold/con/cback/cother/ctall/cgoal/finish。
- 01:23 首轮全局探索结束，journey-before.png，游戏计时 46:16.6、534 步、174 机关；无重开，无调试改状态。工具输入间有思考、截图和传输间隔，不能视作人类用时。资料提前给出各章目标，没读标准解法。补帧用知情复测。首轮进程已停止。

## P2　改前对照与取舍
下列为一次自主探索后的主观判断。参考难度，满分 10。改动方向待实装复验，不作验收得分。每章图号见上，文件均位于本地 dist/depth19。

|章|首轮|体验依据|准备保留与调整|复验重点|
|---|---:|---|---|---|
|折角花园|1.5|拒绝反馈清楚，转桥后能重新认路|保留两段展开与路面语言|初见热区、展开交接|
|双门回廊|2.5|两处把手可替代，站在折角会遮一处|保留双把手与两门分工|载人、中档回落、门误穿|
|水宫|3.5|棱镜使同门换落点，能试错后返回|保留双塔和顶桥显隐|两种门相、台阶落脚|
|衡塔|5|第二升降台独立后须回到中档辨接缝|保留双重投影|侧接缝实走与不可穿越|
|迷城|5.5|同步转臂转为独转，再换视角|保留离合与末端错觉|空转、回收、错点|
|鸦巢|6|能预测第一只鸟，次幕抓时机比推理更费力|复核笼内可见性、巡逻容错|连续真实时间错过、重试、载鸟|
|同行者|5|末幕两翼可以都放下，图腾易沦为搬运|让对侧翼的重量决定靠岸条件|两翼同时展开、遗留图腾、支撑保护|
|潮汐匣|6|干廊折返有成本，涨潮后只需平移|让低潮摆筏决定高水位的闸和制动|错档涨水、退回、在台上卸载|
|观星台|7|二幕高度和水平需同时推断，三幕上墙简化|让换面改变上层步道，保留收桥接岛|转角、视角、顶端遮挡|
|风鸣庭|5|二幕转桥后自动过秤，末幕多处可以预调|风箱回程升台，末幕重用早期空间规则|错误预置、同轴多处作用、终点回报|

- 北京 01:24 后才读交接后文、关卡和测试。81f168e 的 npm test 退出 0（31 单测、1880 视图），npm run audit:states 退出 0。等效把手 8 的 gate_mid、10 两对升降台可替代，未发现必经点缺失、乱序、捷径、死锁。日志 baseline.log、baseline-states.log。
- 01:26 启动改前硬件采样，限时 20 分钟，根 PID 4132。所有限时测试的启停、参数和根进程保存在 runs.txt，日志为同名 .log，工作区保留全部旧证据。后续按因果关系分批完成成功、错误和回归验证。
- 01:32 基线 before/ 完成，退出 0，RTX 5060 Laptop D3D11，1258×702 DPR 1，抗锯齿开启。十章通关、六轮切关，无保留旧 builder。无本次运行中服务。
- 01:33 静态验图在第十章二幕抛出 null.toArray（oldviews10.log，退出 1）。改为复用真实转场的入口和天空配置，未知入口报章幕。修后 oldviews/ 47 帧、oldmotion/ 213 帧，通过。另加 MV_STROKES=1 提取松手前中点和落位，补第一章展开及 6、7、8 转场。oldstrokes/ 全十章 538 帧退出 0，抽检 oldtrans.jpg。viewcheck.log 退出 0。以上仅补足验图，布局仍为基线。

## P3　按因果关系迭代
- 01:41，验图提交 6b84f0b。十章二幕桥轴横接两座升降台时将上层青台压低 1.36 格，回转举台。桥心三簧刻纹同活塞，脚下和下一步承重时不能动，半途取消随轴回落。先在岸边回转会断桥，反转仍可渡；上了远升降台不收桥时到秤盘无路。成功 ch10wind，提前回转、登台退回再复位 ch10winderr（鼠标探查 212 个停点视图，未报漏点，840 次可操作中心命中），对照 windfirst.jpg。自动采样均为知情复测。
- windmotion 退出 0，1,916 视图，标准/对称/错误恢复。windstates、windcuts 均 0，第十章 38,672 状态、546,210 边，无死锁、跳步、乱序或捷径。新增检验从所有首次到岸状态开始禁止再动指定轴，搜索任意绕行，确认不能提前设好桥。下一组为十章三幕。无运行中资源。
- 01:53，上一批 d0ea053。末幕西桥转向时仍带动东桥，踏盘脱离齿轮后要重排西轴举起东岸青台。允许先转东桥。ch10gallery、ch10galerr、galmotion、galstates 全部 0，cmpgal.jpg 同机位比较。
- 北盘改为远端太阳轮的平衡托盘。两轮同轴，可拖任一处。上墙先送到三点钟，过墙后让托盘到十二点，西侧视角消去一层高差。dialcuts 首次退出 1，发现仅到墙沿就能撤回入口轮。把曲面和屋顶装在同一活塞上，过到西桥才可撤，仍允许边过西桥边提前预置。原切断条件保留，cornicecuts 退出 0，33,424 状态 457,186 边，三个回程都必需。ch10cornice/、ch10corniceerr/ 实走成功及错相恢复，248 停点视图无漏点。手机模拟 tenphone/、tenside/，外圈改位、塔身留槽后 tenfoot/ 横屏复验。近景外圈会在屏幕上遮少量塔基。twinsmotion 退出 0，1,980 个停稳视图。下一项为通关回报。无运行中资源。
- 01:58，上一批 df79dd6。末章抵达终点后 1.12 秒推近，以原有胜利上行音列每 110ms 展开一支簧管。冠饰和结算时长保持，静音同样可见。天际的硬边雾片在近景竖屏形成长条，现向边缘渐隐。对照 tenorgan/、tenzoom/、tenzportrait/、tenmist/ 的 10-coda-61.png，tenz.jpg 连续帧。图为脚本取帧，实际音频时钟待终验。organreg、organregmotion、organviews 退出 0，31 单测、1,980 视图，新增结算后横竖屏尺寸切换，organviews10.jpg 全幕入口。当前无运行中任务。下一项八章潮汐安排。
- 02:07，上一批 76c42ba。第八章低潮先走到拱门内，再让筏留中档放塔踩印，图上能回青盘，实景却有一阶下沉 0.86 格。quaybefore3 退出 1，quaycmp.jpg 同角度比较。改由内印驱动升阶，实物齐平才连路。新增逆序回放，8–10 章落位断言扩至替代和恢复路线。quaymotion 首先报筏撞地基，查明审计器取了上一章对象。修复后 quaymotion2 找到本关拉杆与滑套重叠，外伸铜握柄，quaymotion3 出口 0，本关 15 座地基、802 帧。quayreg 退出 0，2,011 视图。quaystates 退出 0，1,132 状态，无死锁/跳步。quaynew/ 逆向触控、quaystandard/ 常规鼠标通过，quaytestframes.jpg。资源已停。下一项浮件与潮位。
- 02:12，上一批 a67f044。八章低潮内印释放双环浮筒，中档倒塔的铜环活塞成为升水取件位。低潮先走拱内可以留筏中档。高水位横拖抓不到，空船顶半闸，退潮重升便可补救。floatfull/ 常规触控、floaterr/ 鼠标错档与恢复、floatrev/ 模拟竖屏逆序退出 0，floatcompar.jpg、floatretry.jpg、floatmob.jpg。41 个停点、85 次把手中心检测，漏点 0。竖屏上方有远景水下建筑轮廓，待验。floatstates 退出 0，1,213 状态、5,835 边，最短仍 92 步，无死锁，内印之后必需再动水位和筏。加入取消、二次退潮、重开复核。floatreg 通过，加测浮件外廓后 floatbox 发现底座与浮闸外缘重叠 0.0484，收窄底座，floatbox2 退出 0，五条八章路线均无运动碰撞。下一项闸门与升降配重。无运行中进程。
- 02:17，上一批 0ae70dd。八章末端双缸随浮筒反向升降，压低时台面离桥 0.78 格。先撤筏会断来路，补回即可。上了桥再撤，踏板才可抵达。乘员及下一步占用时禁抽支撑。原踏板解锁条件保留。lockdone/、lockerr/、lockside/ 通过，lockrevisit.jpg 描述误操作和回收。将会被桥挡一半的双缸移至外侧，newside.jpg。鼠标探查 49 停点、93 个把手中心、102 处边缘，无漏点。locksearch 退出 0，1,189 状态、5,759 边、最短 93 步，三次回程切断通过，无死锁或捷径。lockstroke、lockrevreg 退出 0，2,059 视图。资源已停。下一项七章。
- 02:20，上一批 5a51d61。临时测试守护已提前至 04:11 强制结束，手动会话提前至 04:04。七章二幕原灯柱遮住北翼轮心，改为转盘底座。屋顶西南角与南槽两端以相同菱形嵌件示意，角色也能压住西翼，图腾不必再空载往返四次。提前离开可回到原图腾压盘法，仍需西侧低路、回折屋面与北翼同一主线。roofcmp.jpg 前后，roofhold/、rooferr/ 两种承重均通，roofreg 2,105 停稳视图与 roofsearch 7,841 状态均 0，无死锁/捷径。下一项三幕双翼，已停全部本次进程。
