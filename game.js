(() => {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const ui = {
    intro: $('intro-card'), choice: $('choice-card'), combat: $('combat-card'), pin: $('pin-card'), ending: $('ending-card'),
    health: $('health-fill'), healthValue: $('health-value'), location: $('location-name'), detail: $('location-detail'),
    settings: $('settings'), toast: $('toast'), prompt: $('interaction-prompt'), bottom: $('bottom-hint'), crosshair: $('crosshair'),
    pinFill: $('struggle-fill'), struggleText: $('struggle-button').querySelector('span'), distance: $('distance-tag'),
    combatHeading: $('combat-heading'), combatCopy: $('combat-copy'), endingTitle: $('ending-title'), endingCopy: $('ending-copy')
  };
  const state = {
    mode: 'intro', last: 0, lookX: 0, lookY: 0, walk: 0, wait: 0, hp: 100, wolfHp: 100,
    wolfDistance: 12, wolfAttack: 0, playerAttack: 0, dodge: 0, pinned: false, struggle: 0,
    struggleTimer: 0, swallowed: 0, dangerFlash: 0, impact: true, sounds: true, soundCtx: null,
    lastSound: 0, shake: 0, mouthNear: 0, runProgress: 0, ended: false, wolfState: 'watching'
  };
  const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function resize() { const dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  addEventListener('resize', resize); resize();
  function sound(type) {
    if (!state.sounds) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      state.soundCtx ||= new AC(); const ac = state.soundCtx; if (ac.state === 'suspended') ac.resume();
      const now = ac.currentTime, osc = ac.createOscillator(), gain = ac.createGain(); osc.connect(gain); gain.connect(ac.destination);
      if (type === 'breath') { osc.type='sine'; osc.frequency.setValueAtTime(90,now); osc.frequency.exponentialRampToValueAtTime(53,now+.7); gain.gain.setValueAtTime(.018,now); gain.gain.exponentialRampToValueAtTime(.001,now+.8); osc.start(now); osc.stop(now+.8); }
      else if (type === 'step') { osc.type='triangle'; osc.frequency.setValueAtTime(120,now); osc.frequency.exponentialRampToValueAtTime(55,now+.12); gain.gain.setValueAtTime(.035,now); gain.gain.exponentialRampToValueAtTime(.001,now+.15); osc.start(now); osc.stop(now+.16); }
      else { osc.type='sawtooth'; osc.frequency.setValueAtTime(type==='gulp'?110:78,now); osc.frequency.exponentialRampToValueAtTime(type==='gulp'?43:31,now+.2); gain.gain.setValueAtTime(.045,now); gain.gain.exponentialRampToValueAtTime(.001,now+.25); osc.start(now); osc.stop(now+.26); }
    } catch (_) {}
  }
  function toast(text) { ui.toast.textContent=text; ui.toast.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>ui.toast.classList.remove('show'),1700); }
  function setMode(mode) {
    state.mode=mode; state.wait=0;
    ui.intro.classList.toggle('hidden',mode!=='intro'); ui.choice.classList.toggle('hidden',mode!=='choice');
    ui.combat.classList.toggle('hidden',mode!=='combat'); ui.pin.classList.toggle('hidden',mode!=='pinned'); ui.ending.classList.toggle('hidden',mode!=='ending');
    ui.crosshair.classList.toggle('hidden',!['inside','choice','forest','combat','pinned'].includes(mode));
    ui.bottom.classList.toggle('hidden',!['intro','inside','choice'].includes(mode)); ui.prompt.classList.add('hidden');
    if(mode==='forest'||mode==='combat'){ui.location.textContent='NORTH PINE WOODS';ui.detail.textContent='WINTER STORM';}
    else if(mode==='throat'){ui.location.textContent='THE THROAT';ui.detail.textContent='NO WAY BACK';}
    else {ui.location.textContent='THE THROAT';ui.detail.textContent=mode==='intro'?'UNKNOWN TERRITORY':'THE JAWS';}
  }
  function updateHP(){const hp=Math.max(0,Math.round(state.hp));ui.health.style.width=hp+'%';ui.healthValue.textContent=hp+'%';ui.health.style.background=hp<30?'#dfa987':'#d6e8df';}
  function begin(){state.hp=100;state.wolfHp=100;state.walk=0;state.wolfDistance=12;state.wait=0;state.mouthNear=0;state.ended=false;setMode('inside');sound('breath');toast('Find the opening. Keep moving.');}
  function startForest(){setMode('forest');state.wolfDistance=12;state.wait=0;state.wolfState='watching';state.hp=Math.max(state.hp,100);updateHP();toast('The wolf is between you and the trail.');sound('step');}
  function lose(title='Lost in the whiteout.',copy='The forest swallows the trail. For now, the story is over.'){state.ended=true;state.wolfState='resting';ui.endingTitle.textContent=title;ui.endingCopy.textContent=copy;setMode('ending');sound('gulp');}
  function startPin(){state.pinned=true;state.struggle=0;state.struggleTimer=3.1;state.wolfAttack=0;setMode('pinned');$('pin-copy').textContent=state.impact?'The wolf has you pinned in the snow. Tap fast to break loose.':'A heavy paw pins you against the snow. Tap fast to push it off.';sound('thud');state.shake=.7;}
  function struggle(){if(state.mode!=='pinned')return;state.struggle++;ui.struggleText.textContent=`${Math.min(state.struggle,8)} / 8`;ui.pinFill.style.width=`${Math.min(100,state.struggle/8*100)}%`;sound('step');if(state.struggle>=8){state.pinned=false;state.hp=Math.max(12,state.hp);updateHP();setMode('combat');state.wolfDistance=4.5;state.dodge=1;toast('You wrench free.');sound('thud');}}
  function strike(){if(state.mode!=='combat')return;state.playerAttack=.4;state.wolfHp=Math.max(0,state.wolfHp-24);state.wolfDistance=Math.max(2.7,state.wolfDistance-.45);sound('thud');state.shake=.16;if(state.wolfHp<=0){state.wolfState='resting';setTimeout(()=>lose('The forest falls quiet.','The wolf lowers its head and lets you pass. Snow begins to soften the tracks.'),550);}else toast('A clean opening. Keep your distance.');}
  function dodge(){if(state.mode!=='combat')return;state.dodge=.7;state.wolfDistance=Math.min(12,state.wolfDistance+2.5);sound('step');toast('You dive through the powder.');}
  function escape(){if(!['forest','combat'].includes(state.mode))return;state.runProgress+=.5;sound('step');if(state.runProgress>=1)lose('The trail is yours.','Pine shadows swallow you whole. Behind you, the wolf is only a shape in the snow.');else{state.wolfDistance+=2;toast('Run! The trees are close. Press again to disappear.');}}
  function chooseThroat(){setMode('throat');state.swallowed=0;toast('The passage tightens. There is no way back.');sound('gulp');}
  function activateMouth(){if(state.mode==='inside'||state.mode==='choice'){startForest();return;}if(state.mode==='combat'&&state.wolfAttack>.66){setMode('inside');state.swallowed=0;state.wolfAttack=0;state.mouthNear=0;state.hp=Math.max(1,state.hp-12);updateHP();toast('The jaws close around you. Keep your head.');sound('gulp');}}
  $('begin-button').addEventListener('click',begin); $('throat-choice').addEventListener('click',chooseThroat); $('exit-choice').addEventListener('click',startForest);
  $('strike-button').addEventListener('click',strike); $('dodge-button').addEventListener('click',dodge); $('escape-button').addEventListener('click',escape); $('struggle-button').addEventListener('click',struggle);
  $('retry-button').addEventListener('click',()=>{state.hp=100;state.wolfHp=100;state.runProgress=0;state.lookX=0;state.lookY=0;begin();});
  $('settings-toggle').addEventListener('click',()=>{const open=ui.settings.classList.toggle('open');$('settings-toggle').setAttribute('aria-expanded',open);ui.settings.setAttribute('aria-hidden',!open);});
  $('close-settings').addEventListener('click',()=>{ui.settings.classList.remove('open');ui.settings.setAttribute('aria-hidden','true');});
  $('footer-settings').addEventListener('click',()=>{ui.settings.classList.add('open');ui.settings.setAttribute('aria-hidden','false');});
  $('impact-toggle').addEventListener('change',e=>state.impact=e.target.checked); $('sound-toggle').addEventListener('change',e=>state.sounds=e.target.checked);
  const keys=new Set();
  addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='Space'){if(state.mode==='pinned')struggle();else if(state.mode==='combat')strike();}if(e.code==='ShiftLeft'||e.code==='ShiftRight')dodge();if(e.code==='KeyE'){if(state.mode==='inside'||state.mode==='choice')activateMouth();else if(['forest','combat'].includes(state.mode))escape();}if(e.code==='KeyR'&&state.mode==='ending')$('retry-button').click();});
  addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('click',e=>{if(state.mode==='inside'||state.mode==='choice'){if(e.clientX/innerWidth>.49)activateMouth();else if(state.mode==='choice'&&e.clientX/innerWidth<.42)chooseThroat;}else if(state.mode==='combat'&&e.clientX/innerWidth>.61&&state.wolfAttack>.55)activateMouth();});
  addEventListener('mousemove',e=>{if(e.buttons){state.lookX=Math.max(-1,Math.min(1,state.lookX+e.movementX*.0013));state.lookY=Math.max(-.5,Math.min(.5,state.lookY+e.movementY*.001));}});
  function poly(points,fill,stroke,width=1){ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
  function ellipse(x,y,rx,ry,fill,stroke,sw=1){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw;ctx.stroke();}}
  function gradient(x0,y0,x1,y1,stops){const g=ctx.createLinearGradient(x0,y0,x1,y1);stops.forEach(([p,c])=>g.addColorStop(p,c));return g;}
  function drawSnow(w,h,t){
    ctx.fillStyle=gradient(0,0,0,h,[[0,'#526e7a'],[.44,'#9aabb0'],[1,'#d8e0dc']]);ctx.fillRect(0,0,w,h);
    const glow=ctx.createRadialGradient(w*.77,h*.3,0,w*.77,h*.3,w*.48);glow.addColorStop(0,'rgba(239,243,229,.72)');glow.addColorStop(1,'rgba(218,231,231,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h*.76);
    poly([[0,h*.55],[w*.11,h*.45],[w*.21,h*.53],[w*.34,h*.39],[w*.46,h*.52],[w*.6,h*.4],[w*.73,h*.5],[w*.86,h*.38],[w,h*.49],[w,h],[0,h]],'#c7d4d4');
    poly([[0,h*.68],[w*.17,h*.55],[w*.33,h*.65],[w*.52,h*.5],[w*.67,h*.64],[w*.86,h*.51],[w,h*.62],[w,h],[0,h]],'#e0e6e3');
    for(let layer=0;layer<3;layer++)for(let i=0;i<15;i++){const seed=i+layer*23,x=((rand(seed)*w+Math.sin(t*(.13+layer*.04)+seed)*26)%w+w)%w,y=h*(.35+rand(seed+77)*.55),s=(layer+1)*(.022+rand(seed+2)*.018)*h,px=x-state.lookX*(layer+1)*13;poly([[px,y],[px-s*.48,y+s],[px+s*.5,y+s]],layer===0?'#344c50':'#455b60');poly([[px-s*.11,y+s*.47],[px,y],[px+s*.1,y+s*.47]],layer===0?'#6d8383':'#829393');}
    poly([[0,h*.79],[w*.13,h*.7],[w*.26,h*.77],[w*.43,h*.68],[w*.57,h*.78],[w*.75,h*.68],[w,h*.77],[w,h],[0,h]],'#edf1ed');ctx.fillStyle=gradient(0,h*.75,0,h,[[0,'#e9eeea'],[1,'#b9c8c9']]);ctx.fillRect(0,h*.8,w,h*.2);
    for(let i=0;i<100;i++)ellipse(rand(i+302)*w,h*(.82+rand(i+991)*.18),1+rand(i)*2,.6,'rgba(104,127,130,.16)');
  }
  function drawWolf(x,y,size,t,headTilt=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(headTilt);ctx.scale(size,size);
    ellipse(0,.52,.67,.86,gradient(-.55,0,.6,.8,[[0,'#53636b'],[.38,'#303d46'],[.78,'#1d2931'],[1,'#121d23']]));
    poly([[-.59,.2],[-.78,.44],[-.61,.64],[-.46,.58],[-.37,.85],[-.17,.7],[.06,.92],[.23,.7],[.48,.83],[.59,.49],[.76,.41],[.55,.11]],'#293740');
    poly([[-.57,-.56],[-.76,-1.18],[-.19,-.89],[-.05,-.52]],'#26343b','#141e24',.025);poly([[.57,-.56],[.74,-1.18],[.18,-.87],[.04,-.52]],'#26343b','#141e24',.025);
    poly([[-.57,-.72],[-.66,-1.04],[-.34,-.86]],'#7c7776');poly([[.57,-.72],[.66,-1.04],[.34,-.85]],'#7c7776');
    ellipse(0,-.25,.64,.65,gradient(-.5,-.7,.56,.52,[[0,'#879195'],[.23,'#58666d'],[.61,'#344149'],[1,'#1d2931']]));
    poly([[-.56,-.55],[-.3,-.72],[0,-.56],[.3,-.72],[.57,-.52],[.38,-.24],[.13,-.13],[0,-.21],[-.16,-.12],[-.4,-.23]],'#b5b9b3');
    poly([[-.5,-.42],[-.25,-.51],[-.04,-.39],[-.23,-.3]],'#1b252a');poly([[.5,-.42],[.25,-.51],[.04,-.39],[.23,-.3]],'#1b252a');
    ellipse(-.25,-.385,.09,.052,'#d4bd8c');ellipse(.25,-.385,.09,.052,'#d4bd8c');ellipse(-.25,-.385,.027,.053,'#0d1214');ellipse(.25,-.385,.027,.053,'#0d1214');ellipse(-.278,-.404,.015,.013,'#fff2d8');ellipse(.222,-.404,.015,.013,'#fff2d8');
    poly([[-.43,-.12],[-.28,-.28],[0,-.19],[.28,-.28],[.43,-.12],[.25,.09],[0,.19],[-.24,.08]],'#d5d7d1');ellipse(0,-.15,.19,.112,'#141b1e');ellipse(0,-.19,.125,.052,'#30393a');
    ctx.strokeStyle='rgba(33,43,43,.8)';ctx.lineWidth=.012;ctx.beginPath();ctx.moveTo(0,-.04);ctx.lineTo(0,.18);ctx.quadraticCurveTo(0,.32,-.14,.32);ctx.moveTo(0,.18);ctx.quadraticCurveTo(0,.32,.14,.32);ctx.stroke();
    if(state.wolfState==='resting'){ctx.strokeStyle='#1d292a';ctx.lineWidth=.022;ctx.beginPath();ctx.moveTo(-.31,-.37);ctx.quadraticCurveTo(-.24,-.29,-.17,-.36);ctx.moveTo(.17,-.36);ctx.quadraticCurveTo(.24,-.29,.31,-.37);ctx.stroke();}
    if(state.mode==='combat'||state.mode==='forest'){const open=Math.max(0,Math.min(1,state.wolfAttack*1.5+(state.mode==='forest'?.06:0)));if(open>.04){poly([[-.43,.04],[0,.14],[.43,.04],[.32,.28],[0,.3],[-.32,.28]],'#151315');poly([[-.36,.06],[-.22,.11],[-.1,.1],[-.18,.27]],'#e7e1d8');poly([[.36,.06],[.22,.11],[.1,.1],[.18,.27]],'#e7e1d8');poly([[-.19,.26],[0,.29],[.19,.26],[.1,.43],[-.1,.43]],'#6e4545');ellipse(0,.32,.12,.09,'#9a6664');}}
    ctx.strokeStyle='rgba(214,224,222,.35)';ctx.lineWidth=.012;for(let i=0;i<11;i++){const yy=-.72+i*.052;ctx.beginPath();ctx.moveTo(-.47+(i%3)*.03,yy);ctx.lineTo(-.3+(i%4)*.025,yy+.04);ctx.stroke();ctx.beginPath();ctx.moveTo(.47-(i%3)*.03,yy);ctx.lineTo(.3-(i%4)*.025,yy+.04);ctx.stroke();}ctx.restore();
  }

  function drawInside(w,h,t){
    const close=Math.max(0,Math.min(1,state.mouthNear));
    const shift=state.lookX*28;
    ctx.fillStyle=gradient(0,0,w,h,[[0,'#8b6d66'],[.52,'#3f3030'],[1,'#15191b']]);ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(shift,state.lookY*h*.08);

    poly([[-w*.12,h*.08],[w*.28,h*.16],[w*.37,h*.38],[w*.18,h*.56],[0,h*.42]],'#d9d2bf');
    poly([[w*1.12,h*.08],[w*.72,h*.16],[w*.63,h*.38],[w*.82,h*.56],[w,h*.42]],'#d9d2bf');
    poly([[w*.28,h*.16],[w*.72,h*.16],[w*.63,h*.38],[w*.37,h*.38]],'#8e5d57');

    for(let i=0;i<7;i++){
      const a=i/6, x=w*(.08+a*.84), top=h*(.12+a*.02);
      poly([[x-w*.035,top],[x-w*.018,top+h*.18],[x+w*.018,top+h*.18],[x+w*.035,top]],i%2?'#eee9d7':'#dad5c3');
    }
    for(let i=0;i<6;i++){
      const a=i/5, x=w*(.1+a*.8), y=h*(.66-a*.05);
      poly([[x-w*.032,y],[x-w*.016,y-h*.16],[x+w*.016,y-h*.16],[x+w*.032,y]],i%2?'#b9b8a8':'#d8d4c0');
    }

    const throatX=w*.5, throatY=h*(.48+close*.06);
    const throatW=w*(.13+close*.06), throatH=h*(.34-close*.03);
    ellipse(throatX,throatY,throatW,throatH,gradient(throatX-throatW,0,throatX+throatW,0,[[0,'#26191a'],[.45,'#4f2928'],[.7,'#26191a'],[1,'#120f10']]));

    if(state.mode==='choice'){
      ctx.fillStyle='rgba(204,225,221,.12)';ctx.fillRect(w*.69,h*.18,w*.27,h*.45);
      ellipse(w*.72,h*.43,w*.13,h*.24,'rgba(218,231,225,.08)');
    }
    ctx.restore();

    ctx.fillStyle=`rgba(72,12,12,${.04+state.dangerFlash*.22})`;ctx.fillRect(0,0,w,h);
  }

  function drawThroat(w,h,t){
    ctx.fillStyle=gradient(0,0,0,h,[[0,'#5f3f3d'],[.5,'#2c1d1f'],[1,'#120f10']]);ctx.fillRect(0,0,w,h);
    state.swallowed=Math.min(1,state.swallowed+(1/60)*.09);
    const depth=state.swallowed;
    const cx=w*.5+Math.sin(t*.7)*w*.018,stateY=h*(.5-depth*.1);
    ctx.save();ctx.translate(cx,stateY);
    ctx.scale(1+depth*.35,1+depth*.45);
    ellipse(0,0,w*.19,h*.34,gradient(-w*.2,0,w*.2,0,[[0,'#241718'],[.5,'#70413d'],[1,'#1a1213']]));
    for(let i=0;i<8;i++){
      const yy=-h*.28+i*h*.075;
      ctx.strokeStyle='rgba(189,117,103,.42)';ctx.lineWidth=18*(1-depth*.35);
      ctx.beginPath();ctx.moveTo(-w*.18,yy);ctx.quadraticCurveTo(0,yy+h*.08,w*.18,yy);ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle=`rgba(94,20,18,${.12+depth*.2})`;ctx.fillRect(0,0,w,h);
  }

  function drawForest(w,h,t){
    drawSnow(w,h,t);
    if(state.mode==='forest'||state.mode==='combat'){
      const distance=Math.max(1.5,Math.min(12,state.wolfDistance));
      const scale=Math.max(.42,1.65-distance*.08);
      const x=w*.5+state.lookX*w*.08+(state.mode==='forest'?Math.sin(t*.35)*w*.012:0);
      const y=h*.58-state.lookY*h*.05;
      drawWolf(x,y,Math.min(w,h)*scale*.62,t,Math.sin(t*1.1)*.025);
      if(state.mode==='forest'){
        ui.distance.textContent=`DISTANCE ${Math.round(distance)}M`;
        if(distance<7&&!state.pinned&&!state.ended){setMode('combat');toast('It has blocked the trail.');}
      }
    }
  }

  function update(dt,t){
    state.wait+=dt;
    state.playerAttack=Math.max(0,state.playerAttack-dt);state.dodge=Math.max(0,state.dodge-dt);state.shake=Math.max(0,state.shake-dt);state.dangerFlash=Math.max(0,state.dangerFlash-dt);

    if(state.mode==='inside'||state.mode==='choice'){
      state.mouthNear=Math.min(1,Math.max(state.mouthNear,(state.wait-.8)/2.2));
      if(state.wait>3.8&&state.mode==='inside'){
        if(!state.ended){setMode('choice');toast('You have a choice.');}
      }
      if(state.mode==='choice'&&state.wait>11){startForest();}
    }

    if(state.mode==='throat'){
      state.swallowed+=dt*.16;
      if(state.swallowed>=1){lose('The throat closes.','You become a small, lost movement in the dark. The winter continues outside.');}
    }

    if(state.mode==='pinned'){
      state.struggleTimer-=dt;
      if(state.struggleTimer<=0&&state.struggle<8){state.hp=Math.max(0,state.hp-12);updateHP();state.struggleTimer=2.2;state.dangerFlash=.45;state.shake=.42;sound('thud');if(state.hp<=0)lose('Pinned beneath the snow.','The forest keeps its silence. The wolf waits where the tracks end.');}
    }

    if(state.mode==='combat'||state.mode==='forest'){
      state.wolfAttack=Math.max(0,state.wolfAttack-dt*.085);
      if(state.mode==='combat'&&state.wolfDistance<4.8&&state.wait>1.5){
        state.wolfAttack+=dt*.16;
        if(state.wolfAttack>=1){
          state.wolfAttack=0;state.wolfDistance=5.8;
          if(state.dodge<=0){state.hp=Math.max(0,state.hp-18);updateHP();state.dangerFlash=.5;state.shake=.5;sound('thud');toast('The bite finds you.');if(state.hp<=0)lose('Taken by the jaws.','You do not make it back to the treeline.');}
          else {toast('You dodge the bite.');}
        }
      }
      if(state.mode==='forest'){
        state.wolfDistance=Math.max(3.8,state.wolfDistance-dt*(state.wait>5?1.1:.35));
        ui.distance.textContent=`DISTANCE ${Math.round(state.wolfDistance)}M`;
      }
    }

    if(state.sounds&&t-state.lastSound>4){state.lastSound=t;sound('breath');}
  }

  function render(t){
    const w=canvas.width/(Math.min(devicePixelRatio||1,2)),h=canvas.height/(Math.min(devicePixelRatio||1,2));
    const dt=Math.min(.033,(t-(state.last||t))/1000);state.last=t;
    update(dt,t/1000);

    ctx.save();
    if(state.shake>0){ctx.translate((Math.random()-.5)*state.shake*18,(Math.random()-.5)*state.shake*12);}
    if(state.mode==='intro'||state.mode==='inside'||state.mode==='choice')drawInside(w,h,t/1000);
    else if(state.mode==='throat')drawThroat(w,h,t/1000);
    else drawForest(w,h,t/1000);
    ctx.restore();

    if(state.impact&&state.dangerFlash>0){ctx.fillStyle=`rgba(142,40,34,${state.dangerFlash*.42})`;ctx.fillRect(0,0,w,h);}
    requestAnimationFrame(render);
  }

  setMode('intro');updateHP();requestAnimationFrame(render);
})();
