// The canvas displays pixels provided by the Linux kernel, not a simulated desktop.
export function createDisplay(canvas,status,fullscreen){
  const ctx=canvas.getContext('2d',{alpha:false});
  let vm=null,keys=null,buttons=null,mode=null,timer=null,generation=0,prior=null;
  const say=text=>status.textContent=text;
  function release(){try{vm?.evdev?.releaseAll();}catch{}prior=null;}
  function clear(){ctx.fillStyle='#111827';ctx.fillRect(0,0,canvas.width,canvas.height);}
  function schedule(){
    if(timer!==null||!vm||!mode)return;
    const current=generation;
    timer=setTimeout(async()=>{
      timer=null;
      if(current!==generation||!vm||!mode)return;
      const machine=vm;
      try{
        const frame=await machine.readFrame();
        if(current!==generation||machine!==vm)return;
        if(frame&&frame.width>0&&frame.height>0){
          if(canvas.width!==frame.width)canvas.width=frame.width;
          if(canvas.height!==frame.height)canvas.height=frame.height;
          ctx.putImageData(new ImageData(frame.data,frame.width,frame.height),0,0);
          say('Live Linux display · '+frame.width+' × '+frame.height);
          canvas.dataset.live='true';
        }
      }catch(error){if(current===generation){say('Display read failed: '+error.message);mode=null;}}
      if(current===generation)schedule();
    },100);
  }
  function setMode(value){
    mode=value;
    if(mode){say('Linux graphical application opened the display.');schedule();}
    else{delete canvas.dataset.live;clear();say(vm?'No graphical application is using the display.':'Start Linux to enable the display.');}
  }
  function keyboard(event,down){
    if(!vm?.evdev?.keyboardOpen||!keys)return;
    const code=keys(event.code);
    if(!code)return;
    event.preventDefault();vm.evdev.key(code,down);
  }
  function move(event){
    if(!vm?.evdev)return;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    if(vm.evdev.tabletOpen)vm.evdev.moveTo((event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height);
    else if(vm.evdev.mouseOpen&&prior)vm.evdev.move((event.clientX-prior.x)*canvas.width/rect.width,(event.clientY-prior.y)*canvas.height/rect.height);
    prior={x:event.clientX,y:event.clientY};
  }
  function button(event,down){
    if(!vm?.evdev||!buttons)return;
    const code=buttons(event.button);if(!code)return;
    event.preventDefault();move(event);
    if(vm.evdev.tabletOpen)vm.evdev.tabletButton(code,down);
    else if(vm.evdev.mouseOpen)vm.evdev.button(code,down);
  }
  canvas.addEventListener('keydown',e=>keyboard(e,true));
  canvas.addEventListener('keyup',e=>keyboard(e,false));
  canvas.addEventListener('blur',release);
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerenter',e=>{prior={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('pointerdown',e=>{canvas.focus();canvas.setPointerCapture?.(e.pointerId);button(e,true);});
  canvas.addEventListener('pointerup',e=>button(e,false));
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    if(!vm?.evdev)return;
    const clicks=-Math.sign(e.deltaY);
    if(vm.evdev.tabletOpen){e.preventDefault();vm.evdev.tabletWheel(clicks);}
    else if(vm.evdev.mouseOpen){e.preventDefault();vm.evdev.wheel(clicks);}
  },{passive:false});
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  fullscreen.onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await canvas.requestFullscreen();}
    catch(error){say('Full screen unavailable: '+error.message);}
  };
  fullscreen.disabled=true;clear();
  return {
    onDisplay:setMode,
    attach(machine,runtime){vm=machine;keys=runtime.domCodeToLinux;buttons=runtime.domButtonToLinux;fullscreen.disabled=!canvas.requestFullscreen;canvas.tabIndex=0;setMode(mode);},
    detach(){release();generation++;if(timer!==null)clearTimeout(timer);timer=null;vm=null;mode=null;fullscreen.disabled=true;canvas.tabIndex=-1;setMode(null);}
  };
}
