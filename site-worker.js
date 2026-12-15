importScripts('vendor/turf.min.js');
const T=turf;
async function read(file){
 const r=await fetch(file);
 if(!r.ok)throw Error(file);
 if(!file.endsWith('.gz'))return r.json();
 const b=await r.arrayBuffer();
 return new Response(new Uint8Array(b)[0]===31?new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')):b).json();
}
let dataset;
async function data(){
 const keys=['stops','hydro','oopt','pipes','power_lines'];
 const [a,...extra]=await Promise.all([read('site-check.json.gz'),...keys.map(k=>read('ov_'+k+'.json'))]);
 extra.forEach((fc,i)=>fc.features.forEach(f=>a.push([keys[i],T.bbox(f),f.properties.n||'',f.geometry])));
 return a;
}
// Minimum edge distance in a local metric plane, after testing for intersections.
function segments(f){
 const lines=[];
 T.flattenEach(f,p=>{
 const {type,coordinates:c}=p.geometry;
 if(type==='Polygon')lines.push(...c);
 else lines.push(type==='Point'?[c]:c);
 });
 return lines;
}
function minDist(a,b,x,best){
 for(const u of a)for(const p of u)for(const v of b)for(let j=1;j<v.length;j++){
 const q=v[j-1],r=v[j],dx=(r[0]-q[0])*x,dy=(r[1]-q[1])*111320;
 const ax=(p[0]-q[0])*x,ay=(p[1]-q[1])*111320;
 const t=Math.max(0,Math.min(1,(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
 best=Math.min(best,(ax-t*dx)**2+(ay-t*dy)**2);
 }
 return best;
}
onmessage=async({data:{site,city,regions,trash,buffers,mines}})=>{
 try{
 const area=T.area(site),box=T.bbox(site),x=111320*Math.cos((box[3]+box[1])*Math.PI/360),edges=segments(site);
 const clip=f=>T.intersect(T.featureCollection([site,f]));
 const inside=clip(city);
 if(!inside||T.area(inside)<area*.99999)return postMessage({error:'Контур должен целиком находиться в границах городского округа Екатеринбург.'});
 const registry=[];
 for(const f of [...mines.features,...trash.features])try{
 if(!f.geometry.type.includes("Polygon")||!T.booleanIntersects(site,f))continue;
 const u=clip(f);if(!u||T.area(u)<.01)continue;
 const a=f.properties;registry.push({name:a["имя"],share:100*T.area(u)/area,red:(a.stops||[]).filter(s=>s[0]==="red").map(s=>s[1])});
 }catch{registry.push({name:"Не удалось проверить объект реестра",share:null,red:[]})}
 const rows=await (dataset??=data());
 const dist={},parts={},names={},failed=new Set();
 const extra=fc=>fc.features.map(f=>['dump',T.bbox(f),f.properties['имя'],f.geometry]);
 for(const [k,b,name,g] of rows.concat(extra(trash),Object.entries(buffers).map(([id,g])=>['buffer',T.bbox(g),id,g]))){
 const linear=['stops','l064','l079','hydro','pipes','power_lines','dump'].includes(k);
 const dx=Math.max(0,b[0]-box[2],box[0]-b[2])*x,dy=Math.max(0,b[1]-box[3],box[1]-b[3])*111320;
 if(Math.hypot(dx,dy)>(linear?(dist[k]??4000):0))continue;
 try{
 const f=T.feature(g);
 if(linear){
 if(T.booleanIntersects(site,f)){dist[k]=0;continue}
 const e=segments(f),d=Math.sqrt(minDist(edges,e,x,minDist(e,edges,x,Infinity)));
 if(d<=4000)dist[k]=Math.min(dist[k]??Infinity,d);
 }else{
 const p=clip(f);
 if(!p||T.area(p)<.01)continue;
 (parts[k]??=[]).push(p);
 if(name)(names[k]??=new Set()).add(name);
 }
 }catch{failed.add(k)}
 }
 const pct={},overlays=[];
 const merge=arr=>arr.length===1?arr[0]:T.union(T.featureCollection(arr));
 parts.z=[0,1,2,3,4].flatMap(k=>parts[k]||[]);
 for(const [k,arr] of Object.entries(parts))if(arr.length)try{
 const u=merge(arr);
 pct[k]=Math.min(100,100*T.area(u)/area);
 if(['z','oopt','l078','buffer'].includes(k))overlays.push([k,u]);
 }catch{failed.add(k)}
 postMessage({area,registry,dist,pct,overlays,failed:[...failed],names:Object.fromEntries(Object.entries(names).map(([k,v])=>[k,[...v]])),district:regions.features.filter(f=>clip(f)).map(f=>f.properties.name).join(', ')});
 }catch(e){dataset=null;postMessage({error:'Не удалось завершить проверку. Проверьте соединение, форму контура и повторите расчёт в современном браузере.'})}
};
