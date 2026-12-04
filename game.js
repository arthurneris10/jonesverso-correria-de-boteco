(() => {
  const canvas = document.querySelector('#game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const ui = {
    beers: $('beers'), drinks: $('drinks'), waters: $('waters'), level: $('levelBadge'), hud: $('hud'), start: $('startScreen'), tutorial: $('tutorialScreen'), end: $('endScreen'),
    pause: $('pauseScreen'), startButton: $('startButton'), tutorialButton: $('tutorialButton'), tutorialBackButton: $('tutorialBackButton'), tutorialStartButton: $('tutorialStartButton'), restartButton: $('restartButton'),
    resumeButton: $('resumeButton'), pauseButton: $('pauseButton'),
    finalBeers: $('finalBeers'), finalDrinks: $('finalDrinks'), finalWaters: $('finalWaters'), endTitle: $('endTitle'), endMessage: $('endMessage'), endEyebrow: $('endEyebrow'),
    arrivalSummary: $('arrivalSummary'), arrivalBeers: $('arrivalBeers'), arrivalDrinks: $('arrivalDrinks'), arrivalWaters: $('arrivalWaters'), arrivalLevel: $('arrivalLevel'),
    toast: $('toast'), meter: $('powerupMeter'), fill: $('powerupFill'), mobile: $('mobileControls')
  };
  const MAX_Z = 150, PLAYER_Z = 9, SPAWN_Z = 115;
  let w = 0, h = 0, dpr = 1, last = 0, state = 'menu';
  let distance = 0, score = 0, beers = 0, drinks = 0, waters = 0, beersTowardDrunk = 0, beersPassed = 0, drunkenness = 0, speed = 22, spawnClock = 0, level = 1, arrivalTime = 0;
  let toastClock = 0, powerTime = 0, permanentSpeedBonus = 0, drinkPowerStacks = 0, flash = 0, shake = 0, toastQueue = [];
  let objects = [], keys = new Set(), touchStart = null;
  let player = { lane:0, visualLane:0, jump:0, slide:0, run:0 };
  const jonesSprite = new Image();
  jonesSprite.src = 'assets/jones-run-v1.png';
  const jonesSpriteAlt = new Image();
  jonesSpriteAlt.src = 'assets/jones-run-v1-alt.png';
  const jonesSlideSprite = new Image();
  jonesSlideSprite.src = 'assets/jones-slide-v1.png';
  const regiSprite = new Image();
  regiSprite.src = 'assets/regi-v1.png';
  const playballSprite = new Image();
  playballSprite.src = 'assets/playball-destino.png';

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();
  const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
  const rand = (a,b) => a + Math.random() * (b-a);
  function mixColor(from,to,amount){
    const a=from.match(/[\da-f]{2}/gi).map(v=>parseInt(v,16)),b=to.match(/[\da-f]{2}/gi).map(v=>parseInt(v,16));
    return 'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*amount)).join(',')+')';
  }
  function line(x1,y1,x2,y2,color,width=1) {
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2);
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
  }
  function rounded(x,y,ww,hh,r,fill,stroke) {
    ctx.beginPath(); ctx.roundRect(x,y,ww,hh,r);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function polygon(points,fill,stroke,lineWidth=1) {
    ctx.beginPath();
    points.forEach((p,i)=>i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));
    ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.lineWidth=lineWidth;ctx.strokeStyle=stroke;ctx.stroke()}
  }

  function drawBackground() {
    const dawn=clamp((level-5)/5,0,1);
    const sky=ctx.createLinearGradient(0,0,0,h*.72);
    sky.addColorStop(0,mixColor('#26364d','#75b9df',dawn));sky.addColorStop(.52,mixColor('#76595b','#e6b98a',dawn));sky.addColorStop(1,mixColor('#a66c59','#fff0c9',dawn));
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    const sx=w*.77,sy=h*.18,sr=Math.min(w,h)*.065;
    if(dawn>.02){
      ctx.save();ctx.globalAlpha=dawn;
      const sun=ctx.createRadialGradient(sx,sy,2,sx,sy,sr*2.3);
      sun.addColorStop(0,'#ffe8b8c8');sun.addColorStop(1,'#ffb15a00');
      ctx.fillStyle=sun;ctx.fillRect(sx-sr*2.3,sy-sr*2.3,sr*4.6,sr*4.6);
      ctx.beginPath();ctx.arc(sx,sy,sr,0,Math.PI*2);ctx.fillStyle='#ffe2a2';ctx.fill();ctx.restore();
    }

    const horizon=h*.31;
    const ground=ctx.createLinearGradient(0,horizon,0,h);
    ground.addColorStop(0,mixColor('#776b63','#c6b498',dawn));ground.addColorStop(1,mixColor('#45464a','#9b978b',dawn));
    ctx.fillStyle=ground;ctx.fillRect(0,horizon,w,h-horizon);
    // Far skyline behind the low-rise neighborhood.
    for(let i=0;i<17;i++){
      const bx=i/16*w-w*.02,bw=w*(.035+((i*7)%5)*.009),bh=h*(.1+((i*13)%9)*.014);
      ctx.fillStyle=i%3===0?'#4a4d53':'#55545a';ctx.fillRect(bx,horizon-bh,bw,bh);
      ctx.fillStyle='#f5c98c55';
      for(let row=0;row<4;row++)for(let col=0;col<3;col++)
        if((i+row+col)%3!==0)ctx.fillRect(bx+bw*.18+col*bw*.22,horizon-bh+row*bh*.17,Math.max(1,bw*.035),Math.max(2,bh*.035));
    }
    // The Playball entrance replaces the old Boteco do Jones destination.
    const arrivalProgress=state==='arriving'||state==='arrived'?clamp(arrivalTime/4,0,1):0;
    const destScale=1+arrivalProgress*.65;
    const destX=w/2,destW=w*.19*destScale,destH=destW*.667,destTop=horizon-destH*.82;
    if(playballSprite.complete&&playballSprite.naturalWidth)ctx.drawImage(playballSprite,destX-destW/2,destTop,destW,destH);
    else{
      ctx.fillStyle='#f3e8d1';ctx.fillRect(destX-destW*.36,destTop+destH*.25,destW*.72,destH*.22);
      ctx.fillStyle='#172c4c';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 '+Math.max(6,w*.012*destScale)+'px Oswald, sans-serif';ctx.fillText('PLAYBALL',destX,destTop+destH*.36,destW*.65);
      ctx.fillStyle='#2564a5';ctx.fillRect(destX-destW*.3,destTop+destH*.48,destW*.09,destH*.45);ctx.fillRect(destX+destW*.21,destTop+destH*.48,destW*.09,destH*.45);
    }

    const roadTop=horizon,roadBottom=h*1.08,halfTop=w*.035,halfBottom=w*.285;
    // Keep the sidewalks clear until a side-scene design is ready.
    polygon([[0,roadTop],[w/2-halfTop,roadTop],[w/2-halfBottom,roadBottom],[0,roadBottom]],'#827468');
    polygon([[w/2+halfTop,roadTop],[w,roadTop],[w,roadBottom],[w/2+halfBottom,roadBottom]],'#827468');
    for(let i=1;i<12;i++){
      const f=i/12,y=roadTop+f*f*(roadBottom-roadTop),half=halfTop+(halfBottom-halfTop)*f;
      line(0,y,w/2-half,y,'#b6a18a55',1+f*1.4);line(w/2+half,y,w,y,'#b6a18a55',1+f*1.4);
    }
    line(w/2-halfTop,roadTop,w/2-halfBottom,roadBottom,'#d5b88d',2);
    line(w/2+halfTop,roadTop,w/2+halfBottom,roadBottom,'#d5b88d',2);
    polygon([[w/2-halfTop,roadTop],[w/2+halfTop,roadTop],[w/2+halfBottom,roadBottom],[w/2-halfBottom,roadBottom]],'#363a3e');
    ctx.save();ctx.beginPath();ctx.moveTo(w/2-halfTop,roadTop);ctx.lineTo(w/2+halfTop,roadTop);
    ctx.lineTo(w/2+halfBottom,roadBottom);ctx.lineTo(w/2-halfBottom,roadBottom);ctx.closePath();ctx.clip();
    const asphalt=ctx.createLinearGradient(0,roadTop,0,roadBottom);
    asphalt.addColorStop(0,'#535051');asphalt.addColorStop(.58,'#414448');asphalt.addColorStop(1,'#303438');
    ctx.fillStyle=asphalt;ctx.fillRect(0,roadTop,w,roadBottom-roadTop);
    for(let i=0;i<14;i++){
      const f=((i/14+(distance*.012)%1)%1),yy=roadTop+f*f*(roadBottom-roadTop);
      const half=halfTop+(halfBottom-halfTop)*f,xx=w/2+Math.sin(i*22.1)*half*.72;
      ctx.globalAlpha=.08+f*.16;ctx.fillStyle=i%3===0?'#d3c2a0':'#171b20';ctx.fillRect(xx,yy,2+f*8,1+f*2);
    }
    ctx.globalAlpha=1;ctx.restore();
    for(const laneLine of [-1,1])for(let i=0;i<9;i++){
      const f=((i/9+(distance*.022)%1)%1),f2=Math.min(1,f+.025+f*.035);
      const y1=roadTop+f*f*(roadBottom-roadTop),y2=roadTop+f2*f2*(roadBottom-roadTop);
      const r1=halfTop+(halfBottom-halfTop)*f,r2=halfTop+(halfBottom-halfTop)*f2;
      line(w/2+laneLine*r1/3,y1,w/2+laneLine*r2/3,y2,'rgba(232,222,195,'+(.16+f*.23)+')',1+f*2);
    }
    // Sidewalks stay clear of decorative icons until a new side-scene design is ready.
    const vign=ctx.createRadialGradient(w/2,h*.58,h*.12,w/2,h*.58,h*.78);
    vign.addColorStop(.45,'#070d1800');vign.addColorStop(1,'#080e1a77');
    ctx.fillStyle=vign;ctx.fillRect(0,0,w,h);
    if(dawn>0){ctx.fillStyle='rgba(255,226,180,'+(dawn*.16)+')';ctx.fillRect(0,0,w,h);}
  }
  function roadPoint(lane,z){
    const p=clamp(1-z/MAX_Z,0,1.1),q=Math.pow(p,1.55);
    const playerP=1-PLAYER_Z/MAX_Z,playerQ=Math.pow(playerP,1.55);
    const groundY=h*.835,baseY=h*.31+(q/playerQ)*(groundY-h*.31);
    const horizonLift=h*.05*clamp((z-PLAYER_Z)/(MAX_Z-PLAYER_Z),0,1);
    const y=baseY-horizonLift;
    return{x:laneX(lane,y),y,scale:.34+q*1.3};
  }
  function laneX(lane,y){
    const roadTop=h*.31,roadBottom=h*1.08;
    const f=Math.sqrt(clamp((y-roadTop)/(roadBottom-roadTop),0,1));
    const roadHalf=w*(.035+.25*f);
    return w/2+lane*roadHalf*.55;
  }
  function shadow(x,y,rx,alpha){
    ctx.beginPath();ctx.ellipse(x,y,rx,rx*.24,0,0,Math.PI*2);
    ctx.fillStyle='rgba(8,12,20,'+alpha+')';ctx.fill();
  }
  function drawCone(x,y,s){
    s*=1.3;shadow(x,y,s*18,.38);ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    polygon([[-12,0],[-7,-34],[7,-34],[12,0]],'#f47743','#ffc27b',1.3);
    ctx.fillStyle='#fff0d5';ctx.fillRect(-9,-13,18,5);ctx.fillStyle='#ed6b3c';ctx.fillRect(-15,-3,30,5);ctx.restore();
  }
  function drawBill(x,y,s){
    const k=s*1.55;shadow(x,y,k*16,.36);ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(distance*.018)*.025);ctx.scale(k,k);
    rounded(-18,-36,36,38,5,'#14232b','#09131b');
    rounded(-14,-32,28,30,3,'#57c8c5','#d2f5d8');
    ctx.fillStyle='#fff2d2';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 6.5px sans-serif';ctx.fillText('COMANDA',0,-24);
    ctx.fillStyle='#fff0cf';ctx.font='900 15px sans-serif';ctx.fillText('$',0,-12);
    ctx.restore();
  }
  function drawTable(x,y,s,layer='all'){
    const tableScale=Math.min(s,w*.13/80);
    if(layer!=='front')shadow(x,y,tableScale*43,.46);
    ctx.save();ctx.translate(x,y);ctx.scale(tableScale,tableScale);
    // Draw the far legs and tabletop behind Jones, then the near apron and legs over him.
    if(layer!=='front'){
      polygon([[-36,-62],[-29,-62],[-31,0],[-39,0]],'#a92026','#ef6252',1);
      polygon([[29,-62],[36,-62],[39,0],[31,0]],'#a92026','#ef6252',1);
      polygon([[-48,-91],[39,-91],[48,-80],[-40,-80]],'#ff4937','#ff9980',1.5);
      line(-40,-80,48,-80,'#ffb18a',1.5);
    }
    if(layer!=='back'){
      polygon([[-40,-80],[48,-80],[45,-68],[-45,-68]],'#d82c2b','#a81e27',1);
      polygon([[-45,-69],[-37,-69],[-40,0],[-48,0]],'#d32929','#f56a57',1);
      polygon([[37,-69],[45,-69],[48,0],[40,0]],'#d32929','#f56a57',1);
      line(-34,-64,34,-64,'#ff7661',1.5);
    }
    ctx.restore();
  }
  function drawMug(x,y,s){
    // Enlarged Brazilian americano glass, with beer, foam and a thick glass base.
    const k=s*1.35;shadow(x,y,k*13,.25);ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    const beer=ctx.createLinearGradient(-10,-29,10,0);beer.addColorStop(0,'#f9bd42');beer.addColorStop(.5,'#d88719');beer.addColorStop(1,'#a9510f');
    ctx.beginPath();ctx.moveTo(-10,-31);ctx.lineTo(-7,-3);ctx.quadraticCurveTo(0,1,7,-3);ctx.lineTo(10,-31);ctx.closePath();ctx.fillStyle=beer;ctx.fill();
    ctx.strokeStyle='#f8f1dc';ctx.lineWidth=1.5;ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,-31,10,3,0,0,Math.PI*2);ctx.fillStyle='#fff5df';ctx.fill();
    ctx.fillStyle='#f7e9c8';ctx.fillRect(-7,-5,14,2.5);
    for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(-5+(i%3)*5,-24-Math.floor(i/3)*5,0.8,0,Math.PI*2);ctx.fillStyle='#ffe6a5';ctx.fill()}
    ctx.strokeStyle='#ffffff9c';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-6,-27);ctx.lineTo(-5,-11);ctx.stroke();
    ctx.restore();
  }
  function drawWater(x,y,s){
    const k=s*1.45;shadow(x,y,k*15,.25);ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    const glass=ctx.createLinearGradient(-12,-32,12,0);
    glass.addColorStop(0,'#d8f8ffb0');glass.addColorStop(.3,'#86ddf988');glass.addColorStop(1,'#d6fbffcc');
    ctx.beginPath();ctx.moveTo(-11,-32);ctx.lineTo(-8,-3);ctx.quadraticCurveTo(0,1,8,-3);ctx.lineTo(11,-32);ctx.closePath();
    ctx.fillStyle=glass;ctx.fill();ctx.strokeStyle='#d8f8ff';ctx.lineWidth=1.8;ctx.stroke();
    ctx.beginPath();ctx.moveTo(-9,-14);ctx.lineTo(9,-14);ctx.lineTo(8,-4);ctx.quadraticCurveTo(0,0,-8,-4);ctx.closePath();
    const water=ctx.createLinearGradient(0,-14,0,0);water.addColorStop(0,'#6ed9f5cc');water.addColorStop(1,'#27a9d4ee');
    ctx.fillStyle=water;ctx.fill();
    ctx.beginPath();ctx.ellipse(0,-14,9,2.3,0,0,Math.PI*2);ctx.fillStyle='#d9fbff';ctx.fill();
    ctx.strokeStyle='#ffffffc9';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-6,-28);ctx.lineTo(-5,-17);ctx.stroke();
    ctx.beginPath();ctx.arc(0,-37,31,0,Math.PI*2);ctx.strokeStyle='rgba(103,222,255,'+(.36+Math.sin(distance*.08)*.16)+')';ctx.lineWidth=2.5;ctx.stroke();ctx.restore();
  }
  function drawDrink(x,y,s){
    // Oversized tropical gin balloon glass, visibly larger than the beer collectible.
    const k=s*1.55;shadow(x,y,k*18,.25);ctx.save();ctx.translate(x,y);ctx.rotate(-.08);
    const liquid=ctx.createLinearGradient(-12,-48,12,-8);liquid.addColorStop(0,'#ffd34a');liquid.addColorStop(.65,'#eda91d');liquid.addColorStop(1,'#c97818');
    ctx.beginPath();ctx.moveTo(-17,-47);ctx.bezierCurveTo(-27,-38,-24,-15,-10,-10);ctx.lineTo(-5,-8);ctx.lineTo(-4,-2);ctx.lineTo(4,-2);ctx.lineTo(5,-8);ctx.lineTo(10,-10);ctx.bezierCurveTo(24,-15,27,-38,17,-47);ctx.closePath();ctx.fillStyle=liquid;ctx.fill();
    ctx.strokeStyle='#fff4d7';ctx.lineWidth=2;ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,-46,17,5,0,0,Math.PI*2);ctx.fillStyle='#ffe172';ctx.fill();ctx.strokeStyle='#fff9df';ctx.lineWidth=1;ctx.stroke();
    // Ice cubes and bubbles.
    ctx.fillStyle='#fff5d1b8';ctx.save();ctx.translate(-8,-34);ctx.rotate(-.25);ctx.fillRect(-4,-4,8,8);ctx.restore();
    ctx.save();ctx.translate(7,-28);ctx.rotate(.25);ctx.fillRect(-4,-4,8,8);ctx.restore();
    ctx.beginPath();ctx.arc(0,-22,2,0,Math.PI*2);ctx.fillStyle='#fff0bc';ctx.fill();
    line(0,-8,0,7,'#fff4d7',2.4);ctx.beginPath();ctx.ellipse(0,8,12,3,0,0,Math.PI*2);ctx.fillStyle='#ffffff25';ctx.fill();ctx.strokeStyle='#fff4d7';ctx.lineWidth=2;ctx.stroke();
    // Rosemary and citrus garnish.
    line(4,-44,10,-64,'#75a44a',2.2);for(let i=0;i<4;i++){line(7+i*.6,-53+i*3,1,-56+i*3,'#8bbb58',1.5);line(8+i*.5,-53+i*3,13,-57+i*3,'#8bbb58',1.5)}
    ctx.beginPath();ctx.arc(13,-46,5,0,Math.PI*2);ctx.fillStyle='#f2a83e';ctx.fill();ctx.strokeStyle='#fff2bc';ctx.lineWidth=1.3;ctx.stroke();
    ctx.beginPath();ctx.arc(0,-25,33,0,Math.PI*2);ctx.strokeStyle='rgba(255,216,122,'+(.42+Math.sin(distance*.08)*.25)+')';ctx.lineWidth=2.5;ctx.stroke();ctx.restore();
  }
  function drawObject(o,tableLayer='all'){
    const p=roadPoint(o.lane,o.z);
    if(o.kind==='cone')drawCone(p.x,p.y,p.scale);
    else if(o.kind==='bill')drawBill(p.x,p.y,p.scale);
    else if(o.kind==='table')drawTable(p.x,p.y,p.scale,tableLayer);
    else if(o.kind==='mug')drawMug(p.x,p.y,p.scale);
    else if(o.kind==='water')drawWater(p.x,p.y,p.scale);
    else if(o.kind==='drink')drawDrink(p.x,p.y,p.scale);
    // The action guide lives in the start and pause screens, never over the hazards.
  }
  function drawJones(){
    const ground=h*.835,pX=laneX(player.visualLane,ground);
    const jumpLift=player.jump>0?Math.sin(Math.min(player.jump/.8,1)*Math.PI)*h*.21:0;
    const bob=player.jump>0||player.slide>0?0:Math.sin(player.run*12)*2.5;
    const targetHeight=Math.min(h*.47,250,w*.62);
    const aspect=jonesSprite.naturalWidth&&jonesSprite.naturalHeight?jonesSprite.naturalWidth/jonesSprite.naturalHeight:.667;
    const sliding=player.slide>0;
    const runningFrame=player.jump>0||sliding||Math.floor(player.run*5.2)%2===0?jonesSprite:jonesSpriteAlt;
    const sprite=sliding&&jonesSlideSprite.complete&&jonesSlideSprite.naturalWidth?jonesSlideSprite:runningFrame;
    const spriteAspect=sprite.naturalWidth&&sprite.naturalHeight?sprite.naturalWidth/sprite.naturalHeight:aspect;
    const laneRoadHalf=w*(.035+.25*Math.sqrt(clamp((ground-h*.31)/(h*.77),0,1)));
    const drawHeight=Math.min(targetHeight*(sliding ? 0.42 : 1),laneRoadHalf*.9/spriteAspect);
    const drawWidth=drawHeight*spriteAspect;
    const drawY=ground-jumpLift-bob-drawHeight;
    ctx.save();
    if(flash>0&&Math.floor(flash*14)%2===0)ctx.globalAlpha=.5;
    shadow(pX,ground+2,drawWidth*.34,clamp(.28-jumpLift/h,.07,.28));
    if(sprite.complete&&sprite.naturalWidth){
      ctx.drawImage(sprite,pX-drawWidth/2,drawY,drawWidth,drawHeight);
    }else{
      // Rear-view fallback while the character art loads.
      const unit=drawHeight/190;ctx.translate(pX,ground-jumpLift-bob);ctx.scale(unit*(sliding?.7:1),unit);
      ctx.fillStyle='#252830';ctx.beginPath();ctx.ellipse(0,-168,23,10,0,0,Math.PI*2);ctx.fill();
      rounded(-25,-151,50,63,14,'#f8f4eb');rounded(-24,-98,48,57,10,'#28292c');
      line(-20,-137,-34,-99,'#d29a78',9);line(20,-137,34,-105,'#d29a78',9);
      ctx.restore();return;
    }
    ctx.restore();
  }
  function drawRegiArrival(){
    if(!regiSprite.complete||!regiSprite.naturalWidth||arrivalTime<1.05)return;
    const progress=clamp((arrivalTime-1.05)/1.85,0,1);
    const alpha=progress,aspect=regiSprite.naturalWidth/regiSprite.naturalHeight;
    const height=Math.min(h*1.34,w*.68/aspect),width=height*aspect;
    const x=w*.04,y=h*.2;
    ctx.save();ctx.globalAlpha=alpha;
    ctx.drawImage(regiSprite,x,y,width,height);ctx.restore();
    if(progress>.36)drawRegiGreeting(progress);
  }
  function arrivalCloseupProgress(){return clamp((arrivalTime-.55)/2.45,0,1);}
  function drawArrivalScene(){
    const progress=arrivalCloseupProgress();if(progress<=0)return;
    const ease=progress*progress*(3-2*progress);
    ctx.save();ctx.globalAlpha=clamp(ease*1.25,0,1);
    ctx.filter='blur('+Math.max(1.4,Math.min(w,h)*.0035)+'px)';
    const zoom=.90+ease*.10;
    ctx.translate(w/2,h/2);ctx.scale(zoom,zoom);ctx.translate(-w/2,-h/2);
    // The destination is always reached in daylight, even when the last level
    // starts at night. Keep the whole arrival palette bright and warm.
    const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#75c8ed');sky.addColorStop(.62,'#c8e5de');sky.addColorStop(1,'#f5dfad');
    ctx.fillStyle=sky;ctx.fillRect(-w*.1,-h*.1,w*1.2,h*1.2);
    const sun=ctx.createRadialGradient(w*.78,h*.23,1,w*.78,h*.23,Math.min(w,h)*.5);sun.addColorStop(0,'rgba(255,245,190,.48)');sun.addColorStop(1,'rgba(255,245,190,0)');ctx.fillStyle=sun;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#b9a98e';ctx.fillRect(-w*.1,h*.70,w*1.2,h*.5);
    if(playballSprite.complete&&playballSprite.naturalWidth){
      const aspect=playballSprite.naturalHeight/playballSprite.naturalWidth;
      const iconWidth=Math.min(w*1.22,h*1.42/aspect),iconHeight=iconWidth*aspect;
      const iconX=w*.5-iconWidth/2,iconY=h*.38-iconHeight/2;
      ctx.drawImage(playballSprite,iconX,iconY,iconWidth,iconHeight);
    }
    ctx.restore();
  }
  function drawRegiGreeting(progress){
    const alpha=clamp((progress-.36)/.34,0,1);if(alpha<=0)return;
    const bx=w*.36,by=h*.065,bw=w*.59,bh=h*.255;
    ctx.save();ctx.globalAlpha=alpha;
    const cx=bx+bw*.53,cy=by+bh*.51,rx=bw*.5,ry=bh*.48;
    const points=[];
    // A chunky comic burst, with a short speaking point aimed back at Regi.
    for(let i=0;i<28;i++){
      const a=-Math.PI/2+i*Math.PI*2/28;
      const r=i%2===0?1:.91;
      points.push([cx+Math.cos(a)*rx*r,cy+Math.sin(a)*ry*r]);
    }
    ctx.shadowColor='#080d18a8';ctx.shadowBlur=18;ctx.shadowOffsetY=8;
    polygon(points.map(([x,y])=>[x+5,y+7]),'#ffb52e','#171923',8);
    polygon(points,'#fffdf7','#171923',7);
    ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    // Halftone patches reinforce the printed-comic look without crossing the copy.
    ctx.fillStyle='rgba(255,110,49,.23)';
    for(let row=0;row<4;row++)for(let col=0;col<6;col++){
      ctx.beginPath();ctx.arc(bx+bw*.075+col*7,by+bh*.17+row*7,1.8,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='rgba(255,110,49,.23)';
    for(let row=0;row<4;row++)for(let col=0;col<6;col++){
      ctx.beginPath();ctx.arc(bx+bw*.91+col*7,by+bh*.80+row*7,1.8,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#211923';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineJoin='round';ctx.lineWidth=Math.max(2,w*.0025);ctx.strokeStyle='#ffcf55';
    const fontSize=Math.max(19,Math.min(w*.052,h*.112));
    ctx.font='400 '+fontSize+'px Bangers, Oswald, sans-serif';
    ctx.strokeText('JÁ PAGOU O',cx,cy-bh*.13,bw*.84);
    ctx.strokeText('ESTACIONAMENTO?',cx,cy+bh*.19,bw*.9);
    ctx.fillStyle='#211923';
    ctx.fillText('JÁ PAGOU O',cx,cy-bh*.13,bw*.84);
    ctx.fillText('ESTACIONAMENTO?',cx,cy+bh*.19,bw*.9);
    ctx.restore();
  }
  function draw(){
    ctx.clearRect(0,0,w,h);ctx.save();
    if(shake>0)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    drawBackground();
    const cinematic=state==='arriving'||state==='arrived',closeup=cinematic?arrivalCloseupProgress():0;
    if(cinematic)drawArrivalScene();
    const sorted=objects.slice().sort((a,b)=>b.z-a.z);
    sorted.filter(o=>o.z>=PLAYER_Z).forEach(o=>o.kind==='table'&&o.z<PLAYER_Z+8?drawObject(o,'back'):drawObject(o));
    if(closeup<.83){
      ctx.save();ctx.globalAlpha=1-clamp((closeup-.42)/.41,0,1);drawJones();ctx.restore();
    }
    // Jones crosses through the table opening: only the near table parts cover him.
    sorted.filter(o=>o.kind==='table'&&o.z<PLAYER_Z+8&&o.z>PLAYER_Z-9).forEach(o=>drawObject(o,'front'));
    sorted.filter(o=>o.kind!=='table'&&o.z<PLAYER_Z).forEach(drawObject);
    if(cinematic)drawRegiArrival();
    if(powerTime>0){
      ctx.strokeStyle='rgba(255,209,102,'+(.4+Math.sin(distance*.3)*.2)+')';ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(laneX(player.visualLane,h*.70),h*.70,42,110,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
  function spawn(kind,lane,z=MAX_Z){objects.push({kind,lane,z});}
  function currentLevel(){return Math.min(10,Math.floor(Math.max(0,beers-1)/10)+1);}
  function spawnDelay(){return Math.max(.78,1.15-(level-1)*.04+rand(-.07,.07));}
  function spawnPattern(){
    const z=SPAWN_Z, lanes=[-1,0,1], safe=lanes[Math.floor(Math.random()*3)];
    const hazardChance=[.58,.62,.68,.72,.78,.82,.86,.9,.94,.97][level-1];
    const billChance=[0,.08,.14,.22,.3,.38,.46,.56,.67,.78][level-1];
    const doubleChance=[0,0,.04,.08,.14,.2,.28,.38,.5,.65][level-1];
    if(Math.random()<hazardChance){
      const obstacleCount=Math.random()<doubleChance?2:1;
      const hazardLane=lanes.filter(l=>l!==safe).sort(()=>Math.random()-.5);
      for(let i=0;i<obstacleCount;i++){
        const lane=hazardLane[i];
        const kind=level===1||Math.random()>=billChance?'table':'bill';
        spawn(kind,lane,z);
      }
    }
    spawn('mug',safe,z+rand(10,16));
  }
  function toast(message,style){
    toastQueue.push({message,style});
    if(toastClock<=0)showNextToast();
  }
  function showNextToast(){
    const item=toastQueue.shift();
    if(!item){ui.toast.classList.remove('show');toastClock=0;return;}
    ui.toast.classList.remove('show','wedding-toast','power-toast','level-toast');
    void ui.toast.offsetWidth;
    ui.toast.textContent=item.message;ui.toast.classList.add(item.style);
    requestAnimationFrame(()=>ui.toast.classList.add('show'));
    toastClock=2.1;
  }
  function updateUI(){
    ui.beers.textContent=beers;ui.drinks.textContent=drinks;ui.waters.textContent=waters;ui.level.textContent='NÍVEL '+level;
    ui.finalBeers.textContent=ui.arrivalBeers.textContent=beers;
    ui.finalDrinks.textContent=ui.arrivalDrinks.textContent=drinks;
    ui.finalWaters.textContent=ui.arrivalWaters.textContent=waters;
    ui.arrivalLevel.textContent=level;
  }
  function updateDrunkennessVisual(){
    const blur=[0,.35,.75,2.2,2.7,3.2,3.7,4.1,4.5,4.9,5.2][clamp(drunkenness,0,10)];
    canvas.style.filter=blur>0?'blur('+blur.toFixed(2)+'px)':'none';
  }
  function start(){
    state='playing';objects=[];distance=0;score=0;beers=0;drinks=0;waters=0;beersTowardDrunk=0;beersPassed=0;drunkenness=0;speed=22;spawnClock=1.1;powerTime=0;permanentSpeedBonus=0;drinkPowerStacks=0;level=1;arrivalTime=0;toastQueue=[];
    ui.toast.classList.remove('show','wedding-toast','power-toast','level-toast');toastClock=0;
    canvas.style.filter='none';
    spawn('mug',0,SPAWN_Z);
    spawn('drink',-1,SPAWN_Z+24);
    player={lane:0,visualLane:0,jump:0,slide:0,run:0};
    ui.hud.classList.remove('arrival-hidden');ui.start.classList.add('hidden');ui.tutorial.classList.add('hidden');ui.end.classList.add('hidden');ui.end.classList.remove('win-screen');ui.pause.classList.add('hidden');ui.mobile.classList.remove('arrival-hidden');ui.arrivalSummary.classList.add('hidden');
    ui.meter.classList.add('hidden');updateUI();last=performance.now();
  }
  function gameOver(reason){
    if(state!=='playing')return;state='over';updateUI();ui.arrivalSummary.classList.add('hidden');
    ui.endTitle.textContent=reason||'Eita, Jones!';
    const retryLines={'A comanda venceu essa!':'Conhece algum agiota? Bora de novo!','A mesa segurou o Jones!':'Embriagou-se? Bora de novo!'};
    ui.endMessage.textContent=retryLines[reason]||'A rua continua amanhã. Bora tentar de novo?';
    ui.endEyebrow.textContent='FIM DA CORRERIA';ui.end.classList.remove('win-screen');
    ui.end.classList.remove('hidden');ui.meter.classList.add('hidden');
  }
  function gameWin(){
    if(state!=='playing')return;state='arriving';arrivalTime=0;objects=[];powerTime=0;
    canvas.style.filter='none';
    ui.hud.classList.add('arrival-hidden');
    toastQueue=[];toastClock=0;ui.toast.classList.remove('show');ui.meter.classList.add('hidden');ui.mobile.classList.add('arrival-hidden');ui.arrivalSummary.classList.add('hidden');
  }
  function pause(){
    if(state==='playing'){state='paused';ui.pause.classList.remove('hidden');}
    else if(state==='paused'){state='playing';ui.pause.classList.add('hidden');last=performance.now();}
  }
  function action(a){
    if(state!=='playing')return;
    if(a==='left'||a==='right')player.lane=clamp(player.lane+(a==='left'?-1:1),-1,1);
    else if(a==='jump'){
      if(player.jump<=0){player.slide=0;player.jump=.001;}
    }else if(a==='slide'){
      player.jump=0;player.slide=.9;
    }
  }
  function keyAction(k){
    if(state==='arrived'&&(k==='Enter'||k==='r'||k==='R')){start();return;}
    if(state==='paused'&&(k==='f'||k==='F')){
      ui.pause.classList.add('hidden');state='playing';last=performance.now();gameWin();return;
    }
    if(k==='ArrowLeft'||k==='a'||k==='A')action('left');
    else if(k==='ArrowRight'||k==='d'||k==='D')action('right');
    else if(k==='ArrowUp'||k==='w'||k==='W'||k===' ')action('jump');
    else if(k==='ArrowDown'||k==='s'||k==='S')action('slide');
    else if(k==='Escape'||k==='p'||k==='P')pause();
  }
  window.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();
    if(!keys.has(e.key))keyAction(e.key);keys.add(e.key);
  });
  window.addEventListener('keyup',e=>keys.delete(e.key));
  canvas.addEventListener('pointerdown',e=>{touchStart={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointerup',e=>{
    if(state==='arrived'){start();touchStart=null;return;}
    if(!touchStart)return;const dx=e.clientX-touchStart.x,dy=e.clientY-touchStart.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>24){
      if(Math.abs(dx)>Math.abs(dy))action(dx<0?'left':'right');else action(dy<0?'jump':'slide');
    }
    touchStart=null;
  });
  ui.mobile.addEventListener('pointerdown',e=>{
    const button=e.target.closest('button[data-action]');if(!button)return;e.preventDefault();action(button.dataset.action);
  });
  ui.startButton.addEventListener('click',start);ui.tutorialStartButton.addEventListener('click',start);ui.restartButton.addEventListener('click',start);
  ui.tutorialButton.addEventListener('click',()=>{ui.start.classList.add('hidden');ui.tutorial.classList.remove('hidden');});
  ui.tutorialBackButton.addEventListener('click',()=>{ui.tutorial.classList.add('hidden');ui.start.classList.remove('hidden');});
  ui.pauseButton.addEventListener('click',pause);ui.resumeButton.addEventListener('click',pause);

  function update(dt){
    if(state==='playing'){
      dt=Math.min(dt,.04);
      const targetSpeed=22+(level-1)*1.35;
      speed+=(targetSpeed-speed)*Math.min(1,dt*2);
      const movementSpeed=speed*(1+permanentSpeedBonus+(powerTime>0?1:0));
      distance+=movementSpeed*dt;score+=movementSpeed*dt*.8;spawnClock-=dt;
      if(spawnClock<=0){spawnPattern();spawnClock=spawnDelay();}
      player.visualLane+=(player.lane-player.visualLane)*Math.min(1,dt*13);
      player.run+=dt*(movementSpeed/22);
      if(player.jump>0){player.jump+=dt;if(player.jump>=.8)player.jump=0;}
      if(player.slide>0)player.slide=Math.max(0,player.slide-dt);
      for(const o of objects){
        o.z-=movementSpeed*dt;
        if(o.kind==='mug'&&o.z<PLAYER_Z+4&&!o.countedForSpawns){
          o.countedForSpawns=true;beersPassed++;
          const waterLane=player.lane,drinkLane=player.lane===0?1:-player.lane;
          if(beersPassed%10===0)spawn('water',waterLane,SPAWN_Z+4);
          if(beersPassed%8===0)spawn('drink',drinkLane,SPAWN_Z+24);
        }
        if(o.z<PLAYER_Z+4&&o.z>PLAYER_Z-3){
          const sameLane=Math.abs(o.lane-player.lane)<.42;
          if(o.kind==='mug'&&sameLane){
            o.z=-30;beers++;beersTowardDrunk++;const points=powerTime>0?200:100;score+=points;
            level=currentLevel();
            if(beersTowardDrunk>=10){
              beersTowardDrunk=0;drunkenness++;updateDrunkennessVisual();
            }
            if(beers>=100){gameWin();break;}
          }
          else if(o.kind==='water'&&sameLane&&player.jump<=0){
            o.z=-30;waters++;drunkenness=Math.max(0,drunkenness-1);updateDrunkennessVisual();
          }
          else if(o.kind==='drink'&&sameLane&&player.jump<=0){o.z=-30;drinks++;drinkPowerStacks++;powerTime=5;score+=100;toast('drinkzinho drinkzinho!','power-toast');}
          else if(['cone','bill','table'].includes(o.kind)&&sameLane){
            const avoided=(o.kind==='bill'&&player.jump>.1)||(o.kind==='table'&&player.slide>0);
            if(!avoided){
              if(powerTime>0){o.z=-30;flash=.3;}
              else{shake=7;gameOver(o.kind==='cone'?'O cone levou a melhor!':o.kind==='bill'?'A comanda venceu essa!':'A mesa segurou o Jones!');}
            }
          }
        }
      }
      objects=objects.filter(o=>o.z>-9);
      const hadDrinkPower=powerTime>0;
      powerTime=Math.max(0,powerTime-dt);
      if(hadDrinkPower&&powerTime===0&&drinkPowerStacks>0){permanentSpeedBonus+=.25*drinkPowerStacks;drinkPowerStacks=0;}
      flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*22);
      if(powerTime>0){ui.meter.classList.remove('hidden');ui.fill.style.height=(powerTime/5*100)+'%';ui.meter.setAttribute('aria-valuenow',powerTime.toFixed(1));}
      else ui.meter.classList.add('hidden');
      updateUI();
    }else if(state==='arriving'){
      const targetSpeed=22+(level-1)*1.35;
      speed+=(targetSpeed-speed)*Math.min(1,dt*2);
      distance+=speed*dt;player.run+=dt*(speed/22);
      arrivalTime=Math.min(4,arrivalTime+dt);
      if(arrivalTime>=4){state='arrived';updateUI();ui.arrivalSummary.classList.remove('hidden');}
    }else if(state==='arrived')player.run+=dt*.25;
    else player.run+=dt*.55;
    if(toastClock>0){toastClock-=dt;if(toastClock<=0)showNextToast();}
  }
  function loop(t){
    const dt=last?Math.min((t-last)/1000,.06):0;last=t;
    if(state!=='paused')update(dt);draw();requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

