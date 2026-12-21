// Chapter portraits captured from the game's own opening views.
export function prepareAlbum(levels) {
  if(typeof Image==='undefined' || typeof document==='undefined')return null;
  const pages=levels.map(({id,title})=>{
    const picture=new Image();
    picture.src='src/album/'+id+'.webp';
    return {picture,title};
  });
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:1000;cursor:pointer';
  canvas.tabIndex=0;
  canvas.setAttribute('role','button');
  canvas.setAttribute('aria-label','十章回望，点击跳过');
  const pen=canvas.getContext('2d');
  let tween;
  function draw(t) {
    const w=canvas.width=Math.round(innerWidth*Math.min(devicePixelRatio,2));
    const h=canvas.height=Math.round(innerHeight*Math.min(devicePixelRatio,2));
    const side=Math.min(w*.79,h*.65), font=Math.min(w,h);
    const index=Math.min(9,Math.floor(t));
    canvas.style.opacity=String(Math.min(1,t*3,(10.5-t)*3));
    pen.fillStyle='#18232e';
    pen.fillRect(0,0,w,h);
    pen.textAlign='center';
    pen.fillStyle='#edd7a5';
    pen.font='bold '+font*.027+'px serif';
    pen.fillText('十  章  回  望',w/2,h*.075);
    const spacing=side*1.09;
    const cursor=Math.min(9,index+THREE.MathUtils.smoothstep(t-index,.62,1));
    pages.forEach(({picture,title},i)=>{
      const x=w/2+(i-cursor)*spacing;
      if(x+side/2<0 || x-side/2>w)return;
      pen.globalAlpha=1-.8*Math.min(1,Math.abs(i-cursor));
      pen.fillStyle='#f4deae';
      pen.fillRect(x-side/2-2,h*.45-side/2-2,side+4,side+4);
      if(picture.naturalWidth)pen.drawImage(picture,x-side/2,h*.45-side/2,side,side);
      pen.font='bold '+font*.036+'px serif';
      pen.fillText(title,x,h*.45+side/2+.067*font);
    });
    pen.globalAlpha=1;
    for(let j=0;j<10;j++){
      pen.fillStyle=j<=index?'#eed39a':'#53636d';
      pen.beginPath();
      pen.arc(w*.5+(j-4.5)*font*.034,h*.91,font*.005,0,Math.PI*2);
      pen.fill();
    }
    pen.fillStyle='#b8c6ce';
    pen.font=font*.022+'px sans-serif';
    pen.fillText('点击跳过',w/2,h*.97);
  }
  function dispose(){tween?.stop();canvas.remove();}
  return {canvas,dispose,ready:Promise.allSettled(pages.map(p=>p.picture.decode())),play(done){
    const finish=()=>{dispose();done();};
    canvas.onclick=finish;
    canvas.onkeydown=e=>{if(['Enter','Escape',' '].includes(e.key))finish();};
    document.body.appendChild(canvas);
    canvas.focus();
    tween=new TWEEN.Tween({t:0}).to({t:10.5},13650)
      .onUpdate(({t})=>draw(t)).onComplete(finish).start();
  }};
}
