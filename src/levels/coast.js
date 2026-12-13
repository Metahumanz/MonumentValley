// Two coastal signal stations. Every crossing has an explicit docking condition.
import { Rotator, Elevator, Ferry, HingedBridge, coupleElevators } from '../mechanisms.js';
import { goalAltar, holdPlate, water, waterChannelTrack, couplingCollar, sliderHandle, windmillSail } from '../core/props.js';
import { sound } from '../audio.js';
import { reducedMotion } from '../systems/Motion.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);

function coast(b, night) {
  const stone = b.pal('stone', night ? 0x6388aa : 0xda8266);
  const trim = b.pal('trim', night ? 0xb4e3dc : 0xffe4ae);
  const gold = b.pal('gold', 0xf6b755);
  const sea = water({size: 46, deep: night ? 0x183254 : 0x8e4c68,
    shallow: night ? 0x2e7392 : 0xf39a78, opacity: 0.95});
  sea.position.y = -2.7;
  sea.userData.noFrame = true;
  b.group.add(sea);
  b.graph.autoLink = false;
  const pier = b.terrain({name: 'pier', palette: 'stone', baseY: -4});
  const tile = (id,x,y,z) => pier.cell(x,y,z,{id});
  function goal(x,y,z) {
    tile('goal',x,y,z);
    b.decor(goalAltar({gem: 0xffcf53, pal: trim}),{x,y,z,soft:true});
  }
  return {stone,trim,gold,tile,goal};
}

// A split brass lens with an amber core. Its two halves stand upright when lit.
function lens(b,x,z,trim) {
  const root = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.23,.36,1.45,8),trim.material);
  base.position.y = .72;
  const glow = new THREE.Mesh(new THREE.OctahedronGeometry(.27),
    new THREE.MeshBasicMaterial({color:0x52647c}));
  glow.position.y = 1.91;
  const iris = new THREE.Group();
  iris.position.y = 1.91;
  iris.rotation.y = Math.PI/4;
  const rim = new THREE.MeshBasicMaterial({color:0xffc365});
  for (const sign of [-1,1]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.51,.055,5,20,Math.PI-.26),rim);
    arc.rotation.z = sign * Math.PI/2 + .13;
    iris.add(arc);
  }
  iris.rotation.x = Math.PI/2;
  root.add(base,glow,iris);
  b.decor(root,{x,y:0,z,w:.94,h:2.5,d:.94,name:'lens'});
  return () => {
    glow.material.color.setHex(0xfff2ac);
    new TWEEN.Tween(iris.rotation).to({x:0}, reducedMotion()?0:380).start();
  };
}

export const level11 = {
  id:11, title:'第十一章 · 双星港', subtitle:'Twin Beacons',
  description:'站上金色桥尖，随转盘往返两座灯塔。双灯亮起，折桥落下。',
  theme:{ skyTop:'#162347',skyBottom:'#679bb1',accent:'#ffc45b',haze:'#5793ae' },
  ambientFreq:164.81, ambientMode:'celestial',
  build(b,ctx) {
    const {tile,trim,gold,goal} = coast(b,true);
    const g = b.graph;
    tile('start',-3,0,0);
    tile('quay',-2,0,0);
    g.link('start','quay');
    goal(3,0,0);
    const arm = new Rotator({builder:b,id:'needle',position:V(0,0,0),
      initialStep:2,dialPos:V(.53,-.55,.53),dialColor:0x295377,trimColor:0xffd173}).attach();
    arm.addTile(0,0,0,'hub',trim);
    arm.addTile(1,0,0,'tip',gold);
    arm.updateNodes();
    g.link('hub','tip');
    g.rule(['tip','quay'],()=>arm.stepIndex===2);
    const span = new HingedBridge({builder:b,id:'fold',axis:'z',position:V(2,0,0)}).attach();
    span.addTile(0,0,0,'span',trim);
    g.rule(['tip','span'],()=>arm.stepIndex===0 && span.isOpen);
    g.rule(['span','goal'],()=>span.isOpen);

    const lamps = new Map();
    for (const [id,z,step] of [['dawn',3,3],['dusk',-3,1]]) {
      tile(id,0,0,z);
      tile(id+'_dock',0,0,z*2/3);
      g.link(id,id+'_dock');
      g.rule(['tip',id+'_dock'],()=>arm.stepIndex===step);
      const plate=holdPlate({pal:gold,color:0xffb93d});
      b.decor(plate,{x:0,y:0,z,soft:true});
      const rock=b.terrain({name:id,palette:'stone',baseY:-4});
      rock.cell(-1,0,z,{walkable:false});
      lamps.set(id,{plate,light:lens(b,-1,z,trim),on:false});
    }
    let count=0;
    return {
      startNodeId:'start',goalNodeId:'goal',frame:{floorY:-1.6,padding:1.35},
      objective:()=>count===2?'双灯已亮 · 将桥尖转向祭坛':`点亮双塔  ${count} / 2  ·  站上桥尖，点击转盘`,
      onEnterNode(id) {
        const lamp=lamps.get(id);
        if (!lamp || lamp.on) return;
        lamp.on=true;
        lamp.plate.userData.setPressed(true);
        lamp.light();
        sound.playSwitch();
        ctx.spawnPulse(g.pos(id),0xffdb78);
        if (++count===2) span.setOpen(true,580,()=>ctx.spawnPulse(g.pos('span'),0xffda83));
      }
    };
  }
};

