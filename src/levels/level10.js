// The wind organ. Each court turns the previous court's instrument into a road.
import { Elevator, Rotator, FoldingWing, coupleElevators, coupleRotators } from '../mechanisms.js';
import { portalDoor, pressurePlate, goalAltar, water, towerFoot,
  monolithCounterweightLift } from '../core/props.js';
import { orbitControl } from '../core/orbitControls.js';
import { sound, WIN_BEAT_MS, WIN_NOTES } from '../audio.js';
import { retractingPier, buildWingStructure, buildPalaceWallWing, drivenStep, followDrive, pull, risingWalk } from './crossings.js';


const V = THREE.Vector3;
const skies = [
  ['#397873','#f6dba3','#91b8a1',164.81],
  ['#395067','#fa956b','#986c6d',196],
  ['#962f38','#ffdb8d','#c9785c',246.94]
];
function air(act) {
  const [skyTop, skyBottom, haze, ambientFreq] = skies[act-1];
  return {skyTop,skyBottom,haze,hazeAmount:.14,ambientFreq,ambientMode:'celestial'};
}

export const level10 = {
  id: 10, title:'第十章 · 风鸣庭', subtitle:'The Wind Organ',
  description:'一阵风渡过水巷，穿过风箱，唤醒山巅的笙。',
  theme:{grip:'barrel', ...air(1), masonry:'sandstone', shadow:0x183934, breeze:.92, accent:'#ffbc60' },
  ambientFreq:164.81, ambientMode:'celestial',
  build(b, ctx) {
    const palette = (name,top,lit,shade,core) => {
      b.pal(name,lit,{top,lit,shade,core});
      return b.get(name);
    };
    const paper = palette('paper',0xfff6d9,0xe7d4ae,0xb79a83,0x845b49);
    const jade = palette('jade',0x8bd2bd,0x3f9485,0x23645e,0x143b39);
    const wood = palette('cedar',0xff9572,0xc54c38,0x89352c,0x522827);
    const ink = palette('ink',0x4a7370,0x235257,0x17393d,0x10272f);
    const gold = palette('gold',0xffe895,0xe9aa43,0xab692f,0x693a25);
    const g = b.graph;
    const frame = {floorY:-1.9,padding:1.1};
    const actEntries = {
      1:{entryNodeId:'start', ...air(1)},
      2:{entryNodeId:'east_bank', ...air(2)},
      3:{entryNodeId:'garden', ...air(3)}
    };
    const mesh = (parent,geometry,pal,x,y,z) => {
      const m = new THREE.Mesh(geometry,pal.material);
      m.position.set(x,y,z);
      parent.add(m);
      return m;
    };
    const box = (o,p,w,h,d,...xyz) => mesh(o,new THREE.BoxGeometry(w,h,d),p,...xyz);
    const tube = (o,p,r,h,...xyz) => mesh(o,new THREE.CylinderGeometry(r,r,h,12),p,...xyz);
    function court(act,x,z,r) {
      const {group} = b.createAct(act,{visible:act===1,hiddenY:-16,frame});
      const bed = b.terrain({name:'court'+act,palette:'paper',baseY:-7,act});
      const tile = (id,x,y,z,palette='paper') => bed.cell(x,y,z,{id,palette,walkable:!!id});
      const lake = water({size:52,deep:[0x286b65,0x353b50,0x842e31][act-1],
        shallow:[0x79b7a1,0xb77768,0xffac70][act-1],opacity:.94});
      lake.position.y = -2.85;
      lake.userData.noFrame = true;
      group.add(lake);
      const ring = orbitControl({style:'floating_armillary',radius:r,color:0xffcd72,accent:0xce553c,stoneColor:0x1b5249});
      ring.position.set(x,act===3?-1.94:-1.48,z);
      const piers = [[[-4,3],[3,-5],[-2,-5]], [[4,2],[-5,-3],[-5,1]], [[-2,4],[7,-8],[1,-6]]];
      for (const [px,pz] of piers[act-1]) towerFoot(group,px,lake.position.y,pz,ink,wood);
      if(act!==2) group.add(ring);
      const ornament = (object,x,y,z,name,h=1) => b.decor(object,{x,y,z,w:.88,d:.88,h,name,act,soft:true});
      // Lacquered posts, stepped eaves and reed pipes replace the star towers.
      function pavilion(x,y,z,tiers=2) {
        tile(null,x,y,z,'cedar');
        const tower = new THREE.Group();
        for(let k=0;k<tiers;k++) {
          const w = 1.17-.13*k, base = k*.73;
          box(tower,paper,.56,.52,.56,0,base+.26,0);
          for(const a of [-1,1]) for(const c of [-1,1])
            box(tower,wood,.095,.59,.095,a*.28,base+.28,c*.28);
          box(tower,gold,w,.055,w,0,base+.52,0);
          const roof=mesh(tower,new THREE.CylinderGeometry(.33,w*.72,.24,4),ink,0,base+.66,0);
          roof.rotation.y=Math.PI/4;
          for(const a of [-1,1]) for(const c of [-1,1])
            box(tower,jade,.15,.11,.15,a*w*.47,base+.59,c*w*.47);
        }
        tube(tower,gold,.044,.53,0,tiers*.73+.18,0);
        mesh(tower,new THREE.OctahedronGeometry(.115),gold,0,tiers*.73+.46,0);
        ornament(tower,x,y,z,'eaves'+act,tiers*.73+.55);
        return tower;
      }
      function pipes(x,y,z) {
        tile(null,x,y,z,'ink');
        const rack = new THREE.Group();
        rack.userData.rigidParts=true;
        if (act===3) {
          ornament(rack,x,y,z,'organ',2.3);
          return buildOrgan(rack);
        }
        for(let i=0;i<5;i++){
          const h=[1,1.55,2.2,1.8,1.25][i], px=(i-2)*.17;
          tube(rack,i%2?gold:jade,.083,h,px,h/2,0);
          tube(rack,gold,.092,.09,px,h,0);
          tube(rack,ink,.064,.012,px,h+.05,0);
        }
        box(rack,wood,.96,.09,.26,0,.68,0);
        ornament(rack,x,y,z,'pipes'+act,2.3);
      }
      return {act,group,tile,pavilion,pipes,ornament};
    }

    function buildOrgan(rack) {
      // Two ranks of telescoping tubes fan out from a shared sound box.
      box(rack,wood,.96,.37,.72,0,.18,0);
      box(rack,gold,.98,.07,.74,0,.36,0);
      const voices=WIN_NOTES.map((_,i)=>{
        const reed=new THREE.Group(), tip=new THREE.Group();
        tip.name='pipeHead';
        const row=i%2, column=Math.floor(i/2);
        const length=1.08+.23*Math.min(column,4-column)+row*.39;
        rack.add(reed);
        reed.position.set((column-2)*.181,.34,row?-.19:.19);
        reed.add(tip);
        tip.userData.rigidParts=reed.userData.rigidParts=true;
        tube(reed,row?jade:wood,.084,length,0,length/2,0);
        tube(reed,gold,.089,.07,0,length-.03,0);
        tube(tip,gold,.07,.94,0,-.46,0);
        tube(tip,paper,.085,.12,0,.04,0);
        tube(tip,ink,.061,.01,0,.105,0);
        tip.position.y=length;
        const fleck=mesh(tip,new THREE.OctahedronGeometry(.09),gold,0,.18,0);
        fleck.visible=false;
        return t=>{
          const rise=THREE.MathUtils.clamp(t/335,0,1);
          const plume=THREE.MathUtils.clamp(t/510,0,1);
          reed.rotation.z=(.64-i*.068)*TWEEN.Easing.Cubic.Out(rise);
          tip.position.y=length+(.72+.14*row)*TWEEN.Easing.Back.Out(rise);
          fleck.visible=plume>0 && plume<1;
          fleck.scale.setScalar(Math.sin(plume*Math.PI));
          fleck.position.y=.14+plume*.75;
        };
      });
      return ()=>{
        const time={ms:0};
        const duration=(voices.length-1)*WIN_BEAT_MS+510;
        new TWEEN.Tween(time).to({ms:duration},duration)
          .onUpdate(()=>voices.forEach((play,i)=>play(time.ms-i*WIN_BEAT_MS))).start();
      };
    }

    function raiseKey(key,button){
      depress(button);
      const stroke={t:0};
      new TWEEN.Tween(stroke).to({t:1},620).easing(TWEEN.Easing.Cubic.InOut)
        .onUpdate(()=>key.move(stroke.t,false))
        .onComplete(()=>{key.move(1,true);g.refresh();sound.playBell();}).start();
    }
    function lift(c,id,node,x,z,low,index=0) {
      const m=new Elevator({builder:b,id,act:c.act,position:new V(x,low+index*2,z),
        axis:'y',positions:[low,low+2],initialIndex:index,gripStyle:'dots',gripDots:4,
        handlePalette:'gold',handleOffset:{x:0,y:-.4,z:.54,fixed:true},handleColor:0xffd54f}).attach(c.group);
      m.addTile(0,0,0,node,gold,{thickness:.34});
      m.group.add(monolithCounterweightLift({shaftDepth:low+6,pal:wood,trimPal:gold}));
      m.updateNodes();
      return m;
    }
    function spindle(c,id,x,y,z,initialStep,single=false) {
      const m=new Rotator({builder:b,id,act:c.act,position:new V(x,y,z),axis:'y',
        steps:4,initialStep,dial:true,dialPos:new V(.46,-.39,.46),
        dialColor:0x164741,trimColor:0xffd373,noRiderMove:!single && id!=='crown_bar'}).attach(c.group);
      // Fluted wind chest with a stationary bearing below the swept deck.
      const top = y - .8;
      const base = -2.92;
      const h = top - base;
      // In the choir, leave the moving ends bright and read the three
      // bearings as one family of recessed octagonal stone shafts.
      if (c.act===3) {
        const column=mesh(c.group,new THREE.CylinderGeometry(.34,.40,h,8),ink,x,base+h/2,z);
        column.rotation.y=Math.PI/8;
        for(const side of [-1,1])
          box(c.group,jade,.038,h-.9,.034,x+side*.095,base+h/2,z+.344);
      } else {
        tube(c.group,ink,.335,h,x,base+h/2,z);
        for(let i=0;i<8;i++){
          const angle=i*Math.PI/4;
          tube(c.group,i%2 ? wood : jade,.093,h-.23,
            x+.355*Math.cos(angle),base+h/2,z+.355*Math.sin(angle));
        }
      }
      for (const [lo,hi,start,height,pal] of [
        [.62,.46,base,.55,ink],[.48,.48,base+.55,.09,gold],
        [.44,.59,top-.43,.29,wood],[.6,.6,top-.14,.14,ink],
        [.24,.24,top,.26,gold]
      ]) {
        const course=mesh(c.group,new THREE.CylinderGeometry(hi,lo,height,8),pal,x,start+height/2,z);
        course.rotation.y=Math.PI/8;
      }
      tube(m.group,gold,.38,.09,0,-.755,0);
      if(single){
        box(m.group,wood,1.3,.19,.38,-.45,-.37,0);
        tube(m.group,ink,.32,.56,0,-.16,0);
        tube(m.group,gold,.18,.1,0,.13,0);
        m.addTile(-1,0,0,'wind_seat',gold);
      }else{
        const ids=[-1,0,1].map((dx,i)=>{
          m.addTile(dx,0,0,id+i,i===1?wood:c.act===3?paper:gold);
          return id+i;
        });
        g.chain(ids);
      }
      m.updateNodes();
      return m;
    }
    function span(m,left,right,step,ready=()=>true) {
      for(const i of [0,2]){
        g.rule([left,m.id+i],()=>ready()&&m.stepIndex===(step+i)%4);
        g.rule([m.id+(2-i),right],()=>ready()&&m.stepIndex===(step+i)%4);
      }
    }
    // A quarter turn of the bridge compresses a wind chest below the deck.
    // Its paired reed pipes are visible both on the barrel and on the piston.
    function windChest(c,shaft,id,x,y,z,raisedAlongZ) {
      const drop=1.36;
      const piston=drivenStep(b,shaft,id,[x,y,z],'jade',drop,()=>{
        const a=shaft.group.rotation.y;
        return (raisedAlongZ ? Math.sin(a) : Math.cos(a)) ** 2;
      });
      const foot=new THREE.Group();
      c.group.add(foot);
      foot.userData.rigidParts=piston.userData.rigidParts=true;
      const rim=y-1-drop, base=-2.95;
      box(foot,ink,.83,rim-base,.83,x,(rim+base)/2,z);
      box(foot,wood,.94,.22,.94,x,rim-.15,z);
      box(foot,gold,.95,.065,.95,x,rim-.035,z);
      tube(piston,wood,.335,drop+.1,x,y-1.05-drop/2,z);
      for (const s of [-1,1]) {
        tube(piston,gold,.064,drop+.04,x+s*.18,y-1.02-drop/2,z+.31);
        tube(piston,gold,.064,drop+.04,x+.31,y-1.02-drop/2,z+s*.18);
      }
      box(piston,gold,1.01,.065,1.01,x,y-.2,z);
      // An organ trunk with two mitred runs feeds the socket under the keys.
      const {x:cx,y:cy,z:cz}=shaft.group.position;
      const h=Math.min(cy-1.38,rim-.49);
      const elbowX=raisedAlongZ?cx:x, elbowZ=raisedAlongZ?z:cz;
      box(foot,wood,.39,.37,Math.abs(cz-z),elbowX,h,(cz+z)/2);
      box(foot,wood,Math.abs(cx-x),.37,.39,(cx+x)/2,h,elbowZ);
      tube(foot,gold,.29,.42,elbowX,h,elbowZ);
      tube(foot,gold,.48,.14,cx,h,cz);
      for (const [obj,u,v,w] of [[piston,x,y,z],[shaft.group,0,0,0]]) {
        for (const s of [-1,0,1]) {
          box(obj,gold,.084,.016,s===0?.61:.38,u+s*.15,v+.017,w);
        }
      }
    }
    const plate = (c,x,y,z) => {
      const p=pressurePlate({color:0xffbf49,pal:wood});
      c.ornament(p,x,y,z,'latch'+c.act,.12);
      return p;
    };
    function door(c,x,y,z) {
      c.tile('act'+c.act+'_portal',x,y,z);
      c.ornament(portalDoor({back:'z-',pal:wood,color:0xffcd72}),x,y,z,'gate'+c.act,1.5);
    }
    // I. Raise the first key and ride a one-sided crank to the folding screen.
    const a=court(1,-.5,-1,7.1);
    a.tile('start',-4,1,3);
    a.pavilion(-4,1,2);
    a.pipes(-3,0,2);
    const key=risingWalk(b,1,'key','jade',[[-3,1,3]]);
    const bellows=pull(b,1,'bellows',[-3,1.25,3.73],{
      pose:t=>key.move(t,false),arrive:()=>{key.move(1,true);g.refresh();}
    });
    bellows.locked=false;
    a.tile('ferry',-2,1,3,'jade');
    // The folded rank of pipes swings down to become a continuous pavement.
    const windGate=new FoldingWing({builder:b,id:'wind_gate',act:1,position:new V(-2,1,2.5),
      axis:'x',closedAngle:0,openAngle:-Math.PI/2,handlePos:new V(.56,.1,.06),
      handleFace:'fixed',dialColor:0x194945,trimColor:0xffcd72}).attach(a.group);
    const rank=buildWingStructure(windGate,{prefix:'rank',tilePal:paper,trimPal:gold});
    for (const j of [-1,0,1]){
      const h=2.68-.38*Math.abs(j);
      tube(windGate.leaf,j?jade:wood,.105,h,j*.24,h/2,-.33);
      tube(windGate.leaf,gold,.115,.09,j*.24,h-.05,-.33);
    }
    windGate.updateNodes();
    a.tile('quay',-1,1,0);
    const crank=spindle(a,'wind_arm',1,1,0,0,true);
    a.tile('wind_seal',1,1,2);
    const windPedal=plate(a,1,1,2);
    const pier=risingWalk(b,1,'wind_pier','jade',[[1,1,-2]]);
    let primed=false;
    a.tile('high_seal',3,3,-5);
    const latch=plate(a,3,3,-5);
    const fan=new FoldingWing({builder:b,id:'paper_fan',act:1,position:new V(2.5,3,-5),
      axis:'z',closedAngle:0,openAngle:Math.PI/2,handlePos:new V(.15,.22,-.62),
      handleFace:'fixed',hideBarrel:true,dialColor:0x194945,trimColor:0xffcd72}).attach(a.group);
    buildPalaceWallWing(fan,{height:3,width:1,wallPal:jade,trimPal:gold,
      floorPal:paper,roofPal:paper,floorPrefix:'fan'});
    // Bronze journals anchor both ends of the folding screen to the pier.
    for (const side of [-1,1]) {
      mesh(a.group,new THREE.CylinderGeometry(.115,.115,.13,12).rotateX(Math.PI/2),
        gold,2.5,2.985,-5+side*.45);
      box(a.group,ink,.25,.28,.095,2.54,2.83,-5+side*.43);
    }
    fan.locked=true;
    fan.updateNodes();
    door(a,-1,3,-5);
    a.pavilion(-2,2,-5,3);
    a.pipes(-2,1,-4);
    g.link('start',key.ids[0]);
    g.link(key.ids[0],'ferry');
    g.rule(['ferry',...rank,'quay'],()=>windGate.isOpen&&!windGate.inTransit);
    g.rule(['quay','wind_seat'],()=>crank.stepIndex===0);
    g.rule(['wind_seat','wind_seal'],()=>crank.stepIndex===1);
    g.rule(['wind_seat',pier.ids[0]],()=>crank.stepIndex===3);
    g.rule([pier.ids[0],'high_seal'],()=>ctx.getViewIndex()===3);
    g.chain(['fan_1','fan_2','fan_3']);
    g.rule(['high_seal','fan_1'],()=>fan.isOpen&&!fan.inTransit);
    g.rule(['fan_3','act1_portal'],()=>fan.isOpen&&!fan.inTransit);

    // II. Counterweights meet halfway. The suspended pans trade places underfoot.
    const d=court(2,-.5,-1,7.35);
    d.tile('east_bank',4,0,2);
    d.pavilion(4,0,1,3);
    d.pipes(3,0,1);
    const near=lift(d,'near_lift','near_top',3,2,0);
    const far=lift(d,'far_lift','far_top',-1,2,2,1);
    coupleElevators(near,far,{inverse:true});
    const bar=spindle(d,'reed_bar',1,2,2,1);
    g.rule(['east_bank','near_top'],()=>near.index===0);
    span(bar,'near_top','far_top',2,()=>near.index===1&&far.index===0);
    windChest(d,bar,'landing',-1,4,1,true);
    g.rule(['far_top','landing'],()=>far.index===1);
    const pan=new Rotator({builder:b,id:'balance',position:new V(-3,4.5,1),
      axis:'z',steps:2,initialStep:0,dial:false,act:2}).attach(d.group);
    pan.autoStepOnBoard=true;
    box(pan.group,wood,2.42,.26,.22,0,0,-.68).rotation.z=Math.atan2(-.5,1);
    d.tile(null,-3,4.8,0,'jade');
    box(d.group,gold,.32,.32,.6,-3,4.5,.45);
    for(const side of [-1,1]){
      const id=side===1?'bowl_a':'bowl_b';
      pan.addTile(side,-side*.5,0,id,gold,{thickness:.42,w:.74,d:.84,gimbal:true});
      box(pan.group,ink,.16,.16,.7,side,-side*.5,-.46);
      g.rule(['landing',id],()=>pan.stepIndex===(side===1?0:1));
      g.rule([id,'west_bank'],()=>pan.stepIndex===(side===1?1:0));
    }
    pan.updateNodes();
    d.tile('west_bank',-5,5,1);
    // Two cantilevered balconies share a central bearing. Turning the
    // cross-arm bridges both banks at once.
    const shuttle=spindle(d,'cloud_turn',-5,5,-1,0);
    door(d,-5,5,-3);
    span(shuttle,'west_bank','act2_portal',1);
    d.pipes(-4,3,-3);
    d.pavilion(-4,4,-4);

    // III. The wind wheel feeds two interlocked reeds above the wall.
    const c=court(3,2.5,-2,8.86);
    c.tile('garden',-3,2,4);
    c.tile('step',-2,2,4);
    c.tile(null,-2,1.2,2,'ink');
    const wheel=new Rotator({builder:b,id:'sun_wheel',position:new V(-2,3,2.30),
      axis:'z',steps:4,initialStep:0,dial:true,faceRadius:1.42, dialPos:new V(0,0,.27),
      dialColor:0x174b49,trimColor:0xffda79,noRiderMove:false,act:3}).attach(c.group);
    // The paired cradles stay level throughout the stroke.
    function solarDial(rotor) {
      const {x,y,z}=rotor.position;
      mesh(c.group,new THREE.CylinderGeometry(1.41,1.41,.008,36).rotateX(Math.PI/2),wood,x,y,z+.006);
      mesh(c.group,new THREE.CylinderGeometry(1.4,1.4,.22,48).rotateX(Math.PI/2),ink,x,y,z-.11);
      mesh(c.group,new THREE.TorusGeometry(1.375,.034,6,48),gold,x,y,z-.01);
      mesh(c.group,new THREE.RingGeometry(1.19,1.31,48).rotateY(Math.PI),wood,x,y,z-.223);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        box(rotor,gold,.05,.19,.009,1.22*Math.sin(a),1.22*Math.cos(a),.015).rotation.z=-a;
      }
      box(rotor,jade,.18,.87,.013,0,-.44,.022);
    }
    solarDial(wheel.group);
    mesh(wheel.group,new THREE.CylinderGeometry(.085,.085,.32,12).rotateX(Math.PI/2),gold,0,-1,.17);
    wheel.addTile(0,-1,.70,'clock_seat',paper,{thickness:.26,w:.84,d:.84,gimbal:true});
    wheel.updateNodes();
    // The two landing stones descend together to release the east pier.
    const shoe=drivenStep(b,wheel,'sky_roof',[0,3,2],'paper',1.2,
      ()=>Math.max(0,Math.sin(wheel.group.rotation.z)));
    c.tile(null,0,.78,2,'ink');
    box(c.group,gold,.98,.11,.98,0,.78,2);
    tube(shoe,wood,.37,1.3,0,1.35,2);
    for(const a of [-1,1]) {
      tube(shoe,gold,.064,1.3,a*.23,1.35,2.33);
      tube(shoe,gold,.064,1.3,.33,1.35,2+a*.23);
    }
    const lip=b.terrain({name:'lipBridge',parent:shoe,act:3,grounded:false,palette:'paper',support:'z'});
    lip.cell(0,3,3,{id:'lip'});
    g.chain(['garden','step']);
    g.rule(['step','clock_seat'],()=>wheel.stepIndex===0);
    g.rule(['clock_seat','lip'],()=>wheel.stepIndex===1);
    g.link('lip','sky_roof');
    const west=spindle(c,'west_reed',0,3,0,0);
    const east=spindle(c,'east_reed',3,3,-2,3);
    let coupled=true, summitArmed=false;
    const raised=()=>summitArmed && tower.index===1;
    coupleRotators(west,east,{ratio:-2,isEnabled:()=>coupled});
    east.locked=true;
    c.tile('choir_seal',0,3,-2);
    const clutch=plate(c,0,3,-2);
    windChest(c,west,'gallery',1,3,-2,false);
    g.link('choir_seal','gallery');
    const returnPier = retractingPier(b,3,'gallery_end',5,3,-2,'jade');
    span(west,'sky_roof','choir_seal',1);
    span(east,'gallery','gallery_end',0,()=>!raised());
    // Ride up on the east counterweight. One end of the crown reaches
    // a projected seam, the other returns across a physical bridge.
    const hoist=lift(c,'east_hoist','east_pier',6,-2,3,1);
    const tower=lift(c,'summit','summit_top',3,-5,5);
    coupleElevators(hoist,tower,{inverse:true});
    g.rule(['gallery_end','east_pier'],()=>hoist.index===0);
    const crown=spindle(c,'crown_bar',6,5,-4,0);
    // The centre is a bearing. The two moving tips are footbridges,
    // not seats that can carry a rider straight past the pivot.
    crown.supportsTile=id=>id==='crown_bar0'||id==='crown_bar2';
    const hub=plate(c,6,5,-4);
    crown.group.add(hub);
    hub.position.set(0,0,0);
    hub.userData.restHeight=hub.userData.pad.position.y;
    c.tile(null,7,1.45,-8,'ink');
    box(c.group,gold,.94,.09,.94,7,1.48,-8);
    box(c.group,wood,.61,1.57,.54,7,2.3,-8.11);
    box(c.group,gold,.25,.25,.45,7,3,-7.89);
    const dial=new THREE.Group(), carrier=new THREE.Group();
    dial.position.set(7,3,-7.58);
    c.group.add(dial,carrier);
    solarDial(dial);
    const farGrip=wheel.handle.clone();
    farGrip.position.z=.15;
    dial.add(farGrip);
    b.pickers.push({object:farGrip,kind:'handle',ref:farGrip,mechanism:wheel,act:3});
    wheel.addFacePicker(dial,1.42,farGrip);
    b.animators.push(()=>{
      farGrip.scale.copy(wheel.handle.scale);
      farGrip.visible=wheel.handle.visible && ctx.getViewIndex()<2;
      farGrip.userData.pickDisabled=ctx.getViewIndex()>=2;
    });
    mesh(dial,new THREE.CylinderGeometry(.12,.12,.31,12).rotateX(Math.PI/2),gold,0,-1,.18);
    const panDeck=b.terrain({act:3,name:'pendulum',palette:'paper',grounded:false,parent:carrier,support:'x'});
    panDeck.cell(7,3,-7,{id:'north_seal'});
    const northPedal=pressurePlate({color:0xffbf49,pal:wood});
    carrier.add(northPedal);
    northPedal.position.set(7,3,-7);
    box(carrier,wood,.92,.12,.92,7,2.57,-7);
    box(carrier,gold,.94,.06,.94,7,2.5,-7);
    // When the pan is at twelve o'clock the missing square lies one
    // storey below the tip, on the sightline from the west.
    followDrive(wheel,['lip','north_seal'],()=>{
      const angle=dial.rotation.z=wheel.group.rotation.z;
      carrier.position.set(Math.sin(angle),-Math.cos(angle),0);
      if (wheel.inTransit) {
        if (!g.blocked.has('lip')) g.block('lip');
        if (!g.blocked.has('north_seal')) g.block('north_seal');
      } else {
        lip.syncNodes();
        panDeck.syncNodes();
        if (wheel.stepIndex===1) g.unblock('lip');
        else if (!g.blocked.has('lip')) g.block('lip');
        g.unblock('north_seal');
      }
    });
    const bridge=risingWalk(b,3,'reed_key','jade',[[4,5,-4]]);
    // Matching mortises on the two fixed edges and the corner of the pan.
    function joint(group,x,y,z,dx,dz) {
      for (const offset of [-.245,.245]) {
        box(group,ink,dx ? .145 : .108,.035,dz ? .145 : .108,
          x+dx*.427+dz*offset,y+.017,z+dz*.427+dx*offset);
      }
    }
    joint(bridge.group,4,5,-4,0,-1);
    joint(northPedal,0,0,0,0,1);
    joint(northPedal,0,0,0,-1,0);
    joint(tower.group,0,0,0,1,0);
    // The two walkable ends share one counterweight.
    // A walking beam is visible through the gap under the two bridges.
    // Its left pushrod follows the entry and its right one the gallery.
    // The east reed can keep the gallery disengaged even at full stroke.
    const rocker=new THREE.Group();
    c.group.add(rocker);
    const beamRun=Math.hypot(5,4);
    rocker.position.set(2.5,-.58,0);
    rocker.rotation.y=Math.atan2(4,5);
    const beam=new THREE.Group();
    rocker.add(beam);
    box(beam,wood,beamRun,.32,.33,0,0,0);
    for (const s of [-1,1]) {
      box(beam,gold,beamRun,.055,.035,0,.07,s*.17);
      box(beam,ink,.16,.38,.38,s*(beamRun/2-.54),0,0);
    }
    tube(rocker,ink,.32,2.48,0,-1.32,0);
    mesh(rocker,new THREE.CylinderGeometry(.27,.27,.56,12).rotateX(Math.PI/2),gold,0,0,0);
    // Identical sunbursts on the moving stones match the dial's eight rays.
    for (const [parent,x,z] of [[shoe,0,2],[returnPier.parent,5,-2]]) {
      tube(parent,ink,.30,.018,x,3.012,z);
      tube(parent,gold,.134,.024,x,3.016,z);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        box(parent,gold,.038,.022,.082,x+.221*Math.sin(a),3.017,z+.221*Math.cos(a)).rotation.y=a;
      }
    }
    let voiced=false, charge=0;
    function exchange() {
      const travel=Math.sin(east.group.rotation.y)**2;
      const released=Math.max(0,-Math.cos(wheel.group.rotation.z));
      const output=(1-travel)*released;
      returnPier.move(1-output,!east.inTransit && !wheel.inTransit);
      const input=Math.max(0,Math.sin(wheel.group.rotation.z));
      beam.rotation.z=Math.atan2(1.34*(output-input),beamRun);
      beam.scale.x=1/Math.cos(beam.rotation.z);
      bridge.move(charge*travel,!east.inTransit && charge===1);
    }
    followDrive(east,['gallery_end',bridge.ids[0]],exchange);
    followDrive(wheel,['gallery_end'],exchange);
    const feed={move:t=>{charge=t;exchange();}};
    // Matching twin reeds on both landings and the driving shaft.
    for (const [parent,x,y,z] of [[east.group,0,0,0],[returnPier.parent,5,3,-2],[bridge.group,4,5,-4]]) {
      for (const side of [-1,1]) box(parent,gold,.055,.024,.45,x+side*.105,y+.015,z);
    }
    for(const i of [0,2]){
      g.rule(['east_pier','crown_bar'+i],()=>!raised() && hoist.index===1&&crown.stepIndex===1+i);
      g.rule(['north_seal','crown_bar'+(2-i)],()=>!raised() && crown.stepIndex===1+i &&
        wheel.stepIndex===2 && ctx.getViewIndex()===1);
      g.rule([bridge.ids[0],'crown_bar'+i],()=>!raised() && crown.stepIndex===i);
    }
    // The same pan that sounded the key at noon becomes the missing
    // corner at nine. From the west, (6,3,-7) projects to (4,5,-5).
    const elbow = () => wheel.stepIndex===3 && ctx.getViewIndex()===1;
    g.rule([bridge.ids[0],'north_seal'],elbow);
    g.rule(['north_seal','summit_top'],()=>elbow() && tower.index===0);
    // Lifting the occupied summit withdraws both lower spans. Their
    // original angles persist, so neither one arrives aligned.
    const origins=[crown.group.position.clone(),east.group.position.clone()];
    const sockets=[new V(3,7,-7),new V(1,7,-8)];
    const spans=[crown,east];
    // Each reed carries its own tapered organ pipe, telescoping down to the lake.
    const feet=spans.map((_,i)=>{
      const pillar=new THREE.Group();
      c.group.add(pillar);
      tube(pillar,i?jade:wood,.32,1,0,-.5,0);
      for(const sign of [-1,1])box(pillar,gold,.034,1,.034,.16*sign,-.5,.278);
      const rim=tube(c.group,gold,.385,.14,0,0,0);
      return p=>{
        rim.position.copy(p).y-=.81;
        pillar.position.copy(rim.position);
        pillar.scale.y=Math.max(.1,rim.position.y+3);
      };
    });
    let extension=0, transfer=null;
    const extend=p=>{
      extension=p;

      spans.forEach((m,i)=>{
        const stroke=THREE.MathUtils.smoothstep(p,i ? .52:.36,1);
        m.group.position.lerpVectors(origins[i],sockets[i],stroke);
        m.group.position.y=THREE.MathUtils.lerp(origins[i].y,7,THREE.MathUtils.smoothstep(p,0,i ? .52:.36));
        // Clear the summit shaft on opposite sides before docking.
        if(i) m.group.position.x-=1.24*Math.sin(Math.PI*stroke);
        else m.group.position.z-=1.08*Math.sin(Math.PI*stroke);
        feet[i](m.group.position);
        m.updateNodes();
      });
    };
    const carry=()=>{
      if(!summitArmed || tower.moving || tower.dragging || hoist.moving || hoist.dragging || transfer || extension===tower.index) return;
      const target=tower.index;
      const drives=[tower,hoist,crown,east];
      drives.forEach(m=>m.isBusy=true);
      decks.forEach(id=>g.block(id));
      transfer=new TWEEN.Tween({p:extension}).to({p:target},1480)
        .onUpdate(({p})=>extend(p))
        .onComplete(()=>{
          transfer=null;
          drives.forEach(m=>m.isBusy=false);
          decks.forEach(id=>g.unblock(id));
          g.refresh();
          sound.playRotateSnap();
        }).start();
    };
    extend(0);
    const decks=spans.flatMap(m=>[0,1,2].map(i=>m.id+i));
    followDrive(tower,decks,carry);
    followDrive(hoist,decks,carry);
    for (const i of [0,2]) {
      g.rule(['summit_top','crown_bar'+i],()=>raised() && crown.stepIndex===1+i);
      for (const j of [0,2]) {
        g.rule(['crown_bar'+(2-i),'east_reed'+(2-j)],()=>raised() &&
          crown.stepIndex===1+i && east.stepIndex===j);
      }
      g.rule(['east_reed'+i,'goal'],()=>raised() && east.stepIndex===i);
    }
    c.tile('goal',-1,7,-8);

    const soundOrgan=c.pipes(2,5,-6);
    const relic=goalAltar({gem:0xffda74,pal:wood,halo:0xffedcf});
    c.ornament(relic,-1,7,-8,'finial',1.6);
    joint(c.group,-1,7,-8,1,0);
    function depress(p) {
      new TWEEN.Tween(p.userData.pad.position).to({y:.02},180).start();
    }
    const handleViews = { bellows:[0,1], wind_arm:[0,3], paper_fan:[0,3], near_lift:[0,1], far_lift:[0,1],
      reed_bar:[0,1], cloud_turn:[0], sun_wheel:[0,1], west_reed:[0,3], east_reed:[0,1],
      east_hoist:[0,3], summit:[0,1], crown_bar:[0,1] };
    for (const m of b.mechanisms) m.handleViews = handleViews[m.id];
    return {
      initialAct:1,rotatable:true,fixedViews:[2],startNodeId:actEntries[1].entryNodeId,goalNodeId:'goal',frame,actEntries,
      victoryFrame:{target:new V(-.65,7.55,-8),width:5.6,height:6},
      lastStep(id){
        return raised() && /^east_reed[02]$/.test(id) && g.nodes.get(id).neighbors.has('goal');
      },
      withdraw(id,done){
        const islands=new THREE.Group();
        c.group.add(islands);
        islands.attach(relic);
        const hit=b.pickers.find(p=>p.ref?.userData.tileId==='goal');
        if(hit)islands.attach(hit.object);
        for(const key of [id,'goal']){
          const {x,y,z}=g.pos(key);
          box(islands,paper,.997,.32,.997,x,y-.16,z);
          box(islands,gold,.94,.055,.94,x,y-.345,z);
          box(islands,wood,.81,.12,.81,x,y-.427,z);
          tube(islands,gold,.26,.026,x,y+.01,z);
          tube(islands,key===id?ink:wood,.214,.032,x,y+.012,z);
        }
        // Keep the sea visible behind the final two tiles after the court vanishes.
        const sea=c.group.children.find(part=>part.userData.isSea);
        const waterY=sea.position.y;
        sea.material.userData.lockWaterCenter=true;
        const retreat=new THREE.Group();
        for(const part of [...c.group.children]){
          if(part!==islands && !part.userData.isSea)retreat.add(part);
        }
        c.group.add(retreat);
        retreat.userData.pickDisabled=true;
        retreat.userData.noFrame=true;
        for(const m of b.mechanisms)m.locked=true;
        new TWEEN.Tween({u:0}).to({u:1},2150).onUpdate(({u})=>{
          const p=THREE.MathUtils.smoothstep(u,0,1);
          retreat.position.y=-16*p;
          retreat.scale.y=1-.94*p;
          sea.position.y=retreat.position.y+waterY*retreat.scale.y;
          if(p===1)retreat.visible=false;
        }).onComplete(done).start();
      },
      puzzleState: () => [primed,voiced,coupled,summitArmed],
      onLeaveNode(id) {
        if(id==='summit_top' && tower.index===0) summitArmed=false;
        if(id==='crown_bar1') hub.userData.pad.position.y=hub.userData.restHeight;
      },
      onEnterNode(id) {
        if(id==='summit_top') summitArmed=true;
        if(id==='goal') soundOrgan();
        if(id==='crown_bar1') hub.userData.pad.position.y=.02;
        if(id==='wind_seal'&&!primed){primed=true;raiseKey(pier,windPedal);}
        if(id==='north_seal'&&!voiced){voiced=true;raiseKey(feed,northPedal);}
        if(id==='high_seal'&&fan.locked){depress(latch);fan.locked=false;}
        if(id==='choir_seal'&&coupled){depress(clutch);coupled=false;east.locked=false;}
        if(id==='act1_portal'||id==='act2_portal'){
          const fromAct=id==='act1_portal'?1:2;
          ctx.transitionAct({fromAct,toAct:fromAct+1,...actEntries[fromAct+1],
            passage:fromAct===1?'balance':'orrery',frameOpts:frame});
        }
      }
    };
  }
};
