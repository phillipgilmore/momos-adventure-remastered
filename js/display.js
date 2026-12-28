// Keep the collision space, animation ticks and the 675-unit play height
// fixed. The camera can look farther across the world on wider displays.
const Display=(()=>{
  const stage=document.getElementById("stage");
  const edge=document.getElementById("surround");
  const sample=edge.getContext("2d");
  const toggle=document.getElementById("fullscreen");
  let last=-1;
  function surround() {
    // Outside the range of the painted scenery, continue the light at
    // the edges. Downsample before the blur, and skip it when filled.
    if(edge.hidden || (running && last>=0 && tickCount>=last && tickCount-last<3 && !shared.trail?.room)) return;
    sample.drawImage(canvas,0,0,edge.width,edge.height);
    last=tickCount;
  }
  function fit() {
    const w=stage.clientWidth, h=stage.clientHeight;
    if(!w || !h)return;
    const view=clamp(w*VIEW_H/h,BASE_W,1440);
    const scale=Math.min(w/view,h/VIEW_H);
    // Round the logical camera independently of CSS pixels so even
    // odd-sized windows have no one-pixel seams at the edges.
    VIEW_W=Math.round(view);
    const width=Math.round(view*scale),height=Math.round(VIEW_H*scale);
    const dy=Math.max(0,(h-height)/2);
    stage.style.setProperty("--margin-y",dy+"px");
    canvas.style.width=width+"px";
    canvas.style.height=height+"px";
    edge.hidden=width>=w && height>=h;
    // Give high-density screens sharper curves without reallocating a
    // full 4K buffer on every resize. A dimension write resets the CTM.
    const density=clamp(Math.floor(4*scale*window.devicePixelRatio)/4,1,1.75);
    const pixelsX=Math.round(VIEW_W*density),pixelsY=Math.round(VIEW_H*density);
    if(canvas.width!==pixelsX)canvas.width=pixelsX;
    if(canvas.height!==pixelsY)canvas.height=pixelsY;
    ctx.setTransform(pixelsX/VIEW_W,0,0,pixelsY/VIEW_H,0,0);
    ctx.imageSmoothingQuality="high";
    last=-1;
  }
  function resize(){
    fit();
    // Neither the end card nor a paused loss has an animation loop.
    if(level && (running || endState)) draw();
  }
  toggle.hidden=!(stage.requestFullscreen && document.fullscreenEnabled);
  toggle.addEventListener("click",async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch {
      // Embedded browsers can deny the request. The windowed game still fits.
      toggle.hidden=true;
    }
  });
  document.addEventListener("fullscreenchange",()=>{
    const title=document.fullscreenElement?"Exit fullscreen":"Enter fullscreen";
    toggle.title=title;toggle.setAttribute("aria-label",title);
  });
  fit();
  new ResizeObserver(resize).observe(stage);
  return {fit,surround};
})();
