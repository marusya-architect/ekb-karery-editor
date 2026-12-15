
(()=>{
'use strict';
const launch=document.createElement('button'),dlg=document.createElement('dialog');
launch.id='site-start';dlg.id='private-site';
document.querySelector('.editor-tools').before(launch);
document.body.append(dlg);
const key='ekb-private-v1',day=86400000;
const fields={
 kind:['Тип территории','Карьер','Отвал','Свалка / полигон','Другая территория'],
 active:['Эксплуатация продолжается','Да','Нет'],
 license:['Действующая лицензия','Да','Нет','Не применимо'],
 water:['Затопление','Да','Нет'],
 polluted:['Загрязнение','Да','Нет'],
 stable:['Устойчивость подтверждена','Да','Нет'],
 rec:['Рекультивация','Выполнена','Идёт','Не начата'],
 ig:['ИГ · сложность рельефа и геологии','1 · ровная, безопасная','2 · слабо расчленённая','3 · сложная или опасная'],
 land:['Л · ценность ландшафта','1 · низкая','2 · отдельные достоинства','3 · самостоятельная ценность'],
 invest:['И · инвестиционная привлекательность','1 · низкая','2 · средняя','3 · высокая'],
 goal:['Желаемое использование',...SC.map(r=>r[1])]
};
const $=id=>dlg.querySelector('#ps-'+id);
dlg.innerHTML=`<header><div><small>ЕКАТЕРИНБУРГ　 /　 ЛИЧНЫЙ ПРОЕКТ</small><h2>Оценить свою территорию</h2></div><button id="ps-close" aria-label="Закрыть">✕</button></header>
<div class="ps-grid"><section><div id="ps-map"></div>
<div id="ps-controls"><b>1　Границы</b><p id="ps-hint"></p>
<div class="ps-actions"><button id="ps-undo">Отменить точку</button><button id="ps-finish" class="accent">Замкнуть контур</button><button id="ps-reset">Новый контур</button></div>
<details><summary>Загрузить файл или найти по кадастровому номеру</summary>
<p>Один объект в GeoJSON или KML (WGS 84), либо ZIP с SHP и PRJ. До 5 МБ и 1 500 вершин. Импорт заменит текущий контур.</p>
<input id="ps-file" type="file" accept=".json,.geojson,.kml,.zip">
<div class="ps-actions"><input aria-label="Кадастровый номер" placeholder="66:41:…" id="ps-cad"><button id="ps-find">Найти в выборке</button></div>
<small>Доступны только участки из сохранённой выборки ЕГРН.</small></details></div>
<div id="ps-key"></div>
<p id="ps-privacy"></p><button id="ps-delete">Удалить мои данные</button>
</section>
<section><form id="ps-form" autocomplete="off"><b>2　Сведения об участке</b><p>Заполните известные параметры. Знак вопроса оставит критерий открытым.</p><div class="ps-fields">
<label>Название<input name="title" maxlength="90" placeholder="Моя территория"></label>
<label>Глубина или высота, м<input name="depth" type="number" min="0" max="3000" step="any"></label>
${Object.entries(fields).map(([id,[label,...opts]])=>`<label>${label}<select name="${id}"><option value="">${id==='goal'?'Подобрать по матрице':'?　Нет данных'}</option>${opts.map((v,i)=>`<option value="${i+1}">${v}</option>`).join('')}</select></label>`).join('')}
</div><p>При указанной глубине или высоте от 30 м применяется ИГ 3. Положение и транспорт рассчитаем по карте. Матрица рассчитана на нарушенные территории.</p>
<button class="accent" id="ps-go">Проверить территорию →</button></form>
<div id="ps-report" hidden></div>
<div id="ps-buttons" class="ps-actions" hidden><button id="ps-back">← Изменить</button><button id="ps-save">GeoJSON</button><button id="ps-print" class="accent">Печать / PDF</button></div>
</section></div><div id="ps-msg" role="status"></div>`;
$('report').before($('buttons'));
const form=$('form'),msg=t=>$('msg').textContent=t;
let m,draw,overlay,worker,clock,epoch=0,result,loaded,record,volatile=false;
try{record=JSON.parse(localStorage.getItem(key))}catch{}
const valid=()=>record&&record.expires>Date.now()&&record.expires<=Date.now()+day;
function status(){
 launch.textContent=valid()?'↗　Моя территория · продолжить':'＋　Оценить свою территорию';
 $('privacy').textContent=volatile?'Хранилище недоступно. Черновик только в открытой вкладке.':valid()?'Только в этом профиле браузера до '+new Date(record.expires).toLocaleString('ru-RU')+'. Контур не публикуется.':'Черновик доступен 24 часа в этом профиле браузера. На общем компьютере удалите его после работы.';
 clearTimeout(clock);
 if(valid())clock=setTimeout(expire,record.expires-Date.now()+10);
}
function persist(){
 if(!record)record={expires:Date.now()+day,rings:[[]],closed:false};
 record.values=Object.fromEntries(new FormData(form));
 try{localStorage.setItem(key,JSON.stringify(record));volatile=false}catch{volatile=true}
 status();
}
function cancel(){
 epoch++;worker?.terminate();worker=null;result=null;
 $('go').disabled=false;$('report').innerHTML='';$('key').innerHTML='';
 $('buttons').hidden=$('report').hidden=true;form.hidden=$('controls').hidden=false;
 overlay?.clearLayers();msg('');
}
function wipe(remove=true){
 cancel();record=null;form.reset();$('cad').value='';$('file').value='';
 if(remove)try{localStorage.removeItem(key)}catch{}
 status();if(m){render();m.setView(map.getCenter(),map.getZoom(),{animate:false})}
}
function expire(){if(record&&!valid())wipe()}
if(!valid())wipe();else{for(const [id,v] of Object.entries(record.values))if(form.elements.namedItem(id))form.elements.namedItem(id).value=v;status()}
window.addEventListener('pageshow',expire);document.addEventListener('visibilitychange',expire);
window.addEventListener('storage',e=>{if((e.key===key||!e.key)&&!e.newValue)wipe(false)});
$('delete').onclick=()=>{wipe();msg('Черновик удалён из редактора.')};
$('close').onclick=()=>dlg.close();
dlg.onclose=()=>{if($('go').disabled)cancel()};
form.oninput=()=>{cancel();persist()};
const xy=p=>[p.lng,p.lat],ll=p=>[p[1],p[0]];
const polygons=()=>[record.rings,...(record.more||[])];
function shape(){
 const coords=polygons().map(rs=>rs.map(r=>[...r,r[0]]));
 return coords.length===1?turf.polygon(coords[0]):turf.multiPolygon(coords);
}
function validateAll(parts){
 if(parts.flat(2).length>1500)throw Error('Больше 1 500 вершин.');
 const fs=parts.map(validate);
 if(fs.some((f,i)=>fs.slice(i+1).some(g=>turf.intersect(turf.featureCollection([f,g])))))throw Error('Части территории перекрываются.');
}
function validate(rings){
 if(!rings.length||rings.some(r=>r.length<3)||rings.flat().length>1500)throw Error('Нужен один полигон от 3 до 1 500 вершин.');
 if(rings.flat().some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||x<59||x>62||y<55||y>58))throw Error('Проверьте координаты. Нужен контур в Екатеринбурге, WGS 84.');
 const f=turf.polygon(rings.map(r=>[...r,r[0]]));
 if(!turf.booleanValid(f)||turf.kinks(f).features.length||turf.area(f)<1||rings.slice(1).some((r,i)=>!turf.booleanPointInPolygon(r[0],turf.polygon([f.geometry.coordinates[0]]))||rings.slice(1).some((s,j)=>j!==i&&turf.booleanPointInPolygon(r[0],turf.polygon([[...s,s[0]]])))))throw Error('Проверьте пересечения сторон, внутренние кольца и площадь контура.');
 return f;
}
function render(fit=false){
 draw.clearLayers();
 const rs=record?.rings||[[]],pts=rs[0],closed=record?.closed;
 $('undo').disabled=!pts.length||rs.length>1||!!record?.more?.length;$('finish').disabled=!!closed||pts.length<3;
 $('hint').textContent=closed?`${(turf.area(shape())/10000).toLocaleString('ru-RU',{maximumFractionDigits:4})} га · Для уточнения перетащите вершины.`:'Щёлкайте по карте вдоль границы, затем замкните контур. Точек — '+pts.length;
 if(!pts.length)return;
 const path=(closed?L.polygon(polygons().map(a=>a.map(r=>r.map(ll)))):L.polyline(pts.map(ll))).setStyle({color:'#006054',weight:3,fillOpacity:.09,interactive:false}).addTo(draw);
 if(fit)m.fitBounds(path.getBounds(),{padding:[32,32],maxZoom:18,animate:false});
 if(result)return;
 polygons().flat().forEach(r=>r.forEach((p,i)=>{
 const pin=L.marker(ll(p),{draggable:true,icon:L.divIcon({className:'ps-dot',iconSize:[12,12]})}).addTo(draw);
 pin.on('dragend',()=>{cancel();r[i]=xy(pin.getLatLng());try{if(closed)validateAll(polygons());persist()}catch(e){r[i]=p;msg(e.message)}render()});
 if(i===0&&!closed)pin.on('click',()=>$('finish').click());
 }));
}
function script(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)})}
launch.onclick=async()=>{
 expire();dlg.showModal();
 try{await (loaded??=script('vendor/turf.min.js'))}catch{loaded=null;msg('Не загрузился модуль карты. Откройте заново.');return}
 if(!m){
 m=L.map($('map'),{minZoom:9,maxZoom:19,doubleClickZoom:false}).setView(map.getCenter(),map.getZoom());
 new vectorBasemap.constructor({vectorBase:true,attribution:'© OpenStreetMap / NextGIS'}).addTo(m);
 L.geoJSON(D.go,{interactive:false,style:{color:'#ad6351',weight:2,dashArray:'4 5',fill:false}}).addTo(m);
 L.control.scale({imperial:false}).addTo(m);
 overlay=L.layerGroup().addTo(m);draw=L.layerGroup().addTo(m);
 m.on('click',({latlng})=>{if(record?.closed||result)return;cancel();persist();if(record.rings[0].length>=1500)return msg('Достигнут предел в 1 500 точек.');record.rings[0].push(xy(latlng));persist();render()});
 new ResizeObserver(()=>m.invalidateSize()).observe($('map'));
 }
 m.invalidateSize();if(!record?.rings[0].length)m.setView(map.getCenter(),map.getZoom());render(true);
};
$('reset').onclick=()=>{cancel();if(record){record.rings=[[]];record.more=[];record.closed=false;persist()}render()};
$('undo').onclick=()=>{cancel();if(record.closed)record.closed=false;else record.rings[0].pop();persist();render()};
$('finish').onclick=()=>{try{validate(record.rings);cancel();record.closed=true;persist();render()}catch(e){msg(e.message)}};
function use(obj){
 if(Array.isArray(obj)){if(obj.length!==1)throw Error();obj=obj[0]}
 if(obj.type==='FeatureCollection'){if(obj.features.length!==1)throw Error();obj=obj.features[0]}
 let g=obj.geometry||obj;
 if(g.type==='MultiPolygon'&&g.coordinates.length===1)g={type:'Polygon',coordinates:g.coordinates[0]};
 if(!['Polygon','MultiPolygon'].includes(g.type))throw Error();
 const parts=(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(rs=>rs.map(r=>{const a=r.map(p=>p.slice(0,2));if(a.length&&String(a[0])===String(a.at(-1)))a.pop();return a}));
 validateAll(parts);cancel();persist();Object.assign(record,{rings:parts[0],more:parts.slice(1),closed:true});persist();render(true);
}
$('find').onclick=async()=>{
 const token=epoch,num=$('cad').value.trim();
 try{const fc=await (await fetch('ov_egrn.geojson')).json();if(token!==epoch)return;
 const f=fc.features.find(x=>num&&x.properties.cad_num===num);
 if(!f)return msg('В выборке нет такого номера. Нарисуйте границу или загрузите файл.');
 use(f)}catch{msg('Не удалось импортировать контур. Проверьте геометрию и предел в 1 500 вершин.')}
};
$('file').onchange=async e=>{
 const f=e.target.files[0],token=epoch;e.target.value='';if(!f)return;
 if(f.size>5242880)return msg('Файл больше 5 МБ.');
 try{
 let obj;
 if(/\.zip$/i.test(f.name)){
 if(!window.shp)await script('vendor/shp.min.js');
 obj=await shp(await f.arrayBuffer());
 }else if(/\.kml$/i.test(f.name)){
 const doc=new DOMParser().parseFromString(await f.text(),'application/xml'),p=doc.getElementsByTagNameNS('*','Polygon');
 if(!p.length)throw Error();
 obj={type:'MultiPolygon',coordinates:Array.from(p,poly=>Array.from(poly.getElementsByTagNameNS('*','coordinates'),n=>n.textContent.trim().split(/\s+/).map(v=>v.split(',').map(Number))))};
 }else obj=JSON.parse(await f.text());
 if(token===epoch)use(obj);
 }catch{if(token===epoch)msg('Проверьте файл. Нужен один корректный объект в Екатеринбурге без самопересечений.')}
};
function relief(f){
 const [a,b,c,d]=turf.bbox(f),z=[],nx=Math.min(40,Math.ceil((c-a)*61000/60)),ny=Math.min(40,Math.ceil((d-b)*111320/60));
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
 const p=[a+(c-a)*(i+.5)/nx,b+(d-b)*(j+.5)/ny];
 if(turf.booleanPointInPolygon(p,f)){const v=EKBEditor.sample(...p);if(Number.isFinite(v))z.push(v)}
 }
 return z.length>1?`${Math.round(Math.min(...z))}–${Math.round(Math.max(...z))} м · перепад ≈ ${Math.round(Math.max(...z)-Math.min(...z))} м`:'Недостаточно отсчётов';
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const colors={z:['#cc5b18','ЗОУИТ'],buffer:['#97589a','Буфер 500 м'],oopt:['#468540','ООПТ'],l078:['#2170af','Вода и болота']};
function printDiagram(f,overlays){
 const [w,s,e,n]=turf.bbox(f),x=111320*Math.cos((n+s)*Math.PI/360),scale=Math.min(450/((e-w)*x),284/((n-s)*111320));
 const path=(a,color,opacity)=>{let d='';turf.flattenEach(a,g=>{for(const ring of g.geometry.coordinates)d+='M'+ring.map(([lon,lat])=>[(250+(lon-(e+w)/2)*x*scale).toFixed(2),(165+((n+s)/2-lat)*111320*scale).toFixed(2)].join(' ')).join('L')+'Z'});
 return '<path d="'+d+'" fill-rule="evenodd" fill="'+color+'" fill-opacity="'+opacity+'" stroke="'+color+'" stroke-width="'+(opacity?1:3)+'"/>'};
 return '<svg class="ps-paper" viewBox="0 0 500 360"><rect width="500" height="360" fill="#f1f4ef"/>'+overlays.map(([k,g])=>path(g,colors[k][0],.32)).join('')+path(f,'#006054',0)+'<text x="460" y="22">С ↑</text><path d="M385 339v6h100v-6" fill="none" stroke="#193334" stroke-width="2"/><text x="12" y="349" font-size="13">'+((n+s)/2).toFixed(5)+'° с. ш.　'+((w+e)/2).toFixed(5)+'° в. д.　·　линейка ≈ '+(100/scale).toFixed(1)+' м</text></svg>';
}
function report(r){
 const {area,dist:d,pct:p,names:n}=r,v=record.values;
 const pos=[150,500,1000,3000].filter(t=>d.l079<=t).length+1;
 const tr=d.stops<=1000?3:d.stops<=2500||d.l064<=1000?2:1;
 const vals=[pos,v.depth>=30?3:+v.ig,tr,+v.land,+v.invest],axes=['Положение','ИГ','Т','Л','И'];
 const positions=[[5,4],[5,4],[5,4,3],[3],[2],[2],[1],[1]];
 const ranked=MX.map((row,i)=>{
 const allowed=[positions[i],...row.slice(1,5).map(a=>a.split('/').map(Number))];
 const delta=allowed.map((arr,j)=>vals[j]?Math.min(...arr.map(a=>Math.abs(a-vals[j]))):0);
 return {code:row[6]+row[5],score:delta.reduce((a,b)=>a+b),diff:axes.filter((_,j)=>delta[j]),i:i+1};
 }).sort((a,b)=>a.score-b.score).filter((x,i,a)=>i===a.findIndex(y=>y.code===x.code));
 const best=ranked[0],missing=axes.filter((_,i)=>!vals[i]),label=x=>x.code+' · '+SC.find(s=>s[0]===x.code)[1].split(' – ').at(-1);
 const goal=v.goal&&ranked.find(x=>x.code===SC[v.goal-1][0]);
 const flags=[],todo=[];
 if(r.registry.some(o=>o.red.length))flags.push('Есть пересечение с объектом, у которого в реестре отмечены стоп-факторы. Уточнить их действие в пределах участка.');
 if(v.kind==='3'&&v.rec!=='1')flags.push('Для свалки проверить устранение загрязнения и завершение рекультивации.');
 if(tr===1)flags.push('Транспортная доступность низкая. Проверить возможность подъезда и обслуживания.');
 if(v.depth>=30&&v.ig&&v.ig!=='3')todo.push('Из-за указанного перепада оценка ИГ повышена до 3.');
 if(d.dump<=500)todo.push('Перед выбором жилья, спорта или рекреации обследовать загрязнение возле свалки.');
 if(v.active==='1')flags.push('Эксплуатация продолжается. Уточнить сроки завершения работ.');
 if(v.license==='1')flags.push('Заявлена лицензия. Проверить границы и условия пользования недрами.');
 if(v.polluted==='1')flags.push('Заявлено загрязнение. Определить его границы и меры очистки.');
 if(v.stable==='2')flags.push('Устойчивость не подтверждена. Нужны инженерные изыскания.');
 if(v.rec==='2')flags.push('Рекультивация идёт. Сверить этапы с проектом.');
 if(v.water==='1'||p.l078||d.hydro===0)todo.push('Проверить водный режим и прибрежные ограничения.');
 if(p.oopt||p.z)todo.push('Сверить режимы найденных зон в пределах пересечения.');
 if(p.buffer||d.dump<=500)todo.push('Уточнить санитарные ограничения. Буфер 500 м расчётный.');
 if(d.pipes<=100||d.power_lines<=100)todo.push('Запросить трассы сетей и ширину охранных зон.');
 if(vals[1]===3||['1','2'].includes(v.kind))todo.push('Проверить устойчивость бортов, откосов и основания.');
 if(v.kind==='3')todo.push('Проверить состав отходов, фильтрат и газовыделение.');
 if(v.rec==='3')todo.push('Определить объём рекультивации.');
 const unknown=Object.keys(fields).filter(k=>k!=='goal'&&!v[k]&&!(k==='ig'&&v.depth>=30));
 const percent=k=>p[k]?(p[k]<.1?'<0,1 %':p[k].toFixed(1).replace('.',',')+' %'):r.failed.map(String).includes(String(k))?'нет расчёта':'не выявлено';
 const distance=k=>d[k]===0?'пересечение':d[k]!=null?'≈ '+Math.round(d[k])+' м':'не найдено в 4 км';
 const list=a=>a.length?'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'';
 const headline=flags.length?'Есть стоп-факторы':missing.length||r.failed.length?'Нужны исходные данные':best.score?'Нет точного совпадения':'Предварительное совпадение';
 const text=x=>label(x)+' · строка '+x.i+(x.diff.length?' · отличаются критерии — '+x.diff.join(', '):'');
 const top=ranked.filter(x=>x.score===best.score),alt=ranked.find(x=>x.score>best.score);
 const site=shape();
 result={type:'Feature',geometry:site.geometry,properties:{...v,answers:Object.fromEntries(Object.entries(fields).map(([k,a])=>[a[0],a[v[k]]||'нет данных'])),registry:r.registry,area_m2:area,district:r.district,distances_m:d,coverage_percent:p,intersections:n,failed:r.failed,criteria:vals,assessment:headline,candidates:top,flags,recommendations:todo,relief:relief(site),coverage:'НСПД — частичная выборка. Проверить ограничения и ПЗЗ.'}};
 $('report').innerHTML=`<small>ПАСПОРТ ТЕРРИТОРИИ　 /　 ${new Date().toLocaleDateString('ru-RU')}</small>
 <h2>${esc(v.title||'Моя территория')}</h2>
 <p>${(area/10000).toLocaleString('ru-RU',{maximumFractionDigits:4})} га　·　${esc(r.district||'Екатеринбург')}　·　${fields.kind[v.kind]||'Тип не указан'}</p>
 <article><b>${headline}</b>
 ${missing.length?'<p>Для подбора уточните '+missing.join(', ')+'. Ниже показаны варианты по известным критериям.</p>':''}
 ${top.map(x=>'<h3>'+text(x)+'</h3>').join('')}
 ${alt?'<p>Альтернатива — '+text(alt)+'</p>':''}
 ${goal?'<p>Ваш выбор — '+text(goal)+(goal.diff.length?'':missing.length?' · данных недостаточно':' · совпадает по критериям')+'</p>':''}
 <small>${axes.map((k,i)=>k+' '+(vals[i]||'?')).join('　')} · Сходство с матрицей не подтверждает допустимость проекта.</small></article>
 <h3>Что проверить до освоения</h3>${list([...flags,...todo,'Сверить ЕГРН, ПЗЗ и генплан по всей площади.'])}
 ${unknown.length?'<p>Нет сведений — '+unknown.map(k=>fields[k][0].split(' · ')[0]).join(', ')+'.</p>':''}
 ${r.registry.length?'<details><summary>Объекты реестра в контуре · '+r.registry.length+'</summary><p>Предупреждения относятся к исходным объектам. Их нельзя переносить на всю новую территорию без проверки.</p>'+list(r.registry.map(o=>o.name+(o.share==null?'':' · '+(o.share<.1?'<0,1':o.share.toFixed(1))+' % участка')+(o.red.length?' — '+o.red.join(' · '):'')))+'</details>':''}
 <h3>Пересечения · доля участка</h3>
 <div class="ps-stats">${Object.entries({5:'Территориальные зоны',z:'ЗОУИТ суммарно',oopt:'ООПТ',buffer:'Буфер 500 м',l078:'Вода и болота',l082:'Растительность'}).map(([k,t])=>`<span>${t} <strong>${percent(k)}</strong></span>`).join('')}</div>
 <p class="ps-warn">Векторы НСПД собраны вокруг 119 объектов. За пределами выборки зоны могут отсутствовать в расчёте. Отсутствие пересечений не исключает ограничений. ${r.failed.length?'Часть геометрий не обработана, итог неполный.':''}</p>
 ${[5,0,1,2,3,4,'oopt'].map(k=>n[k]?`<details><summary>${['Иные ЗОУИТ','Природные территории','Наследие','Энергетика, связь и транспорт','Охраняемые объекты и безопасность','Территориальные зоны'][k]||'ООПТ'} · ${percent(k)} · ${n[k].length} наим.</summary>${list(n[k])}</details>`:'').join('')}
 <h3>Окружение · по прямой от участка</h3>
 <div class="ps-stats">${Object.entries({l079:'Жилые территории',stops:'Остановка',l064:'Магистраль',hydro:'Водоток',pipes:'Трубопровод',power_lines:'ЛЭП',dump:'Свалка / ТБО'}).map(([k,t])=>`<span>${t} <strong>${distance(k)}</strong></span>`).join('')}</div>
 <p>Поверхность · ${result.properties.relief}. Сетка около 60 м учитывает также здания и растительность.</p>
 <details><summary>Анкета и метод расчёта</summary><p>${Object.entries(fields).filter(([k])=>v[k]).map(([k,a])=>a[0]+' — '+a[v[k]]).join(' · ')}. ${v.depth?'Перепад по анкете '+esc(v.depth)+' м.':''}</p>
 <p>Положение от 5 до 1 по расстоянию до жилья с порогами 150, 500, 1 000 и 3 000 м. Т 3 — остановка до 1 км, Т 2 — до 2,5 км или магистраль до 1 км, иначе Т 1. Это приближение без расчёта маршрута. При перепаде от 30 м ИГ 3. Остальные оценки из анкеты. Ближайшие строки выбраны по минимальной сумме отклонений от допустимых уровней с равным весом. Пропуски не оцениваются. Стоп-факторы проверяются отдельно.</p></details>
 <small>Предварительная оценка · НСПД, OpenStreetMap / NextGIS, Copernicus DEM, материалы проекта. Данные слоёв могут быть неполными.</small>`;
 $('report').hidden=$('buttons').hidden=false;form.hidden=$('controls').hidden=true;
 $('key').innerHTML=printDiagram(site,r.overlays)+'<b>Границы участка и пересечения</b><p>Тёмно-зелёная линия — ваш участок</p>';
 for(const [k,f] of r.overlays){
 const [color,name]=colors[k];
 L.geoJSON(f,{interactive:false,style:{color,weight:1.5,fillOpacity:.32}}).addTo(overlay);
 $('key').innerHTML+=`<span><i style="background:${color}"></i>${name}　</span>`;
 }
 render(true);dlg.scrollTop=0;$('report').parentElement.scrollTop=0;
}
form.onsubmit=async e=>{
 e.preventDefault();expire();
 if(!record?.closed)return msg('Сначала замкните контур на карте.');
 try{validateAll(polygons())}catch(e){return msg(e.message)}
 cancel();persist();const token=epoch;
 $('go').disabled=true;msg('Проверяем пересечения и окружение. При первом расчёте загружается около 13 МБ…');
 const fail=t=>{if(token===epoch){cancel();msg(t)}};
 try{
 worker=new Worker('site-worker.js');
 worker.onerror=()=>fail('Не удалось запустить расчёт. Обновите страницу.');
 worker.onmessage=async({data})=>{
 if(data.error)return fail(data.error);
 await EKBEditor.ready;expire();if(token!==epoch)return;
 worker.terminate();worker=null;$('go').disabled=false;msg('');
 try{report(data)}catch(e){console.error(e);fail('Не удалось собрать паспорт.')}
 };
 worker.postMessage({site:shape(),city:D.go.features[0],regions:D.rn,trash:D.sv,mines:D.nt,buffers:D.szz});
 }catch{fail('Расчёт недоступен. Откройте редактор через сайт.')}
};
$('back').onclick=()=>{cancel();render()};
$('save').onclick=()=>{expire();if(!result)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/geo+json'}));a.download='territory.geojson';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
$('print').onclick=()=>{expire();if(result)window.print()};
window.addEventListener('beforeprint',()=>{if(!dlg.open||!result)return;dlg.querySelectorAll('details:not([open])').forEach(d=>{d.dataset.temp='1';d.open=true});});
window.addEventListener('afterprint',()=>{dlg.querySelectorAll('[data-temp]').forEach(d=>{d.open=false;delete d.dataset.temp});if(dlg.open&&result)requestAnimationFrame(()=>{m.invalidateSize();render(true)})});
})();
