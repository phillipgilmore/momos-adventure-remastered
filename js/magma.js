// One shell, from the high nest to the hatching pool. Its long axis is
// vertical in the atlas. The rolling contact point changes as it turns.
const Magma = (() => {
  const sheet="art/run/hatchling.webp";
  const rx=.86,ry=1.12;
  function extent(r,angle) {
    return r*Math.hypot(rx*Math.sin(angle),ry*Math.cos(angle));
  }
  function shell(image,r) {
    ctx.drawImage(image,139,72,366,477,-rx*r,-ry*r,2*rx*r,2*ry*r);
  }
  function baby(image,frame,size) {
    const [x,y]=[[697,84],[70,703],[697,703]][frame];
    ctx.drawImage(image,x,y,479,460,-size/2,-size*.96,size,size*.96);
  }
  return {sheet,extent,shell,baby};
})();
