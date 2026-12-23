// Lightweight grid navigation + circle collision for mobile-friendly survival gameplay.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const key=(x,z)=>x+','+z;
export function createWorldNavigation({min=-92,max=92,cell=2.5}={}){
  const size=Math.ceil((max-min)/cell), index=(v)=>clamp(Math.floor((v-min)/cell),0,size-1);
  const center=(i)=>min+(i+.5)*cell;
  function blocked(x,z,r,obstacles){
    for(const o of obstacles){const rr=(o.r||1)+r,dx=x-o.x,dz=z-o.z;if(dx*dx+dz*dz<rr*rr)return true;}
    return false;
  }
  function resolveCircle(position,radius,obstacles){
    let x=clamp(position.x,min+radius,max-radius),z=clamp(position.z,min+radius,max-radius);
    for(let pass=0;pass<3;pass++)for(const o of obstacles){
      const dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz),rr=radius+(o.r||1);
      if(d<rr){const nx=d>.0001?dx/d:1,nz=d>.0001?dz/d:0,push=rr-d+.015;x+=nx*push;z+=nz*push;}
    }
    position.x=clamp(x,min+radius,max-radius);position.z=clamp(z,min+radius,max-radius);return position;
  }
  function findPath(start,end,obstacles=[],radius=.55){
    const sx=index(start.x),sz=index(start.z),ex=index(end.x),ez=index(end.z);
    const blockedCells=new Set();
    // Rasterize only cells near each obstacle; avoids a full grid × obstacle scan on mobile.
    for(const o of obstacles){const reach=(o.r||1)+radius+cell*.72;const x0=index(o.x-reach),x1=index(o.x+reach),z0=index(o.z-reach),z1=index(o.z+reach);for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const dx=center(x)-o.x,dz=center(z)-o.z;if(dx*dx+dz*dz<reach*reach)blockedCells.add(key(x,z));}}
    const startKey=key(sx,sz),endKey=key(ex,ez);
    if(blockedCells.has(endKey))blockedCells.delete(endKey);
    if(blockedCells.has(startKey))blockedCells.delete(startKey);
    const open=[{x:sx,z:sz,g:0,f:Math.hypot(ex-sx,ez-sz)}],came=new Map(),scores=new Map([[startKey,0]]),closed=new Set();
    const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    let found=false,iterations=0;
    while(open.length&&iterations++<size*size){
      open.sort((a,b)=>a.f-b.f);const cur=open.shift(),ck=key(cur.x,cur.z);
      if(closed.has(ck))continue;if(cur.x===ex&&cur.z===ez){found=true;break;}closed.add(ck);
      for(const [dx,dz] of dirs){const x=cur.x+dx,z=cur.z+dz,k=key(x,z);if(x<0||z<0||x>=size||z>=size||blockedCells.has(k)||closed.has(k))continue;
        if(dx&&dz&&(blockedCells.has(key(cur.x+dx,cur.z))||blockedCells.has(key(cur.x,cur.z+dz))))continue;
        const ng=cur.g+(dx&&dz?1.414:1);if(ng>=(scores.get(k)??Infinity))continue;
        scores.set(k,ng);came.set(k,ck);open.push({x,z,g:ng,f:ng+Math.hypot(ex-x,ez-z)});
      }
    }
    if(!found)return [];
    const path=[];let k=endKey;while(k!==startKey){const [x,z]=k.split(',').map(Number);path.push({x:center(x),z:center(z)});k=came.get(k);if(!k)return [];}
    path.reverse();if(path.length>2){const smooth=[path[0]];for(let i=2;i<path.length;i++){const a=smooth[smooth.length-1],b=path[i];let clear=true;for(let s=1;s<5;s++){const t=s/5;if(blocked(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,radius,obstacles)){clear=false;break;}}if(!clear)smooth.push(path[i-1]);}smooth.push(path[path.length-1]);return smooth;}
    return path;
  }
  return {findPath,resolveCircle,cellSize:cell};
}