export const level12 = {
  id:12, title:'第十二章 · 风盐场', subtitle:'The Salt Works',
  description:'双台此升彼降。等人离船后，让空船停在弯道的金环上，替你压住末桥。',
  theme:{skyTop:'#f79b81',skyBottom:'#ffe5be',accent:'#a3404b',haze:'#f3bea0'},
  ambientMode:'suspended',ambientFreq:196,
  build(b,ctx) {
    const {tile,trim,gold,goal} = coast(b,false);
    const g=b.graph;
    tile('start',-4,0,2);
    tile('dock',-2,0,2);
    tile('pier',-1,0,2);
    tile('seal',-3,2,1);
    tile('landing',2,0,0);
    tile('loft',3,2,-1);
    goal(3,2,-3);

    const lift=(id,x,z,initialIndex)=>{
      const m=new Elevator({builder:b,id,position:V(x,0,z),positions:[0,2],initialIndex,
        handleOffset:{x:.54,y:-.22,z:.54,rotY:Math.PI/4}}).attach();
      m.addTile(0,0,0,id+'_top',trim);
      const band=couplingCollar({radius:.46});
      band.position.y=-.65;
      m.group.add(band);
      return m;
    };
    const west=lift('west',-3,2,0), east=lift('east',3,0,1);
    coupleElevators(west,east);
    const stations=[V(0,0,2),V(0,0,0),V(1,0,0)];
    const boat=new Ferry({builder:b,id:'skiff',position:stations[0],stations}).attach();
    boat.addTile(0,0,0,'boat',gold);
    // A separate grip lets the player send the empty boat back without boarding it.
    boat.handle=sliderHandle({pal:trim});
    boat.handle.position.set(.45,-.18,.45);
    boat.handle.rotation.y=Math.PI/4;
    boat.group.add(boat.handle);
    b.pickers.push({object:boat.handle,kind:'handle',ref:boat.handle,mechanism:boat});
    boat.locked=true;
    const rail=waterChannelTrack({points:stations.map(p=>p.clone().add(V(0,-.94,0)))});
    b.group.add(rail);
    const pad=holdPlate({pal:gold,color:0xaf3745});
    b.decor(pad,{x:-3,y:2,z:1,soft:true});
    const socket=holdPlate({pal:trim,color:0xffd557});
    b.decor(socket,{x:0,y:-.87,z:0,soft:true});
    const span=new HingedBridge({builder:b,id:'weir',axis:'x',position:V(3,2,-2)}).attach();
    span.addTile(0,0,0,'weir_top',trim);
    const mills=b.terrain({name:'wind',palette:'stone',baseY:-4});
    for(const [x,y,z] of [[-4,2,0],[1,1,-3]]) {
      mills.cell(x,y,z,{walkable:false});
      const mast=new THREE.Mesh(new THREE.CylinderGeometry(.1,.22,1.2,8),trim.material);
      const mill=windmillSail({radius:.94,pal:trim,accent:0xbd4952});
      mast.position.set(0,-.55,-.26);
      mill.add(mast);
      b.decor(mill,{x,y:y+1.15,z,w:1.9,h:1.9,d:.8,name:'wind wheel',soft:true});
    }
    g.rule(['start','west_top','dock'],()=>west.index===0);
    g.rule(['west_top','seal'],()=>west.index===1);
    g.link('dock','pier');
    g.rule(['pier','boat'],()=>boat.index===0);
    g.rule(['boat','landing'],()=>boat.index===2);
    g.rule(['landing','east_top'],()=>east.index===0);
    g.rule(['east_top','loft'],()=>east.index===1);
    g.rule(['loft','weir_top','goal'],()=>span.isOpen);
    // Only an empty skiff can be left behind at the bend. After it docks,
    // latch the weir so a later drag cannot drop the bridge under a walker.
    let launched=false, moored=false, aboard=false, landed=false;
    boat.onChange=()=>{
      if (!landed || aboard || moored || boat.inTransit || boat.index!==1) return;
      moored=true;
      socket.userData.setPressed(true);
      span.setOpen(true,600,()=>ctx.spawnPulse(g.pos('weir_top'),0xffe761));
    };
    return {
      startNodeId:'start',goalNodeId:'goal',frame:{floorY:-1.4,padding:1.26},
      objective:()=>!launched?'坐左台升起，踩下红印解锁渡船':
        moored?'末桥已落 · 乘右台登顶':'渡船靠岸后，将它送回弯道金环',
      onLeaveNode(id) { if (id==='boat') aboard=false; },
      onEnterNode(id) {
        if (id==='boat') aboard=true;
        if (id==='landing') landed=true;
        if (id==='seal' && !launched) {
          launched=true;
          pad.userData.setPressed(true);
          boat.locked=false;
          ctx.spawnPulse(g.pos('boat'),0xffdc78);
          sound.playSwitch();
        }
      }
    };
  }
};
