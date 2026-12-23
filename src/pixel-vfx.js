// PixelFX upstream (MIT), pinned to the same revision as the asset backup.
// https://github.com/bayshier/pixelfx-zh
import { createFrame, clearFrame, composite, createFx } from 'https://cdn.jsdelivr.net/gh/bayshier/pixelfx-zh@836f545ed8946fffc6b911ff645cad5bd8c372aa/src/core/index.js';
import * as smallExplosion from 'https://cdn.jsdelivr.net/gh/bayshier/pixelfx-zh@836f545ed8946fffc6b911ff645cad5bd8c372aa/src/fx/explosions/small-explosion.js';
import * as bigExplosion from 'https://cdn.jsdelivr.net/gh/bayshier/pixelfx-zh@836f545ed8946fffc6b911ff645cad5bd8c372aa/src/fx/explosions/big-explosion.js';
import * as bulletImpact from 'https://cdn.jsdelivr.net/gh/bayshier/pixelfx-zh@836f545ed8946fffc6b911ff645cad5bd8c372aa/src/fx/impacts/bullet-impact.js';
import * as groundSlam from 'https://cdn.jsdelivr.net/gh/bayshier/pixelfx-zh@836f545ed8946fffc6b911ff645cad5bd8c372aa/src/fx/impacts/ground-slam.js';
import * as iceSpikes from 'https://cdn.jsdelivr.net/gh/bayshier/pixelfx-zh@836f545ed8946fffc6b911ff645cad5bd8c372aa/src/fx/ice/ice-spikes.js';
import * as zapHit from 'https://cdn.jsdelivr.net/gh/bayshier/pixelfx-zh@836f545ed8946fffc6b911ff645cad5bd8c372aa/src/fx/lightning/zap-hit.js';

const EFFECTS = { smallExplosion, bigExplosion, bulletImpact, groundSlam, iceSpikes, zapHit };
const MAX_ACTIVE = 6;
const SCALE = 2;
export function spawnPixelFx(game, id, x, y, options = {}) {
  const mod = EFFECTS[id];
  if (!mod?.meta || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const [w,h] = mod.meta.size, [ox,oy] = mod.meta.origin;
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const context=canvas.getContext('2d',{alpha:true});
  if (!context) return;
  const frame=createFrame(w,h,ox,oy);
  const fx=createFx(mod,{...options,x:ox,y:oy});
  const image=context.createImageData(w,h);
  game.pixelEffects ??= [];
  game.pixelEffects.push({fx,frame,canvas,context,image,x,y,ox,oy,w,h});
  while(game.pixelEffects.length>MAX_ACTIVE) game.pixelEffects.shift();
}
export function updatePixelFx(game,dt) {
  if (!game.pixelEffects) return;
  for(let i=game.pixelEffects.length-1;i>=0;i--){
    const item=game.pixelEffects[i];
    item.fx.update(Math.min(dt,.05));
    if(item.fx.done()){game.pixelEffects.splice(i,1);continue;}
    clearFrame(item.frame);
    item.fx.draw(item.frame);
    composite(item.frame,item.image.data,null);
    item.context.putImageData(item.image,0,0);
  }
}
export function renderPixelFx(ctx,game){
  if(!game.pixelEffects?.length)return;
  ctx.save();ctx.imageSmoothingEnabled=false;
  for(const item of game.pixelEffects){
    ctx.drawImage(item.canvas,item.x-item.ox*SCALE,item.y-item.oy*SCALE,item.w*SCALE,item.h*SCALE);
  }
  ctx.restore();
}
