import { dome, lantern, holdPlate, portalDoor, goalAltar, water, lotusBeacon } from '../core/props.js';
import { Elevator, Rotator, coupleElevators } from '../mechanisms.js';
import { Crow } from '../entities.js';

export const level6 = {
  id: 6,
  title: '第六章 · 鸦巢',
  subtitle: 'The Rookery',
  description: '桥面齐平，乌鸦就会走过去。看准它脚下的石板，移动桥身。',
  theme: {
    grip: 'gem', masonry: 'star', shadow: 0x211b4d, breeze: 0.52,
    skyTop: '#241d3c', skyBottom: '#6b4870', accent: '#ffb454',
    haze: '#3c2c55', hazeAmount: 0.24
  },
  ambientFreq: 130.81,
  ambientMode: 'mystic',

  build(b, ctx) {
    b.pal('night', 0x6a61a0, { top: 0x9d95cc, lit: 0x6a61a0, shade: 0x4a4278, core: 0x2e2a52 });
    b.pal('plum', 0x764f77, { top: 0xa87ba8, lit: 0x764f77, shade: 0x553a56, core: 0x392739 });
    b.pal('amber', 0xd99a44, { top: 0xffd489, lit: 0xd99a44, shade: 0xac7526, core: 0x7f5617 });
    const night = b.get('night'), plum = b.get('plum'), amber = b.get('amber');
    const g = b.graph;
    const court=b.createAct(1);
    const bells=b.createAct(2,{visible:false});
    const rock = b.terrain({ act:1, name: 'rookery', palette: 'night', baseY: -5 });
    const cell = (id,x,y,z) => rock.cell(x,y,z,{id});
    cell('start',0,0,5);
    cell('gallery',0,0,4);
    cell('balcony',1,0,4);
    cell('causeway',0,0,3);
    cell('approach',0,0,2);
    cell('seal',5,-1,0);
    cell('sky_walk',0,2,-2);
    cell('act_portal',1,2,-2);

    function tower(parent,x,y,z,depth,pal) {
      const pier=new THREE.Mesh(new THREE.BoxGeometry(.76,depth,.76),pal.material);
      pier.position.set(x,y-depth/2,z);
      parent.add(pier);
      for(const offset of [.32,.52]){
        const band=new THREE.Mesh(new THREE.BoxGeometry(.85,.064,.85),amber.material);
        band.position.set(x,y-offset,z);
        parent.add(band);
      }
    }
    function swivel(id,x,y,z,act=court){
      const turn=new Rotator({
        builder:b,id,position:new THREE.Vector3(x,y,z),axis:'y',steps:4,
        initialStep:id==='elbow'?2:0,dial:true,dialPos:new THREE.Vector3(.65,-.42,.65),
        dialColor:0x553a56,trimColor:0xffd54f
      }).attach(act.group);
      tower(act.group,x,y-.25,z,5,plum);
      return turn;
    }
    const elbow=swivel('elbow',0,0,0);
    elbow.addTile(0,0,1,'elbow_s',night);
    elbow.addTile(0,0,0,'elbow_c',amber);
    elbow.addTile(-1,0,0,'elbow_w',night);

    elbow.updateNodes();

    function liftAt(id,x,z,positions,initialIndex,handle=true,act=court) {
      const lift=new Elevator({
        builder:b,id,position:new THREE.Vector3(x,0,z),positions,initialIndex,
        gripStyle:'dots',gripAxis:'y',gripDots:4,handle,handlePalette:'amber',
        handleOffset:{x:.42,y:-.49,z:.52,fixed:true}
      }).attach(act.group);
      lift.addTile(0,0,0,id+'_deck',amber,{thickness:.32});
      tower(lift.group,0,-.31,0,5,plum);
      return lift;
    }
    // The shared graph supplies every crossing from flush masonry.
    // No authored edges, drops or one-way routes.
    const span=liftAt('side_span',2,0,[0,1.35],0);
    span.addTile(1,0,0,'span_tip',amber,{thickness:.32});
    tower(span.group,1,-.31,0,5,plum);
    const outer=liftAt('outer',4,0,[-1,1.35],1);
    const dock=liftAt('west',-2,0,[-1.35,0],0,false);
    const lift=liftAt('belfry',-3,0,[0,2],0);
    const link=liftAt('counterspan',-1,-2,[.48,2],1,false);
    coupleElevators(lift,link);
    const upper=swivel('sky_turn',-3,2,-2);
    upper.addTile(-1,0,0,'sky_w',night);
    upper.addTile(0,0,0,'sky_c',amber);
    upper.addTile(1,0,0,'sky_e',night);

    const pad=holdPlate({color:0xffd54f,pal:amber});
    b.decor(pad,{x:5,y:-1,z:0,w:.88,h:.2,d:.88,name:'sealPad',act:1,soft:true});
    const signal=new THREE.Mesh(new THREE.OctahedronGeometry(.14),new THREE.MeshBasicMaterial({color:0x564665}));
    signal.position.set(5,-.62,-.56);
    court.group.add(signal);
    b.decor(portalDoor({color:0x73ffea,pal:plum,back:'z-'}),
      {x:1,y:2,z:-2,w:.9,h:1.7,d:.9,name:'actDoor',act:1,soft:true});
    for(const [x,y,z] of [[-1,0,5],[1,-.3,5],[-4,-.4,0],[0,2,-3],[2,2,-3]]){
      rock.cell(x,y,z,{walkable:false,palette:'plum'});
      b.decor(dome({roof:'rook',radius:.42,height:.94,bodyPal:plum,gold:0xffd489}),
        {x,y,z,w:.85,h:1.4,d:.85,act:1,name:'rookTower'});
    }
    b.decor(lantern({color:0xffb454,post:.55}),{x:1.35,y:0,z:4.36,w:.28,h:1,d:.28,act:1,name:'lamp'});
    const lake = water({size:36,deep:0x1d1836,shallow:0x4c3a6a,opacity:.95});
    lake.position.y=-3.3;
    lake.userData.noFrame=true;
    court.group.add(lake);
    for(const [x,z] of [[-4,4],[5,3],[-4,-4],[4,-5]]) {
      b.decor(lotusBeacon({color:0xffb454,petalColor:0x764f77,scale:.9}),
        {x,y:-3.28,z,w:.7,h:.35,d:.7,name:'rookLotus',act:1,soft:true,noFrame:true});
    }

    // Each ratchet advances by one notch on a fresh press.
    b.pal('lagoon',0x24858d,{top:0x77dad3,lit:0x328e9c,shade:0x265776,core:0x19334f});
    const jade=b.get('lagoon');
    const shore=b.terrain({act:2,name:'bells',palette:'lagoon',baseY:-5});
    const pier=(id,x,y,z)=>shore.cell(x,y,z,{id});
    pier('a2_entry',0,0,5);
    pier('porch',0,0,4);
    pier('sun_lip',2,0,2);
    pier('moon_lip',2,2,-2);
    pier('wing_key',5,2,0);
    pier('act2_portal',0,3.5,-5);
    pier('sun_pad',-5,0,0);
    pier('moon_pad',-2,2,0);
    const cage=liftAt('choir',-4,0,[0,2],1,true,bells);
    cage.addTile(1,0,0,'choir_tip',jade,{thickness:.32});
    tower(cage.group,1,-.31,0,5,plum);
    const axle=(id,y,z,step,pal)=>{
      const m=new Rotator({builder:b,id,axis:'y',steps:4,initialStep:step,
        position:new THREE.Vector3(0,y,z),automatic:true}).attach(bells.group);
      for(const x of [-1,0,1])m.addTile(x,0,0,id+['_a','_hub','_b'][x+1],pal);
      tower(bells.group,0,y-.25,z,6,plum);
      m.updateNodes();
      return m;
    };
    const sun=axle('sun',0,2,0,amber), moon=axle('moon',2,-2,3,jade);
    const east=liftAt('east',3,2,[0,2],0,true,bells);
    const far=liftAt('far',3,-2,[.5,2],0,false,bells);
    const fork=swivel('fork',3,2,0,bells);
    fork.addTile(1,0,0,'fork_e',jade);
    fork.addTile(0,0,0,'fork_hub',amber);
    fork.addTile(0,0,-1,'fork_n',jade);
    const spire=liftAt('spire',0,-4,[2,3.5],0,true,bells);
    spire.locked=true;
    // The side tower engages the return hoist. Until then the far
    // landing stays below the bridge, even if the east lift is lowered.
    coupleElevators(east,far,{isEnabled:()=>!spire.locked&&!far.moving});
    const marks=new Map();
    for(const [id,color,pal] of [['sun_pad',0xffce66,amber],['moon_pad',0x6dfff1,jade],['wing_key',0xffce66,amber]]){
      const plate=holdPlate({color,pal});
      marks.set(id,plate);
      const {x,y,z}=g.pos(id);
      b.decor(plate,{act:2,x,y,z,w:.9,h:.2,d:.9,name:id+'Mark',soft:true});
    }
    b.decor(portalDoor({color:0x73ffea,pal:jade,back:'x-'}),
      {act:2,x:0,y:0,z:5,w:.9,h:1,d:.9,name:'bellDoor',soft:true});
    b.decor(portalDoor({color:0xffd78a,pal:jade,back:'z-'}),
      {act:2,x:0,y:3.5,z:-5,w:.9,h:1.7,d:.9,name:'harborDoor',soft:true});
    for(const [x,y,z] of [[-5,1,-1],[-3,1.3,-2],[-1,-.3,5],[1,-.6,5],[5,1,-1],[1,2.3,-5]]){
      shore.cell(x,y,z,{walkable:false,palette:'plum'});
      b.decor(dome({roof:'rook',radius:.43,height:1,bodyPal:jade,gold:0xffd489}),
        {act:2,x,y,z,w:.88,h:1.5,d:.88,name:'bellRoof'});
    }
    const tide=water({size:36,deep:0x10263d,shallow:0x326479,opacity:.95});
    tide.position.y=-3.3;
    tide.userData.noFrame=true;
    bells.group.add(tide);
    for(const [x,z] of [[-3,4],[5,4],[-4,-4],[4,-5]]){
      b.decor(lotusBeacon({color:0x7bffe1,petalColor:0x288588,scale:.9}),
        {act:2,x,y:-3.28,z,w:.7,h:.35,d:.7,name:'bellLotus',soft:true,noFrame:true});
    }

    // The last court uses one carriage as a shared ferry and as the
    // counterweight for the missing centre of the upper causeway.
    const port=b.createAct(3,{visible:false});
    b.pal('coral',0xc27058,{top:0xfbb692,lit:0xc27058,shade:0x954761,core:0x542f53});
    const coral=b.get('coral');
    const quay=b.terrain({act:3,name:'harbor',palette:'coral',baseY:-6});
    const block=(id,x,y,z)=>quay.cell(x,y,z,{id});
    block('a3_entry',0,0,5);
    block('quay',0,0,4);
    block('quay_mid',0,0,3);
    block('quay_end',0,0,2);
    block('anchor',-3,0,-1);
    block('cliff_key',5,2,-3);
    block('crown_walk',0,2,-3);
    block('crown_lip',-1,2,-3);
    block('goal',-3,2,-5);
    const ferry=new Elevator({
      builder:b,id:'keel',axis:'x',positions:[-3,0,3],initialIndex:1,
      position:new THREE.Vector3(),gripStyle:'dots',gripAxis:'x',gripDots:4,
      handlePalette:'amber',handleOffset:{x:.60,y:-.42,z:.55,rotY:Math.PI/2,fixed:true}
    }).attach(port.group);
    ferry.addTile(0,0,0,'bow',jade,{thickness:.45});
    ferry.addTile(0,0,1,'stern',jade,{thickness:.45});
    for(const z of [0,1]){
      tower(ferry.group,0,-.45,z,1.65,plum);
      const rail=new THREE.Mesh(new THREE.BoxGeometry(7,.12,.16),amber.material);
      rail.position.set(0,-2.16,z);
      port.group.add(rail);
    }
    const crane=liftAt('crane',3,-1,[0,2],0,true,port);
    crane.locked=true;
    const ridge=liftAt('ridge',1,-3,[.25,2],0,false,port);
    ferry.coupledPartners.push({partner:ridge,isEnabled:()=>true});
    ridge.coupledPartners.push({partner:ferry,isEnabled:()=>true});
    ferry.onChange=()=>{
      if(vane.locked)return;
      const ratio=1-Math.min(1,Math.abs(ferry.group.position.x)/3);
      ridge.index=ratio>.5?1:0;
      ridge.value=ridge.group.position.y=.25+1.75*ratio;
      ridge.updateNodes();
    };
    const horn=swivel('horn',3,2,-3,port);
    horn.addTile(1,0,0,'horn_e',coral);
    horn.addTile(0,0,0,'horn_hub',amber);
    horn.addTile(0,0,-1,'horn_n',coral);
    const vane=swivel('vane',-3,2,-3,port);
    vane.addTile(0,0,-1,'vane_n',jade);
    vane.addTile(0,0,0,'vane_hub',amber);
    vane.addTile(0,0,1,'vane_s',jade);
    vane.locked=true;
    for(const [id,x,y,z] of [['anchor',-3,0,-1],['cliff_key',5,2,-3]]){
      const plate=holdPlate({color:0xffce66,pal:amber});
      marks.set(id,plate);
      b.decor(plate,{act:3,x,y,z,w:.9,h:.2,d:.9,name:id+'Mark',soft:true});
    }
    b.decor(portalDoor({color:0xffd78a,pal:plum,back:'x-'}),
      {act:3,x:0,y:0,z:5,w:.9,h:1,d:.9,name:'quayDoor',soft:true});
    b.decor(goalAltar({gem:0xffc266,pal:amber,halo:0xfff0d0}),
      {act:3,x:-3,y:2,z:-5,w:.9,h:1.7,d:.9,name:'altar',soft:true});
    for(const [x,y,z] of [[-4,.2,-1],[-4,1.8,-5],[1,-.3,5],[-1,.5,5],[5,1,-4],[0,2.2,-4]]){
      quay.cell(x,y,z,{walkable:false,palette:'plum'});
      b.decor(dome({roof:'rook',radius:.42,height:1.15,bodyPal:coral,gold:0xffd489}),
        {act:3,x,y,z,w:.87,h:1.7,d:.87,name:'harborRoof'});
    }
    const bay=water({size:38,deep:0x28244a,shallow:0x825371,opacity:.95});
    bay.position.y=-2.65;
    bay.userData.noFrame=true;
    port.group.add(bay);
    for(const [x,z] of [[-5,2],[4,3],[-5,-4],[4,-6]]){
      b.decor(lotusBeacon({color:0xffd77c,petalColor:0xdd7258,scale:1}),
        {act:3,x,y:-2.63,z,w:.7,h:.35,d:.7,name:'portLotus',soft:true,noFrame:true});
    }

    // Moving a rigid deck breaks its outside connections only. Preserve
    // the adjacency of its paving even during a long drag.
    g.refresh();
    for(const node of g.nodes.values()){
      if(!node.owner)continue;
      for(const id of node.neighbors){
        if(id>node.id&&g.nodes.get(id).owner===node.owner)g.link(node.id,id);
      }
    }

    // A bird reserves its own cell and the next step only. All structural
    // edges are shared with Ida, including edges on other mechanisms.
    const point = id => g.pos(id).clone().add(new THREE.Vector3(0,id==='seal'||marks.has(id) ? .08 : .02,0));
    const birds = [];
    function createBird(start) {
      const crow = new Crow([point(start)]);
      b.acts.get(g.nodes.get(start).act).group.add(crow.group);
      const bird = {crow,cell:start,previous:null,next:null,progress:0,rest:0};
      birds.push(bird);
      g.occupants.set(start,bird);
      return bird;
    }
    createBird('causeway');
    createBird('choir_deck');
    createBird('quay_mid');
    const activeBird=()=>birds[(g.activeAct||1)-1];
    function reserve(bird) {
      for(const [id,owner] of g.occupants) if(owner===bird) g.occupants.delete(id);
      g.occupants.set(bird.cell,bird);
      if(bird.next) g.occupants.set(bird.next,bird);
    }
    function exits(id){
      const node=g.nodes.get(id);
      return [...node.neighbors].filter(next=>{
        const to=g.nodes.get(next);
        if(node.owner?.inTransit)return to.owner===node.owner&&!g.blocked.has(next);
        return g.isNodeStructural(to);
      });
    }
    function stepBird(bird,dt) {
      const {crow} = bird;
      const start = point(bird.cell);
      if(bird.stride){
        const step=bird.stride;
        const before=step.left;
        step.left=Math.max(0,before-dt);
        step.offset.multiplyScalar(step.left/before);
        crow.group.position.copy(start).add(step.offset);
        if(!step.left)bird.stride=null;
        return;
      }
      if(!bird.next) {
        crow.group.position.copy(start);
        bird.rest=Math.max(0,bird.rest-dt);
        if(bird.rest>0||dt<=0)return;
        const options = exits(bird.cell).filter(id=>!g.occupants.has(id)&&!ctx?.occupies(id));
        if(!options.length) return;
        // Take the next exit clockwise around the incoming edge. On a
        // tree this visits every open branch before repeating a circuit.
        const bearing=id=>{
          const delta=g.pos(id).clone().sub(start);
          return Math.atan2(delta.z,delta.x);
        };
        options.sort((a,b)=>bearing(a)-bearing(b));
        const entry=options.indexOf(bird.previous);
        bird.next=options[(entry+1)%options.length];
        bird.progress=0;
        reserve(bird);
      }
      const destination=point(bird.next);
      const u=bird.progress=Math.min(1,bird.progress+dt/.83);
      crow.group.position.lerpVectors(start,destination,u);
      const v=destination.clone().sub(start);
      const yaw=Math.atan2(v.x,v.z), old=crow.group.rotation.y;
      crow.group.rotation.y+=Math.atan2(Math.sin(yaw-old),Math.cos(yaw-old))*Math.min(1,dt*12);
      const swing=Math.sin(u*Math.PI*4);
      crow.torso.position.y=.023*Math.abs(swing);
      crow.feet.forEach((foot,i)=>{
        const side=i?1:-1;
        foot.position.set(.063*side,.066*Math.max(0,side*swing),.085*side*Math.cos(4*Math.PI*u));
      });
      if(u===1) {
        bird.previous=bird.cell;
        bird.cell=bird.next;
        bird.next=null;
        bird.rest=.08;
        reserve(bird);
      }
    }
    const footing=()=>{
      const bird=activeBird();
      return bird.next&&bird.progress>=.5?bird.next:bird.cell;
    };
    const ratchets=[sun,moon].map(axis=>({
      axis, pad:axis.id+'_pad', pressed:false, pending:0,
      color:axis===sun?0xffcd66:0x70ffdf
    }));
    let released=false;
    function sync(){
      if(g.activeAct===3){
        const loaded=footing()==='anchor';
        marks.get('anchor').userData.setPressed(loaded||!!ctx?.occupies('anchor'));
        marks.get('cliff_key').userData.setPressed(!vane.locked);
        if(crane.locked&&loaded&&!ferry.inTransit&&!exits('anchor').length){
          crane.locked=false;
          ctx?.spawnPulse?.(g.pos('crane_deck'),0xffc266);
        }
        return;
      }
      if(g.activeAct===2){
        const at=footing();
        marks.get('wing_key').userData.setPressed(!spire.locked);
        for(const drive of ratchets){
          const {axis,pad,color}=drive;
          const down=at===pad;
          if(down!==drive.pressed){
            drive.pressed=down;
            marks.get(pad).userData.setPressed(down);
            if(down)drive.pending++;
          }
          // Do not lose a press while a foot is crossing the joint.
          if(!drive.pending||axis.inTransit)continue;
          if(ctx?.walking?.()&&axis.tiles.some(t=>ctx.occupies(t.id)))continue;
          drive.pending--;
          axis.step(1);
          ctx?.spawnPulse?.(g.pos(axis.id+'_hub'),color);
        }
        return;
      }
      const loaded=footing()==='seal';
      pad.userData.setPressed(loaded||!!ctx?.occupies('seal'));
      // Never infer isolation from a transient gap during a drag.
      const isolated=loaded&&!outer.inTransit&&!exits('seal').length;
      if(isolated&&!released){
        released=true;
        dock.step(1);
        ctx?.spawnPulse?.(g.pos('seal'),0xffd54f);
        ctx?.spawnPulse?.(g.pos('belfry_deck'),0xffd54f);
      }
      signal.material.color.setHex(isolated?0x52e0d4:loaded?0xffdb63:0x564665);
      const ready=released&&!dock.inTransit;
      if(lift.locked===ready)lift.locked=!ready;
    }
    for(const mechanism of [elbow,span,outer,dock,lift,upper,cage,fork,east,spire,ferry,crane,horn,vane]){
      const bird=birds[mechanism.act-1];
      const onDeck=id=>{
        const owner=g.nodes.get(id)?.owner;
        return owner===mechanism||mechanism.coupledPartners.some(cp=>cp.partner===owner&&cp.isEnabled());
      };
      // If a moving seam parts under a foot, finish the stride on the
      // slab supporting the body. Never span the new gap or wait for a
      // particular future landing. The remaining offset rides that slab.
      const depart=()=>{
        if(!bird.next||onDeck(bird.cell)===onDeck(bird.next))return;
        const from=bird.cell,to=bird.next;
        if(bird.progress>=.5){
          bird.cell=to;
          bird.previous=from;
        }
        const offset=bird.crow.group.position.clone().sub(point(bird.cell));
        bird.stride={offset,left:Math.max(.01,.83*offset.length())};
        bird.next=null;
        reserve(bird);
      };
      for(const method of ['beginDrag','step']){
        const run=mechanism[method].bind(mechanism);
        mechanism[method]=(...args)=>{
          if(!mechanism.inTransit&&!mechanism.locked)depart();
          return run(...args);
        };
      }
      mechanism.supportsTile=id=>
        (mechanism===east&&far.moving) ||
        (mechanism===ferry&&ridge.moving) ||
        (mechanism===horn&&onDeck(id)&&id!=='horn_hub') ||
        (mechanism===vane&&onDeck(id)&&id!=='vane_hub') ||
        (mechanism===upper && onDeck(id) && id!=='sky_c') ||
        (mechanism===elbow && onDeck(id)) || (mechanism===fork&&onDeck(id)&&id!=='fork_hub');
      const previous=mechanism.onChange;
      mechanism.onChange=self=>{
        previous?.(self);
        g.refresh();
        for(const bird of birds) if(!bird.next){
          bird.crow.group.position.copy(point(bird.cell));
          if(bird.stride)bird.crow.group.position.add(bird.stride.offset);
        }
        sync();
      };
    }
    g.refresh();
    sync();
    return {
      initialAct:1,startNodeId:'start',goalNodeId:'goal',
      frame:{floorY:-1.8},
      onEnterNode(id){
        if(id==='act_portal')ctx?.transitionAct({
          fromAct:1,toAct:2,entryNodeId:'a2_entry',passage:'canal',
          title:'双钟庭',subtitle:'The Twin Bells',skyTop:'#253e60',skyBottom:'#9c809b',
          haze:'#455878',hazeAmount:.2,ambientFreq:174.61,ambientMode:'mystic',frameOpts:{floorY:-1.8}
        });
        if(id==='act2_portal')ctx?.transitionAct({
          fromAct:2,toAct:3,entryNodeId:'a3_entry',passage:'canal',
          onComplete:()=>ctx.reframe({floorY:-1.8},240),
          title:'归潮港',subtitle:'The Returning Tide',skyTop:'#483459',skyBottom:'#f6a37d',
          haze:'#884f6c',hazeAmount:.16,ambientFreq:146.83,ambientMode:'mystic',frameOpts:{floorY:-1.8}
        });
        if(id==='cliff_key'&&vane.locked){
          vane.locked=false;
          if(ferry.index===1&&!ferry.inTransit)ridge.step(1);
          marks.get(id).userData.setPressed(true);
          ctx?.spawnPulse?.(g.pos('vane_hub'),0xffce66);
        }
        if(id==='wing_key'&&spire.locked){
          spire.locked=false;
          if(east.index===0&&!east.inTransit)far.step(1);
          ctx?.spawnPulse?.(g.pos('far_deck'),0x70ffdf);
          marks.get(id).userData.setPressed(true);
          ctx?.spawnPulse?.(g.pos('spire_deck'),0xffce66);
        }
      },
      challenge(from,to,hero) {
        const route=g.routeTo(from,id=>id===to,id=>g.isNodeStructural(g.nodes.get(id)));
        const bird=route?.map(id=>g.occupants.get(id)).find(Boolean);
        if(!bird||hero.isMoving)return false;
        bird.crow.squawk();
        const previous=hero.group.position.clone();
        const back=previous.clone().sub(g.pos(route[1])).setY(0).normalize();
        new TWEEN.Tween({u:0}).to({u:1},480).onUpdate(({u})=>{
          if(hero.isMoving||hero.currentTileId!==from)return;
          const lift=Math.sin(u*Math.PI);
          hero.group.position.copy(previous).addScaledVector(back,.27*lift);
          hero.group.position.y+=.13*lift;
        }).start();
        return true;
      },
      footing,
      puzzleState:()=>[g.activeAct===3?!crane.locked:g.activeAct===2?!spire.locked:released,[activeBird().cell,activeBird().previous]],
      restorePatrol(state) {
        if(g.activeAct===3)crane.locked=!state[0];else if(g.activeAct===2)spire.locked=!state[0];else released=state[0];
        [activeBird()].forEach((bird,i)=>{
          [bird.cell,bird.previous]=state[i+1];
          bird.next=null;
          bird.stride=null;
          bird.rest=0;
          reserve(bird);
          bird.crow.group.position.copy(point(bird.cell));
        });
        if(g.activeAct===2)for(const drive of ratchets){
          drive.pressed=footing()===drive.pad;
          drive.pending=0;
          marks.get(drive.pad).userData.setPressed(drive.pressed);
        }
        g.refresh();
      },
      update(time,dt) {
        stepBird(activeBird(),dt);
        sync();
      },
      destroy() { for(const bird of birds)bird.crow.destroy(); }
    };
  }
};
