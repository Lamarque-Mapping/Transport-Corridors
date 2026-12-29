'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
const uniq=a=>[...new Set(a)], norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const svg=(p,w=1.75)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+p+'"/></svg>';
const keys=['Railway','Highway','Seaport','Border post','Dry port','Bridge','Logistics'];
// One set of signs for the map, key, hover cards and investment details.
const signs={
 'Highway':'<path d="M7 22C7 13 17 11 17 2" stroke-width="10.8" stroke-linecap="butt"/><path d="M7 22C7 13 17 11 17 2" stroke="var(--stripe,white)" stroke-width="2.1" stroke-dasharray="4.3 2.45" stroke-linecap="butt"/>',
 'Railway':'<path stroke-width="2.8" d="M9 2 5 22M15 2l4 20"/><path stroke-width="2.4" d="M6.7 4h10.6M5.5 8h13M4 13h16M2 19h20"/>',
 'Seaport':'<circle cx="12" cy="5" r="2.9"/><path d="M12 8v13M7.5 10.5h9M2.4 14.5Q5 21 12 21.5q7-.5 9.6-7M2.4 17.9v-3.4h3.4M18.2 14.5h3.4v3.4"/>',
 'Border post':'<path d="M2 21.3h8M4 20v-8h4v8M18.8 15v6M7.8 12H22"/><path stroke-width="3.7" d="m6 11 14-8"/><path stroke="var(--stripe,white)" stroke-width="1.45" stroke-linecap="butt" d="m9.2 7.1 1.9 3.4m2.8-6.1 1.9 3.4"/>',
 'Dry port':'<rect x="2" y="5" width="20" height="14" rx="1.6"/><path stroke-width="2.15" d="M7 9v6m5-6v6m5-6v6M3.3 20v.7M20.7 20v.7"/>',
 'Bridge':'<path d="M1.5 16h21M6 4v16.5M18 4v16.5M1.5 11Q4.5 9 6 5q6 12 12 0 1.5 4 4.5 6"/><path stroke-width="1.8" d="M12 11v5"/>',
 'Logistics':'<path d="M2 20.5V9l10-6 10 6v11.5h-5V12H7v8.5H2Z"/><path stroke-width="2" d="M8 16h8m-8 4h8"/>'
};
const pictogram=k=>'<svg class="pictogram" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" focusable="false" aria-hidden="true">'+signs[k]+'</svg>';

const motion=()=>!journeyState.quiet&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
let boot=true, lastSelection='', lastSeen=new Map(), firstOpen=true, panelKey='', hoverId='', activeMarkers=new Map(), activeLines=new Map();
const midpointCache=new WeakMap();
let spot=[], piles=new Map();
const pointName=p=>p.note.includes(' · ')?p.note.split(' · ').at(-1):'';
const spotMembers=()=>spot.map(project).filter(p=>p&&shown.includes(p));
const spreadLimit=12;
let spokeLayer,spreadId='',focusOrigin='';
const centrePoint=p=>map.latLngToContainerPoint(ll(centreOf(p)));
function groupName(list){
 const names=new Map();
 for(const p of list){const name=pointName(p);if(name)names.set(name,(names.get(name)||0)+1)}
 const places=[...names].sort((a,b)=>b[1]-a[1]).map(a=>a[0]);
 if(places.length>2)return places[0]+' and nearby locations';
 if(places.length)return places.join(' / ');
 return uniq(list.flatMap(p=>p.country.split(' · '))).join(' / ')
}
function locationCount(list){
 const n=new Set(list.map(p=>centreOf(p).join(','))).size;
 return n===1?'1 reference point':n+' reference points'
}
function groupPaint(rows){
 // Fractions are shares of records by asset/stage, or of mentions by role.
 if(rows.length===1)return colour(rows[0][0]);
 let ordered=rows.slice();
 if(s.view==='type'||s.view==='stage'){
  const order=s.view==='type'?types:stages;
  ordered.sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]))
 }
 const total=ordered.reduce((v,r)=>v+r[1],0);
 let start=0;
 const stop=ordered.map(([key,n])=>{
  const from=start;start+=360*n/total;
  const gap=Math.min((start-from)*.10,1.7);
  return colour(key)+' '+from+'deg '+(start-gap)+'deg, white '+(start-gap)+'deg '+start+'deg'
 });
 return 'conic-gradient('+stop.join(',')+')'
}
function groupPins(records,radius){
 // Bucket identical positions before proximity grouping. Dense locations stay
 // anchored to a real reference point even if the data file is reordered.
 const sites=new Map(), buckets=[], chosen=new Set(spot);
 for(const p of records){
  const pt=centrePoint(p), key=pt.x+'/'+pt.y;
  if(!sites.has(key))sites.set(key,{pt,list:[]});
  sites.get(key).list.push(p)
 }
 const pts=[...sites.values()];
 for(const site of pts){
  site.list.sort((a,b)=>Number(b.id===selected)-Number(a.id===selected)||a.id.localeCompare(b.id));
  site.order=site.list[0].id===selected?2:site.list.some(p=>chosen.has(p.id))?1:0;
 }
 pts.sort((a,b)=>b.order-a.order||b.list.length-a.list.length||a.list[0].id.localeCompare(b.list[0].id));
 // Reconsider membership after all seeds are known, avoiding chains of
 // neighbouring groups stretching from one city to the next.
 const nearest=pt=>{
  let best,limit=radius*radius;
  for(const b of buckets){
   const d=(b.pt.x-pt.x)**2+(b.pt.y-pt.y)**2;
   if(d<limit){best=b;limit=d}
  }
  return best
 };
 for(const {pt} of pts)if(!nearest(pt))buckets.push({pt,list:[]});
 for(const {pt,list} of pts)nearest(pt).list.push(...list);
 for(const b of buckets){
  b.p=b.list[0];b.colours=rank(b.list,s.view);
  b.active=b.list.some(p=>chosen.has(p.id))
 }
 return buckets
}
// Keep the radial symbols in screen space. Lines originate at the real
// reference coordinates, which remain unchanged in records and downloads.
function expandPoints(members){
 if(members.length<2||members.length>spreadLimit||selected)return null;
 const origins=members.map(centrePoint),n=origins.length;
 const centre=origins.reduce((sum,pt)=>sum.add(pt),L.point(0,0)).divideBy(n).round();
 const reach=Math.max(...origins.map(pt=>pt.distanceTo(centre)));
 if(reach>68)return null;
 const step=2*Math.PI/n;
 const r=Math.ceil(Math.max(mobile()?47:43,(mobile()?46:41)/(2*Math.sin(Math.PI/n)),reach+24));
 const order=members.map((p,i)=>({p,from:origins[i],a:Math.atan2(origins[i].y-centre.y,origins[i].x-centre.x)}))
  .sort((a,b)=>a.a-b.a||keys.indexOf(a.p.type)-keys.indexOf(b.p.type)||a.p.id.localeCompare(b.p.id));
 // Rotate the fan to keep leader lines short, with no arbitrary jitter.
 let rot=n===2?0:-Math.PI/2,best=Infinity;
 for(let j=0;j<2*n;j++){
  const theta=(n===2?0:-Math.PI/2)+j*step/2;
  const cost=order.reduce((v,q,i)=>v-Math.cos(theta+i*step-q.a)*q.from.distanceTo(centre),0);
  if(cost<best-1e-6){rot=theta;best=cost}
 }
 const points=order.map(({p,from},i)=>{
  const t=rot+i*step,pt=centre.add(L.point(Math.cos(t)*r,Math.sin(t)*r)).round();
  return {p,pt,from,list:[p],active:true,index:i}
 });
 return {centre,r,points}
}
function mapFrame(){
 const m=map.getSize(),phone=mobile();
 return {left:6,top:phone?74:77,right:m.x-(phone?6:$('panel').offsetWidth+26),
   bottom:m.y-($('time').offsetHeight+Math.max($('pocket').offsetHeight,$('groupStrip').offsetHeight)+39)}
}
function keepFanInView(fan){
 if(!fan)return;
 const {centre:pt,r}=fan,rect=mapFrame(),pad=r+32;
 function delta(value,lo,hi){
  const margin=Math.min(pad,(hi-lo)/2);
  return value-Math.max(lo+margin,Math.min(value,hi-margin))
 }
 const shift=L.point(delta(pt.x,rect.left,rect.right),delta(pt.y,rect.top,rect.bottom)).round();
 if(shift.x||shift.y)map.panBy(shift,{animate:motion(),duration:.28})
}
function zoomMembers(){
 const a=spotMembers();if(!a.length)return;
 closeSheet();
 fit(a.map(centreOf),Math.max(map.getZoom(),9));
}
function selectGroup(g){
 stop();spot=g.list.map(a=>a.id);selected='';focusOrigin=g.p.id;panel();
 closeSheet();draw();
 const fan=expandPoints(g.list);
 if(fan)keepFanInView(fan);
 else zoomMembers()
}
function groupStrip(){
 const strip=$('groupStrip');
 strip.hidden=!spot.length||!!selected;
 if(!strip.hidden)$('stripList').textContent='View '+spot.length+' investments';
 $('stage').classList.toggle('has-group',!strip.hidden)
}


function spotList(){
 let a=spot.map(project).filter(p=>shown.includes(p));
 if(!a.length){spot=[];return panel()}
 const t=groupName(a);
 $('panel').innerHTML='<div class="panel-heading"><button data-act="controls" class="link" style="margin-left:0">Map controls</button><button class="icon-button" aria-label="Close list" data-act="back">×</button></div><div class="scroll"><h2 class="sideTitle">'+esc(t)+'</h2><p class="hint">'+a.length+' investments · '+locationCount(a)+'</p>'+keys.map(k=>{
 let rows=a.filter(p=>p.type===k);
 return rows.length?'<div class="section"><h3>'+symbol(k)+esc(k)+' · '+rows.length+'</h3>'+rows.map(p=>'<button class="projectRow" data-id="'+p.id+'">'+esc(p.name)+'<small>'+stageSummary(p)+'</small></button>').join('')+'</div>':''
 }).join('')+'</div><div class="foot"><button class="primary" data-act="near">Fit group</button><button class="desktop-close" data-act="back">Close</button><button class="mobile" data-act="minimise">Show on map</button></div>';
 panelKey='near';if(motion())$('panel').querySelector('.scroll').animate([{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'none'}],{duration:190,easing:'ease-out'})
}
function pileTip(b){
 const total=b.list.length,byRole=s.view==='fund'||s.view==='build';
 const limit=s.view==='type'?7:5;
 const summary=b.colours.slice(0,limit).map(([k,n])=>'<div class="tipstage">'+(s.view==='type'?symbol(k):tag(k))+'<span>'+esc(label(k))+'</span><b>'+n+'</b></div>').join('');
 return '<b>'+esc(groupName(b.list))+'</b><div class="tipcountry">'+total+' investments'+(byRole?' · roles can overlap':'')+'</div>'+summary+(b.colours.length>limit?'<div class="tipcountry">+ '+(b.colours.length-limit)+' more</div>':'')+'<div class="tipfoot">'+(total<=spreadLimit?'Select to separate projects':'Select to zoom in and explore')+'</div>'
}
function groupFocus(id){
 emphasis(id);
 for(const row of $('panel').querySelectorAll('.projectRow[data-id]'))row.classList.toggle('linked-row',!!id&&row.dataset.id===id)
}
function attachMarker(p,point){
 const holder=L.marker(point,{keyboard:true,autoPanOnFocus:false,bubblingMouseEvents:false,icon:L.divIcon({className:'site-point',iconSize:[32,32],html:'<span class="inner"><span class="plate">'+pictogram(p.type)+'</span><span class="pin-n" aria-hidden="true"></span></span>'})}).addTo(map);
 const el=holder.getElement();el.holder=holder;
 el.addEventListener('keydown',e=>{
  if(e.key!=='Enter'&&e.key!==' ')return;
  e.preventDefault();e.stopPropagation();if(e.repeat)return;
  holder.closeTooltip();holder.fire('click');
  if(mobile()&&!$('groupStrip').hidden&&!$('stage').classList.contains('open'))$('stripList').focus({preventScroll:true});
  else $('panel').querySelector('button')?.focus({preventScroll:true})
 });
 el.addEventListener('focus',()=>{if(el.matches(':focus-visible')){groupFocus(p.id);holder.openTooltip()}});
 el.addEventListener('blur',()=>{groupFocus('');holder.closeTooltip()});
 holder.bindTooltip(' ',{direction:'auto',offset:[17,0],className:'project-tip',opacity:1})
 .on('mouseover',()=>{if(!el.classList.contains('cluster'))groupFocus(p.id)})
 .on('mouseout',()=>groupFocus(''))
 .on('click',ev=>{
  if(ev.originalEvent)L.DomEvent.stopPropagation(ev.originalEvent);
  const g=piles.get(p.id);
  if(!g)return;
  holder.closeTooltip();groupFocus('');
  if(g.list.length>1&&selected!==p.id)selectGroup(g);
  else openProject(p.id)
 });
 return holder
}
function drawPins(visible,taken,size,near,wide,last,changedSelection,previous){
 groupStrip();
 spokeLayer.clearLayers();
 const small=mobile(),fan=expandPoints(spotMembers()),focus=new Set(spot);
 const nextFan=fan?spot.join('/'):'',opening=!!fan&&nextFan!==spreadId;
 spreadId=nextFan;
 const radius=small?(near?36:35):(near?37:wide?39:42);
 const grouped=spot.length&&!selected;
 const groups=groupPins(grouped?shown.filter(p=>focus.has(p.id)):shown,radius);
 if(grouped){
  if(fan)groups.length=0;
  // Do not change a selected group's totals by drawing a nearby investment
  // inside it as the zoom level changes. Leave space around the active pins.
  const background=groupPins(shown.filter(p=>!focus.has(p.id)),radius);
  const front=groups.slice();
  for(const node of background)if(!front.some(f=>node.pt.distanceTo(f.pt)<radius))groups.push(node)
 }
 if(fan){
  const origins=new Set();
  for(const node of fan.points){
   const start=ll(centreOf(node.p)),end=map.containerPointToLatLng(node.pt);
   const style={renderer:inkLayer,interactive:false,lineCap:'round'};
   L.polyline([start,end],{...style,color:'white',opacity:.9,weight:3.6}).addTo(spokeLayer);
   const line=L.polyline([start,end],{...style,color:'#53796e',weight:1.35,opacity:.93}).addTo(spokeLayer);
   if(motion()&&opening){
    const len=node.pt.distanceTo(node.from);
    line.getElement().animate([{strokeDasharray:len+' '+len,strokeDashoffset:len},{strokeDasharray:len+' '+len,strokeDashoffset:0}],{duration:245,easing:'ease-out'})
   }
   origins.add(start.join(','));
   groups.push(node)
  }
  for(const origin of origins)L.circleMarker(origin.split(',').map(Number),{renderer:inkLayer,interactive:false,color:'#fff',weight:1.6,radius:4.2,fillColor:'#205349',fillOpacity:1}).addTo(spokeLayer);
  taken.push({pt:fan.centre,diam:2*fan.r+31,fan:true})
 }
 piles=new Map(groups.map(b=>[b.p.id,b]));
 for(const b of groups){
  const {p,pt,list}=b;
  if(!visible(pt))continue;
  const picked=selected===p.id,more=list.length>1&&!picked,spoke=!!b.from;
  const tucked=fan&&!spoke&&pt.distanceTo(fan.centre)<fan.r+32;
  const multi=!more&&vals(p).length>1;
  const old=previous.get(p.id),point=map.containerPointToLatLng(pt);
  const holder=old?.holder||attachMarker(p,point);
  if(old){previous.delete(p.id);holder.setLatLng(point)}
  const el=holder.getElement(),inner=el.firstChild;
  const count=inner.querySelector('.pin-n'),changedCount=old&&more&&count.textContent!==String(list.length);
  const diam=more?Math.min(small?29:34,(small?20:22)+Math.ceil(1.7*Math.log2(list.length))):spoke?(small?33:31):size+(multi?2:0);
  holder.setTooltipContent(more?pileTip(b):tip(p));
  holder.setZIndexOffset(spoke?3500:picked?3000:b.active?1900:1000);
  el.setAttribute('aria-label',more?list.length+' investments · '+groupName(list):p.name);
  el.setAttribute('tabindex',pt.x<0||pt.y<0||pt.x>map.getSize().x||pt.y>map.getSize().y||tucked?'-1':'0');
  el.classList.toggle('cluster',more);el.classList.toggle('spread-mark',spoke);
  el.classList.toggle('by-type',s.view==='type');el.classList.toggle('multi',multi);
  el.classList.toggle('chosen',picked);
  const recent=railwayView()&&list.some(thisYear);
  el.classList.toggle('railnow',recent&&!picked);
  if(old&&recent&&motion()&&last.get(p.id)!==s.year&&!tucked&&!selected&&!spot.length){
   inner.animate([{boxShadow:'0 0 0 0 rgba(12,89,80,.54)'},{boxShadow:'0 0 0 12px rgba(12,89,80,0)'}],{duration:1100,easing:'ease-out'})
  }
  el.classList.toggle('muted-mark',selected?!picked:!!spot.length&&!b.active);
  el.classList.toggle('behind-fan',!!tucked);
  el.classList.remove('quiet-mark','highlight');
  const paint=more?groupPaint(b.colours):dots(p);
  el.style.setProperty('--paint',paint);el.style.setProperty('--inkpoint',more?'#235c52':colour(vals(p)[0]));el.style.setProperty('--sz',diam+'px');
  activeMarkers.set(p.id,el);
  count.textContent=more?list.length:'';
  if(!tucked)taken.push({pt,diam,more,p,list,from:b.from});
  if(!motion())continue;
  if(spoke&&opening){
   inner.getAnimations().forEach(x=>x.cancel());
   const offset=b.from.subtract(pt);
   inner.animate([{transform:'translate('+offset.x+'px,'+offset.y+'px) scale(.5)',opacity:0},{transform:'translate(0,0) scale(1)',opacity:1}],{duration:270,delay:b.index*9,fill:'backwards',easing:'cubic-bezier(.18,.85,.25,1.08)'});
  }else if(!old||picked&&changedSelection||(!more&&!railwayView()&&last.get(p.id)!==stage(p))){
   const delay=firstOpen?Math.max(0,Math.min(140,pt.y/6)):0;
   inner.getAnimations().forEach(x=>x.cancel());
   inner.animate([{transform:'scale(.82)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:205,delay,fill:'backwards',easing:'ease-out'})
  }else if(changedCount){
   count.animate([{transform:'scale(.90)'},{transform:'scale(1)'}],{duration:195,easing:'ease-out'})
  }
 }
}


function centreOf(p){
 if(p.xy.length===1)return p.xy[0];
 if(midpointCache.has(p))return midpointCache.get(p);
 const cuts=new Set();let total=0;for(const n of p.cuts||[])cuts.add(total+=n);
 const pts=p.xy.map(ll).map(x=>L.latLng(x)),length=pts.slice(1).map((pt,i)=>cuts.has(i+1)?0:pt.distanceTo(pts[i]));
 let dist=length.reduce((n,x)=>n+x,0)/2,pt=p.xy[0];
 for(let i=0;i<length.length;i++){
  if(dist<=length[i]){const r=dist/(length[i]||1);pt=p.xy[i].map((x,j)=>x+(p.xy[i+1][j]-x)*r);break}
  dist-=length[i];
 }
 midpointCache.set(p,pt);return pt;
}
function emphasis(id){
 hoverId=id;
 for(const [key,el] of activeMarkers)el.classList.toggle('highlight',!!id&&(key===id||piles.get(key)?.list.some(p=>p.id===id)));
 for(const [key,els] of activeLines)for(const el of els)el.classList.toggle('highlight',key===id);
}
function emphasisGroup(k){
 for(const [id,el] of activeMarkers)el.classList.toggle('quiet-mark',!!k&&!(piles.get(id)?.list||[project(id)]).some(p=>vals(p).includes(k)));
 for(const [id,els] of activeLines)for(const el of els)el.classList.toggle('quiet-route',!!k&&!vals(project(id)).includes(k));
}
function interact(layer,p,opts){
 layer.bindTooltip(tip(p),{...opts,className:'project-tip',opacity:1});
 layer.on('mouseover focus',()=>emphasis(p.id)).on('mouseout blur',()=>emphasis('')).on('click',ev=>{
  if(ev.originalEvent)L.DomEvent.stopPropagation(ev.originalEvent);
  openProject(p.id)
 });
}
function focusRoute(c){
 const o={color:'#277d70',opacity:.68,weight:4,interactive:false};
 let temp;
 return {mouseover(){if(selected||s.route)return;temp=L.polyline((railwayView()?(roadView()?c.roads:c.rail):[...c.roads,...c.rail]).map(l=>l.map(ll)),o).addTo(under)},
  mouseout(){if(temp){under.removeLayer(temp);temp=null}},
  click(e){if(e.originalEvent)L.DomEvent.stopPropagation(e.originalEvent);selectLine(c.i)}};
}
let inkLayer;
const colours={Railway:'#1967b3',Highway:'#425365',Seaport:'#007a69','Border post':'#8142a0','Dry port':'#b63756',Bridge:'#b75423',Logistics:'#617821',Completed:'#207d68',Construction:'#bf740b',Financed:'#8054a5',Unconfirmed:'#818b88',Multilateral:'#477987',EU:'#4c64a6',China:'#bd5146',Europe:'#4663a5',Africa:'#258363',Japan:'#96568a',Americas:'#b26a12',Gulf:'#967345','Other Asia':'#587c28'};
const types=keys, stages=['Financed','Construction','Completed'], stageName={Financed:'Formally financed',Construction:'Construction reached',Completed:'Completed'}, views={type:'Infrastructure type',rail:'Railway change',road:'Road & bridge change',fund:'Financiers',build:'Contractors',stage:'Investment stage'}, grouping=['Institution or company','Individual country','Geopolitical grouping'];
const pal=['#2f7493','#a95473','#577f2d','#996229','#7556a2','#287969','#b6483e','#3260a1','#9d7421','#9c4e9a','#3e8390','#76821c','#a15139','#646eba','#91395f','#608958','#456875','#267c4b','#b86624','#615683','#ab4f5c','#379895','#82601e','#496237','#4d4a90','#7d3f33'];
const defaults={region:'Africa',route:0,section:'',view:'type',group:1,party:'',type:'',stage:'',work:'',railTag:'',base:true,archive:false,track:'',labels:true,year:2026,one:false,within:''};
let s={...defaults},geo,all,world,map,under,marks,labels,shown=[],selected='',page='Map',timer=0,frame=0,fnames=[],datasetQ='',notifyTimer;
const mobile=()=>window.innerWidth<=760,rte=n=>geo.corridors[n-1],project=id=>all.find(p=>p.id===id);
const corridors=()=>geo.corridors.filter(c=>(!s.route||s.route===c.i)&&(s.region==='Africa'||s.region===c.region));
// A later milestone can document finance for work already under construction.
// For repeated reports of the same stage, keep its latest evidence.
function evidenceAt(p,year=s.year){
 let highest,latest,rank=-1;
 for(const e of p.events){
  if(e[0]>year)continue;
  if(!latest||e[0]>=latest[0])latest=e;
  const r=stages.indexOf(e[1]);
  if(!highest||r>rank||(r===rank&&e[0]>=highest[0])){highest=e;rank=r}
 }
 return {highest,latest}
}
const eventFor=p=>evidenceAt(p).latest,stageAt=(p,year)=>evidenceAt(p,year).highest?.[1],stage=p=>stageAt(p,s.year);
function stageSummary(p){
 const {highest,latest}=evidenceAt(p);
 const summary=label(highest[1])+' · '+highest[0];
 if(highest===latest)return summary;
 const kind={Financed:'financing',Construction:'construction',Completed:'completion'};
 return summary+'<br>Latest milestone · '+kind[latest[1]]+' in '+latest[0]
}
// Railway projects remain single investments, including those with two ends
// or multiple historical line fragments. Never connect missing stretches.
const roadView=()=>s.view==='road', featureOf=p=>p.rail||p.road, changeTitle=()=>views[s.view];
const railwayView=()=>roadView()||s.view==='rail', workTypes=['New','Upgrade','Mixed','Unclassified'];
const workNames={New:'New works',Upgrade:'Upgrades',Mixed:'Mixed',Unclassified:'Unresolved'};
Object.assign(colours,{New:'#1668b1',Upgrade:'#107969',Mixed:'#9152a1',Unclassified:'#7c7970'});
const railwayFilter=p=>!railwayView()||!!(roadView()?p.road:p.rail)&&(!s.railTag||featureOf(p).tags.includes(s.railTag)||(roadView()&&s.railTag===p.type+' only'));
const legendField=()=>role()?'party':railwayView()?'work':s.view;
const railTags=()=>[...(roadView()?['Highway only','Bridge only']:[]),...uniq(all.flatMap(p=>(roadView()?p.road:p.rail)?.tags||[])).sort()];
const endsOf=p=>featureOf(p)?.ends||[],boundsOf=p=>endsOf(p).length?[...p.xy,...endsOf(p).map(e=>e[1])]:p.xy;
function fragments(p){
 if(!p.cuts)return [p.xy];
 let from=0;return p.cuts.map(n=>p.xy.slice(from,from+=n))
}
const wider=p=>['Wider route','Indicative line'].includes(featureOf(p)?.form);
const thisYear=p=>p.events.some(e=>e[0]===s.year);
const railChange=k=>({Financed:'Financed',Construction:'Construction',Completed:'Completed'})[k];
function annualRail(){
 const rows=shown.flatMap(p=>p.events.filter(e=>e[0]===s.year).map(e=>[p,e]));
 const counts=stages.map(k=>[k,rows.filter(([,e])=>e[1]===k).length]);
 return `<section class="annualrail">
 <div class="row"><strong>${s.year} milestones</strong><button class="link" data-act="annual" ${rows.length?'':'disabled'}>${rows.length?'View '+rows.length:'None recorded'}</button></div>
 <div class="annualnums">${counts.map(([k,n])=>`<span><b>${n}</b>${railChange(k)}</span>`).join('')}</div></section>`
}
function railEvents(root){
 const rows=shown.filter(thisYear);
 panelKey='year';
 root.innerHTML=`<div class="panel-heading"><button data-act="allRail" class="link">Back to filters</button>${mobileClose}</div>
 <div class="scroll"><h2>${s.year} milestones</h2><p class="hint">${countOf(rows.length,'investment')} · ${esc(s.route?rte(s.route).name:s.region)}</p>
 ${stages.slice().reverse().map(k=>{
  const matching=rows.flatMap(p=>p.events.filter(e=>e[0]===s.year&&e[1]===k).map(e=>[p,e]));
  return matching.length?`<div class="section"><h3>${railChange(k)}</h3>${matching.map(([p,e])=>`<button class="projectRow" data-id="${p.id}">${esc(p.name)}<small>${esc(p.country)} · ${esc(e[2])}</small></button>`).join('')}</div>`:''
 }).join('')}</div>`
}
function railDetail(p){
 const r=featureOf(p);if(!r)return '';
 const src=r.refs.map(url=>p.sources.findIndex(s=>s[1]===url)+1).filter(Boolean).map(n=>link(['Source '+n,p.sources[n-1][1]]));
 const placeLinks=(r.places||[]).map((u,i)=>link(['Location '+(i+1),u]));
 const labels={Route:'Approximate route','Wider route':'Wider route','Indicative line':'Indicative line','Endpoint places':'Endpoint places','Named place':'Named place','Corridor reference':'Corridor reference'};
 return `<section class="section railnote"><h3>${esc(r.tags.join(' · '))}</h3>
 <p>${esc(r.scope)}</p><p>${esc(r.basis)}</p>
 <div class="railwhere"><b>${labels[r.form]}</b><p>${esc(r.location)}</p>
 ${r.ends?`<p>${r.ends.map(e=>esc(e[0])).join(' / ')}</p>`:''}</div>
 <small>${src.join(' · ')}${r.links?' · '+link(p.road?['Road archive',geo.roadSource]:['Rail archive',railSource]):''}${placeLinks.length?' · '+placeLinks.join(' · '):''}</small></section>`
}
function endpoints(p,taken){
 if(!endsOf(p).length)return;
 const colourAt=colour(vals(p)[0]);
 for(const [name,xy] of featureOf(p).ends){
  const pt=map.latLngToContainerPoint(ll(xy)),marker=map.latLngToContainerPoint(ll(p.xy[0]));
  const beside=pt.distanceTo(marker)<23||shown.some(q=>map.latLngToContainerPoint(ll(centreOf(q))).distanceTo(pt)<18);
  const r=beside?18:6,style={renderer:inkLayer,radius:r,fill:false,interactive:false};
  L.circleMarker(ll(xy),{...style,color:'white',weight:5}).addTo(marks);
  L.circleMarker(ll(xy),{...style,color:colourAt,weight:2.5}).addTo(marks);
  taken.push({pt,diam:2*r+5});
  if(s.labels&&map.getZoom()>5){
   L.marker(ll(xy),{interactive:false,keyboard:false,zIndexOffset:-900,icon:L.divIcon({className:'endplace',iconSize:[110,18],iconAnchor:[55,r+22],html:esc(name)})}).addTo(labels);
   taken.push({pt:pt.subtract(L.point(0,r+13)),diam:54});
  }
 }
}
function railHelp(){
 return '<div class="railhelp"><span><i></i>Route</span><span><i class="dashed"></i>Wider or indicative</span></div>'+
 '<p class="hint">Lines are approximate. Markers count projects. Select one to check its location and evidence.</p>'
}


const reviewModes=['priority','borderEvidence','milestoneAge','originStatus','fundGap','buildGap','progressStatus','financeOrigin','worksOrigin','costBand','fundingStatus','quality','recent','discovery','delivery','proc'];
const reviewView=()=>reviewModes.includes(s.view);
const role=()=>s.view==='fund'||s.view==='build'||reviewView();

Object.assign(colours,{'Outside review':'#a2afaa','Added later':'#a2afaa','No return':'#a2afaa','Matched again':'#137863','New in Round 10':'#b46230','New in Round 11':'#126e5d','Corroborated':'#17725e','Stage revised':'#5159a4','Needs review':'#bc493e','Partial support':'#bd761e','Same source':'#907fa2','No new evidence':'#879997','Unresolved':'#7b8985'});
Object.assign(views,{priority:'Participant evidence',borderEvidence:'Border operations',milestoneAge:'Last milestone · open records',financeOrigin:'Financier origin',worksOrigin:'Contractor origin',originStatus:'Origin coverage',fundGap:'Financier evidence',buildGap:'Contractor evidence',progressStatus:'Delivery follow-up',fundingStatus:'Funding evidence',costBand:'Project cost · USD',quality:'Evidence status',recent:'Round 11 review',discovery:'Round 10 coverage',delivery:'Delivery check',proc:'Procurement check'});
function vals(p,v=s.view,group=s.group){return Object.hasOwn(hostModes,v)?p.affiliations[hostModes[v]]:(v==='rail'||v==='road')?[p.work]:reviewModes.includes(v)?[p[v]||'Outside review']:v==='type'?[p.type]:v==='stage'?[stage(p)]:p[v].length?uniq(p[v].map(f=>f[group])):['Unconfirmed']}
function colour(k){const idx=fnames.indexOf(k);return colours[k]||(idx<pal.length?pal[Math.max(0,idx)]:'hsl('+Math.round(idx*137.51%360)+', '+(38+idx%5*6)+'%, '+(32+idx%3*7)+'%)')}
function dots(p){const a=vals(p).map(colour);return a.length===1?a[0]:'conic-gradient('+a.map((c,i)=>c+' '+i*100/a.length+'% '+(i+1)*100/a.length+'%').join(',')+')'}
const label=k=>stageName[k]||(railwayView()&&workNames[k])||k,tag=k=>'<i class="dot" style="--c:'+colour(k)+'"></i>',symbol=k=>'<i class="swatch" aria-hidden="true" style="--inkpoint:'+colour(k)+'">'+pictogram(k)+'</i>';
const amount=a=>typeof a==='string'?a:a[0]+' '+a[1].toLocaleString('en-GB',{minimumFractionDigits:Number.isInteger(a[1])?0:2,maximumFractionDigits:2});
const link=a=>'<a href="'+esc(a[1])+'" target="_blank" rel="noopener noreferrer">'+esc(a[0])+'</a>';
const inScope=p=>!s.within||(','+s.within+',').includes(','+p.id+',');
const match=(p,ignore='')=>{
 if(!railwayFilter(p)||!inScope(p)||(s.section&&!p.secs.includes(s.section)))return false;
 const e=eventFor(p);if(!e||(s.one&&e[0]!==s.year))return false;
 return (!s.route||p.c.includes(s.route))&&(s.region==='Africa'||p.c.some(n=>rte(n).region===s.region))&&(!s.type||ignore==='type'||s.type===p.type)&&(!s.stage||ignore==='stage'||stage(p)===s.stage)&&(!s.work||ignore==='work'||s.work===p.work)&&(!role()||!s.party||ignore==='party'||vals(p).includes(s.party))
};
function rank(list,v,group=s.group){let a=new Map();for(let p of list)for(let k of vals(p,v,group))a.set(k,(a.get(k)||0)+1);return [...a].sort((a,b)=>a[0]==='Unconfirmed'?1:b[0]==='Unconfirmed'?-1:b[1]-a[1]||a[0].localeCompare(b[0]))}
function notify(text){$('toast').hidden=false;$('toast').textContent=text;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>$('toast').hidden=true,2500)}
const rng=()=>s.one||s.year===2016?s.year:'2016–'+s.year;
function mapParams(position=true){
 const params=new URLSearchParams();for(const k in defaults)if(s[k]!==defaults[k])params.set(k,s[k]);
 if(selected)params.set('id',selected);
 if(!position||!map)return params;
 const c=map.getCenter();params.set('map',[c.lat.toFixed(5),c.lng.toFixed(5),map.getZoom().toFixed(2)].join(','));
 return params
}
function save(){
 const params=page==='Analysis'&&isHub80()?path80().slice(1):page==='Profile'?profileParams():page==='Analysis'&&lens==='Corridors'?comparisonURL():mapParams();
 const href=location.href.split('#')[0]+'#'+params;
 try{history.replaceState(null,'','#'+params)}catch{}
 navigator.clipboard?.writeText(href).then(()=>notify('View link copied')).catch(()=>prompt('Copy this view link',href))??prompt('Copy this view link',href)
}
function restore(){
 const params=new URLSearchParams(location.hash.slice(1));
 if(readProfile(params))return;
 for(const k in defaults)if(params.has(k)){const v=params.get(k);s[k]=typeof defaults[k]==='boolean'?v==='true':typeof defaults[k]==='number'?Number(v):v}
 if(!Number.isInteger(s.year)||s.year<2016||s.year>2026||!Object.hasOwn(views,s.view)||![0,1,2].includes(s.group)||!(s.route===0||Number.isInteger(s.route)&&rte(s.route))||!corridors().length)s={...defaults};
 if(!sectionFor(rte(s.route),s.section))s.section='';
 if(!s.archive||!selectedTrack())s.track='';
 if(railwayView())s.type='';
 if(!railwayView()||!railTags().includes(s.railTag))s.railTag='';
 if(s.work&&!workTypes.includes(s.work))s.work='';
 if(s.within){const ids=new Set(s.within.split(','));s.within=all.filter(p=>ids.has(p.id)).map(p=>p.id).join(',')}
 if(!s.archive&&params.has('id'))selected=all.find(p=>p.id===params.get('id')||p.legacy===params.get('id'))?.id||'';
 const loc=params.get('map')?.split(',').map(Number);if(loc?.length===3&&loc.every(Number.isFinite)&&Math.abs(loc[0])<80&&Math.abs(loc[1])<180&&loc[2]>=1&&loc[2]<=12)return loc
}
const ll=p=>[p[1],p[0]];
function fit(coords,maxZoom=8){
 const right=mobile()?20:$('panel').offsetWidth+41;
 const anim=motion()&&!boot&&map.getSize().x>0;
 const opt={animate:anim,duration:.52,paddingTopLeft:[mobile()?26:43,Math.max(mobile()?84:46,s.route?$('status').offsetHeight+44:0)],paddingBottomRight:[right,mobile()?(Math.max($('pocket').offsetHeight,$('groupStrip').offsetHeight)+126):129],maxZoom};
 if(anim){map.stop();map.flyToBounds(coords.map(ll),opt)}else map.fitBounds(coords.map(ll),opt)
}
function fitArea(){
 if(s.archive){
  const pts=railBounds();
  if(pts.length)return fit(pts,s.track?10:8)
 }
 if(s.section){
  const pts=profileRecords(rte(s.route),s.section).flatMap(boundsOf);
  if(pts.length)return fit(pts,8)
 }
 if(s.region==='Africa'&&!s.route)return fit([[mobile()?-23:-18,-35],[52,38]],6);
 let cs=corridors(),pts=cs.flatMap(c=>s.route&&s.base?[...c.axis.flat(),...c.rail.flat()]:c.axis.flat());
 if(s.region==='North'&&!s.route)pts=pts.filter(p=>p[1]>5);
 fit(pts,7.5)
}
function fitInitial(pos){
 if(pos)map.setView(pos.slice(0,2),pos[2]);
 else if(s.archive)fitArea();
 else if(selected)fit(boundsOf(project(selected)));
 else if(s.one&&s.route&&shown.length)fitResults();
 else fitArea()
}
function fitResults(){if(s.archive)return fitArea();if(shown.length)fit(shown.flatMap(boundsOf),9);else fitArea()}
function placeMapReset(){
 const stage=$('stage'),control=$('mapReset');
 if(stage.hidden)return;
 const frame=stage.getBoundingClientRect();
 const bar=($('time').hidden?$('railShelf'):$('time')).getBoundingClientRect();
 if(!bar.height)return;
 // On phones, the legend or the current group can sit above the timeline.
 const overlays=[$('pocket'),$('groupStrip')].map(el=>el.getBoundingClientRect()).filter(r=>r.height);
 const top=Math.min(bar.top,...overlays.map(r=>r.top));
 control.style.right=Math.round(frame.right-bar.right)+'px';
 control.style.bottom=Math.ceil(frame.bottom-top+10)+'px';
}
function initMap(){
 if(window.ResizeObserver){
  const observer=new ResizeObserver(placeMapReset);
  for(const id of ['stage','time','railShelf','pocket','groupStrip'])observer.observe($(id));
 }else window.addEventListener('resize',placeMapReset);
 map=L.map('map',{minZoom:1.55,maxZoom:11,zoomSnap:.05,zoomDelta:.75,preferCanvas:true,attributionControl:false,zoomAnimation:motion(),fadeAnimation:motion(),markerZoomAnimation:motion(),scrollWheelZoom:true});
 map.setView([2,16],3);map.createPane('investments');map.getPane('investments').style.zIndex=410; inkLayer=L.svg({pane:'investments',padding:.6}).addTo(map);
 L.geoJSON(world.countries,{interactive:false,style:{color:'#bccdc5',weight:.88,fillColor:'#f8f9f6',fillOpacity:1}}).addTo(map);
 L.geoJSON(world.disputed,{interactive:false,style:{color:'#9aa59d',weight:.9,dashArray:'4 4',fill:false}}).addTo(map);
 under=L.layerGroup().addTo(map);marks=L.layerGroup().addTo(map);spokeLayer=L.layerGroup().addTo(map);labels=L.layerGroup().addTo(map);
 map.on('moveend',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>draw())});
 map.on('click',()=>{if(selected||spot.length)back();else closeSheet()});
}
// Historical rail is a reference layer with its own selection. Each named
// link points into a corridor's geometry and can contain disjoint fragments.
const railSource='https://github.com/nvkelso/natural-earth-vector/blob/24181daeea339ba2d8224773854b316b3bfba97f/10m_cultural/ne_10m_railroads.shp';
const railIndex=new WeakMap();
function railLinks(c){
 if(!railIndex.has(c))railIndex.set(c,(c.railKey||[]).map(([name,ids,areas,url],i)=>({
  id:c.code+'-'+(i+1),name,areas,url,c,lines:ids.map(n=>c.rail[n])
 })));
 return railIndex.get(c)
}
function historical(cs=corridors()){
 return cs.flatMap(railLinks).filter(x=>!s.section||x.areas.includes(s.section))
}
function selectedTrack(){
 return s.track&&historical().find(x=>x.id===s.track)
}
function railBounds(){
 const tracks=selectedTrack()?[selectedTrack()]:historical();
 if(tracks.length)return tracks.flatMap(x=>x.lines.flat());
 return corridors().flatMap(c=>c.axis.flat())
}
function archiveLink(){
 const params=mapParams(false);
 try{history.replaceState(null,'','#'+params)}catch{}
}
function viewRail(mode){
 map?.closePopup();stop();selected='';spot=[];s.track='';panelKey='';closeSheet();
 if(mode==='profile'){
  s={...defaults,route:profileId,section:profileSection,region:rte(profileId).region,archive:true};
  const ready=!!map;show('Map');if(ready)fitArea()
 }else{
  if(mode==='investments'||mode==='roads'){
   const {region,route,section,labels}=s;
   s={...defaults,region,route,section,labels,view:mode==='roads'?'road':'rail'}
  }else s.archive=mode==='archive';
  update(true)
 }
 archiveLink()
}
function chooseTrack(id){
 const x=historical().find(t=>t.id===id);
 if(x){s.route=x.c.i;s.region=x.c.region}
 s.track=x?.id||'';closeSheet();update(true);archiveLink()
}
function railPanel(root,cs,regs,sc){
 const c=rte(s.route),rows=historical(),x=selectedTrack(),count=n=>countOf(n,'link');
 const label=sec=>sec[1]+' · '+count(railLinks(c).filter(t=>t.areas.includes(sec[0])).length);
 const area=c&&sectionFor(c,s.section)?.[1];
 const split=rows.some(t=>t.lines.length>1);
 const note=c?.code==='19'&&(!s.section||s.section==='19.1')?`<p class="rail-note">The archive has a gap near Polokwane. The ${link(['provincial railway record','https://www.ldtcs.gov.za/LPFDB/rail-infrastructure.html'])} documents the route. Its missing alignment is left open.</p>`:'';
 const summary=rows.length?`<div class="rail-count"><strong>${rows.length}</strong> ${rows.length===1?'mapped link':'mapped links'}${c?'':' · '+uniq(rows.map(t=>t.c.i)).length+' corridors'}</div>`:'<p class="rail-note">No historical line is mapped here. The archive is incomplete.</p>';
 const list=c?rows.map(t=>`<button class="rail-row" aria-pressed="${s.track===t.id}" data-track="${t.id}"><span>${esc(t.name)}${t.lines.length>1?'<small>Partial archive trace</small>':''}</span>${svg('m9 6 6 6-6 6')}</button>`).join(''):
 cs.filter(r=>railLinks(r).length).map(r=>`<button class="rail-row" data-rail-route="${r.i}"><span>${esc(r.name)}</span><b>${railLinks(r).length}</b></button>`).join('');
 root.innerHTML=`<div class="panel-heading"><h2>Historic railways</h2><button class="link" data-act="exitRail">Exit</button>${mobileClose}</div>
 <div class="scroll rail-scroll">
 <div class="tabs">${regs.map(r=>`<button aria-pressed="${s.region===r}" data-region="${esc(r)}">${r==='Africa'?'All Africa':esc(r)}</button>`).join('')}</div>
 ${field('Corridor','route',[[0,'All corridors'],...cs.map(r=>[r.i,r.name])])}
 ${c?field('Section','section',[['','Whole corridor'],...c.secs.map(sec=>[sec[0],label(sec)])]):''}
 <div class="row archive-line"><span>2013 archive</span><label class="check"><input type="checkbox" data-field="labels" ${s.labels?'checked':''}>Labels</label></div>
 <p class="hint">${link(['Natural Earth',railSource])} shows approximate alignments. Tracks may have been out of use. ${c?'Select a link to locate it.':'Shared track appears in each relevant corridor.'}</p>
 ${x?`<div class="track-detail"><b>${esc(x.name)}</b><small>${x.areas.map(id=>esc(sectionFor(c,id)?.[1])).join(' · ')}</small>${x.lines.length>1?'<p>Two separate fragments are shown.</p>':''}<div class="row"><button class="link" data-track="">Clear highlight</button>${x.url?link(['Route evidence',x.url]):''}</div></div>`:''}
 ${note}${summary}${split&&!x?'<p class="hint">Cairo has a break in the mapped line.</p>':''}
 ${c?'<button class="link rail-back" data-rail-route="0">← All corridors in this region</button>':''}
 <div class="archive-list">${list}</div>
 </div><div class="foot"><button data-act="fit">Fit railways</button><button data-act="save">Copy view link</button></div>`;
 const scroll=root.querySelector('.scroll');
 scroll.scrollTop=panelKey==='rail'&&!x?sc:0;panelKey='rail';
 $('status').innerHTML=`<strong>${esc(x?.name||[c?.name||s.region,area].filter(Boolean).join(' · '))}</strong><span>Historic rail · 2013 archive</span>`
}
function drawRailArchive(cs,wide,near){
 const rows=historical(cs),focus=selectedTrack(),style={interactive:false,lineJoin:'round',lineCap:'round',smoothFactor:.35};
 const paths=rows.flatMap(t=>t.lines.map(line=>line.map(ll)));
 const width=(near?4.7:wide?3.7:2.6);
 // Draw shared routes as one layer, then add a separate hit target per named link.
 if(paths.length){
  L.polyline(paths,{...style,color:'#fff',weight:width+2.6,opacity:.94}).addTo(under);
  L.polyline(paths,{...style,color:focus?'#9caeac':'#335f6e',weight:width,opacity:1}).addTo(under);
  if(wide)L.polyline(paths,{...style,color:'#f7faf8',weight:width*.46,dashArray:'5 4',lineCap:'butt',opacity:1}).addTo(under)
 }
 if(focus){
  const coords=focus.lines.map(l=>l.map(ll));
  L.polyline(coords,{...style,color:'#fff',weight:width+4.5,opacity:.98}).addTo(under);
  L.polyline(coords,{...style,color:'#007365',weight:width+1.6,opacity:1}).addTo(under);
  for(const l of coords)for(const p of [l[0],l.at(-1)])L.circleMarker(p,{radius:5,weight:2.3,color:'#007365',fillColor:'#fff',fillOpacity:1,interactive:false}).addTo(under)
 }
 const targets=new Map();
 for(const t of rows){
  const k=t.name.split('–').sort().join('~');
  if(!targets.has(k))targets.set(k,[]);
  targets.get(k).push(t)
 }
 for(const list of targets.values()){
  const t=list[0],names=list.map(r=>esc(r.c.name)).join(' · ');
  const coords=t.lines.map(l=>l.map(ll));
  const hit=L.polyline(coords,{...style,interactive:true,bubblingMouseEvents:false,color:'transparent',weight:near?17:13}).addTo(under);
  hit.bindTooltip('<b>'+esc(t.name)+'</b><br>'+names+'<br>2013 archive',{sticky:true});
  hit.on('click',e=>{
   if(e.originalEvent)L.DomEvent.stopPropagation(e.originalEvent);
   if(list.length===1){chooseTrack(t.id);return}
   const choices=list.map(r=>`<button class="link rail-choice" data-track="${r.id}">${esc(r.c.name)}</button>`).join('');
   L.popup({closeButton:true,autoPanPaddingBottomRight:[mobile()?15:$('panel').offsetWidth+42,92]}).setLatLng(e.latlng).setContent('<b>'+esc(t.name)+'</b><p>Choose a corridor</p>'+choices).openOn(map)
  })
 }
}
function railPlaces(){
 const placed=new Map(),rows=historical(),active=selectedTrack();
 if(active)rows.unshift(active);
 for(const t of rows){
  const ends=t.name.split('–');
  const points=[t.lines[0][0],t.lines.at(-1).at(-1)];
  ends.forEach((name,i)=>{
   if(!placed.has(name)&&!name.includes('of Polokwane'))placed.set(name,geo.cities[name]||points[i])
  })
 }
 return placed
}


let lastUnder='';
function selectLine(n){
 stop();selected='';spot=[];s.region=rte(n).region;s.route=n;s.section='';update(true);if(mobile())showSheet()
}
function draw(){
 if(page!=='Map'||!all||boot)return;
 const cs=corridors(),cids=cs.map(c=>c.i),z=map.getZoom(),wide=z>5.3,near=z>7,active=s.route>0;
 const refkey=[...cids,wide,near,s.base,s.view,s.archive,s.track,s.archive?s.section:''].join('/');
 const ports=geo.ports.filter(q=>q.c.some(n=>cids.includes(n)));
 if(lastUnder!==refkey){
  lastUnder=refkey;under.clearLayers();
  if(s.archive)drawRailArchive(cs,wide,near);
  else if(s.base){
   for(const m of railwayView()?[roadView()?'roads':'rail']:['roads','rail']){
    const coords=cs.flatMap(c=>c[m].map(line=>line.map(ll)));
    if(coords.length)L.polyline(coords,{color:m==='rail'?'#506b7a':'#95a79c',weight:(m==='rail'?1.95:1.85)+(active?.45:0)+(wide?.6:0)+(near?1:0),opacity:railwayView()?.53:.89,interactive:false,dashArray:m==='rail'&&!railwayView()?'4 3':null,lineCap:'butt',smoothFactor:.5}).addTo(under)
   }
   for(const c of cs)for(const mode of railwayView()?[roadView()?'roads':'rail']:['rail','roads'])if(c[mode].length){
    L.polyline(c[mode].map(line=>line.map(ll)),{color:'transparent',weight:wide?10:6}).addTo(under).bindTooltip('<b>'+esc(c.name)+'</b><br>Reference '+(mode==='rail'?'railway':'road'),{sticky:true}).on(focusRoute(c));
   }
   if(!railwayView())for(const q of ports)L.circleMarker(ll(q.xy),{radius:wide?4.7:3.3,fillColor:'#fff',fillOpacity:1,color:'#426b5f',weight:1.45}).addTo(under).bindTooltip('<b>'+esc(q.name)+'</b><br>Reference seaport').on('click',()=>selectLine(q.c.find(n=>cids.includes(n))));
  }
 }
 const last=lastSeen, changedSelection=selected!==lastSelection;
 lastSelection=selected;
 lastSeen=new Map(shown.map(p=>[p.id,railwayView()?s.year:stage(p)]));
 const small=mobile(),size=small?(wide?23:20):(near?27:wide?25:22);
 const toDraw=s.archive?[]:shown.slice().sort((a,b)=>Number(a.id===selected)-Number(b.id===selected));
 marks.clearLayers();labels.clearLayers();activeLines.clear();hoverId='';
 const previous=activeMarkers;activeMarkers=new Map();
 const taken=[],bounds=map.getSize();
 const visible=(p,pad=50)=>p.x>-pad&&p.y>-pad&&p.x<bounds.x+pad&&p.y<bounds.y+pad;
 for(const p of toDraw)if(p.xy.length>1){
  const pts=fragments(p).map(part=>part.map(ll)),col=vals(p).map(colour),chosen=p.id===selected,w=(wide?4.4:3.2)+(chosen?1.9:0);
  const subdued=selected?!chosen:spot.length&&!spot.includes(p.id);
  const line=(opt)=>L.polyline(pts,{renderer:inkLayer,smoothFactor:.25,interactive:false,bubblingMouseEvents:false,...opt}).addTo(marks);
  line({color:'#fff',weight:w+2.7,opacity:subdued?.45:.92});
  if(chosen)line({color:col[0],weight:w+9,opacity:.15});
  const traceDash=wider(p)&&col.length===1?'6 5':null;
  const freshRail=railwayView()&&thisYear(p)&&!subdued&&last.get(p.id)!==s.year;
  if(freshRail&&motion()){
   const halo=line({color:col[0],weight:w+8,opacity:0,dashArray:traceDash});
   halo.getElement().animate([{opacity:.46},{opacity:0}],{duration:1250,easing:'ease-out'})
  }
  let strokes=col.map((c,i)=>{
   const l=line({color:c,weight:w,opacity:subdued?.32:railwayView()&&!chosen&&!thisYear(p)?.69:1,dashArray:i?'8 '+((col.length-1)*8):traceDash,dashOffset:String(i*8),lineCap:'round',className:'trace'});
   const el=l.getElement();el.style.setProperty('--sw',w+'px');
   if(!featureOf(p)&&motion()&&(!last.has(p.id)||changedSelection&&chosen)&&!i&&col.length===1){
    const len=el.getTotalLength();if(len>10)el.animate([{strokeDasharray:len+' '+len,strokeDashoffset:len},{strokeDasharray:len+' '+len,strokeDashoffset:0}],{duration:420,easing:'cubic-bezier(.15,.55,.3,1)'})
   }
   return el;
  });
  // Centre markings only on linework retained from the original atlas.
  if(s.view==='type'&&col.length===1&&wide&&!wider(p)&&['Highway','Railway'].includes(p.type)){
   const road=p.type==='Highway';
   line({color:'#fff',weight:road?1.15:1.75,opacity:subdued?.35:.95,lineCap:'butt',dashArray:road?'5 5':'4 2.4'});
  }
  activeLines.set(p.id,strokes);
  const hit=line({color:'transparent',weight:14,interactive:true});interact(hit,p,{sticky:true})
 }
 if(!s.archive&&selected)endpoints(project(selected),taken);
 if(!s.archive)drawPins(visible,taken,size,near,wide,last,changedSelection,previous);
 for(const el of previous.values())map.removeLayer(el.holder);
 firstOpen=false;
 if(s.labels)drawLabels(cs,taken,size,z);
}
function tip(p){return '<div class="tiphead">'+symbol(p.type)+esc(p.type)+(p.work==='Unclassified'?'':' · '+esc(p.work))+'</div><b>'+esc(p.name)+'</b><div class="tipcountry">'+esc(p.country)+(' · '+esc((featureOf(p)||p.facility).form))+'</div><div class="tipstage">'+tag(stage(p))+'<span>'+stageSummary(p)+'</span></div>'+(role()?'<div class="tipcountry">'+esc(vals(p).join(' · '))+'</div>':'')}
let labelMeasure;
const keyCities=['Dakar','Cairo','Mombasa','Lobito','Durban','Algiers','Lagos','Douala','Dar es Salaam','Abidjan','Djibouti','Cape Town','Maputo','Khartoum','Tripoli','Nairobi','Bamako','Lusaka','Addis Ababa','Walvis Bay','Kampala','Tunis','Beira','Nacala','Pointe-Noire','Johannesburg','Kigali','Agadez','Ouagadougou','N’Djamena','Lubumbashi','Bangui','Gaborone','Kano','Conakry','Tanger','Tamanrasset','Casablanca','Niamey'];
const displayName=n=>({Tanger:'Tangier',Bobo:'Bobo-Dioulasso',Boulai:'Garoua-Boulaï',Gabes:'Gabès'})[n]||n;
const coast=new Set(['Dakar','Conakry','Walvis Bay','Abidjan','Pointe-Noire','Lobito','Douala','Casablanca','Tanger']);
function drawLabels(cs,taken,size,z){
 const points=s.archive?railPlaces():null;
 const places=points?[...points.keys()]:uniq(cs.flatMap(c=>c.cities)), {right,bottom}=mapFrame(),phone=mobile();
 const boxes=taken.map(({pt:p,diam:d})=>[p.x-d/2-2,p.y-d/2-2,p.x+d/2+2,p.y+d/2+2]);
 boxes.push([0,0,$('status').offsetWidth+65,Math.max(80,$('status').offsetHeight+20)]);
 if(phone)boxes.push([right-87,0,right,58]);
 const high=z>=5.1||!!s.route;
 const priority=uniq([...(s.archive&&s.track?places.slice(0,2):[]),...keyCities.filter(n=>places.includes(n))]);
 const candidates=uniq([...priority,...(high?places:[])]).filter(n=>(points||geo.cities[n])&&n!=='Senegambia')
  .map(name=>({name,xy:points?points.get(name):geo.cities[name]}));
 if(z>=6.3){
  // At local scale use the project's own named place, never an inferred
  // endpoint of a route or an offset display coordinate.
  for(const entry of taken){
   if(!entry.p||entry.from)continue;
   const name=pointName(entry.p);
   if(name&&name.length<35&&entry.p.note.startsWith('Named place'))candidates.push({name,xy:centreOf(entry.p),local:true})
  }
 }
 const placed=new Set(selected&&z>5?endsOf(project(selected)).map(e=>e[0]):[]),h=phone?15:17,fs=phone?11:12;
 labelMeasure??=document.createElement('canvas').getContext('2d');
 labelMeasure.font='550 '+fs+'px Atlas, Arial, sans-serif';
 for(const {name,xy,local} of candidates){
  const pt=map.latLngToContainerPoint(ll(xy)),text=displayName(name);
  if(placed.has(text)||pt.x<0||pt.y<0||pt.x>right||pt.y>bottom)continue;
  if(!high&&placed.size>=(phone?13:27))break;
  const w=Math.ceil(labelMeasure.measureText(text).width)+4;
  const at=taken.find(q=>q.pt.distanceTo(pt)<q.diam/2+4);
  if(at?.fan)continue;
  const gap=at?Math.ceil(at.diam/2)+6:6;
  const xRight=[gap,-h/2],xLeft=[-gap-w,-h/2];
  const options=[...(coast.has(name)?[xLeft,xRight]:[xRight,xLeft]),[-w/2,-h-gap],[-w/2,gap]];
  const r=Math.ceil(gap*.78);
  options.push([r,r],[-w-r,-h-r],[r,-h-r],[-w-r,r]);
  if(!at&&priority.includes(name))options.push([gap+8,-h/2],[-gap-8-w,-h/2]);
  for(let [x,y] of options){
   const a=pt.x+x,b=pt.y+y,c=a+w,d=b+h;
   if(a<5||c>right||b<4||d>bottom||boxes.some(([l,t,r,f])=>l<c+3&&r>a-3&&t<d+2&&f>b-2))continue;
   placed.add(text);boxes.push([a,b,c,d]);
   L.marker(ll(xy),{interactive:false,keyboard:false,zIndexOffset:-1500,icon:L.divIcon({className:'loc'+(local?' locality':''),iconSize:[w,h],iconAnchor:[-x,-y],html:esc(text)})}).addTo(labels);
   if(!at&&!local)L.circleMarker(ll(xy),{radius:2,weight:1,color:'#557165',fillColor:'#fff',fillOpacity:1,interactive:false}).addTo(labels);
   break
  }
 }
}


const select=(key,choices,value=s[key],title=key)=>'<select aria-label="'+esc(title)+'" data-field="'+key+'">'+choices.map(([v,name])=>'<option value="'+esc(v)+'" '+(String(value)===String(v)?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select>';
const field=(name,k,choices,cl='')=>'<label class="field '+cl+'"><span>'+name+'</span>'+select(k,choices,s[k],name)+'</label>';
const groupChoices=[1,2,0].map(i=>[i,grouping[i]]);
const mobileClose='<button class="link mobile" data-act="done">Done</button>';
function panel(){
 groupStrip();
 const root=$('panel'),sc=root.querySelector('.scroll')?.scrollTop||0;
 if(selected)return details(project(selected));if(spot.length)return spotList();
 let c=rte(s.route),cs=geo.corridors.filter(c=>s.region==='Africa'||s.region===c.region),regs=['Africa',...uniq(geo.corridors.map(c=>c.region))];
 if(s.archive)return railPanel(root,cs,regs,sc);
 let k=legendField(),choices=rank(all.filter(p=>match(p,k)),s.view);
 if(!role())choices=(railwayView()?workTypes:s.view==='type'?types:stages).map(a=>[a,choices.find(([t])=>t===a)?.[1]||0]);
 if(s[k]&&!choices.some(([key])=>key===s[k]))choices.unshift([s[k],0]);
 const graphic=s.view==='type'&&shown.length?'<div class="shares" aria-hidden="true">'+types.map(k=>'<i style="flex:'+shown.filter(p=>p.type===k).length+';background:'+colour(k)+'"></i>').join('')+'</div>':'';
 let keyHTML=choices.map(([a,n])=>'<button class="key" aria-pressed="'+(s[k]===a)+'" data-key="'+esc(a)+'" '+(n||s[k]===a?'':'disabled')+'>'+(s.view==='type'?symbol(a):tag(a))+'<span>'+esc(label(a))+'</span><small>'+n+'</small></button>').join('');
 const filters=[railwayView()?select('railTag',[['',roadView()?'All road works':'All rail works'],...railTags().map(x=>[x,x])],s.railTag,roadView()?'Road or bridge works':'Railway works'):s.view!=='type'?select('type',[['','All types'],...types.map(x=>[x,x])],s.type,'Infrastructure type'):'',s.view!=='stage'?select('stage',[['','All stages'],...stages.map(x=>[x,label(x)])],s.stage,'Investment stage'):'',select('work',[['','All works'],['New','New works'],['Upgrade','Upgrades'],['Mixed','Mixed works'],['Unclassified','Unclassified']],s.work,'New works or upgrades')];
 root.innerHTML='<div class="panel-heading"><h2>'+esc(railwayView()?changeTitle():s.region)+'</h2><button class="link sheet-reset" data-act="reset">Reset</button>'+mobileClose+'</div><div class="scroll"><div class="tabs">'+regs.map(r=>'<button aria-pressed="'+(s.region===r)+'" data-region="'+esc(r)+'">'+(r==='Africa'?'All Africa':esc(r))+'</button>').join('')+'</div>'+
 (returnAnalysis?'<button class="link return-analysis" data-act="backAnalysis">← Back to '+esc(returnAnalysis.lens)+'</button>':'')+
 (s.within?'<div class="scope-note">Within '+s.within.split(',').length+' selected investment'+(s.within.includes(',')?'s':'')+'<button class="link" data-act="release">Remove limit</button></div>':'')+
 field('Corridor','route',[[0,'All corridors ('+cs.length+')'],...cs.map(c=>[c.i,c.name+' · '+c.alias])])+
 (c?sectionControls(c):'<div class="profile-access browse"><button class="link" data-page="Overview">Corridor profiles '+svg('M4 12h16m-6-6 6 6-6 6')+'</button><button class="link" data-act="archive">Historic railways '+svg('M4 12h16m-6-6 6 6-6 6')+'</button></div>')+
 '<section class="map-analysis" aria-labelledby="mapAnalysisTitle"><h3 id="mapAnalysisTitle">Analysis</h3>'+
 '<div class="go80"><button data-hub="lens" data-val="Countries">Countries</button><button data-hub="lens" data-val="Organisations">Organisations</button><button data-hub="lens" data-val="Research">Research</button></div></section>'+
 '<div class="section">'+field('Map by','view',Object.entries(views),'view')+(role()&&!reviewView()?field('Group by','group',groupChoices)+field(s.view==='fund'?'Financier':'Contractor','party',[['','All participants'],...uniq(all.flatMap(p=>vals(p))).sort().map(v=>[v,v])]):'')+
 '<div class="inline">'+filters.filter(Boolean).slice(0,2).join('')+'</div>'+(role()?field('Works','work',[['','All works'],['New','New works'],['Upgrade','Upgrades'],['Mixed','Mixed works'],['Unclassified','Unclassified']]):'')+'</div>'+
 '<div class="section"><div class="row"><div class="total"><b>'+shown.length+'</b> investment'+(shown.length===1?'':'s')+'</div><button class="link" data-page="Dataset">View records</button></div>'+
 graphic+'<div class="keys '+(s.view!=='type'&&!railwayView()?'long ':'')+(choices.length>7?'many':'')+'">'+keyHTML+'</div>'+
 (railwayView()?annualRail()+railHelp():'<div class="count-note"><span class="count-ring" aria-hidden="true"><span>3</span></span><span>Numbers count investments. '+(s.view==='type'?'Rings show the mix of types.':s.view==='stage'?'Rings show the mix of stages.':role()&&!reviewView()?'Rings show shares of mentions.':Object.hasOwn(hostModes,s.view)?'Host refers to the project area. Shared roles can overlap.':s.view==='originStatus'?'At least one known origin per reported role.':['fundGap','buildGap'].includes(s.view)?'Select a category to see the records. Tender status reflects published notices.':s.view==='milestoneAge'?'Last milestone across each full record. Completion has its own category.':s.view==='progressStatus'?'Earlier review of older records. An update can confirm progress at the same stage.':s.view==='costBand'?'Individual costs at Dec 2025 rates. See Analysis for exclusions.':'Rings show evidence categories.')+'</span></div>')+
 (s.view==='fundingStatus'?'<p class="hint">Based on the strongest figure for each investment. <a href="#funding">Browse funding records</a></p>':'')+
 (role()&&!reviewView()?'<p class="hint">Split colours show shared roles. Counts can overlap.</p>':'')+
 (shown.length||(s.section&&!profileRecords(c,s.section).length)?'':'<p class="hint">No records match these filters. <button data-act="reset" class="link">Show all</button></p>')+
 '</div><div class="section"><div class="row"><label class="check"><input type="checkbox" data-field="base" '+(s.base?'checked':'')+'>Pre-2016 network</label><label class="check"><input type="checkbox" data-field="labels" '+(s.labels?'checked':'')+'>Labels</label></div>'+
 (railwayView()?(s.base?'<p class="hint">Grey lines show selected '+(roadView()?'roads':'railways')+' from the 2013 archive. Operation is unverified.</p>':''):s.base?'<div class="basekey"><span><i></i>Road</span><span><i class="rail"></i>Railway</span><span><i class="port"></i>Seaport</span></div><p class="hint">Selected links from the 2013 archive.</p>':'')+
 '</div>'+
(!railwayView()?'<div class="explore-works"><button data-act="railInvestments">Railway change</button><button data-act="roads">Road change</button></div>':roadView()&&c?roadIndex(c):'')+
(s.route?'<button class="link rail-open" data-act="archive">Explore historic railways '+svg('M4 12h16m-6-6 6 6-6 6')+'</button>'+sections(c)+'<div class="section"><h3>Along the corridor</h3>'+shown.map(p=>'<button class="projectRow" data-id="'+p.id+'">'+esc(p.name)+'<small>'+stageSummary(p)+'</small></button>').join('')+'</div>':'')+'</div>'+
 '<div class="foot"><button data-act="fit">Fit records</button><button data-act="save">Copy view link</button></div>';
 root.querySelector('.scroll').scrollTop=panelKey==='controls'?sc:0;panelKey='controls'
}

function details(p){
 const fresh=panelKey!==p.id;panelKey=p.id;
 function people(k){return p[k].map(a=>'<div class="pair"><button class="link" data-person="'+esc(a[0])+'" data-role="'+k+'">'+esc(a[0])+'</button><small>'+esc(uniq(a.slice(1)).join(' · '))+'</small></div>').join('')||'<p class="hint">'+esc(p[k+'Gap'])+'</p>'}
 $('panel').innerHTML='<div class="panel-heading"><button data-act="'+(spot.length?'list':'controls')+'" class="link" style="margin-left:0">'+(spot.length?'Back to group':'Map controls')+'</button><button aria-label="Close record" class="icon-button" data-act="back">×</button></div>'+
 '<div class="scroll detail">'+(jy.id===p.id&&pairRoutes().includes(s.route)?journeyEntry(true):'')+(returnAnalysis?'<button class="link return-analysis" data-act="backAnalysis">← Back to '+esc(returnAnalysis.lens)+'</button>':'')+'<div class="kicker">'+symbol(p.type)+esc(p.type)+(p.work==='Unclassified'?'':' · '+esc(p.work))+" · "+origins(p).map(n=>cmd80('host',n,esc(n),'link')).join(' · ')+'</div><h2 class="sideTitle">' +esc(p.name)+'</h2><p class="hint">Highest stage through '+s.year+'<br>'+tag(stage(p))+' '+stageSummary(p)+'</p>'+
 fundingWarning(p)+fundingDetails(p)+
 p.c.map(n=>'<button class="link" style="text-align:left;display:block" data-route="'+n+'">'+esc(rte(n).name)+'</button>').join('')+
 (review91(p,87)?'<div class="section note11"><h3>Delivery follow-up</h3>'+lastLabel40(p)+reviewBody40(review91(p,87))+'</div>':'')+
 (p.award91?'<details class="section service91"><summary>Documented works package</summary>'+awardNote91(p)+'</details>':'')+
 projectReviews40(p)+archiveNote50(p)+railDetail(p)+moreDetail(p)+((p.recent&&p.checks.length)?'<div class="section note11"><h3>'+esc(p.audit?'Earlier review · '+p.checks[0][0]:p.recent==='New in Round 11'?p.recent:p.checks[0][0])+'</h3><p>'+esc(p.checks[0][1])+'</p></div>':'')+'<div class="section"><h3>Full investment history</h3>'+p.events.map(([y,k,t])=>'<div class="stageDot"><strong>'+tag(k)+y+' · '+label(k)+'</strong><p>'+esc(t)+'</p></div>').join('')+'<p>'+esc(p.note)+' · '+esc(p.id)+'</p></div>'+
 '<div class="section"><h3>Financiers</h3>'+people('fund')+'</div><div class="section"><h3>Contractors</h3>'+people('build')+'</div>'+
 fundingChecks(p)+p.checks.slice(p.recent||p.sectionCheck?1:0).map(([v,n])=>'<details class="section"><summary>'+esc(v)+'</summary><p>'+esc(n)+'</p></details>').join('')+'<div class="section sources"><h3>Evidence</h3>'+p.sources.map((v,i)=>link([(i+1)+' · '+v[0],v[1]])).join('')+'<p class="hint">Locations and alignments are approximate.</p></div></div><div class="foot"><button data-act="zoom" class="primary">Locate on map</button><button data-act="save">Copy view link</button></div>';
 const el=$('panel').querySelector('.scroll');el.scrollTop=0;el.style.setProperty('--accent',colour(p.type));if(fresh&&motion())el.animate([{opacity:.1,transform:'translateX(15px)'},{opacity:1,transform:'translateX(0)'}],{duration:245,easing:'cubic-bezier(.15,.65,.25,1)'})
}
function update(refit=false){
 $('stage').classList.toggle('historical',s.archive);
 $('stage').classList.toggle('railmode',railwayView()&&!s.archive);
 $('time').hidden=s.archive;$('railShelf').hidden=!s.archive;
 $('filters').textContent=s.archive?'Routes':'Filters';
 if(s.archive){selected='';spot=[]}
 $('search').placeholder=$('search').offsetWidth<243?'Search':$('search').offsetWidth<275?'Search the atlas':'Search corridor, country or investor';
 $('pocket').innerHTML=role()?'':(railwayView()?workTypes:s.view==='stage'?stages:types).map(k=>'<button data-key="'+k+'" aria-pressed="'+(s[legendField()]===k)+'">'+(s.view==='stage'||railwayView()?tag(k):symbol(k))+label(k)+'</button>').join('');
 shown=all.filter(p=>match(p));
 if(selected&&!shown.includes(project(selected)))selected='';
 if(spot.length)spot=spot.filter(id=>shown.includes(project(id)));
 const n=corridors().length,title=s.route?[rte(s.route).name,sectionFor(rte(s.route),s.section)?.[1]].filter(Boolean).join(' · '):s.region+' · '+n+' corridors';
 $('status').innerHTML='<strong>'+esc(railwayView()&&!s.route&&s.region==='Africa'?changeTitle()+' · '+s.year:title)+'</strong><span>'+countOf(shown.length,'investment')+' · '+rng()+'</span>';
 if(railwayView()&&!s.archive){
  const n=shown.filter(thisYear).length;
  $('status').innerHTML='<strong>'+esc(s.route?rte(s.route).name:s.region==='Africa'?changeTitle():s.region)+' · '+s.year+'</strong><span>'+countOf(n,'project')+' · '+countOf(shown.reduce((a,p)=>a+p.events.filter(e=>e[0]===s.year).length,0),'milestone')+'</span>';
 }
 panel();if(!s.archive)timeline();if(refit)fitArea();draw();
 if(!window.ResizeObserver)placeMapReset()
}
const showSheet=()=>$('stage').classList.add('open'),closeSheet=()=>$('stage').classList.remove('open');
function back(){
 const origin=focusOrigin,keyboard=$('panel').contains(document.activeElement)||$('groupStrip').contains(document.activeElement);
 spot=[];selected='';focusOrigin='';closeSheet();update();
 if(origin&&keyboard){
  const key=[...piles].find(([,g])=>g.list.some(p=>p.id===origin))?.[0];
  const target=activeMarkers.get(key);if(target?.tabIndex===0)target.focus({preventScroll:true})
 }
}
function routeOpen(n){
 stop();spot=[];s={...defaults,route:n,region:rte(n).region};selected='';show('Map');closeSheet();fitArea();draw()
}
function openProject(id,focus=false){
 s.archive=false;s.track='';
 stop();if(!spot.includes(id)||focus){spot=[];focusOrigin=id;}const p=project(id);if(!match(p))s={...defaults};selected=id;show('Map');showSheet();
 if(focus||endsOf(p).length){fit(boundsOf(p),8)}
}
function change(k,v){
 if(k==='profileArea'){profileSection=v;profileYear=0;refreshProfile('[data-field="profileArea"]');return}
 if(['region','route','section'].includes(k)){s.track='';map.closePopup()}
 if(k==='region'||k==='route')s.section='';
 if(k.startsWith('routeSlot')||k==='addRoute'||k==='throughCompare'){
  if(k==='throughCompare')compareThrough=Number(v);
  else if(+v&&rte(+v)&&!compareRoutes.includes(+v)){
   if(k==='addRoute'){if(compareRoutes.length<4)compareRoutes.push(+v)}
   else compareRoutes[+k.slice(9)]=+v
  }
  analysis();$('page').querySelector('[data-field='+k+']')?.focus({preventScroll:true});return
 }
 if(k==='lens80'){const t=[...$('page').querySelectorAll('[data-lens]')].find(t=>t.dataset.lens===v);t?.click();$('page').querySelector('[data-field=lens80]')?.focus({preventScroll:true});return}
 if(k.endsWith('80')){set80(k,v);analysis();$('page').querySelector('[data-field='+k+']')?.focus({preventScroll:true});return}
 if(k.startsWith('lab')){if(lens==='Funding')clearFunding();if(['labCountry','labKind','labRoute'].includes(k)){delete lab.labLast;delete lab.labPost;delete lab.labQueue;delete lab.labTick}lab[k]=v;analysis();$('page').querySelector('[data-field='+k+']')?.focus({preventScroll:true});return}
 if(k==='compare'){delete lab.labFund;delete lab.labBuild;compareBy=Number(v);analysis();$('page').querySelector('[data-field="compare"]').focus({preventScroll:true});return}
 stop();selected='';
 spot=[];if(['region','view','route','section','type','group'].includes(k))panelKey='';if(k==='region')s.route=0;
 if(k==='group'||k==='view')s.party='';
 if(k==='view'){
  if(v==='rail'||v==='road'||railwayView()){s.type='';s.work=''}
  s.railTag=''
 }
 s[k]=k==='route'||k==='group'?Number(v):v;
 update(k==='route'||k==='region'||k==='section');
 if(s.archive){archiveLink();if(mobile()&&k!=='labels')closeSheet()}
}

function histogram(){
 const bins=Array.from({length:11},()=>0);
 for(const p of all){
  if(!railwayFilter(p)||!inScope(p)||(s.section&&!p.secs.includes(s.section))||(s.route&&!p.c.includes(s.route))||(s.region!=='Africa'&&!p.c.some(n=>rte(n).region===s.region))||(s.type&&p.type!==s.type)||(s.work&&p.work!==s.work)||(role()&&s.party&&!vals(p).includes(s.party)))continue;
  for(const [year] of p.events)if(!s.stage||stageAt(p,year)===s.stage)bins[year-2016]++;
 }
 const top=Math.max(1,...bins);
 const h=$('hist'); if(!h.childElementCount)h.innerHTML=bins.map((n,i)=>'<button data-year="'+(i+2016)+'" style="left:'+i*10+'%"><i></i></button>').join('');
 [...h.children].forEach((el,i)=>{
  const y=i+2016,n=bins[i];el.firstChild.style.height=(n?Math.max(3,Math.round(n/top*22)):0)+'px';el.className=y===s.year?'thisyear':(y<s.year&&!s.one?'before':'');
  el.dataset.n=n;el.setAttribute('aria-label',y+' · '+n+(n===1?' milestone':' milestones'));
 });
 const count=bins[s.year-2016];
 $('milestones').innerText=count+(count===1?' milestone in ':' milestones in ')+s.year;
 return bins
}
function timeline(){
 $('play').innerHTML=timer?svg('M8 5v14m8-14v14',3):'<svg viewBox="0 0 24 24" fill="white"><path d="M6 3l15 9-15 9z"/></svg>';
 $('play').setAttribute('aria-label',timer?'Pause timeline':'Play timeline');
 $('slider').value=s.year;$('yearLabel').textContent=rng();$('period').textContent=s.one?'Single year':'Through year';
 $('ticks').style.setProperty('--progress',s.one?'0%':(s.year-2016)*10+'%');
 let ts='',ys='';for(let i=0;i<11;i++){const y=2016+i;ts+='<i style="left:'+i*10+'%" class="'+(y<=s.year&&!s.one?'past':'')+'"></i>';ys+='<button data-year="'+y+'" aria-pressed="'+(s.year===y)+'" style="left:'+i*10+'%">'+y+'</button>'}
 $('ticks').innerHTML=ts;$('years').innerHTML=ys;histogram();
}
function stop(){if(timer){clearInterval(timer);timer=0;timeline()}}
function play(){
 if(timer)return stop();selected='';spot=[];if(s.year===2026)s.year=2016;
 timer=setInterval(()=>{s.year++;if(s.year===2026)stop();update()},railwayView()?2400:1400);if(railwayView())closeSheet();update()
}

// The sequences below are editorial indexes, never lines. Archive numbers
// address the 2013 link tables (1-based). Never join gaps or redraw a new
// railway using an older alignment.
const journeyChecks=new Map([{"id":"3E12","decision":"Partly verified","note":"Reports place construction in Narok and Kisumu. Land acquisition in Bomet helps identify the new route, but the older Nakuru branch follows a different path.","urls":["https://www.kenyanews.go.ke/sgr-extension-works-commence-as-kisumu-eyes-regional-rail-hub/","https://www.kenyanews.go.ke/preparations-for-bomet-sgr-on-course/"]},{"id":"3E14","decision":"Partly verified","note":"Uganda Railways identifies two phases via Namanve. The highlighted portion of the 2013 metre-gauge line runs through Namanve and stops short of the published station coordinates at both ends. The line is approximate.","urls":["https://urc.go.ug/project/rehabilitation-of-kampala-mukono-railway-line/","https://www.afdb.org/sites/default/files/documents/environmental-and-social-assessments/urc_environmental_social_impact_statement_malaba_-_kampala_mgr_line.pdf#page=2"],"railLinks":["16-7"],"railSlice":[64,84],"location":"Only the middle of the upgrade is shown. The 2013 trace through Namanve stops about 2.4 km from Kampala station and 1.2 km from Mukono station. The 2022 railway assessment lists all three stations in UTM zone 36N.","stationsUTM36N":{"Kampala":[454239,34517],"Namanve":[463625,38696],"Mukono":[474569,35052]}},{"id":"3E17","decision":"Partly verified","note":"Uganda’s standard-gauge plan identifies the Nile crossing at Jinja. Financing does not establish a built line. The older metre-gauge railway cannot supply its alignment.","urls":["https://sgr.go.ug/sites/default/files/SGR%20Strategic%20Plan.pdf","https://www.isdb.org/news/isdb-board-of-executive-directors-approves-us-28-billion-in-major-development-financing-at-2026-isdb-group-annual-meetings-in-baku"]},{"id":"3E20","decision":"Partly verified","note":"Tanzania Railways lists Kilosa, Gulwe, Dodoma and Bahi on lot 2. Trains reaching Dodoma do not establish completion of the full section to Makutupora.","urls":["https://www.tro.go.tz/uploads/documents/sw-1768825734-TR%20-%20AOR%202023-2024.pdf#page=43","https://yapimerkezi.com.tr/En/News/Morogoro-Makutupora-Railway-Groundbreaking-Ceremony-Was-Held"]},{"id":"3E21","decision":"Partly verified","note":"Lot 3 includes Manyoni, Itigi and Tura. The environmental assessment identifies deviations from the older line near Manyoni and Tabora. The old track cannot stand in for the new route.","urls":["https://www.tro.go.tz/uploads/documents/sw-1768825734-TR%20-%20AOR%202023-2024.pdf#page=43","https://www.trc.co.tz/uploads/publications/sw1716462405-ESIA%20LOT%203%264%20REPORT-%20DISCLOSED%20VERSION%20%281%29.pdf#page=36"]},{"id":"3E22","decision":"Partly verified","note":"The station list for lot 4 includes Nzubuka, Ipala and Bukene. The assessment identifies deviations from the metre-gauge line near both Tabora and Isaka.","urls":["https://www.tro.go.tz/uploads/documents/sw-1768825734-TR%20-%20AOR%202023-2024.pdf#page=44","https://www.trc.co.tz/uploads/publications/sw1716462405-ESIA%20LOT%203%264%20REPORT-%20DISCLOSED%20VERSION%20%281%29.pdf#page=36"]},{"id":"3E23","decision":"Partly verified","note":"Shinyanga, Seke and Malampaka appear in the station list for lot 5. This branch runs towards Lake Victoria. Its new alignment cannot be inferred from the old railway.","urls":["https://www.tro.go.tz/uploads/documents/sw-1768825734-TR%20-%20AOR%202023-2024.pdf#page=44","https://polis.parliament.go.tz/uploads/documents/1795067292-28%20OKTOBA_2026.pdf#page=192"]},{"id":"3E24","decision":"Partly verified","note":"The lot 6 station list includes Urambo, Kaliua and Uvinza. The new railway towards Kigoma and the branch towards Burundi are separate investments.","urls":["https://www.tro.go.tz/uploads/documents/sw-1768825734-TR%20-%20AOR%202023-2024.pdf#page=44","https://www.afdb.org/en/news-and-events/press-releases/african-development-bank-approves-69641-million-financing-burundi-and-tanzania-build-650-kilometers-rail-infrastructure-develop-central-corridor-network-67028"]},{"id":"3E25","decision":"Partly verified","note":"The financing covers Uvinza to the Malagarasi crossing and a second section to Musongati. The border is a named intermediate point. No continuous alignment is established.","urls":["https://www.afdb.org/en/news-and-events/press-releases/african-development-bank-approves-69641-million-financing-burundi-and-tanzania-build-650-kilometers-rail-infrastructure-develop-central-corridor-network-67028","https://www.afdb.org/sites/default/files/documents/project-related-procurement/spn_-invitation_for_initial_selection.pdf#page=2"]},{"id":"4E20","decision":"Endpoints only","note":"The ministry confirms the 60 km first lot from the Kagitumba border to Gabiro. The road inventory gives no intermediate town on this lot, and the archive has no corresponding line.","urls":["https://www.mininfra.gov.rw/updates/news-details/rehabilitation-and-widening-of-kagitumba-kayonza-rusumo-road-project-in-good-progress","https://www.rtda.gov.rw/index.php?eID=dumpFile&f=92438&t=f&token=7b9afc3df230379d5eef55a4ecd47130aeef889d#page=1"]},{"id":"4E21","decision":"Partly verified","note":"The national road inventory places Kabarore and Kiramuruzi between Gabiro and Kayonza. The 56 km second lot lacks a matching line in the archive.","urls":["https://www.mininfra.gov.rw/updates/news-details/rehabilitation-and-widening-of-kagitumba-kayonza-rusumo-road-project-in-good-progress","https://www.rtda.gov.rw/index.php?eID=dumpFile&f=92438&t=f&token=7b9afc3df230379d5eef55a4ecd47130aeef889d#page=1"]},{"id":"4E22","decision":"Route verified","note":"Rwanda’s ministry identifies lot 3 as widening the existing 92 km road between Kayonza and Rusumo. The named link matches the 2013 road archive. The generalised trace understates road length and cannot establish contract limits.","urls":["https://www.mininfra.gov.rw/updates/news-details/rehabilitation-and-widening-of-kagitumba-kayonza-rusumo-road-project-in-good-progress","https://www.rtda.gov.rw/index.php?eID=dumpFile&f=92438&t=f&token=7b9afc3df230379d5eef55a4ecd47130aeef889d#page=1","https://www.afdb.org/sites/default/files/documents/environmental-and-social-assessments/uganda_rwanda_-_kibuye-busega-mpigi_and_kagitumba-kayonza-rusumo_roads_project_-_esia_-_rap_summary_-_08_2015.pdf#page=2"],"roadLinks":["R17-8"],"location":"The 2013 road link R17-8 matches the named widening section between Rusumo and Kayonza. This approximate trace understates the reported 92 km. Contract limits and local realignments are unverified."},{"id":"4E23","decision":"Partly verified","note":"A ministry inspection places Nyamagabe between Huye and Kitabi. The local roads to Gisagara and Murambi are separate from this 53 km section. No matching archive line was found.","urls":["https://www.mininfra.gov.rw/updates/news-details/huye-kitabi-road-to-foster-socio-economic-transformation-through-the-development-of-agriculture-and-tourism","https://www.mininfra.gov.rw/updates/news-details/minister-gatete-visits-nyamagabe-and-nyamasheke-districts"]},{"id":"10S27","decision":"Endpoints only","note":"The road agency places the works from Ubungo to beyond Kimara Bridge. The atlas marks the two localities. The generalised Dar es Salaam road cannot resolve the limits of this short widening.","urls":["https://www.tanroads.go.tz/news/1122/mradi-wa-brt1-ubungo-kimara-wafikia-asilimia-82-njia-tatu-kuongeza-ufanisi-wa-usafiri","https://polis.parliament.go.tz/uploads/documents/1776243325-BJT01APRILI2026.pdf#page=118"]},{"id":"11E04","decision":"Endpoints only","note":"Reporting distinguishes widening on the Beni–Butembo road from the works towards Kasindi. No intermediate works location or matching line was established for the 54 km section.","urls":["https://lavoixdelucg.cd/2026/05/12/beni-butembo-des-travaux-routiers-ralentis-par-des-difficultes-dapprovisionnement-en-carburant/","https://www.newvision.co.ug/category/news/uganda-drc-govts-commit-to-ensuring-early-com-NV_229533_082026"]}].map(x=>[x.id,x]));
const journeyAxes=[
 [
 ['Mombasa','Container terminals','5E05 5E04 5E06 5E07 5E08 10E15 11E10',[],[],'The seaport is the coastal gateway. Select a terminal to see its construction history.'],
 ['Mombasa–Nairobi','Coast to inland depot','3E02 4E10 4E09 6E07 6E22 6E23 6E08 4E11',[1],[1],'The standard-gauge railway opened on a different alignment from the older metre-gauge route.'],
 ['Nairobi–Naivasha','Rift Valley approach','3E03 4E12 10E11',[2],[2],'The historic network covers a longer section to Nakuru.'],
 ['Naivasha / Longonot','Change of gauge','3E04 6E09',[],[],'The short connection allows freight to transfer between standard and metre gauge.'],
 ['Longonot–Malaba','Via Nakuru and Eldoret','3E05 3E10 4E13 4E14 11E03',[2,3,4],[2,3,4,5],'The restored metre-gauge route runs via Eldoret. The line to Kisumu is a branch.'],
 ['Malaba','Kenya / Uganda','5E23 6E13 11E21',[5],[7],'Border facilities span the crossing. Busia offers a separate crossing.'],
 ['Malaba–Kampala','Via Jinja and Mukono','3E14 3E17 3E13 3E16 4E15 4E16',[5,6,7],[7,8,9,10,11],'Existing track upgrades and the new standard-gauge project have separate records.'],
 ['Kampala–Kabale','Road via Mbarara','4E17 4E18 4E19 6E26',[],[12,13,14,15],'The atlas switches to road south of Kampala. It has no continuous rail link to Kigali.'],
 ['Katuna / Gatuna','Uganda / Rwanda','5E26 5E24 5E25',[],[],'The archive stops at Kabale on the Ugandan side. A missing trace says nothing about road access.'],
 ['Gatuna–Kigali','Rwanda approach','7E05',[],[19],'The emergency repairs cover one site. Earlier rehabilitation predates the investment period.'],
 ['Kigali','Shared logistics hub','6E14 6E15 6E16',[],[],'Both routes serve this inland terminal. Shared projects count once in the comparison.']
 ],
 [
 ['Dar es Salaam','Port and access','5S27 5S28 5S29 10S40 3E29 10S27 4E28 11S13',[],[],'Port, rail access and works at the start of Morogoro Road serve the coastal gateway.'],
 ['Dar es Salaam–Morogoro','Coast to inland depot','3E09 3E26 6E39 6E40 10S26',[1],[1],'The new standard-gauge railway and older metre-gauge line follow separate alignments.'],
 ['Morogoro–Makutupora','Via Dodoma','3E20 3E19 4E29 4E30',[2],[2],'The 2013 links here reach Dodoma. Passenger service to Dodoma covers only part of the new railway lot.'],
 ['Bahi','Change of gauge','3E27',[],[],'The interchange sits on the Dodoma to Makutupora section. Its own record tracks transfer works.'],
 ['Makutupora–Tabora','Via Manyoni and Itigi','3E21 6E41 3E08',[3],[],'The older railway starts at Dodoma. The new route diverges near Manyoni and Tabora.'],
 ['Tabora–Isaka','Rail junction','3E22 3E18',[4],[],'The western branch leaves at Tabora. From Isaka the northern rail branch continues to Mwanza.'],
 ['Isaka–Lusahunga','Road towards Rusumo','7E07 6E42',[],[],'Continue by road in this comparison. The register includes no completed railway to Kigali.'],
 ['Rusumo crossing','Tanzania / Rwanda','4E31',[],[],'The Tanzanian road project approaches the border. The record covers the road approach only.'],
 ['Rusumo–Kayonza','Rwanda approach','4E22 10E16',[],[8],'The Rwanda road continues inland to Kayonza. The branch towards Kagitumba heads north.'],
 ['Kayonza–Kigali','No matching record','',[],[],'Rwanda lists the road via Rwamagana. The atlas has no matching 2013 trace or separate investment for this stretch.'],
 ['Kigali','Shared logistics hub','6E14 6E15 6E16 7E04',[],[],'The first three logistics investments also belong to the Northern Corridor.']
 ]
];
const journeyBranches=[
 [
 ['Nakuru–Kisumu','Lake Victoria branch','3E06 6E10 6E11',[8],[6],'The restored branch leaves the metre-gauge line at Nakuru.'],
 ['Naivasha–Kisumu','New railway via Narok','3E12',[],[],'The new extension runs separately from the older Nakuru branch.'],
 ['Busia','Alternative crossing','5E21 5E22',[],[17],'The historical road reaches Iganga from Busia. The two border facilities have separate records.'],
 ['Tororo–Gulu','Northern Uganda','3E15 6E12',[9],[],'The rehabilitated railway branches north towards Gulu.'],
 ['Kagitumba–Kayonza','Alternative via Gabiro','4E20 4E21',[],[],'Two road contracts meet at Gabiro. Kayonza is also on the route from Rusumo.'],
 ['Huye–Kitabi','Southwest Rwanda','4E23',[],[],'Both corridors include this road towards Nyungwe. It lies beyond Kigali.'],
 ['Beni–Butembo','Eastern DR Congo','11E04 10E13 11E15',[],[],'The Kasindi feeder, border works and the road south from Beni have separate records.'],
 ['Nimule–Juba','South Sudan','4E27 10E14 5E29 5E30 6E36 6E37',[],[30],'This northern branch reaches South Sudan at the Elegu / Nimule crossing.']
 ],
 [
 ['Isaka–Mwanza','Lake Victoria branch','3E23 6E48',[5],[],'The rail branch runs north from Isaka. The Kigali comparison follows road west instead.'],
 ['Tabora–Kigoma','Lake Tanganyika','3E24 6E43 6E44 6E45',[6],[],'Kigoma lies west of Tabora on Lake Tanganyika.'],
 ['Uvinza–Musongati','Burundi via Malagarasi','3E25',[],[],'This route branches off the Tabora–Kigoma line.'],
 ['Mutukula–Masaka','Uganda approach','7E01 5E31',[],[19],'This road runs from the Tanzanian border into Uganda.'],
 ['Huye–Kitabi','Southwest Rwanda','4E23',[],[],'Both corridors include this road towards Nyungwe. It lies beyond Kigali.'],
 ['Mwaro–Gitega','Burundi road works','4E33 4E32',[],[13,14],'The RN18 works include two contracts meeting at Kibumbu.']
 ]
];
const copper={"corridors":[20,42],"main":[[["Lobito–Luau","Angolan concession","3S01",[1,2,3,4,5],[],"The concession covers the Angolan main line. Evidence of works does not establish how many kilometres are finished."],["Lobito–Huambo","Flood repairs","3S02",[1,2],[],"Freight resumed on the western section in June 2026. Huambo–Luau stayed open. The record covers emergency repairs within the concession area."],["Caála","Cold storage","6S12",[],[],"The interim cold store serves the corridor. Its opening does not establish that the proposed rail spur was built."],["Luau–Dilolo","Angola / DR Congo","",[7],[],"A historical rail crossing links the two systems. The atlas has no separately documented capital project on the border link itself."],["Dilolo–Kolwezi","Emergency rehabilitation","3S17",[6],[],"Only dispersed sections were reported under repair. The full route is a locator. The position of each work site remains uncertain."],["Lufupa–Kanzenze","Sleeper renewal","3S08",[],[],"This is a local renewal programme on the approach to Kolwezi. Its location cannot be used to apportion the later emergency works."],["Luilu–Kisanfu","DR Congo · track repairs","3S07",[],[],"The Luilu and Tenke works meet at Kisanfu. They are also listed on the North–South Corridor."],["Kisanfu–Tenke","DR Congo · reconstruction","3S06",[],[],"The archive uses the North–South trace here. The reported work length differs from the generalised line."]],[["Dar es Salaam","Port and terminals","5S27 5S28 5S29 10S40",[],[],"Berths, the entrance channel, the container yard and fuel handling have separate investment records."],["Dar es Salaam–Kapiri","TAZARA concession","10S42",[1,2,3,10,4,5,6,7,8,9],[],"The programme reaches New Kapiri Mposhi in Zambia. This atlas treats the connection onwards to the Copperbelt separately."],["Dar es Salaam","Railway control centre","3S14",[],[],"Construction of the control and training centres is distinct from renewal of the main line."],["Kongolo","Railway workshop","3S35",[],[],"The October 2026 observation covers workshop construction. The marker is a corridor reference."],["Tunduma–Nakonde","Tanzania / Zambia","5S30 5S31 4S64",[10],[11],"The two national facilities and the approach road have separate records. The one-stop arrangement predates the latest upgrade."],["Chambeshi","Railway bridge","3S27",[],[],"The repair reopened the line. The length of the closure cannot be used as the length of the work."],["New Kapiri Mposhi","Onward connection","",[],[],"This comparison ends at the TAZARA junction. The Livingstone–Ndola works appear under the North–South Corridor and are excluded from this total."]]],"other":[[["Caála","Cold-chain installation","6S12",[],[],"The containers belong to an interim installation. A future link to the railway is a separate issue."],["Lobito–Huambo","Continuity after flooding","3S02",[1,2],[],"Freight resumed after emergency repairs. This is separate from the long-term main-line rehabilitation."]],[["Dar es Salaam–Kibaha","Urban approaches","10S27 11S13 10S26",[],[1],"The three approach projects cover distinct road packages. The 2013 link extends beyond these works."],["Kwala","Inland container depot","6E39",[],[],"Kwala also serves the Central Corridor. Its inland logistics investment is separate from the port packages."],["Mbeya approach","TANZAM highway","4S63",[],[4],"This investment covers the Nsalanga–Ifisi section. The reference road indicates the wider corridor."],["Nakonde","Truck parks and weighing","6S23 6S24 6S32",[],[],"The two truck parks and the weigh-in-motion station have separate promoters and records."],["Nakonde–Isoka","T2 northern section","4S66 6S31",[],[5],"Road works and truck parking at Isoka are distinct packages."],["Isoka–Chinsali","T2 and truck park","4S65 6S30",[],[6],"Separate records cover the national road and the truck park."],["Chinsali–Mpika","T2 rehabilitation","4S67",[],[7],"The adjoining lots continue on either side of this section."],["Mpika–Serenje","T2 rehabilitation","4S68",[],[8],"This is the southernmost T2 upgrade in the comparison. The TAZARA record continues to New Kapiri Mposhi."]]]};
const pairRoutes=()=>jy.south?copper.corridors:[16,17];
const journeyState={south:false,tab:'main',before:false,year:2026,side:0,row:4,id:'3E05',quiet:false};
const jy=journeyState;
const journeyTabs={main:'To Kigali',branches:'Branches',review:'15 route checks'};
function journeyRows(i){
 if(jy.south)return (jy.tab==='main'?copper.main:copper.other)[i];
 if(jy.tab!=='review')return (jy.tab==='main'?journeyAxes:journeyBranches)[i];
 return [...journeyAxes[i],...journeyBranches[i]].flatMap(row=>row[2].split(' ').filter(id=>journeyChecks.has(id)).map(id=>{
  const p=project(id),name=featureOf(p).scope.split(',')[0].replace(/ (?:standard|metre)-gauge railway$/,'');
  return [name,journeyChecks.get(id).decision,id,[],[],row[5]]
 }))
}
function journeyLinks(i,row){
 const c=rte(pairRoutes()[i]);
 return [...row[3].map(n=>({name:c.railKey[n-1][0],lines:c.railKey[n-1][1].map(k=>c.rail[k]),type:'Railway'})),...row[4].map(n=>({name:c.roadKey[n-1][1],lines:c.roadKey[n-1][2].map(k=>c.roads[k]),type:'Highway'}))]
}
const journeyRecords=row=>row[2].split(' ').filter(Boolean).map(project).filter(p=>p&&stageAt(p,jy.year));
const journeyEntry=(back=false)=>back?'<button class="jy-launch" data-jy="return">← Back to '+(jy.south?'Copperbelt approaches':'routes to Kigali')+'</button>':'<div class="compare50"><span>Compare routes</span><button data-jy="open">Kigali</button><button data-jy="copper">Copperbelt</button></div>';
function journeyHash(push=false){
 const u=new URLSearchParams({tab:jy.tab,side:jy.side,row:jy.row});
 if(jy.id)u.set('work',jy.id);
 if(jy.before)u.set('before','1');
 if(jy.year<2026)u.set('through',jy.year);
 try{history[push?'pushState':'replaceState'](null,'',(jy.south?'#copperbelt&':'#journeys&')+u)}catch{}
}
function journeyLanding(u){
 if(!u.has('journeys')&&!u.has('copperbelt'))return false;
 jy.south=u.has('copperbelt');
 jy.tab=Object.hasOwn(journeyTabs,u.get('tab'))?u.get('tab'):'main';
 if(jy.south&&jy.tab==='review')jy.tab='main';jy.side=u.get('side')==='1'?1:0;
 const n=Number(u.get('row'));
 jy.row=u.has('row')&&Number.isInteger(n)&&journeyRows(jy.side)[n]?n:jy.tab==='main'&&!jy.south?4:0;
 jy.before=u.get('before')==='1'&&jy.tab!=='review';
 const year=Number(u.get('through'));
 jy.year=Number.isInteger(year)&&year>=2016&&year<=2026?year:2026;
 jy.id=u.get('work')||'';show('Journeys');return true
}
function journeyKind(p){
 if(!p)return 'gap';
 if(featureOf(p)?.form==='Route'&&p.xy.length>1)return 'line';
 if(endsOf(p).length)return 'ends';
 if(wider(p))return 'wide';
 return 'point'
}
const journeyKinds={line:'Matched route',ends:'Endpoints',wide:'Indicative / wider',point:'Reference point',gap:'No match',old:'2013 network'};
const journeyKey=k=>'<i aria-hidden="true" class="jy-sign jy-'+k+'"></i>';
function journeyStrip(i){
 const c=rte(pairRoutes()[i]),list=journeyRows(i);
 return '<section class="jy-strip"><header><h3>'+(jy.south&&i?'TAZARA':c.name.replace(' Corridor',''))+'</h3><span>'+(i?'Dar es Salaam':jy.south?'Angola':'Mombasa')+'</span></header><ol>'+list.map((row,j)=>{
  const records=journeyRecords(row),on=jy.side===i&&jy.row===j,p=on&&records.find(p=>p.id===jy.id)||records[0],links=journeyLinks(i,row);
  const k=jy.before?(links.length?'old':'gap'):journeyKind(p);
  const text=jy.before?(links.length?countOf(links.length,'archive link'):'No archive link'):(!p&&row[2]?'No record by '+jy.year:row[1]);
  return '<li><button data-jy="row" data-at="'+i+'-'+j+'" aria-pressed="'+on+'" aria-label="'+esc(c.name+' · '+row[0]+' · '+text+' · '+journeyKinds[k])+'"><span class="jy-number">'+String(j+1).padStart(2,'0')+'</span><span><b>'+esc(row[0])+'</b><small>'+esc(text)+'</small></span>'+journeyKey(k)+'</button></li>'
 }).join('')+'</ol><button class="link" data-profile="'+c.i+'">Full profile →</button></section>'
}
function journeyPage(){
 const groups=pairRoutes().map(n=>profileRecords(rte(n)).filter(p=>stageAt(p,jy.year)));
 const total=new Set(groups.flat()).size,shared=groups.flat().length-total;
 const modes=Object.entries(jy.south?{main:'Main routes',branches:'Local works'}:journeyTabs).map(([v,t])=>'<button data-jy="tab" data-v="'+v+'" aria-pressed="'+(v===jy.tab)+'">'+t+'</button>').join('');
 const rows=journeyRows(jy.side);if(!rows[jy.row])jy.row=0;
 const records=journeyRecords(rows[jy.row]);
 if(!records.some(p=>p.id===jy.id))jy.id=records[0]?.id||'';
 $('page').innerHTML=`<article id="journeys"><div class="editions50" role="group" aria-label="Compare routes"><button data-jy="open" aria-pressed="${!jy.south}">Kigali</button><button data-jy="copper" aria-pressed="${jy.south}">Copperbelt</button><a href="#railways">Railways across Africa →</a></div><div class="jy-intro"><div><h2 tabindex="-1">${jy.south?'Copperbelt approaches':'Two gateways to Kigali'}</h2><p>${jy.south?'Lobito towards Kolwezi and Tenke, and Dar es Salaam to New Kapiri Mposhi. The two routes end at different junctions.':'Follow selected investments from the coast. Each row opens the works, milestones and sources.'}</p></div><button data-jy="totals">Compare all ${total} investments · ${shared} shared →</button></div>
 <div class="jy-bar"><div role="group" aria-label="Routes">${modes}</div>
 <div role="group" aria-label="Compare periods"><button data-jy="before" aria-pressed="${jy.before}">Before · 2013</button><button data-jy="after" aria-pressed="${!jy.before}">After · 2016–${jy.year}</button></div>
 <label>Through <select id="jyThrough" ${jy.before?'disabled':''}>${Array.from({length:11},(_,n)=>'<option '+(2016+n===jy.year?'selected':'')+'>'+(2016+n)+'</option>').join('')}</select></label>
 <label><input id="jyQuiet" type="checkbox" ${motion()?'':'checked'} ${matchMedia('(prefers-reduced-motion: reduce)').matches?'disabled':''}> Reduce motion</label></div>
 <div class="jy-key">${(jy.before?['old','gap']:['line','ends','wide','point','gap']).map(k=>'<span>'+journeyKey(k)+journeyKinds[k]+'</span>').join('')}<span>${jy.before?'Historical links only. Services are unverified.':jy.tab==='review'?'15 distinct projects. Both columns include Huye–Kitabi.':'Symbols describe the selected work in each row.'}</span></div>
 <div class="jy-grid">${journeyStrip(0)}${journeyStrip(1)}<aside id="jyInfo" aria-label="Selected section"></aside></div>
 <dialog id="jyDialog" aria-label="Section evidence"></dialog>
 <p class="jy-end">The order is schematic. Sections may overlap. An unmatched section has no corresponding record in this view. The comparison includes all branches and counts shared investments once. ${jy.tab==='review'?'A verified route matches an existing named link. Partial verification can establish intermediate places without establishing a line.':''}</p></article>`;
 $('jyThrough').onchange=e=>{jy.year=+e.target.value;journeyPage();journeyHash();$('jyThrough').focus({preventScroll:true})};
 $('jyQuiet').onchange=e=>{jy.quiet=e.target.checked;if(jy.quiet)journeyDraw()};
 journeyDetail(false)
}
const journeySmall=()=>matchMedia('(max-width: 990px)').matches;
function journeyDetail(pop){
 const i=jy.side,row=journeyRows(i)[jy.row],records=journeyRecords(row),links=journeyLinks(i,row);
 const p=records.find(p=>p.id===jy.id)||records[0],dialog=$('jyDialog');
 jy.id=p?.id||'';
 const shell=journeySmall()&&pop||dialog.open?dialog:$('jyInfo');
 if(shell===dialog)$('jyInfo').replaceChildren();
 const r=journeyChecks.get(jy.id),f=p&&featureOf(p),k=journeyKind(p);
 const list=records.map(q=>'<option value="'+esc(q.id)+'" '+(q===p?'selected':'')+'>'+esc(q.name)+'</option>').join('');
 const people=role=>'<div class="jy-people"><strong>'+(role==='fund'?'Finance':'Works')+'</strong><div>'+(p[role].map(a=>'<button class="link" data-role="'+role+'" data-person="'+esc(a[0])+'">'+esc(a[0])+'</button>').join(' · ')||esc(p[role+'Gap']||'No name confirmed'))+'</div></div>';
 const urls=p?uniq([...(r?.urls||[]),...p.sources.map(x=>x[1]),...(f?.links?[p.road?geo.roadSource:railSource]:[])]):[];
 const sources=urls.map((u,j)=>link([(j+1)+' · '+u.split('/')[2],u])).join(' ');
 const oldLinks=links.map(l=>'<div class="jy-oldrow">'+symbol(l.type)+esc(l.name)+'</div>').join('');
 const mapCanvas='<canvas id="jyCanvas" role="img" aria-label="'+esc(row[0]+' · '+(jy.before?'2013 reference network':journeyKinds[k]))+'"></canvas>';
 const msg=jy.before?'2013 road links are solid and rail links dashed. Coverage can exceed the works.':k==='line'?(r?.decision==='Partly verified'?'Partial route · approximate. Rings mark stations':'Matched route · approximate'):k==='ends'?'Named endpoints only · no path inferred':k==='wide'?'Indicative extent · endpoints only':'Approximate reference point';
 shell.innerHTML=`<div class="jy-caption"><div><small>${rte(pairRoutes()[i]).name} · ${String(jy.row+1).padStart(2,'0')}</small><h3>${esc(row[0])}</h3></div>${shell===dialog?'<button class="icon-button" data-jy="close" aria-label="Close section">×</button>':''}</div>
 <p>${esc(row[5])}</p>
 ${jy.before?(links.length?mapCanvas+'<small>'+msg+'</small>'+oldLinks:'<p class="jy-note">No matching link in the selected 2013 archive.</p>')+'<p>'+link(['Rail archive',railSource])+' · '+link(['Road archive',geo.roadSource])+'</p><button class="primary" data-jy="after">See later works</button>':
 !p?'<p class="jy-note">'+(row[2]?'No milestone through '+jy.year+'. <button class="link" data-jy="latest">Show through 2026</button>':jy.south?'No separate works record here. The order of the stops is schematic.':'No line drawn. '+link(['Rwanda national road inventory',journeyChecks.get('4E22').urls[1]]))+'</p>':
 `<label class="jy-works">${countOf(records.length,'investment')} through ${jy.year}${records.length>1?'<select id="jyWork" aria-label="Choose investment">'+list+'</select>':''}</label>
 <h4>${symbol(p.type)}${esc(p.name)}</h4><div class="jy-tags">${tag(stageAt(p,jy.year))}${label(stageAt(p,jy.year))} · ${evidenceAt(p,jy.year).highest[0]} · ${p.id}</div>
 ${mapCanvas}<small>${msg}. Grey lines show the 2013 network.</small>
 <div class="jy-go"><button class="primary" data-jy="show">Map &amp; full record</button><button data-jy="timeline">Map timeline</button></div>
 <p class="jy-note">${r?'<strong>'+esc(r.decision)+'</strong> · '+esc(r.note):esc(f?.basis||p.note)}</p>
 ${people('fund')}${people('build')}
 <div class="jy-miles">${p.events.filter(e=>e[0]<=jy.year).map(([y,st,t])=>'<button data-jy="milestone" data-v="'+y+'">'+tag(st)+y+' · '+label(st)+' →</button><p>'+esc(t)+'</p>').join('')}</div>
 <details><summary>Sources · ${urls.length}</summary><div class="jy-sources">${sources}</div></details>`}`;
 if($('jyWork'))$('jyWork').onchange=e=>{jy.id=e.target.value;journeyDetail(true);journeyHash();journeyStripSync();$('jyWork')?.focus({preventScroll:true})};
 if(shell===dialog&&!dialog.open)dialog.showModal();
 shell.scrollTop=0;journeyDraw();
}
function journeyStripSync(){
 const el=document.querySelector('[data-jy="row"][aria-pressed=true]');if(!el||jy.before)return;
 const p=project(jy.id),k=journeyKind(p);
 el.lastElementChild.outerHTML=journeyKey(k);
 el.setAttribute('aria-label',el.getAttribute('aria-label').split(' · ').slice(0,-1).join(' · ')+' · '+journeyKinds[k])
}

function journeyDraw(){
 const el=$('jyCanvas');if(!el||!el.clientWidth||page!=='Journeys')return;
 const w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio||1,2);
 el.width=w*d;el.height=h*d;
 const ctx=el.getContext('2d');ctx.scale(d,d);
 const c=rte(pairRoutes()[jy.side]),row=journeyRows(jy.side)[jy.row],p=project(jy.id),k=journeyKind(p);
 const refs=journeyLinks(jy.side,row),lines=jy.before?refs.flatMap(l=>l.lines):k==='line'?fragments(p):[];
 const points=jy.before?[]:k==='ends'?endsOf(p).map(x=>x[1]):k==='wide'?[p.xy[0],p.xy.at(-1)]:k==='point'?p.xy:[];
 // URC assessment, p. 2, UTM 36N stations transformed to WGS 84.
 // Station signs remain separate from the interior archive fragment.
 const stations=!jy.before&&p?.id==='3E14'&&k==='line'?[['Kampala',[32.58875,.31228]],['Namanve',[32.67310,.35009]],['Mukono',[32.77146,.31712]]]:[];
 const bounds=[...lines.flat(),...points,...stations.map(a=>a[1])];if(!bounds.length)return;
 const xs=bounds.map(q=>q[0]),ys=bounds.map(q=>q[1]),a=Math.min(...xs),b=Math.max(...xs),e=Math.min(...ys),f=Math.max(...ys);
 const scale=Math.min((w-55)/Math.max(.03,b-a),(h-43)/Math.max(.033,f-e));
 const xy=([x,y])=>[w/2+(x-(a+b)/2)*scale,h/2-(y-(e+f)/2)*scale];
 function stroke(line,col,width,dash=[]){
  ctx.lineWidth=width;ctx.strokeStyle=col;ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(...xy(line[0]));
  for(let n=1;n<line.length;n++)ctx.lineTo(...xy(line[n]));ctx.stroke();ctx.setLineDash([])
 }
 function path(a){
  if(typeof a[0][0]==='number'){ctx.moveTo(...xy(a[0]));for(let j=1;j<a.length;j++)ctx.lineTo(...xy(a[j]))}
  else a.forEach(path)
 }
 ctx.fillStyle='#dfeeea';ctx.fillRect(0,0,w,h);ctx.fillStyle='#f6f7f3';ctx.strokeStyle='#bac9c2';ctx.lineWidth=1;
 for(const country of world.countries.features){
  const box=insetExtent(country);
  if(xy([box[0],box[1]])[0]>w||xy([box[0],box[1]])[1]<0||xy([box[2],box[3]])[0]<0||xy([box[2],box[3]])[1]>h)continue;
  ctx.beginPath();path(country.geometry.coordinates);ctx.fill('evenodd');ctx.stroke()
 }
 ctx.lineJoin='round';ctx.lineCap='round';
 if(!jy.before){
  c.roads.forEach(l=>stroke(l,'#c7d1ca',1.85));
  c.rail.forEach(l=>stroke(l,'#9babb0',1.55,[3,3]))
 }else refs.forEach(ref=>ref.lines.forEach(l=>stroke(l,ref.type==='Railway'?'#526e7f':'#9aada2',ref.type==='Railway'?2.4:3.7,ref.type==='Railway'?[4,4]:[])));
 const marks=[...points,...stations.map(a=>a[1])].map(xy);
 for(const [x,y] of marks){
  ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.lineWidth=2.7;
  ctx.fillStyle=k==='point'?'#176856':'#fff';ctx.strokeStyle=k==='point'?'#fff':k==='wide'?'#995c17':'#176856';ctx.fill();ctx.stroke()
 }
 const boxes=[],routePoints=lines.flat().map(xy);
 function name(title,coord){
  if(!coord)return;
  const [x,y]=xy(coord);ctx.font='600 11px Atlas, sans-serif';
  if(x<0||x>w||y<0||y>h)return;
  const width=ctx.measureText(title).width;
  for(const [left,top] of [[x+9,y+4],[x-width-9,y+4],[x-width/2,y-9],[x-width/2,y+18]]){
   if(left<4||left+width>w-4||top<12||top>h-4||boxes.some(([p,q,r])=>Math.abs(top-q)<15&&left<p+r+5&&p<left+width+5))continue;
   if(routePoints.some(([a,b])=>b>top-13&&b<top+5&&a>left-4&&a<left+width+4))continue;
   ctx.lineWidth=3.6;ctx.strokeStyle='#fff';ctx.strokeText(title,left,top);ctx.fillStyle='#294a42';ctx.fillText(title,left,top);boxes.push([left,top,width,title]);break
  }
 }
 stations.forEach(([n,coord])=>name(n,coord));
 if(!jy.before&&k==='line'){
  const names={'3E05':['Longonot','Malaba'],'3E06':['Nakuru','Kisumu'],'3E15':['Tororo','Gulu'],'4E10':['Kwa Jomvu','Mariakani'],'4E12':['Rironi','Gilgil'],'4E13':['Gilgil','Mau Summit'],'4E22':['Rusumo','Kayonza']}[p.id];
  if(names)for(let i=0;i<2;i++)name(names[i],p.xy.at(i?-1:0))
 }
 if(!jy.before&&k==='ends')endsOf(p).forEach(([n,coord])=>name(n,coord));
 if(!jy.before&&k==='point'&&pointName(p))name(pointName(p).split(',')[0].slice(0,28),points[0]);
 if(!jy.before&&k==='wide'){
  const n={'3E02':['Mombasa','Nairobi'],'3E03':['Nairobi','Naivasha'],'3E04':['Naivasha','Longonot'],'3E08':['Dar es Salaam','Tabora'],'3E09':['Dar es Salaam','Morogoro'],'4E31':['Lusahunga','Rusumo']}[p.id];
  n?.forEach((t,j)=>name(t,points[j]))
 }
 for(const city of c.cities)if(!boxes.some(b=>b[3]===city))name(city,geo.cities[city]);
 if(k!=='line'||jy.before)return;
 const pathColour='#0c7160';
 for(const l of lines)stroke(l,pathColour,3.8);
 if(!motion())return;
 // Animate an accent only over the recorded vertices of each fragment.
 const base=ctx.getImageData(0,0,el.width,el.height),start=performance.now();
 function travel(now){
  if(!el.isConnected||page!=='Journeys'||!motion())return;
  const t=Math.min(1,(now-start)/820);ctx.putImageData(base,0,0);
  if(t===1)return;
  for(const l of lines){
   const tail=Math.floor(Math.max(0,t*1.35-.35)*(l.length-1)),head=Math.ceil(Math.min(1,t*1.35)*(l.length-1));
   if(head>tail)stroke(l.slice(tail,head+1),'#d39338',4.6)
  }
  requestAnimationFrame(travel)
 }
 requestAnimationFrame(travel)
}
function journeyClick(b){
 const {jy:act,v,at}=b.dataset,modal=$('jyDialog')?.open;
 if(act==='open'||act==='copper'||act==='return'){
  if(act!=='return')Object.assign(jy,{south:act==='copper',tab:'main',id:'',year:2026,row:act==='copper'?0:4,side:0,before:false});
  if(page==='Analysis'&&lens==='Corridors'&&pairRoutes().every(n=>compareRoutes.includes(n)))jy.year=throughYear();
  if(page==='Map')try{history.replaceState(null,'','#'+mapParams())}catch{}
  journeyHash(true);show('Journeys');return
 }
 if(act==='close'){$('jyDialog').close();return}
 if(act==='row'){
  if(!jy.before){
   jy.id=journeyRecords(journeyRows(jy.side)[jy.row])[0]?.id||'';journeyStripSync()
  }
  [jy.side,jy.row]=at.split('-').map(Number);jy.id='';
  for(const el of document.querySelectorAll('[data-jy="row"]'))el.setAttribute('aria-pressed',el===b);
  journeyDetail(true);journeyHash();journeyStripSync();return
 }
 if(act==='totals'){
  compareRoutes=pairRoutes().slice();lab={};useSelection=false;compareThrough=jy.year;lens='Corridors';page='Analysis';
  try{history.pushState(null,'','#'+comparisonURL())}catch{}
  show('Analysis');return
 }
 if(['show','timeline','milestone'].includes(act)){
  const id=jy.id,p=project(id),full=act==='show';
  s={...defaults,route:pairRoutes()[jy.side],year:+v||jy.year,within:id};
  selected=id;spot=[];returnAnalysis=null;
  if(modal)$('jyDialog').close();
  try{history.pushState(null,'','#'+mapParams(false))}catch{}
  show('Map');if(full)showSheet();else closeSheet();
  fit(boundsOf(p),11);return
 }
 if(act==='tab'){
  jy.tab=v;jy.row=0;jy.id='';if(v==='review')jy.before=false
 }else if(act==='before'||act==='after'){
  jy.before=act==='before';if(jy.before&&jy.tab==='review'){jy.tab='main';jy.row=0;jy.id=''}
 }else if(act==='latest')jy.year=2026;
 if(modal)$('jyDialog').close();
 journeyPage();journeyHash();
 if(modal&&journeySmall())journeyDetail(true);
 else document.querySelector('[data-jy="'+act+'"]'+(v?'[data-v="'+v+'"]':''))?.focus({preventScroll:true})
}

function show(next){if(next!=='Analysis')briefing91=false;
 stop();const prev=page;page=next;
 if(prev==='Journeys'&&next!=='Journeys'){
  if($('jyDialog')?.open)$('jyDialog').close();
  if(location.hash.startsWith('#journeys')||location.hash.startsWith('#copperbelt'))try{history.pushState(null,'',page==='Map'?'#'+mapParams(false):'#'+page.toLowerCase())}catch{}
 }
 if(s.archive&&['Analysis','Dataset'].includes(page)){
  s={...defaults,route:s.route,region:s.region,section:s.section,type:'Railway',labels:s.labels};
  archiveLink()
 }
 if(prev==='Profile'&&page!=='Profile'&&new URLSearchParams(location.hash.slice(1)).has('profile')){
  try{history.pushState(null,'',page==='Map'?'#'+mapParams(false):'#'+page.toLowerCase())}catch{}
 }
 if(page!=='Analysis'&&(location.hash.startsWith('#compare=')||deepViews40[location.hash]||hubHash80()))try{history.replaceState(null,'',page==='Map'?'#'+mapParams(false):'#'+page.toLowerCase())}catch{}
 if(page!=='Profile'&&['#overview','#analysis','#dataset','#methods'].includes(location.hash)){
  try{history.replaceState(null,'',page==='Map'?'#'+mapParams(false):'#'+page.toLowerCase())}catch{}
 }
 const tab=page==='Journeys'?'Analysis':page==='Profile'?'Overview':page;
 if(page==='Analysis'&&prev!=='Analysis'){useSelection=false;compareBy=defaults.group;lab={};lens='Participation'}
 $('stage').hidden=page!=='Map';$('page').hidden=page==='Map';
 document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('active',b.dataset.page===tab);if(b.dataset.page===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 $('matches').hidden=true;$('search').value='';window.scrollTo(0,0);
 if(page==='Map'){
  if(!map){initMap();update();fitInitial();boot=false;draw()}
  else{map.invalidateSize({pan:false});update()}
  return
 }
 if(motion()&&page!==prev)$('page').animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'});
 shown=all.filter(p=>match(p));if(prev!=='Dataset'){datasetQ='';tableFunding=''}
 if(page==='Journeys'){journeyPage();$('journeys').querySelector('h2').focus({preventScroll:true})}else if(page==='Dataset')dataset();else if(page==='Analysis')analysis();else if(page==='Overview')overview();else if(page==='Profile'){
  profile();$('page').querySelector('.profile h2').focus({preventScroll:true})
 }else methods()
}
function stats(arr){return '<div class="statrow">'+arr.map(([n,t])=>'<span><strong>'+n+'</strong>'+t+'</span>').join('')+'</div>'}
// A section is a documented link to an investment, never a spatial clip.
// A package may belong to several sections and several corridors.
const sectionFor=(c,id)=>c?.secs.find(sec=>sec[0]===id);
const profileRecords=(c,section='')=>all.filter(p=>p.c.includes(c.i)&&(!section||p.secs.includes(section)));
const countOf=(n,unit)=>n+' '+unit+(n===1?'':'s');
function coverage(c){
 const rows=profileRecords(c);
 return c.secs.map(([id,area,note,leads])=>({id,area,note,leads,n:rows.filter(p=>p.secs.includes(id)).length}));
}
function sectionControls(c){
 const secs=coverage(c),sec=secs.find(x=>x.id===s.section);
 return field('Section','section',[['','Whole corridor'],...secs.map(x=>[x.id,x.area])])+
 `<div class="profile-access"><button class="link" data-profile="${c.i}" data-sec="${esc(s.section)}">Corridor profile ${svg('M4 12h16m-6-6 6 6-6 6')}</button>${link(['Corridor source',c.src[1]])}</div>`+
 (sec&&!sec.n?'<p class="hint">The map shows the wider corridor.</p>':'')
}
// Coverage counts unique investments by corridor section across the full window.
// A filtered view with zero matches cannot remove the underlying evidence.
const initialCoverage='added';
let coverageTab=initialCoverage;
const checkedSection=id=>geo.review.sectionReview.find(row=>row.id===id);
function sectionIndex(){
 const assigned=new Map();
 for(const p of all)for(const id of p.secs){
   if(!assigned.has(id))assigned.set(id,new Set());
   assigned.get(id).add(p.id)
 }
 return geo.corridors.flatMap(c=>c.secs.map(([id,area,note,leads])=>{
  const ids=[...(assigned.get(id)||[])],r=checkedSection(id);
  return {c,id,area,note,leads,ids,n:ids.length,r}
 }))
}
function reviewSources81(r){
 return '<div class="refs81">'+r.urls.map((u,i)=>link([r.labels[i],u])).join('')+'</div>'
}
function status81(r){
 return r.added?'<strong class="status81">'+esc(r.result)+'</strong>':''
}
function reviewText81(r){
 return '<p>'+esc(r.note)+'</p><p><b>'+(r.added?'Scope':'Next check')+'</b> · '+esc(r.next)+'</p>'+reviewSources81(r)
}
function exportSections81(){
 const rows=sectionIndex().map(({c,id,area,note,leads,ids,n,r})=>{
  const s=geo.sparse[id];
  return [id,area,c.name,n,ids.join(' | '),n===0?'Open':n===1?'One investment':'Multiple investments',r?.date,r?.result,r?.added,r?.note||s?.note||note,r?.next,(r?.urls||s?.urls||[]).join(' | '),leads.map(a=>a[0]).join(' | '),leads.flatMap(a=>a[2].map(z=>z[1])).join(' | '),c.src[1],s?.check91?.note||'',(s?.check91?.urls||[]).join(' | '),'https://lamarque-mapping.github.io/Transport-Corridors/#profile='+c.i+'&section='+id]
 });
 export50('Corridor_section_coverage_2016-2026',[['section','area','corridor','investment_count','investment_ids','coverage','section_review_date','result','record_added','evidence','follow_up_or_scope','review_sources','excluded_leads','lead_sources','corridor_source','follow_up_review','review_links','profile'],...rows])
}
function sectionBoard81(){
 const data=sectionIndex(),empty=data.filter(z=>!z.n),one=data.filter(z=>z.n===1),found=data.filter(z=>z.r?.added);
 const choices=[['added','New coverage',found],['all','All sections',data],['single','One record',one],['open','No records',empty]];
 const tabs=choices.map(([key,label,rows])=>'<button data-coverage="'+key+'" aria-pressed="'+(coverageTab===key)+'">'+label+' <b>'+rows.length+'</b></button>').join('');
 const rows=choices.find(([k])=>k===coverageTab)[2],full=coverageTab==='all';
 const detail=({c,id,area,r,n,ids,note})=>{
  const title='<button class="link" data-profile="'+c.i+'" data-sec="'+esc(id)+'">'+esc(area)+' · '+esc(c.name)+'</button>';
  if(full)return '<li>'+title+'<span>'+countOf(n,'record')+'</span></li>';
  if(coverageTab==='single'){
   const p=project(ids[0]);
   return '<li><div>'+title+'<small>'+esc(p.name)+'</small></div><button data-insight="'+p.id+'">Map</button></li>'
  }
  return '<article><div>'+status81(r)+'<small>'+esc(area)+' · '+esc(id)+'</small></div><h4>'+esc(r.title)+'</h4>'+title+reviewText81(r)+
    (r.added?'<button class="quiet" data-insight="'+r.added+'">View investment on map</button>':'')+'</article>'
 };
 const hint=coverageTab==='added'?'First records for previously empty sections. Each covers a specific site or approach.':coverageTab==='single'?'These sections include the newly covered ones. A single record gives only a partial picture.':full?'Select a section to see the records and leads behind its count.':'The notes explain which dates still need confirmation.';
 const list=coverageTab==='single'||full?'ul':'div';
 return '<section id="coverage81" aria-label="Corridor section evidence"><header><div><h3>Section coverage</h3><span>All corridors · 2016–2026 · Independent of the filters above</span></div><button data-act="coverageCSV">All sections CSV</button></header>'+
 '<div class="track81" aria-hidden="true"><i style="flex:'+(data.length-one.length-empty.length)+'"></i><i style="flex:'+one.length+'"></i><i style="flex:'+empty.length+'"></i></div>'+
 '<div class="tabs81" role="group" aria-label="Show sections">'+tabs+'</div><p aria-live="polite"><b>'+(data.length-empty.length)+' of '+data.length+' sections have records.</b> '+hint+'</p>'+
 '<'+list+' class="list81 '+coverageTab+'">'+rows.map(detail).join('')+'</'+list+'>'+
 '<footer>Reviewed '+dated40(geo.review.checked)+' · A shared project counts once in the atlas. <a href="#research?review=Section+additions">Inspect all four additions</a></footer></section>'
}
function switchCoverage81(tab){
 coverageTab=tab;$('coverage81').outerHTML=sectionBoard81();
 $('coverage81').querySelector('[data-coverage="'+tab+'"]').focus({preventScroll:true})
}

function sectionNotes(x){
 const r=checkedSection(x.id);

 return `<details class="section-notes"><summary>${esc(x.area)} · ${countOf(x.n,'investment')}${x.leads.length?' · '+countOf(x.leads.length,'lead'):''}</summary>
 ${r?`<div class="review81">${status81(r)}${reviewText81(r)}</div>`:`<p class="hint">${esc(x.note)}</p>${sparseReview(x.id)}`}${section91(x.id)}${x.leads.map(([name,reason,urls])=>`<div class="lead"><b>${esc(name)}</b><p>${esc(reason)}</p>${urls.map(link).join(' ')}</div>`).join('')}</details>`
}
function sections(c){
 return '<div class="section"><h3>Section evidence · All years</h3>'+coverage(c).filter(x=>!s.section||s.section===x.id).map(sectionNotes).join('')+'</div>'
}

function overview(){
 const entries=geo.corridors.map(c=>({c,secs:coverage(c),n:profileRecords(c).length}));
 const represented=entries.reduce((a,e)=>a+e.secs.filter(x=>x.n).length,0);
 const total=entries.reduce((a,e)=>a+e.secs.length,0);
 $('page').innerHTML=`<div class="pagetop"><div><h2>Corridor profiles</h2><p>Explore investment by section and year, or open a corridor on the map.</p></div><div class="action"><button data-routes="0">Compare corridors</button><button data-page="Methods">Sources &amp; method</button><button data-page="Map" class="primary">Return to map</button></div></div>`+
 stats([[entries.length,'Trade corridors'],[all.length,'Investments'],[all.filter(p=>p.type==='Railway').length,'Rail investments'],[geo.ports.length,'Reference seaports'],[new Set(all.flatMap(p=>p.sources.map(s=>s[1]))).size,'Source links']])+
 ` ${links40()} <div class="reach81"><b>${represented} of ${total} sections have records</b>
 <a href="#evidence">Explore section coverage →</a></div>
 <p class="index-note">2016–2026 · Investments that serve several corridors appear in each profile and count once in the atlas total.</p>
 <div class="overview">${uniq(entries.map(e=>e.c.region)).map(r=>`<div class="section"><h3>${esc(r)}</h3>${entries.filter(e=>e.c.region===r).map(({c,n,secs})=>`<div class="route"><small>${esc(c.code)}</small><div>
 <button class="link" data-profile="${c.i}">${esc(c.name)}</button>
 <small>${countOf(n,'investment')} · ${countOf(secs.length,'section')}</small></div>
 <button class="quiet" data-route="${c.i}" aria-label="Map ${esc(c.name)}">Map</button></div>`).join('')}</div>`).join('')}</div>`
}

let profileId=0,profileSection='',profileYear=0;
function readProfile(params){
 const id=Number(params.get('profile')),c=Number.isInteger(id)&&id>0&&rte(id);
 if(!c)return false;
 profileId=id;profileSection=sectionFor(c,params.get('section'))?.[0]||'';
 const y=Number(params.get('year'));
 profileYear=Number.isInteger(y)&&y>=2016&&y<=2026?y:0;
 return true
}
function profileParams(){
 const params=new URLSearchParams({profile:profileId});
 if(profileSection)params.set('section',profileSection);
 if(profileYear)params.set('year',profileYear);
 return params
}
function setProfileHash(push=false){
 try{history[push?'pushState':'replaceState'](null,'','#'+profileParams())}catch{}
}
function openProfile(id,sec=''){
 if(page==='Overview')try{history.replaceState(null,'','#overview')}catch{}
 if(page==='Map')try{history.replaceState(null,'','#'+mapParams())}catch{}
 profileId=id;profileSection=sectionFor(rte(id),sec)?.[0]||'';
 profileYear=page==='Map'&&s.route===id&&s.one?s.year:0;
 setProfileHash(page!=='Profile');show('Profile')
}
function mapProfile(id=''){
 const c=rte(profileId);
 s={...defaults,route:c.i,region:c.region,section:profileSection,one:!!profileYear,year:profileYear||2026};
 selected='';spot=[];panelKey='';closeSheet();
 if(id)openProject(id,true);
 else{
  const loaded=!!map;show('Map');
  if(loaded){if(profileYear&&shown.length)fitResults();else fitArea()}
 }
}
function choosePeriod(y){
 profileYear=y&&y===profileYear?0:y;
 refreshProfile('[data-period="'+y+'"]')
}
function refreshProfile(focus){
 setProfileHash();profile();$('page').querySelector(focus)?.focus({preventScroll:true})
}
function profileTimeline(rows){
 const bins=Array.from({length:11},(_,i)=>({year:2016+i,total:0,Financed:0,Construction:0,Completed:0}));
 for(const p of rows)for(const [y,k] of p.events){bins[y-2016][k]++;bins[y-2016].total++}
 const max=Math.max(1,...bins.map(b=>b.total));
 const chosen=bins[profileYear-2016];
 return `<div class="timeline-heading"><h3>Investment milestones</h3><button data-period="0" aria-pressed="${!profileYear}">All years</button></div>
 <div class="profile-legend">${stages.map(k=>`<span>${tag(k)}${k==='Financed'?'Financing':k==='Completed'?'Completion':k}${chosen?' <b>'+chosen[k]+'</b>':''}</span>`).join('')}</div>
 <div class="profile-bars">${bins.map(b=>{
 const msg=b.year+' · '+countOf(b.total,'milestone')+' · '+stages.map(k=>label(k)+' '+b[k]).join(' · ');
 return `<button data-period="${b.year}" title="${msg}" aria-label="${msg}" aria-pressed="${profileYear===b.year}" ${b.total||profileYear===b.year?'':'disabled'}>
 <span class="column"><b>${b.total||'–'}</b>${stages.slice().reverse().map(k=>b[k]?`<i style="height:${b[k]*78/max}%;background:${colour(k)}"></i>`:'').join('')}</span>
 <span class="bar-year"><span>20</span>${b.year%100}</span></button>`
 }).join('')}</div>
 <p class="chart-caption">${chosen?'The key shows milestone counts for '+profileYear+'.':'Select a year to see its milestones.'} One investment can have several milestones in a year.</p>`
}

function profileEntry(p){
 const events=p.events.filter(e=>!profileYear||e[0]===profileYear);
 const stage=stageAt(p,profileYear||2026);
 const people=k=>p[k].map(a=>esc(a[0])+' ('+esc(a[1])+')').join(' · ')||esc(p[k+'Gap']);
 return `<details class="entry"><summary>${symbol(p.type)}<span><b>${esc(p.name)}</b><small>${esc(p.country)} · ${esc(p.type)}${p.work==='Unclassified'?'':' · '+esc(p.work)}</small></span>
 <span class="events">${events.map(([y,k])=>`<span>${tag(k)}${y} · ${label(k)}</span>`).join('')}</span></summary>
 <div class="entry-body"><div class="entry-actions"><strong>${esc(p.id)} · Highest stage through ${profileYear||2026} · ${label(stage)}</strong>
 <button class="quiet" data-locate="${esc(p.id)}">View on map</button></div>
 ${railDetail(p)}${moreDetail(p)}${events.map(([y,k,t])=>`<p><b>${y} · ${label(k)}</b> ${esc(t)}</p>`).join('')}
 <dl><dt>Financiers</dt><dd>${people('fund')}</dd><dt>Contractors</dt><dd>${people('build')}</dd><dt>Funding</dt><dd>${fundingWarning(p)}${fundingDetails(p)}${fundingChecks(p)}</dd><dt>Sources</dt><dd>${p.sources.map((v,i)=>link([(i+1)+' · '+v[0],v[1]])).join(' ')}</dd></dl></div></details>`
}
function profile(){
 const c=rte(profileId),secs=coverage(c),sec=secs.find(x=>x.id===profileSection);
 const full=profileRecords(c),rows=profileRecords(c,profileSection);
 const visible=rows.filter(p=>!profileYear||p.events.some(e=>e[0]===profileYear))
 .sort((a,b)=>(profileYear?0:b.events.at(-1)[0]-a.events.at(-1)[0])||a.name.localeCompare(b.name));
 const milestones=visible.reduce((sum,p)=>sum+p.events.filter(e=>!profileYear||profileYear===e[0]).length,0);
 const review=sec?[sec]:secs,leads=review.reduce((sum,x)=>sum+x.leads.length,0);
 const sectionButton=(id,name,n)=>`<button data-section="${esc(id)}" aria-pressed="${id===profileSection}"><span>${esc(name)}</span><b>${n}</b></button>`;
 const title=sec?sec.area:'Whole corridor';
 const gap=sec&&!sec.n;
 const note=gap?'The available sources do not establish a qualifying investment date for this section in 2016–2026.':'No investment has a recorded milestone here in '+profileYear+'.';
 $('page').innerHTML=`<article class="profile">
 <div class="profile-head"><div><div class="trail"><button class="link" data-page="Overview">${svg('M20 12H4m6-6-6 6 6 6')} All corridors</button><span>${esc(c.region)} · ${esc(c.code)}</span></div>
 <h2 tabindex="-1">${esc(c.name)}</h2></div>
 <div class="action"><button data-routes="${c.i}">Compare corridors</button><button data-act="copyProfile">Copy profile link</button><button class="primary" data-act="mapProfile">View on map ${svg('M4 12h16m-6-6 6 6-6 6')}</button></div></div>
 <div class="profile-layout"><div class="section-nav">
 <div class="profile-subhead"><h3>Sections</h3><span>2016–2026</span></div>
 <div class="section-choices">${sectionButton('','Whole corridor',full.length)}${secs.map(x=>sectionButton(x.id,x.area,x.n)).join('')}</div>
 <div class="compact-choices">${select('profileArea',[['','Whole corridor · '+full.length],...secs.map(x=>[x.id,x.area+' · '+x.n])],profileSection,'Profile section')}</div>
 <p class="chart-caption">Investments spanning sections count once in each section and once in the corridor total.</p></div>
 <aside class="profile-evidence">
 <button class="locator" aria-label="Open ${esc(c.name)} on map" data-act="mapProfile"><canvas id="locator" aria-hidden="true"></canvas></button>
 <div class="mini-caption">${visible.length?'Approximate investment locations':'Corridor context'} · Natural Earth</div>
 <button class="link rail-open" data-act="profileRail">Historic railways ${svg('M4 12h16m-6-6 6 6-6 6')}</button>
 <div class="profile-subhead"><h3>Section evidence</h3>${link(['Corridor source',c.src[1]])}</div>
 <p class="chart-caption">${leads?countOf(leads,'open lead')+' excluded from the investment counts.':'No open leads listed.'}</p>
 ${review.map(sectionNotes).join('')}</aside>
 <div class="profile-main">
 ${rows.length?`<section class="milestones">${profileTimeline(rows)}</section>`:''}
 <section class="profile-register">
 <div class="profile-subhead" aria-live="polite"><h3>${esc(title)} · ${profileYear||'2016–2026'}</h3>
 <span>${countOf(visible.length,'investment')} · ${countOf(milestones,'milestone')}</span></div>
 ${visible.length?`<div class="profile-mix">${types.map(t=>[t,visible.filter(p=>p.type===t).length]).filter(([,n])=>n).map(([t,n])=>`<span>${symbol(t)} ${t} <b>${n}</b></span>`).join('')}</div>
 <div class="finance-note">${visible.filter(p=>p.fund.length).length} with a named financier · ${visible.filter(p=>p.build.length).length} with a named contractor · ${visible.filter(p=>p.money.length).length} with a reported amount</div>
 <p class="chart-caption">Open an investment for ${profileYear?'that year’s milestones, ':''}finance, contractors and sources. ${profileYear?'Financial details cover the full project.':''}</p>
 ${visible.map(profileEntry).join('')}`:`<div class="no-profile-rows">${gap?'':'<h3>No recorded milestone</h3>'}<p>${note}</p>
 ${gap?`<div class="review81">${status81(checkedSection(sec.id))}${reviewText81(checkedSection(sec.id))}</div>${section91(sec.id)}<button data-section="">See whole corridor</button> <a class="link" href="#evidence">Section coverage</a>`:'<button data-period="0">Show all years</button>'}</div>`}</section></div></div></article>`;
 drawLocator(c,visible);
 if(gap){
  const detail=$('page').querySelector('.section-notes');
  detail.querySelector('.review81')?.remove();
  if(sec.leads.length){detail.querySelector('summary').textContent='Excluded leads · '+sec.leads.length;detail.open=false}
  else detail.remove()
 }
}

// Keep a constant corridor extent when comparing sections. Plot only supplied
// coordinates. The points in c.axis describe bounds, never a path to connect.
const insetBounds=new WeakMap();
function insetExtent(f){
 if(insetBounds.has(f))return insetBounds.get(f);
 const b=[Infinity,Infinity,-Infinity,-Infinity];
 function visit(a){
  if(typeof a[0]==='number'){
   b[0]=Math.min(b[0],a[0]);b[1]=Math.min(b[1],a[1]);b[2]=Math.max(b[2],a[0]);b[3]=Math.max(b[3],a[1])
  }else a.forEach(visit)
 }
 visit(f.geometry.coordinates);insetBounds.set(f,b);return b
}
function profileLocator(){
 const c=rte(profileId);
 drawLocator(c,profileRecords(c,profileSection).filter(p=>!profileYear||p.events.some(e=>e[0]===profileYear)))
}
function drawLocator(c,records,canvas=$('locator'),tone='#176e60'){
 const ctx=canvas.getContext('2d');
 const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,window.devicePixelRatio||1);
 if(!w||!h||!ctx)return;
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
 const extent=c.axis.flat().concat(c.rail.flat(),profileRecords(c).flatMap(boundsOf));
 const xs=extent.map(a=>a[0]),ys=extent.map(a=>a[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const cos=Math.cos(Math.PI*(y0+y1)/360),scale=Math.min((w-48)/Math.max(.1,(x1-x0)*cos),(h-38)/Math.max(.1,y1-y0));
 const xy=([x,y])=>[w/2+(x-(x0+x1)/2)*cos*scale,h/2-(y-(y0+y1)/2)*scale];
 function path(points){
  ctx.moveTo(...xy(points[0]));
  for(let i=1;i<points.length;i++)ctx.lineTo(...xy(points[i]))
 }
 function trace(coords){
  if(typeof coords[0][0]==='number')path(coords);
  else coords.forEach(trace)
 }
 ctx.fillStyle='#f9faf7';ctx.strokeStyle='#b8c9c4';ctx.lineWidth=.85;ctx.lineJoin='round';
 for(const layer of [world.countries,world.disputed]){
  if(layer===world.disputed)ctx.setLineDash([4,3]);
  for(const f of layer.features){
   const b=insetExtent(f);
   if(b&&(xy([b[0],b[1]])[0]>w||xy([b[2],b[3]])[0]<0||xy([b[0],b[1]])[1]<0||xy([b[2],b[3]])[1]>h))continue;
   ctx.beginPath();trace(f.geometry.coordinates);if(layer===world.countries)ctx.fill('evenodd');ctx.stroke()
  }
 }
 ctx.setLineDash([]);ctx.lineWidth=1.35;ctx.strokeStyle='#9dafaa';
 for(const points of c.roads){ctx.beginPath();path(points);ctx.stroke()}
 ctx.setLineDash([4,3]);ctx.strokeStyle='#657f8d';
 for(const points of c.rail){ctx.beginPath();path(points);ctx.stroke()}
 ctx.setLineDash([]);
 ctx.strokeStyle=tone;ctx.lineWidth=2.3;ctx.lineCap='round';
 for(const p of records)if(p.xy.length>1){ctx.beginPath();for(const line of fragments(p))path(line);ctx.save();if(wider(p))ctx.setLineDash([4,3]);ctx.stroke();ctx.restore()}
 ctx.lineWidth=1.3;ctx.strokeStyle='#fff';ctx.fillStyle=tone;
 for(const p of records)if(p.xy.length===1){ctx.beginPath();ctx.arc(...xy(p.xy[0]),3.3,0,Math.PI*2);ctx.fill();ctx.stroke()}
 const boxes=[];
 ctx.font='600 12px Atlas, sans-serif';ctx.lineWidth=3.5;ctx.fillStyle='#244e46';
 for(const name of uniq([...keyCities.filter(n=>c.cities.includes(n)),...c.cities])){
  if(!geo.cities[name])continue;
  const [x,y]=xy(geo.cities[name]),width=ctx.measureText(name).width;
  if(x<4||x>w-4||y<5||y>h-6)continue;
  const left=x+6+width>w-4?x-width-6:x+6;
  if(left<3||boxes.some(([a,b,d])=>Math.abs(y-b)<18&&left<a+d+9&&left+width+9>a))continue;
  boxes.push([left,y,width]);ctx.strokeText(name,left,y+4);ctx.fillText(name,left,y+4);
  if(boxes.length>=6)break
 }
}


function sub(){return esc([s.route?rte(s.route).name:s.region,sectionFor(rte(s.route),s.section)?.[1],rng(),railwayView()?changeTitle():s.type,s.railTag,s.work,label(s.stage),s.party,s.within?'Within selection':''].filter(Boolean).join(' · '))}
// Analysis owns its scope and grouping. Reading a chart never changes the map.
let useSelection=false, compareBy=1;
function currentSelection(){
 const matches=all.filter(p=>match(p));
 return selected?matches.filter(p=>p.id===selected):spot.length?matches.filter(p=>spot.includes(p.id)):matches
}
let lab={},lens='Participation',sets=[];
const figures=p=>geo.money[p.id],figure=p=>figures(p).find(f=>f.comparable);
const compact=n=>new Intl.NumberFormat('en-GB',{notation:'compact',maximumSignificantDigits:3}).format(n);
const where=p=>featureOf(p)||p.facility;
const evidenceFlag=p=>p.audit?'Follow-up review':p.delivery==='Added later'?'Outside delivery review':p.delivery;
const costClass=p=>{const f=figure(p);return !f?p.money.length?'Amount excluded':'No figure':f.usd<1e7?'Under $10m':f.usd<1e8?'$10m to <$100m':f.usd<1e9?'$100m to <$1bn':'$1bn and above'};
function indexEvidence(){
 Object.assign(colours,{'Supported figure':'#116959','Qualified figures only':'#347da8','Awaiting resolution':'#aa612d','No amount recorded':'#9ba9ad','Under $10m':'#83bba6','$10m to <$100m':'#2e917e','$100m to <$1bn':'#16667a','$1bn and above':'#303e75','No figure':'#b8c5c6','Amount excluded':'#9e7d59','Follow-up review':'#97507e','Stage supported':'#16796c','Partial evidence':'#bd662d','Outside delivery review':'#879997'});
 colours['Completion recorded']='#b5c6c1';
 for(let i=2016;i<=2026;i++)colours['Last report · '+i]=['#7c3e24','#954829','#a6592e','#b86e34','#ba8434','#c69b42','#a69745','#7d9455','#57947d','#317e71','#155b54'][i-2016];
 for(const p of all){p.milestoneAge=age40(p);p.costBand=costClass(p);p.quality=evidenceFlag(p)}
}
const sourcesFor=urls=>urls.map((u,i)=>link(['Source '+(i+1),u])).join(' · ');
let compareRoutes=[16,17],compareThrough=2026,returnAnalysis=null;
const comparisonPalette=['#146d5c','#436fa2','#9c6435','#795c99'];
const timeOptions=()=>Array.from({length:11},(_,i)=>[2026-i,'Through '+(2026-i)]);
const throughYear=()=>Math.min(compareThrough,useSelection?s.year:2026);
const distinctScope=rows=>rows.filter(p=>p.events[0][0]<=throughYear()&&p.c.some(n=>compareRoutes.includes(n)));
const sharedScope=rows=>rows.filter(p=>p.c.filter(n=>compareRoutes.includes(n)).length>1);
const ratio=(n,total)=>total?Math.round(n*100/total)+'%':'–';
const bothOrigins=p=>p.originStatus==='Both roles identified';
const placed=p=>!['Named place','Corridor reference'].includes(where(p).form);
const aff=(p,role,k)=>p.affiliations[role].includes(k);
const listButton=(rows,copy,colour='',cl='link')=>`<button class="${cl}" ${rows.length?setAttr(rows):'disabled'} ${colour?'data-colour="'+colour+'"':''}>${copy}</button>`;
function comparisonURL(){
 const u=new URLSearchParams({compare:compareRoutes.join(','),year:throughYear()});
 if(lab.labCountry)u.set('country',lab.labCountry);
 if(lab.labKind)u.set('asset',lab.labKind);if(briefing91)u.set('brief','1');
 return u
}
function compareLanding(params){
 if(!params.has('compare'))return false;
 const a=uniq(params.get('compare').split(',').map(Number)).filter(n=>Number.isInteger(n)&&n>=1&&n<=geo.corridors.length);
 if(a.length<2||a.length>4)return false;
 compareRoutes=a;briefing91=a.length===2&&params.get('brief')==='1'; const y=+params.get('year');
 compareThrough=Number.isInteger(y)&&y>=2016&&y<=2026?y:2026;
 const country=params.get('country'),kind=params.get('asset');
 page='Analysis';lens='Corridors';useSelection=false;lab={};
 if(country&&all.some(p=>origins(p).includes(country)))lab.labCountry=country;
 if(kind&&all.some(p=>p.type===kind||subject(p)===kind))lab.labKind=kind;
 show('Analysis');return true
}
function compareFrom(n){briefing91=false;
 const others=compareRoutes.filter(v=>v!==n);
 compareRoutes=n?[n,others[0]||(n===16?17:16)]:[16,17];
 lab={};useSelection=false;compareThrough=2026;page='Analysis';lens='Corridors';show('Analysis')
}
function compareControls(){
 const eligible=geo.corridors.slice().sort((a,b)=>a.name.localeCompare(b.name));
 return `<div class="route-control"><div class="route-choose" style="--cols:${compareRoutes.length}">${compareRoutes.map((n,i)=>`<div style="--r:${comparisonPalette[i]}"><span class="r-dot"></span>${select('routeSlot'+i,eligible.filter(c=>c.i===n||!compareRoutes.includes(c.i)).map(c=>[c.i,c.name]),n,'Corridor '+(i+1))}${compareRoutes.length>2?`<button class="remove-c" data-drop="${i}" aria-label="Remove ${esc(rte(n).name)}">×</button>`:''}</div>`).join('')}</div>
 ${compareRoutes.length<4?select('addRoute',[['','+ Add corridor'],...eligible.filter(c=>!compareRoutes.includes(c.i)).map(c=>[c.i,c.name])],'','Add corridor'):''}</div>`
}
function compareRows(records){
 const rows=distinctScope(records),shared=sharedScope(rows);
 const groups=compareRoutes.map(n=>({c:rte(n),list:rows.filter(p=>p.c.includes(n))}));
 return {rows,shared,groups}
}
function companyReach(groups,rows,role){
 const parties=rank(rows,role,0).filter(([k])=>k!=='Unconfirmed').map(([name])=>{
  const list=rows.filter(p=>p[role].some(x=>x[0]===name));
  const counts=groups.map(({c})=>list.filter(p=>p.c.includes(c.i)));
  return {name,list,counts,reach:counts.filter(l=>l.length).length}
 }).filter(a=>a.reach>1).sort((a,b)=>b.reach-a.reach||b.list.length-a.list.length);
 if(!parties.length)return '<p>No matching names on two or more selected routes.</p>';
 const line=({name,list,counts})=>`<button class="common-party" ${setAttr(list)}><span>${esc(name)}</span><span class="party-route">${counts.map((ls,i)=>`<span title="${esc(groups[i].c.name)}" aria-label="${esc(groups[i].c.name)} · ${ls.length}" style="--r:${comparisonPalette[i]}">${ls.length||'–'}</span>`).join('')}</span><b>${list.length}</b></button>`;
 return parties.slice(0,6).map(line).join('')+(parties.length>6?`<details><summary>${parties.length-6} more</summary>${parties.slice(6).map(line).join('')}</details>`:'')
}
function comparison(records){
 const {rows,shared,groups}=compareRows(records),year=throughYear();
 const total=groups.reduce((a,g)=>a+g.list.length,0);
 const yAxis=Array.from({length:year-2015},(_,i)=>i+2016);
 const peaks=groups.map(({list})=>yAxis.map(y=>list.filter(p=>p.events[0][0]===y)));
 const high=Math.max(1,...peaks.flat().map(a=>a.length));
 const cols=groups.length,sim=groups.map(g=>g.list.length);
 const line=(name,fn,mode='')=>`<div class="metric-line"><span>${esc(name)}</span>${groups.map(({c,list},i)=>{const a=list.filter(fn),w=list.length?a.length/list.length:0;
  return `<button ${a.length?setAttr(a):'disabled'} ${mode?'data-colour="'+mode+'"':''} aria-label="${esc(c.name)} · ${esc(name)} · ${a.length} of ${list.length}" style="--r:${comparisonPalette[i]}"><i><em style="width:${100*w}%"></em></i><b>${a.length}</b><small>${ratio(a.length,list.length)}</small></button>`}).join('')}</div>`;
 const title=`<div class="compare-cards" style="--cols:${cols}">${groups.map(({c,list},i)=>`<section style="--r:${comparisonPalette[i]}"><button class="link c-title" data-profile="${c.i}">${esc(c.name)}</button><div>${listButton(list,`<strong>${list.length}</strong> investments`)} <span>${list.filter(p=>shared.includes(p)).length} shared</span></div><div class="stripe">${stages.map(st=>`<i title="${esc(label(st))}" style="flex:${list.filter(p=>stageAt(p,year)===st).length};background:${colour(st)}"></i>`).join('')}</div></section>`).join('')}</div>`;
 return `<div class="compare-area" style="--cols:${cols}">
 ${journeyEntry()}
 <div class="compare-summary"><div><strong>${rows.length}</strong> distinct investments <span>·</span> ${listButton(shared,shared.length+' on multiple routes')} </div><div class="action">${listButton(rows,'Map all')}${groups.length===2&&rows.length?'<button class="primary" data-brief="open">Corridor briefing</button>':''}<button data-act="comparisonCsv">CSV</button>${useSelection?'':'<button data-act="shareCompare">Copy comparison</button>'}</div></div>
 ${title}
 <div class="stage-key">${stages.map(k=>`<span>${tag(k)}${label(k)}</span>`).join('')}<span>${total} route entries · ${total-rows.length} duplicate appearances removed</span></div>
 <div class="matrix-section"><h3>Delivery and evidence</h3><p>Each bar shows a share of the investments recorded on that corridor through ${year}. Select a number to see those investments.</p>
 ${stages.slice().reverse().map(k=>line(label(k),p=>stageAt(p,year)===k,'stage')).join('')}
 ${line('Both origins known',bothOrigins,'originStatus')}${line('Named financier',p=>known(p,'fund'),'fund')}${line('Named contractor',p=>known(p,'build'),'build')}${line('Cost comparable',figure,'costBand')}
 <details><summary>Compare infrastructure and work types</summary>
 ${types.map(t=>line(t,p=>p.type===t)).join('')}${workTypes.map(t=>line(workNames[t],p=>p.work===t)).join('')}</details></div>
 <div class="matrix-section"><h3>First recorded milestone</h3><p>The first dated observation for each investment can be later than its start. Select a bar to see that year on the map.</p>
 <div class="route-years">${yAxis.map((y,j)=>`<div>${groups.map(({c},i)=>{const n=peaks[i][j].length;return `<button ${n?setAttr(peaks[i][j]):'disabled'} style="--r:${comparisonPalette[i]};height:${n/high*86+3}px" title="${esc(c.name)} · ${y} · ${n}" aria-label="${esc(c.name)} · ${y} · ${n} investments"><b>${n||''}</b></button>`}).join('')}<span>${y}</span></div>`).join('')}</div>
 <div class="stage-key">${groups.map(({c},i)=>`<span><i class="dot" style="--c:${comparisonPalette[i]}"></i>${esc(c.name)}</span>`).join('')}</div></div>
 <div class="matrix-section"><h3>Participants on multiple corridors</h3><p>Coloured numbers count investments by route. The last column counts distinct investments. A single shared project can put an organisation on several corridors. Names are matched as recorded.</p>
 <div class="overview">${['fund','build'].map(v=>`<section><h3>${v==='fund'?'Financiers':'Contractors'}</h3>${companyReach(groups,rows,v)}</section>`).join('')}</div></div>
 <details class="section"><summary>Shared investments · ${shared.length}</summary>${shared.map(p=>`<button class="projectRow" data-insight="${p.id}">${esc(p.name)}<small>${esc(compareRoutes.filter(n=>p.c.includes(n)).map(n=>rte(n).name).join(' · '))}</small></button>`).join('')}</details>
 <p>Shared counts refer to the selected corridors only. The register includes investments of different sizes. These shares do not measure corridor capacity, trade volume or financial flows. Participant and price information reflects full project histories.</p></div>`
}
function comparisonCsv(){
 const {rows}=compareRows(examined()),year=throughYear();
 const data=[['id','investment','country_or_area','through','stage','type','works','origin_status','comparable_cost','routes_selected',...compareRoutes.map(n=>rte(n).name)]];
 for(const p of rows)data.push([p.id,p.name,p.country,year,stageAt(p,year),p.type,p.work,p.originStatus,figure(p)?'Yes':'No',compareRoutes.filter(n=>p.c.includes(n)).length,...compareRoutes.map(n=>p.c.includes(n)?1:0)]);
 saveText('Corridor_comparison_'+year+'.csv','\ufeff'+data.map(r=>r.map(t=>'"'+String(t).replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')
}


const hostKeys=['Host country','Other African','Outside Africa','Institutional','Joint origin','Area unassigned','Unknown'];
const splitLabel={Institutional:'EU or multilateral','Joint origin':'Joint origin','Other African':'Another African country','Outside Africa':'Outside Africa','Area unassigned':'Area unassigned','Host country':'Host country',Unknown:'Unknown or incomplete'};
const hostModes={financeOrigin:'fund',worksOrigin:'build'};
const haveOrigin=(p,k)=>p[k].some(a=>a[1]&&a[1]!=='Unconfirmed');
Object.assign(colours,{'Both roles identified':'#116959','Finance only':'#477695','Works only':'#9b6244','Neither identified':'#929c9c','Host country':'#0a725c','Other African':'#5f7c32','Outside Africa':'#486ba1',Institutional:'#8b5a99','Joint origin':'#bc8236','Area unassigned':'#97614a',Unknown:'#8e9997','Updated':'#126e5d','Unresolved':'#a75e42','No newer milestone':'#788e99','Outside follow-up':'#b2bdbb'});
const reviewTitle={Supported:'Evidence added',Open:'Still open',Conflict:'Conflicting reports','In-house':'In-house delivery',Pending:'Tender documented',Corrected:'Name clarified'};
const gapKinds=['All listed origins','Partial origins','Name only','No name found','Tender documented','In-house delivery','Conflicting reports'];
Object.assign(colours,{'All listed origins':'#146c58','Partial origins':'#6181a0','No name found':'#9aa9a8','Name only':'#b67c39','In-house delivery':'#356476','Tender documented':'#746594','Conflicting reports':'#a04d49'});
function reviewNote(p){
 const a=p.extraEvidence;
 if(!a||p.checks80?.[0]?.note===a.note)return '';
 const date=a.next?new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(a.next)):'';
 return '<section class="section auditnote"><h3>Participant review · '+(reviewTitle[a.status]||esc(a.status||'Checked'))+'</h3><p>'+esc(a.note)+'</p>'+
 (date?'<p>Suggested next check · '+date+'</p>':'')+'<small>'+(a.baselineOnly?'Earlier reference · ':'')+sourcesFor(a.urls)+'</small></section>';
}
function gapSummary(rows){
 const gap=rows.filter(p=>!bothOrigins(p));
 const full=rows.filter(p=>bothOrigins(p)&&[...p.fund,...p.build].every(z=>z[1]!=='Unconfirmed'));
 const n=rows.length;
 const columns=['fundGap','buildGap'].map((key,i)=>{
  const series=gapKinds.map(k=>[k,rows.filter(p=>p[key]===k)]).filter(r=>r[1].length);
  return '<div class="gap-column"><div class="gap-label"><h4>'+(i?'Contractors':'Financiers')+'</h4>'+listButton(rows,'Map evidence',key)+'</div><div class="gap-scale" aria-hidden="true">'+series.map(([k,a])=>'<i style="width:'+100*a.length/n+'%;background:'+colour(k)+'"></i>').join('')+'</div>'+
  series.map(([k,a])=>'<button class="gap-row" '+setAttr(a)+' data-colour="'+key+'">'+tag(k)+'<span>'+k+'</span><b>'+a.length+'</b></button>').join('')+'</div>';
 }).join('');
 const pct=(100*(n-gap.length)/n).toFixed(1);
 return '<section class="origin-gaps"><div class="gap-label"><h3>How complete is the evidence?</h3>'+listButton(gap,'Map '+gap.length+' missing one or both origins','originStatus','quiet')+'</div>'+
 '<p><b>'+pct+'%</b> have an origin for at least one financier and one contractor. '+listButton(full,full.length+' investments','originStatus')+' have origins for every listed participant and include both roles. Some records identify a group facility, guarantee or contractor loan. The role shown on the investment specifies its scope.</p>'+
 '<div class="gap-columns">'+columns+'</div>'+priorities50(rows)+'<details><summary>How to read these counts</summary><p>Each investment appears once in each column. Select a row to map it. Partial origins means some listed participants still lack an origin. Name only means none has a recorded origin. No name found means no organisation could be assigned to that role.</p><p>Tender documented means a dated procurement notice or plan was found, with no verified award. The tender may have closed. In-house delivery and conflicting reports have separate entries in the contractor column. Open an investment for its evidence and limitations.</p></details></section>';
}

function originPanel(records){
 const named=records.filter(p=>known(p,'fund')&&known(p,'build'));
 const both=records.filter(bothOrigins);
 const groups=['fund','build'].map(v=>hostKeys.map(k=>[k,records.filter(p=>aff(p,v,k))]));
 const max=records.length||1;
 const uncovered=named.filter(p=>!bothOrigins(p));
 const fresh=records.filter(p=>p.attributions?.length);
 return stats([[records.length,'Investments'],[named.length,'Both roles named'],[both.length,'Both origins recorded'],[uncovered.length,'Named, origin missing'],[records.length-both.length,'Missing either origin']])+gapSummary(records)+
 `<div class="origin-head"><div><h3>Where are participants based?</h3><p>For each investment, host country means any listed host. An organisation’s reported base may differ from its owners or the original source of funds. EU and multilateral institutions are counted separately.</p></div>${listButton(records,'Map coverage','originStatus','quiet')}</div>
 <div class="overview">${groups.map((rows,i)=>`<div class="rankpanel"><h3>${i?'Contractors':'Financiers'} · ${records.filter(p=>haveOrigin(p,i?'build':'fund')).length} with an origin</h3>${rows.filter(([,a])=>a.length).map(([k,a])=>`<button class="bar" ${setAttr(a)} data-colour="${i?'worksOrigin':'financeOrigin'}"><span>${tag(k)}${splitLabel[k]}</span><i class="trackBar"><i style="width:${a.length/max*100}%;background:${colour(k)}"></i></i><b>${a.length}</b></button>`).join('')}</div>`).join('')}</div>
 <p>One investment can involve several origins. Both columns use all selected investments as their scale. Unknown includes unnamed participants and any named party whose origin remains uncertain. Each bar maps its matching records.</p>
 <div class="matrix-section"><h3>Who finances locally delivered works?</h3><p>Each cell counts distinct investments with both origins present. A shared record does not establish a direct contractual relationship.</p>
 <div class="cross-wrap"><table class="cross-table"><thead><tr><th scope="col">Financier ↓<br>Contractor →</th>${groups[1].filter(([,ls])=>ls.length).map(([k])=>`<th scope="col">${splitLabel[k]}</th>`).join('')}</tr></thead><tbody>${groups[0].filter(([,ls])=>ls.length).map(([k,arr])=>`<tr><th scope="row">${splitLabel[k]}</th>${groups[1].filter(([,ls])=>ls.length).map(([l])=>{const ls=arr.filter(p=>aff(p,'build',l));return `<td><button ${ls.length?setAttr(ls):'disabled'} aria-label="${splitLabel[k]} financier and ${splitLabel[l]} contractor · ${ls.length}" style="--pct:${ls.length?10+Math.sqrt(ls.length/max)*72:0}%">${ls.length||'–'}</button></td>`}).join('')}</tr>`).join('')}</tbody></table></div></div>
 ${uncovered.length?`<details class="section"><summary>Both roles named, one or both origins missing · ${uncovered.length}</summary>${uncovered.map(p=>`<button class="projectRow" data-insight="${p.id}">${esc(p.name)}<small>${esc([...p.fund,...p.build].filter(a=>a[1]==='Unconfirmed').map(a=>a[0]).join(' · '))}</small></button>`).join('')}</details>`:''}
 <details class="section"><summary>Additional origin evidence · ${fresh.length} investments</summary><div class="audit-grid">${fresh.map(p=>`<article><button class="link" data-insight="${p.id}">${esc(p.name)}</button>${originNotes(p)}</article>`).join('')}</div></details>`
}
const originNotes=p=>(p.attributions||[]).map(t=>`<p><b>${esc(t.name)} · ${esc(t.origin)}</b><br>${esc(t.reason)}</p><small>${sourcesFor(t.urls)}</small>`).join('');
function newNotes(p){
 const a=p.followup;
 return reviewNote(p)+(a?`<section class="section auditnote"><h3>Delivery review · ${esc(a.status)}</h3><p>${esc(a.note)}</p><small>${sourcesFor(a.urls)}</small></section>`:'')+
 (p.attributions?.length?`<details class="section"><summary>Participant origins · ${p.attributions.length} checked</summary>${originNotes(p)}</details>`:'')
}
function sparseReview(id){
 const a=geo.sparse[id];
 return a?`<div class="auditnote"><b>${esc(a.name)} · coverage review</b><p>${esc(a.note)}</p><small>${sourcesFor(a.urls)}</small></div>`:''
}
function progressPanel(records){
 const reviewed=records.filter(p=>p.followup),revised=reviewed.filter(p=>p.followup.status==='Updated');
 const grouped=graph(reviewed,'progressStatus',10);
 return `<section class="matrix-section"><h3>Older financing and construction reports · ${reviewed.length} reviewed</h3><p>This earlier follow-up covered ${all.filter(p=>p.followup).length} investments whose last recorded milestone was in 2023 or earlier and which had no recorded completion. An update can confirm further progress within the same stage. An outstanding question does not establish a delay.</p>
 ${reviewed.length?`<div class="overview"><div>${graphBlock('Outcome of review',grouped,false,reviewed.length)}</div><div>${graphBlock('New observations',[
 ['Construction confirmed after financing',revised.filter(p=>p.followup.previousStage==='Financed')],['Completion confirmed',revised.filter(p=>p.followup.currentStage==='Completed')],['Further construction evidence',revised.filter(p=>p.followup.previousStage===p.followup.currentStage)]
 ].filter(r=>r[1].length),false,reviewed.length)}</div></div>
 ${grouped.map(([k,a])=>`<details class="section"><summary>${k} · ${a.length}</summary><div class="audit-grid">${a.map(p=>`<article><button class="link" data-insight="${p.id}">${esc(p.name)}</button><p><strong>${p.followup.previousStage} · ${p.followup.previousYear}${p.followup.events.length?' → '+p.followup.currentStage+' · '+p.followup.currentYear:''}</strong><br>${esc(p.followup.note)}</p><small>${sourcesFor(p.followup.urls)}</small></article>`).join('')}</div></details>`).join('')}`:'<p>No reviewed records in this selection.</p>'}
 </section>
`
}
function costBreakdown(records){
 const groups=uniq(records.flatMap(p=>figures(p).map(f=>f.kind))).map(k=>[k,records.filter(p=>figures(p).some(f=>f.kind===k))]).sort((a,b)=>b[1].length-a[1].length);
 return groups.length?`<details class="section"><summary>What the amounts cover · ${records.filter(p=>p.money.length).length} investments</summary><p>Each row counts investments mentioning that kind of amount. Several kinds may apply to one project. Loan, grant and contract values stay separate from the cost comparison.</p>${graphBlock('Reported amounts by type',groups,false,records.length)}</details>`:''
}
function analysisAction(d){
 if(d.routes){compareFrom(+d.routes);return true}
 if(d.drop!==undefined){
  if(compareRoutes.length>2)compareRoutes.splice(+d.drop,1);
  analysis();$('page').querySelector('[data-field=routeSlot0]')?.focus({preventScroll:true});return true
 }
 if(d.act==='comparisonCsv'){comparisonCsv();return true}
 if(d.act==='shareCompare'){save();return true}
 if(d.act==='backAnalysis'&&returnAnalysis){
  const keep=returnAnalysis;returnAnalysis=null;
  s=keep.s;selected=keep.selected;spot=keep.spot;lab=keep.lab;useSelection=keep.useSelection;lens=keep.lens;briefing91=!!keep.briefing91;
  page='Analysis';show('Analysis');window.scrollTo(0,keep.top);return true
 }
 return false
}
function backToReport(){
 returnAnalysis={briefing91,s:{...s},selected,spot:[...spot],lab:{...lab},useSelection,lens,top:window.scrollY};
}


function moreDetail(p){
 const f=figure(p),a=p.audit,t=p.facility;
 return newNotes(p)+(t?`<section class="section railnote"><h3>${esc(t.form)}</h3><p>${t.url?'':esc(p.note)+' · '}${esc(t.location)}</p>${t.urls?sourcesFor(t.urls):t.url?link(['Location source',t.url]):''}</section>`:'')+
 (a?`<section class="section auditnote"><h3>Follow-up · ${esc(a.verdict)}</h3><p>${esc(a.note)}</p><small>${sourcesFor(a.urls)}</small></section>`:'')+
 (f?'':p.money.length?`<p class="hint">These figures are outside the <a href="#costs">cost comparison</a>.</p>`:'')
}
function roadIndex(c){
 const rows=c.roadKey.filter(t=>!s.section||t[3].includes(s.section));
 return rows.length?`<details class="roadindex"><summary>Historic roads · ${rows.length}</summary><p class="hint">Select a link to trace the 2013 alignment. Gaps in the archive remain visible.</p>${rows.map(([id,n,parts])=>`<button class="projectRow" data-road-link="${id}">${esc(n)}${parts.length>1?' · gap':''}</button>`).join('')}</details>`:''
}
// Link the investment population to the historical archive without filling missing geometry.
const option50=(title,vals)=>[['',title],...uniq(vals).sort().map(v=>[v,v])];
const operation50=p=>p.checks50?.find(r=>r.category==='operation');
const audit50=p=>p.reviews91?.find(t=>t.stage<=84)||p.checks80?.[0]||p.checks50?.find(r=>r.stage>=42&&r.stage<=44);
Object.assign(colours,{'Operation reported':'#176a59','Joint site or pilot':'#386990','Deployment limits':'#9e6124','Unverified':'#849295','Both roles, partial origins':'#528c79','Origin needed':'#91699d','Contractor needed':'#3e6990','Financier needed':'#ae6523','Neither party named':'#919d9b'});
function borderFinding50(p){
 const r=operation50(p),b=p.border;
 if(!r)return '';
 return `<p class="oper40">${tag(p.borderEvidence)}<strong>${esc(p.borderEvidence)}</strong></p>${serviceNote91(p)}
 <details class="earlier50"><summary>Facility and earlier reports</summary><p>${esc(r.note)}</p><small>${esc(r.mode)} · ${dated40(r.date)}</small>${sourceLinks40(r)}
 <p>${esc(b.note)}</p>${b.operation!=='Unknown'?'<p>'+esc(b.operation)+'</p>':''}${sourceLinks40(b)}</details>`
}
const archive50=new Map();
function cacheLinks50(){
 if(!archive50.size)for(const z of geo.corridors.flatMap(railLinks))archive50.set(z.id,z)
}
function archiveNote50(p){
 if(!p.rail50)return '';
 cacheLinks50();
 const f=p.rail50;
 return `<div class="section railnote"><h3>${esc(f.kind)}</h3><p>${esc(f.match)} · ${f.archive.length?countOf(f.archive.length,'2013 link'):f.other.length?'Supplementary archive reference':'No named link assigned'}</p>
 ${f.archive.map(k=>{const x=archive50.get(k);return '<a class="rec50" href="#archive=true&amp;route='+x.c.i+'&amp;track='+k+'">'+esc(x.name)+' ↗</a>'}).join('')}<a class="rec50" href="#railways">Railways across Africa →</a></div>`
}
function priorities50(rows){
 const open=rows.filter(p=>!bothOrigins(p));
 if(!open.length)return '';
 const series=grouped40(open,p=>p.priority).sort((a,b)=>b[1].length-a[1].length);
 const narrow=lab.labQueue?open.filter(p=>p.priority===lab.labQueue):open;
 return `<details class="queue50" ${lab.labQueue?'open':''}><summary>What is still missing? · ${open.length} investments</summary><p>Each record appears in one group. An unresolved origin means the organisation has a name but lacks a documented home country. Direct public works and outstanding tenders remain visible.</p>
 <div class="queueChoices50">${series.map(([k,a])=>`<button data-action50="queue" data-value="${esc(k)}" aria-pressed="${lab.labQueue===k}">${tag(k)}${esc(k)} <b>${a.length}</b></button>`).join('')}</div>
 <div class="tools40"><b>${esc(lab.labQueue||'All outstanding records')} · ${narrow.length}</b><div>${listButton(narrow,'Map group','priority','quiet')}<button data-action50="queueCsv">Download CSV</button></div></div>
 ${lab.labQueue?narrow.map(p=>`<div class="case50">${linkedProject40(p)}<p>${esc(audit50(p)?.note||p.extraEvidence?.note||'See the linked record for evidence.')}</p></div>`).join(''):''}</details>`
}
function export50(name,data){
 saveText(name+'.csv','\ufeff'+data.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
let screen50=null;
function act50(b){
 const {action50:k,value:v}=b.dataset;
 if(k==='queueCsv'){
  const rows=examined().filter(p=>!bothOrigins(p)&&(!lab.labQueue||p.priority===lab.labQueue));
  export50('Outstanding_evidence',[['id','investment','country','missing_evidence','finance','contractors','latest_note','sources'],...rows.map(p=>[p.id,p.name,p.country,p.priority,p.fundGap,p.buildGap,audit50(p)?.note||p.extraEvidence?.note,p.sources.map(x=>x[1]).join(' | ')])]);return
 }
 if(k==='queue'){
  const top=b.getBoundingClientRect().top;lab.labQueue=lab.labQueue===v?'':v;analysis();
  const box=document.querySelector('.queue50');if(box)box.open=true;
  const btn=[...document.querySelectorAll('.queueChoices50 button')].find(x=>x.dataset.value===v);
  if(btn){btn.focus({preventScroll:true});window.scrollBy(0,btn.getBoundingClientRect().top-top)}return
 }
 if(k==='railCsv'){
  const {rows,year}=screen50;
  export50('Railway_investments_'+year,[['id','investment','host','through','stage','works','category','map_basis','archive_links','corridors','events_through_year','sources'],...rows.map(p=>[p.id,p.name,p.country,year,stageAt(p,year),p.work,p.rail50.kind,p.rail50.match,p.rail50.archive.join(' | '),p.c.map(n=>rte(n).name).join(' | '),p.events.filter(e=>e[0]<=year).map(e=>e.join(' · ')).join(' | '),p.sources.map(x=>x[1]).join(' | ')])]);return
 }
 if(k==='railMap'){
  const {rows,year}=screen50;
  backToReport();s={...defaults,view:'rail',year,within:rows.map(p=>p.id).join(','),base:true};selected='';spot=[];show('Map');closeSheet();fitResults();return
 }
 if(k==='railYear'||k==='railWork'){
  lab[k==='railYear'?'labTick':'labWork50']=v;analysis();
  document.querySelector('[data-action50="'+k+'"][data-value="'+v+'"]')?.focus({preventScroll:true})
 }
}
function railPanel50(records,through){
 const cohort=records.filter(p=>p.rail50);
 if(!cohort.length)return '<p>No rail investments here. Change the corridor, country or map selection.</p>';
 const year=Math.min(through,Number(lab.labTick)||through);
 const filtered=cohort.filter(p=>(!lab.labRail||p.rail50.kind===lab.labRail)&&(!lab.labForm||p.rail50.match===lab.labForm)&&(!lab.labWork50||p.work===lab.labWork50));
 const rows=filtered.filter(p=>stageAt(p,year)).sort((a,b)=>evidenceAt(b,year).highest[0]-evidenceAt(a,year).highest[0]||a.name.localeCompare(b.name));
 screen50={year,rows,cohort};
 const ticks=Array.from({length:through-2015},(_,i)=>2016+i);
 const times=ticks.map(y=>filtered.filter(p=>stageAt(p,y)).length);
 const on=uniq(rows.flatMap(p=>p.rail50.archive));
 const steps=['Completed','Construction','Financed'];
 const counts=steps.map(s=>rows.filter(p=>stageAt(p,year)===s).length);
 const archive=lab.labRoute?railLinks(rte(+lab.labRoute)):geo.corridors.flatMap(railLinks);
 const works=[['','All works'],['Upgrade','Upgrades'],['New','New works'],['Mixed','Mixed'],['Unclassified','Unclassified']];
 cacheLinks50();
 requestAnimationFrame(drawRail50);
 const target=rows.length?'':'disabled';
 return `<div class="rail50">
 <div class="bar50"><div class="editions50">${works.map(([k,t])=>`<button data-action50="railWork" data-value="${k}" aria-pressed="${(lab.labWork50||'')===k}">${t}</button>`).join('')}</div>${select('labForm',option50('All location evidence',cohort.map(p=>p.rail50.match)),lab.labForm||'','Select railway location evidence')}</div>
 <div class="board50"><section class="canvas50"><canvas id="railMap50" role="img" aria-label="${rows.length} railway investments recorded by ${year}. Interactive list below."></canvas><div class="key50">${works.slice(1).map(([v,n])=>tag(v)+n).join(' ')}<span>┄ 2013 rail</span></div></section>
 <section class="chart50"><div class="bar50"><h3>${rows.length} investments <span>by ${year}</span></h3><div class="actions50"><button class="primary" data-action50="railMap" ${target}>Map these</button><button data-action50="railCsv" ${target}>CSV</button></div></div>
 <div class="timetrack50" style="--years:${ticks.length}">${ticks.map((y,i)=>`<button data-action50="railYear" data-value="${y}" aria-label="Through ${y}, ${times[i]} investments" aria-pressed="${y===year}"><b>${times[i]}</b><span style="height:${Math.round(88*times[i]/Math.max(...times,1))}px"></span><small>${y}</small></button>`).join('')}</div>
 <p class="tip50">Choose a year to see the cumulative record. Each investment counts once, at its furthest documented stage.</p>
 <div class="stages50">${counts.map((n,i)=>`<span style="background:${colour(steps[i])};flex:${n}"></span>`).join('')}</div>
 <div class="totals50">${counts.map((n,i)=>`<div>${tag(steps[i])}<b>${n}</b> ${label(steps[i])}</div>`).join('')}</div>
 <details class="arch50"><summary>${on.length} named archive links referenced by ${rows.filter(p=>p.rail50.archive.length).length} investments</summary><p>Archive links locate work on a historical railway. A project may use part of a link. Shared lines can have several corridor codes. No match is evidence of a mapping gap only.</p><div class="linklist50">${on.sort().map(k=>{const a=archive50.get(k);return `<a href="#archive=true&amp;route=${a.c.i}&amp;track=${k}">${k} · ${esc(a.name)} ↗</a>`}).join('')}</div></details>
 <p class="tip50">Lines follow matched works. Paired dots show unconnected ends. A single dot can represent a wider area. ${archive.length} historical reference links in the background.</p></section></div>
 <div class="railCards50">${rows.map(p=>`<button data-insight="${p.id}" data-train="${p.id}" class="train50"><span>${symbol('Railway')}${esc(p.name)}</span><small>${esc(p.country)} · ${esc(workNames[p.work])} · ${esc(p.rail50.match)}</small><small>${tag(stageAt(p,year))}${label(stageAt(p,year))} · ${evidenceAt(p,year).highest[0]}</small></button>`).join('')||'<p>No matching investments through this year. Change the works filter or year.</p>'}</div></div>`
}
function drawRail50(){
 const canvas=$('railMap50');if(!canvas||!screen50||!canvas.clientWidth)return;
 const {rows,cohort}=screen50,ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
 const extent=cohort.flatMap(boundsOf),xx=extent.map(z=>z[0]),yy=extent.map(z=>z[1]),a=Math.min(...xx),b=Math.max(...xx),c=Math.min(...yy),d=Math.max(...yy);
 const cos=Math.cos((c+d)*Math.PI/360),sc=Math.min((w-52)/Math.max(3,cos*(b-a)),(h-50)/Math.max(3,d-c));
 const xy=([x,y])=>[w/2+(x-(a+b)/2)*cos*sc,h/2+((c+d)/2-y)*sc];
 function path(t){if(!t?.length)return;if(typeof t[0][0]==='number'){ctx.moveTo(...xy(t[0]));for(const q of t.slice(1))ctx.lineTo(...xy(q))}else t.forEach(path)}
 ctx.fillStyle='#fbfcf9';ctx.strokeStyle='#bdcfc9';ctx.lineWidth=.85;ctx.lineJoin='round';
 for(const l of [world.countries,world.disputed]){
  if(l===world.disputed)ctx.setLineDash([3,3]);
  for(const f of l.features){
   const b=insetExtent(f);
   if(b&&(xy([b[0],b[1]])[0]>w||xy([b[2],b[3]])[0]<0||xy([b[0],b[1]])[1]<0||xy([b[2],b[3]])[1]>h))continue;
   ctx.beginPath();path(f.geometry.coordinates);if(l===world.countries)ctx.fill('evenodd');ctx.stroke()
  }
 }
 ctx.setLineDash([3,2]);ctx.lineWidth=1;ctx.strokeStyle='#899c9a';ctx.beginPath();
 for(const x of (lab.labRoute?[rte(+lab.labRoute)]:geo.corridors))path(x.rail);
 ctx.stroke();ctx.setLineDash([]);ctx.lineCap='round';
 for(const p of rows)if(p.rail.form==='Route'){
  ctx.beginPath();path(fragments(p));ctx.strokeStyle='#fff';ctx.lineWidth=4.4;ctx.stroke();ctx.strokeStyle=colour(p.work);ctx.lineWidth=2.7;ctx.stroke()
 }
 for(const p of rows)if(p.rail.form!=='Route'){
  const pts=endsOf(p).length?endsOf(p).map(q=>q[1]):p.xy.length>1?[p.xy[0],p.xy.at(-1)]:p.xy;
  for(const q of pts){ctx.beginPath();ctx.arc(...xy(q),pts.length===1?3.7:3.1,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3.4;ctx.stroke();ctx.fillStyle=pts.length===1?colour(p.work):'#fff';ctx.fill();ctx.strokeStyle=colour(p.work);ctx.lineWidth=1.6;ctx.stroke()}
 }
}


function newMethods(){
 const lines=all.filter(p=>p.road&&p.xy.length>1),ends=all.filter(p=>p.road?.ends);
 return `${links40()}<h3>What counts as section coverage?</h3><p>Each section needs a dated financing commitment, physical works or completion tied to that part of a recognised corridor. A documented access road or freight facility can establish a record for the section without establishing investment along its entire length. An undated project, route reclassification, study or tender alone stays outside the timeline. <a href="#evidence">Explore section evidence</a> or <a href="#research?review=Section+additions">inspect the four additions</a>.</p><h3>Routes, border posts and dates</h3><p>Compare the approaches to Kigali or the Copperbelt by changing the period. A route can include several overlapping contracts. The TAZARA column includes road and port works on the Dar es Salaam Corridor. A historical link cannot establish continuous service. The 2013 map is a reference network. A matched route identifies an existing named link. A partial match may identify intermediate places only. We highlight the interior portion of the Kampala–Mukono railway using historic geometry and station references. Neither the traces nor the positions of individual signs establish contract boundaries.</p>
 <p>Crossings group related investments without merging national and joint facilities. Evidence of one-stop clearance is recorded separately from construction. Dates uses each selected investment’s complete milestone history. Proposed checks in 2027 are editorial dates. The December 2026 review includes both direct source checks and screens of existing evidence.</p>
 <h3>Corridor comparison and participant origins</h3><p>Choose two to four routes under Analysis. All rows use the same end year and filters. A project on multiple routes counts once in the combined figure. Comparison CSV exports one row per investment with membership columns. The archive follows selected international trade corridors. Differences in the coverage of sources affect comparisons.</p>
 <p>Participant origin refers to the reported organisation or legal entity. Some entries describe a parent group, some a local subsidiary. Registration alone does not establish control, the source of capital or expenditure in a country. The map uses the listed host countries. Laayoune–Dakhla is retained as a distinct geographic label. An African origin there is left unassigned between host and other African participation. Joint origins keep their own category, and EU and multilateral institutions are grouped together in this comparison.</p>
 <h3>Checking names and origins</h3><p>The earlier December review focused on missing names and origins. The latest checks revisit road lots, joint ventures, contract awards and unresolved identities. An investment qualifies for both origins when one financier and one contractor have a recorded origin. This includes EU and multilateral classifications. Additional firms can remain unidentified.</p>
 <p>The participant notes distinguish works contractors from supervisors, concessionaires and public delivery teams. Some attributions cover a particular lot or the financing of a wider programme. Funding also includes documented contractor facilities, export credit cover and public commitments. These entries do not establish disbursement or a project-wide share. A tender notice or launch ceremony alone cannot establish that building has started. The proposed next check is an editorial date. Evidence includes indexed excerpts where full documents were unavailable.</p>
 <p>The live exports include lending and construction roles, source links and funding review results. Investments can appear under more than one host or funder.</p>
 <h3>Delivery and location review</h3><p>An earlier review checked ${all.filter(p=>p.followup).length} records last observed by the end of 2023 without a completion milestone. Revised observations are dated by the available evidence. Reporting delays, programme-wide figures and site mobilisation can prevent a change in stage. Additional location references include the ${link(['continental border post register','https://au-pida.org/events/wp-content/uploads/2024/11/One-Stop-Border-Post-OSBP-Status-Report.pdf#page=81'])}. A shared crossing point does not imply a joint facility. The coverage review also examines sections that initially had at most one recorded investment.</p><h3>Road and bridge change</h3><p>${geo.corridors.reduce((n,c)=>n+c.roadKey.length,0)} named links follow selected vertices of the ${link(['2013 Natural Earth roads archive',geo.roadSource])}. Roads on different corridors can overlap. Sixteen links contain gaps. The archive alone cannot establish operating status in 2015. The road view groups highway and bridge investments by works. Choose a year and select its milestones to see individual changes.</p>
 <p>${lines.length} records have approximate lines, including ${lines.filter(p=>p.road.form==='Indicative line').length} earlier indicative alignments. Where the named places and an existing route agree, the line follows the historical road. Dashed lines indicate less certain alignments. ${ends.length} further records have two unconnected places on selection. The remainder use named locations or corridor references. Do not estimate length or cost per kilometre from the map.</p>
 <p>Ports, border posts and logistics facilities can share an area marker. A reference area can cover several lots and both sides of a crossing. Coordinates come from the historical archive and linked location sources, including ${link(['Mapcarta','https://mapcarta.com/'])} and ${link(['OpenStreetMap contributors','https://www.openstreetmap.org/copyright'])}. These sources locate places. The investment evidence is listed separately.</p>
 <h3>Comparing investments</h3><p>Connections count each reported pair once per investment, including projects with several financiers or contractors. A joint appearance cannot establish a direct contract. First recorded year dates the earliest qualifying milestone in the atlas. All participant and price details reflect the available full history, including in an earlier map selection.</p>
 <p>Cost comparisons use one reported project or named section value per eligible investment. Loans, grants, contract sums, overlapping programmes and disputed amounts are excluded from this comparison. Figures are nominal and may represent estimates or budgets. Multiply the original amount by the USD rate and divide by the currency rate in the ${link(['African Development Bank December 2025 table',geo.rates.source])}. There is no adjustment for inflation. Avoid adding values or attributing a whole cost to one partner.</p>
 <h3>Evidence follow-up · 27 December 2026</h3><p>We revisited 24 earlier delivery conflicts, four additional flagged records and all five empty sections. Review notes identify changes to the earlier assessments below. A follow-up can document continuing disagreement. A missing figure or name means unknown. The review did not independently verify every entry.</p>`
}
const origins=p=>p.country.split(' · ');
const pool=()=>useSelection?currentSelection():all;
const subject=p=>/weigh|axle/i.test(p.name)?'Named weighing facilities':/storage|warehouse|tank farm|silo|cold store/i.test(p.name)?'Named storage facilities':p.type==='Border post'&&/one[ -]stop|OSBP/i.test(p.name)?'Named one-stop posts':'';
const passesLab=p=>(!lab.labPackage||packageMatch91(p))&&(!lab.labFund||vals(p,'fund',compareBy).includes(lab.labFund))&&(!lab.labBuild||vals(p,'build',compareBy).includes(lab.labBuild))&&(!lab.labCountry||origins(p).includes(lab.labCountry))&&(!lab.labRoute||p.c.includes(+lab.labRoute))&&(!lab.labKind||p.type===lab.labKind||subject(p)===lab.labKind);
const examined=()=>pool().filter(passesLab);
function mapBar(roleKey,party){
 const limited=examined();
 if(!useSelection)s={...defaults,labels:s.labels,base:s.base};
 if(limited.length<all.length)s.within=limited.map(p=>p.id).join(',');
 s.group=compareBy;s.railTag='';s.view=roleKey;s.party=party;selected='';spot=[];
 show('Map');closeSheet();fitResults()
}
function mapSet(list,view='type'){
 if(!list?.length)return;
 const year=isHub80()?year80():lens==='Corridors'?throughYear():useSelection?s.year:defaults.year;
 s={...defaults,year,view,within:list.map(p=>p.id).join(','),labels:s.labels,base:s.base};
 selected='';spot=[];show('Map');closeSheet();fitResults()
}
const setAttr=list=>'data-set="'+(sets.push(list)-1)+'"';
const known=(p,v)=>!!p[v].some(row=>row[0]&&row[0]!=='Unconfirmed');
function graph(records,mode,limit=1){
 const by=new Map();
 for(const p of records){
  const keys=mode==='country'?origins(p):mode==='corridor'?p.c.map(n=>rte(n).name):mode==='pairs'?vals(p,'fund',compareBy).filter(k=>k!=='Unconfirmed').flatMap(x=>vals(p,'build',compareBy).filter(k=>k!=='Unconfirmed').map(y=>JSON.stringify([x,y]))):[p[mode]];
  for(const name of new Set(keys)){if(!by.has(name))by.set(name,[]);by.get(name).push(p)}
 }
 return [...by].sort(([a,x],[b,y])=>y.length-x.length||a.localeCompare(b)).slice(0,limit)
}
function graphBlock(title,rows,pair=false,maximum=0){
 const max=maximum||rows[0]?.[1].length||1;
 return `<div class="section rankpanel"><h3>${title}</h3>${rows.length?rows.map(([k,r])=>{
 const names=pair?JSON.parse(k):[k];
 return `<button class="bar ${pair?'pair':''}" ${setAttr(r)}><span>${names.map(esc).join(' <i aria-hidden="true">→</i> ')}</span><i class="trackBar"><i style="width:${r.length/max*100}%;background:var(--teal)"></i></i><b>${r.length}</b></button>`
 }).join(''):'<p>No documented matches in this selection.</p>'}</div>`
}
function participation(records,through){
 const counts={fund:rank(records,'fund',compareBy),build:rank(records,'build',compareBy)};
 const max=Math.max(1,...[...counts.fund,...counts.build].map(r=>r[1]));
 function chart(v,title){
  return '<div class="section rankpanel"><h3>'+title+'</h3>'+counts[v].map(([k,n])=>'<button class="bar" data-role="'+v+'" data-party="'+esc(k)+'"><span>'+tag(k)+esc(k)+'</span><i class="trackBar"><i style="width:'+(n/max*100)+'%;background:'+colour(k)+'"></i></i><b>'+n+'</b></button>').join('')+'</div>'
 }
 return stats([[records.length,'Investment records'],...stages.map(k=>[records.filter(p=>stageAt(p,through)===k).length,label(k)]),[records.filter(p=>p.money.length).length,'With reported amounts']])+
 '<p class="fund-promo"><a href="#funding">Browse funding records →</a> Check individual amounts, source documents and review results.</p>'+
 '<p>Each bar counts investments involving a financier or contractor. Joint investments can appear in several rows. Both columns use the same scale. Select a row to map its investments.</p><div class="overview">'+chart('fund','Financiers')+chart('build','Contractors')+'</div>'
}
function options(key,items,title){
 return select(key,[['',title],...items.map(t=>Array.isArray(t)?t:[t,t])],lab[key]||'',title)
}
function connections(records,through){
 if(lab.labPackage)return awards91(records);
 const named=records.filter(p=>known(p,'fund')&&known(p,'build'));
 const pairs=graph(records,'pairs',Infinity).filter(([k])=>{const [f,b]=JSON.parse(k);return (!lab.labFund||lab.labFund===f)&&(!lab.labBuild||lab.labBuild===b)});
 const countries=graph(records,'country',Infinity),routes=graph(records,'corridor',Infinity);
 const max=Math.max(1,countries[0]?.[1].length||0,routes[0]?.[1].length||0);
 const cohort=Array.from({length:through-2015},(_,i)=>[2016+i,records.filter(p=>p.events[0][0]===2016+i)]);
 const peak=Math.max(1,...cohort.map(([,r])=>r.length));
 return stats([[records.length,'Investments'],[named.length,'Both roles named'],[pairs.length,'Distinct pairings'],[countries.length,'Host countries'],[routes.length,'Corridors']])+
 `${awards91(records)}<div class="cohort"><div><h3>First recorded milestone</h3><p>One observation per investment. Years reflect the available evidence and can differ from the start of work.</p></div><div class="columns">${cohort.map(([y,r])=>`<button ${r.length?setAttr(r):'disabled'} aria-label="Map ${r.length} investments first recorded in ${y}"><b>${r.length}</b><i style="height:${r.length/peak*57}px"></i><span>${y}</span></button>`).join('')}</div></div>
 <div class="section"><h3>Financiers and contractors on the same investment</h3><p>Each pair counts once per investment. One investment can involve several pairs. Shared involvement does not establish a direct contract. Pairs with unconfirmed identities at the chosen level are omitted.</p>
 <div class="pairbox">${graphBlock('Financier → contractor',pairs.slice(0,10),true)}${pairs.length>10?graphBlock('Financier → contractor',pairs.slice(10,20),true,pairs[0]?.[1].length):''}</div>
 ${pairs.length>20?`<details><summary>All remaining pairs · ${pairs.length-20}</summary>${graphBlock('Financier → contractor',pairs.slice(20),true,pairs[0][1].length)}</details>`:''}</div>
 <p>Host countries and corridors share a scale. A cross-border investment can appear in several rows. Choose any row or year to see its projects.</p><div class="overview">${graphBlock('Host countries',countries,false,max)}${graphBlock('Trade corridors',routes,false,max)}</div>`
}

function costs(records){
 const have=records.filter(p=>p.money.length),chosen=have.filter(figure).sort((a,b)=>figure(b).usd-figure(a).usd);
 const currencies=uniq(chosen.map(p=>figure(p).currency)).sort();
 const list=chosen.filter(p=>!lab.labCurrency||figure(p).currency===lab.labCurrency);
 const max=list.length?figure(list[0]).usd:1;
 return stats([[records.length,'Investments'],[have.length,'With amounts'],[chosen.length,'Costs selected'],[have.length-chosen.length,'Outside comparison'],[records.length-have.length,'No amount reported']])+
 `<div class="section cost-head"><div><h3>Individual project costs</h3><p>Reported budgets, estimates and costs vary in scope. Bars use nominal US dollars at ${link(['December 2025 AfDB rates',geo.rates.source])}. Only project costs with an exact source match are eligible. See the <a href="#funding">funding register</a> for qualifications and excluded figures.</p></div><div class="action"><button data-act="figures" title="All monetary figures in this selection, including exclusions">All figures CSV</button></div></div>
 <div class="cost-head"><div class="action">${options('labCurrency',currencies,'All currencies')}<b>${list.length} costs</b></div>${list.length?`<button class="link" ${setAttr(list)} data-colour="costBand">Map these costs</button>`:''}</div>
 ${costChecks40(records)}${costBreakdown(records)}<div class="costs">${list.length?list.map(p=>{const f=figure(p);return `<button class="costline" data-insight="${p.id}"><span><strong>${esc(p.name)}</strong><small>${esc(p.country)} · ${esc(f.text)}</small></span><i class="trackBar"><i style="width:${f.usd/max*100}%;background:var(--teal)"></i></i><b>US$${compact(f.usd)}</b></button>`}).join(''):'<p>No comparable individual project costs in this selection.</p>'}</div>
 <details class="section"><summary>Amounts outside the comparison · ${have.length-chosen.length} investments</summary><p>Loans, grants, contract sums and disputed or overlapping scope can prevent a comparison. The CSV includes all reported figures in this geographic selection, regardless of the currency filter.</p>${have.filter(p=>!figure(p)).map(p=>`<button class="projectRow" data-insight="${p.id}">${esc(p.name)}<small>${esc(uniq(figures(p).map(f=>f.reason)).join(' '))}</small></button>`).join('')}</details>`
}
function evidence(records){
 const check=records.filter(p=>p.audit),sections=uniq(records.flatMap(p=>p.secs));
 const counts=[['Financier recorded',p=>known(p,'fund')],['Contractor recorded',p=>known(p,'build')],['Amount reported',p=>p.money.length],['Individual cost selected',figure],['Follow-up review',p=>p.audit]];
 return sectionBoard81()+'<h3>Evidence for the selected investments</h3>'+stats([[records.length,'Investments'],[sections.length,'Sections represented'],[check.length,'Follow-up reviews'],[records.filter(p=>!known(p,'build')).length,'No named contractor'],[records.filter(p=>!known(p,'fund')).length,'No named financier']])+
 `<p>Evidence categories report the earlier delivery checks and the December follow-up. A review may leave a disagreement open. Location categories describe what the map can show. Select a row to map its records. Each bar uses the full selection as its scale.</p>
 <div class="overview">${graphBlock('Review history',graph(records,'quality',Infinity),false,records.length)}${graphBlock('Documented fields',counts.map(([k,get])=>[k,records.filter(p=>get(p))]).filter(r=>r[1].length),false,records.length)}</div>
 ${progressPanel(records)}${graphBlock('How precisely can we locate the work?',graph(records.map(p=>({...p,placeType:where(p).form})),'placeType',Infinity),false,records.length)}
 <div class="section"><h3>Follow-up findings · ${check.length}</h3><p>We revisited 24 records with changes or conflicts and four other flagged investments. Later dated delivery observations appear separately above.</p>
 <div class="audit-grid">${check.map(p=>`<article><button class="link" data-insight="${p.id}">${esc(p.name)}</button><p><strong>${esc(p.audit.verdict)}.</strong> ${esc(p.audit.note)}</p><small>${sourcesFor(p.audit.urls)}</small></article>`).join('')||'<p>No follow-up records in this selection.</p>'}</div></div>
`
}

// Evidence dates, work dates, and proposed checks have different meanings.
const reviewCategories40={check82:'Participant origin',check83:'Participant',check84:'Participant',check85:'Package',check86:'Cost',check87:'Delivery',check88:'Alignment',check90:'Freight',members:'Partner evidence',west:'Participant review',east:'Participant review',southnorth:'Participant review',operation:'Border operations',gateways:'Railway scope',borders:'Crossing',route:'Route',status:'Milestone',costs:'Cost',own:'In-house delivery',january:'Tender',march:'Award',named:'Participant origin',named2:'Participant origin',pilot:'Initial review',award20:'Works award',award69:'Works award',partial:'Participant origin',hard:'Unresolved names',fund:'Financing',conflicts:'Conflicting reports',sparse:'Section coverage'};
const checks40=p=>[...(p.reviews91||[]),...(p.sectionCheck?[{...p.sectionCheck,category:'sparse'}]:[]),...(p.checks80||[]),...(p.checks50||[]),...(p.checks40||[])];
const check40=(p,k)=>checks40(p).find(r=>r.category===k);
const costAudit40=p=>review91(p,86)||p.costReview||check40(p,'costs');
const nextChecks40=p=>checks40(p).filter(x=>x.next&&p.extraEvidence?.next===x.next&&['january','march'].includes(x.category));
const dated40=v=>{if(!v)return 'Unknown';const t=new Date(v);return Number.isNaN(+t)?esc(v):t.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})};
const sourceLinks40=r=>r?.urls?.length?'<small class="ref40">'+sourcesFor(uniq(r.urls))+'</small>':'';
const fullYear40=p=>evidenceAt(p,2026).latest?.[0]||0;
const open40=p=>stageAt(p,2026)!=='Completed';
const latest40=p=>esc(checks40(p).map(q=>q.date).filter(Boolean).sort().at(-1)||'');
const age40=p=>open40(p)?'Last report · '+fullYear40(p):'Completion recorded';
const countDates40=(ps,day)=>ps.filter(p=>nextChecks40(p).some(x=>x.next===day));
const lastLabel40=p=>{const {highest,latest}=evidenceAt(p,2026);return tag(highest[1])+label(highest[1])+' · '+highest[0]+(latest[0]!==highest[0]?' · Last report '+latest[0]:'')};
const op40=b=>b?.operation&&b.operation!=='Unknown'?esc(b.operation):'Unknown';
function reviewBody40(r){
 return '<div class="review40"><strong>'+esc(r.decision)+'</strong><p>'+esc(r.note)+'</p><small>'+[r.mode&&esc(r.mode),r.date&&'Reviewed '+dated40(r.date),r.next&&'Suggested check '+dated40(r.next)].filter(Boolean).join(' · ')+'</small>'+sourceLinks40(r)+'</div>'
}
function projectReviews40(p){
 const b=p.border,rs=checks40(p).filter(r=>(!r.next||r.next===p.extraEvidence?.next)&&!['borders','operation','check85','check87','check90'].includes(r.category)&&((!p.checks80&&!p.checks50?.some(z=>[42,43,44].includes(z.stage)))||r.stage||!['named','named2','award20','award69','pilot','fund','partial','conflicts','hard'].includes(r.category)));
 const info=b?'<section class="section railnote"><h3>'+esc(b.crossing)+' · '+esc(b.side)+'</h3>'+borderFinding50(p)+'<a href="#crossings">Compare crossings →</a></section>':'';
 return info+(rs.length?'<section class="section rev40"><h3>Latest checks · '+dated40(latest40(p))+'</h3>'+rs.map(r=>'<details><summary>'+esc(reviewCategories40[r.category]||'Evidence')+' · '+esc(r.decision)+'</summary>'+reviewBody40(r)+'</details>').join('')+'</section>':'')
}
function exportChecks40(p){
 const rs=checks40(p),b=p.border;
 return {...fundingExport(p),documented_package:p.award91?JSON.stringify(p.award91):'',freight_review:p.service91?JSON.stringify(p.service91):'',cost_screen:p.costScreen91||'',previous_evidence:p.sectionCheck?'New record':p.previous91||p.checks80?.[0]?.previous||p.priority,paired_in_review:reviewTypes80['New origin pairs'](p)?'Yes':'No',evidence_priority:p.priority,clearance_evidence:p.borderEvidence||'',rail_category:p.rail50?.kind||'',rail_geometry:p.rail50?.match||'',archive_rail_links:p.rail50?.archive.join(' | ')||'',crossing_id:b?.crossingId||'',crossing:b?.crossing||'',crossing_side:b?.side||'',crossing_class:b?.decision||'',one_stop_operation:b?.operation||'',crossing_note:b?.note||'',last_milestone_full:fullYear40(p),last_review:latest40(p),proposed_checks:uniq(nextChecks40(p).map(r=>r.next)).join(' | '),review_decisions:rs.map(r=>r.category+' · '+r.decision).join(' | '),latest_review_notes:rs.map(r=>r.category+' · '+r.note).join(' | '),review_sources:uniq(rs.flatMap(r=>r.urls||[])).join(' | '),cost_decision:costAudit40(p)?.decision||'',review_history:rs.length?JSON.stringify(rs):''}
}
function grouped40(ps,key){
 const groups=new Map();
 for(const p of ps){const v=key(p);if(!groups.has(v))groups.set(v,[]);groups.get(v).push(p)}
 return [...groups]
}
function linkedProject40(p){
 return '<button class="link project40" data-insight="'+p.id+'">'+esc(p.name)+'</button><small class="stage40">'+lastLabel40(p)+'</small>'
}
function crossingCard40([key,rows]){
 const b=rows[0].border;
 const sides=grouped40(rows,p=>p.border.side),classes=uniq(rows.map(p=>p.border.decision));
 const body=sides.map(([side,a])=>'<div class="side40"><h4>'+esc(side)+'</h4>'+a.map(p=>{
  const x=p.border;
  return '<div class="border40">'+linkedProject40(p)+borderFinding50(p)+'</div>'
 }).join('')+'</div>').join('');
 const total=all.filter(p=>p.border?.crossingId===key).length;
 return '<article class="crossing40" data-crossing="'+esc(key)+'"><header><div><h3>'+esc(b.crossing)+'</h3><span>'+esc(classes.join(' · '))+(total!==rows.length?' · Showing '+rows.length+' of '+total:'')+'</span></div>'+listButton(rows,'Map '+rows.length,'stage','quiet')+'</header><div class="sides40">'+body+'</div></article>'
}
function crossingPanel40(records){
 const border=records.filter(p=>p.border);
 if(!border.length)return '<p class="empty40">No border records in this selection. Try the full dataset or clear the host and asset filters.</p>';
 const groups=grouped40(border,p=>p.border.crossingId).sort((a,b)=>a[1][0].border.crossing.localeCompare(b[1][0].border.crossing));
 const stages50=['Operation reported','Joint site or pilot','Deployment limits','Unverified'];
 const opts=[['','All crossing groups'],...groups.map(([id,r])=>[id,r[0].border.crossing])];
 const choices=groups.filter(([key,rows])=>(!lab.labPost||key===lab.labPost)&&(!lab.labOp||rows.some(p=>p.borderEvidence===lab.labOp)));
 const active=choices.flatMap(row=>row[1]),paired=groups.filter(g=>g[1].some(p=>p.border.decision==='Paired sides'));
 return stats([[border.length,'Investments'],[groups.length,'Crossing groups'],...stages50.map(k=>[groups.filter(g=>g[1][0].borderEvidence===k).length,k])])+
 `<div class="tools40"><div>${select('labPost',opts,lab.labPost||'','Select crossing')}${select('labOp',[['','All operation evidence'],...stages50.map(k=>[k,k])],lab.labOp||'','One-stop operation')}</div>${listButton(active,'Map '+active.length+' investments','borderEvidence','quiet')}</div>
 <p class="copy40">The four categories count groups once. They describe the available reports, not a live border status. Deployment limits include conflicting accounts or incomplete staffing. A shared site or trial alone cannot establish one-stop clearance.</p>
 <div id="crossings40">${choices.map(crossingCard40).join('')||'<p>No groups match both filters. Choose all crossing groups or clear the filters.</p>'}</div>`
}
function reviewList40(title,rows,fn,open=false,view='stage'){
 if(!rows.length)return '';
 return `<details class="section checks40" ${open?'open':''}><summary>${esc(title)} · ${rows.length}</summary><div class="head40">${listButton(rows,'Map these investments',view,'quiet')}</div><div class="reviewgrid40">${rows.map(p=>'<article>'+linkedProject40(p)+fn(p)+'</article>').join('')}</div></details>`
}
function costChecks40(records){
 const rows=records.filter(costAudit40),n=rows.filter(figure).length;
 return rows.length?reviewList40('Cost review · '+n+' included, '+(rows.length-n)+' excluded',rows,p=>reviewBody40(costAudit40(p)),false,'costBand'):''
}
function datesPanel40(records){
 const unfinished=records.filter(open40),reviewed=records.filter(p=>check40(p,'status'));
 const revised=reviewed.filter(p=>check40(p,'status').decision==='Milestone updated'),older=unfinished.filter(p=>fullYear40(p)<=2023);
 const years=grouped40(unfinished,fullYear40).sort((a,b)=>b[0]-a[0]);
 const largest=Math.max(1,...years.map(g=>g[1].length));
 const due=uniq(records.flatMap(p=>nextChecks40(p).map(x=>x.next))).sort();
 const timeline=years.map(([year,ps])=>{
  const financed=ps.filter(p=>stageAt(p,2026)==='Financed');
  return `<button class="agebar40" ${setAttr(ps)} data-colour="stage" aria-label="Map ${year} · ${financed.length} financed, ${ps.length-financed.length} in construction"><strong>${year}</strong><i><em style="width:${100*financed.length/largest}%;background:${colour('Financed')}"></em><em style="width:${100*(ps.length-financed.length)/largest}%;background:${colour('Construction')}"></em></i><b>${ps.length}</b></button>`
 }).join('');
 const yearOptions=[['','All years'],['older','2023 or earlier'],...years.map(([y])=>[String(y),String(y)])];
 const sel=lab.labLast==='older'?older:lab.labLast?unfinished.filter(p=>String(fullYear40(p))===lab.labLast):unfinished;
 const sorted=sel.slice().sort((a,b)=>fullYear40(a)-fullYear40(b)||a.name.localeCompare(b.name));
 return stats([[unfinished.length,'No completion recorded'],[older.length,'Last report by 2023'],[reviewed.length,'Older records checked'],[revised.length,'Milestones updated'],[records.filter(p=>nextChecks40(p).length).length,'Suggested checks']])+
 `<p class="copy40">The last milestone dates the latest evidence in the full record. The review date tells you when we read that evidence. An old report alone cannot establish delay or continuing work.</p>
 ${reviewList40('Delivery follow-up for older milestones',records.filter(p=>review91(p,87)),p=>reviewBody40(review91(p,87)))}<div class="dategrid40"><section><h3>Last milestone without recorded completion</h3><div class="legend40">${tag('Financed')}Financed ${tag('Construction')}Construction</div>${timeline||'<p>No outstanding records.</p>'}</section>
 <section><h3>What changed in the review?</h3><p>We revisited records last observed by the end of 2023. A later source can confirm work at the same stage.</p>
 ${grouped40(reviewed,p=>check40(p,'status').decision).map(([v,ps])=>listButton(ps,esc(v)+' · '+ps.length,'stage','quiet')).join(' ')}
 <h3>Suggested award checks</h3><p>These are editorial reminders. They do not predict contract awards or schedule automated searches.</p>
 ${due.map(day=>listButton(countDates40(records,day),dated40(day)+' · '+countDates40(records,day).length,'stage','quiet')).join(' ')||'<p>None in this selection.</p>'}</section></div>
 <div class="tools40"><div><b>Last milestone</b>${select('labLast',yearOptions,lab.labLast||'','Last milestone year')}</div>${listButton(sel,'Map '+sel.length+' by last report','milestoneAge','quiet')}</div>
 ${reviewList40('Older records reviewed',reviewed.slice().sort((a,b)=>Number(revised.includes(b))-Number(revised.includes(a))),p=>reviewBody40(check40(p,'status')))}
 ${due.map(day=>reviewList40('Suggested check · '+dated40(day),countDates40(records,day),p=>reviewBody40(nextChecks40(p).find(r=>r.next===day)))).join('')}
 ${reviewList40('No completion recorded · '+esc(lab.labLast==='older'?'2023 or earlier':lab.labLast||'all years'),sorted,p=>'<p>'+esc(evidenceAt(p,2026).latest[2])+'</p><small>Latest check · '+dated40(latest40(p))+'</small>',!!lab.labLast,'milestoneAge')}`
}

// Profile filters refer to underlying investment IDs, including shared projects.
const hubViews80={Countries:'countries',Organisations:'organisations',Research:'research'};
const isHub80=()=>Object.hasOwn(hubViews80,lens);
const bind80={labCountry:'host',labRoute:'route',labKind:'type',labYear80:'through',labRole80:'role',labOrg80:'name',labPartner80:'partner',labGeo80:'origin',labGap80:'review'};
const focus80=()=>lab.labRole80==='build'?'build':'fund',opposite80=()=>focus80()==='fund'?'build':'fund';
const year80=()=>Math.min(useSelection?s.year:2026,+lab.labYear80||2026);
const when80=(ps,y=year80())=>ps.filter(p=>p.events[0][0]<=y);
const roleNames80=(p,k)=>uniq(p[k].map(a=>a[0]).filter(v=>v&&v!=='Unconfirmed'));
const isRole80=(p,k)=>p[k].some(a=>(!lab.labOrg80||a[0]===lab.labOrg80)&&(!lab.labGeo80||a[1]===lab.labGeo80));
const area80=(p,n)=>origins(p).includes(n),gap80=p=>!bothOrigins(p);
const hostList80=ps=>uniq(ps.flatMap(origins)).sort((a,b)=>a.localeCompare(b,'en'));
const path80=()=>{
 const q=new URLSearchParams();
 for(const [k,v]of Object.entries(bind80))if(lab[k])q.set(v,lab[k]);
 return '#'+hubViews80[lens]+(q.size?'?'+q:'')
};
function landing80(){
 const [pageName,query]=location.hash.slice(1).split('?');
 const l=Object.keys(hubViews80).find(k=>hubViews80[k]===pageName);
 if(!l)return false;
 const params=new URLSearchParams(query),ok={labCountry:hostList80(all),labKind:[...types,...all.map(subject)],labRoute:geo.corridors.map(c=>String(c.i)),labYear80:timeOptions().map(x=>String(x[0]))};
 if(l==='Organisations'){
  const role=params.get('role')==='build'?'build':'fund';
  Object.assign(ok,{labRole80:['fund','build'],labOrg80:all.flatMap(p=>roleNames80(p,role)),labPartner80:all.flatMap(p=>roleNames80(p,role==='fund'?'build':'fund')),labGeo80:all.flatMap(p=>p[role].map(x=>x[1]))})
 }
 if(l==='Research')ok.labGap80=Object.keys(reviewTypes80);
 lab={};for(const [k,v] of Object.entries(ok))if(params.get(bind80[k])&&v.includes(params.get(bind80[k])))lab[k]=params.get(bind80[k]);
 page='Analysis';lens=l;compareBy=defaults.group;useSelection=false;returnAnalysis=null;closeSheet();show('Analysis');return true
}
function sync80(){
 if(!isHub80())return;
 const dest=useSelection?'#analysis':path80();
 if(location.hash!==dest)try{history.replaceState(null,'',dest)}catch{}
}
function route80(next,fields={}){
 if(page!=='Analysis'||!$('matches').hidden){lab={};useSelection=false;returnAnalysis=null}
 const keep={};for(const k of ['labCountry','labRoute','labKind','labYear80'])if(lab[k])keep[k]=lab[k];
 lab={...keep,...fields};lens=next;page='Analysis';closeSheet();show('Analysis')
}
function rank80(ps,keys){
 const g=new Map();
 for(const p of ps)for(const k of uniq(keys(p)))if(k){if(!g.has(k))g.set(k,[]);g.get(k).push(p)}
 return [...g].sort(([a,x],[b,y])=>y.length-x.length||String(a).localeCompare(String(b),'en'))
}
function cmd80(action,key,title,cls='',attrs=''){
 return '<button class="'+cls+'" data-hub="'+action+'" data-val="'+esc(key)+'" '+attrs+'>'+title+'</button>'
}
function toMap80(ps,title,mode='type',cls=''){
 return '<button class="'+cls+'" data-hub="map" data-mode="'+mode+'" data-idx="'+(sets.push(ps)-1)+'" '+(ps.length?'':'disabled')+'>'+title+'</button>'
}
function card80(title,body,sub=''){
 return '<section class="pane80"><div class="top80"><h3>'+esc(title)+'</h3>'+sub+'</div>'+body+'</section>'
}
const note80=t=>'<p class="note80">'+t+'</p>';
function row80(name,n,max,attr,colour='#298272'){
 return '<button class="row80" '+attr+'><span>'+esc(name)+'</span><i><i style="width:'+100*n/Math.max(max,1)+'%;background:'+colour+'"></i></i><b>'+n+'</b></button>'
}
function bars80(rows,action,limit=6,labels=x=>x,col=x=>'#298272'){
 if(!rows.length)return note80('No matching records.');
 const render=([k,a])=>row80(labels(k),a.length,rows[0][1].length,action?'data-hub="'+action+'" data-val="'+esc(k)+'"':'data-hub="map" data-idx="'+(sets.push(a)-1)+'"',col(k));
 return rows.slice(0,limit).map(render).join('')+(rows.length>limit?'<details><summary>Show '+(rows.length-limit)+' more</summary><div class="extra80">'+rows.slice(limit).map(render).join('')+'</div></details>':'')
}
function strip80(ps){
 const parts=stages.map(k=>[k,ps.filter(p=>stageAt(p,year80())===k)]);
 return '<div class="strip80">'+parts.filter(x=>x[1].length).map(([k,a])=>'<i style="flex:'+a.length+';background:'+colour(k)+'"></i>').join('')+'</div><div class="parts80">'+parts.map(([k,a])=>toMap80(a,tag(k)+esc(label(k))+' <b>'+a.length+'</b>','stage','link')).join('')+'</div>'
}
function years80(universe){
 const years=timeOptions().map(x=>x[0]).reverse().filter(y=>y<=(useSelection?s.year:2026));
 const rows=years.map(y=>[y,when80(universe,y).length,universe.reduce((s,p)=>s+p.events.filter(e=>e[0]===y).length,0)]);
 const max=Math.max(1,...rows.map(a=>a[1]));
 return '<div class="years80">'+rows.map(([y,n,e])=>cmd80('year',y,'<span>'+n+'</span><i style="--pct:'+100*n/max+'%"></i><small>'+String(y).slice(2)+'</small>','', 'aria-pressed="'+(year80()===y)+'" aria-label="Through '+y+' · '+n+' investments · '+e+' milestones that year" title="'+y+' · '+e+' milestones that year"')).join('')+'</div>'
}
function summary80(ps,universe,title){
 return card80(title,'<div class="summary80">'+[[ps.length,'Investments'],[uniq(ps.flatMap(p=>p.c)).length,'Corridors'],[ps.filter(bothOrigins).length,'Both origins'],[ps.filter(p=>p.money.length).length,'With amounts']].map(([n,k])=>'<span><b>'+n+'</b>'+k+'</span>').join('')+'</div>'+strip80(ps)+'<div class="top80"><strong>Investments since 2016</strong><small>Through '+year80()+'</small></div>'+years80(universe)+note80('Select a year to show the highest stage reached by then. Participants and amounts use all available evidence.'))
}
const reviewTypes80={
 'Latest checks':p=>!!latest91(p),'Section additions':p=>!!p.sectionCheck,'New origin pairs':p=>[...(p.reviews91||[]),...(p.checks80||[])].some(x=>x.gained),'New pairs from documents':p=>[...(p.reviews91||[]),...(p.checks80||[])].some(x=>x.gained&&x.mode==='Document check'),'New pairs from excerpts':p=>[...(p.reviews91||[]),...(p.checks80||[])].some(x=>x.gained&&x.mode==='Indexed evidence'),'Changed participants':p=>[...(p.reviews91||[]),...(p.checks80||[])].some(x=>x.changes?.some(k=>k==='fund'||k==='build')),'Changed amounts':p=>[...(p.reviews91||[]),...(p.checks80||[])].some(x=>x.changes?.includes('money')),'Changed milestones':p=>[...(p.reviews91||[]),...(p.checks80||[])].some(x=>x.changes?.includes('events')),'Indexed evidence':p=>[...(p.reviews91||[]),...(p.checks80||[])].some(x=>x.mode==='Indexed evidence'),'Outstanding origins':gap80,'Documented packages':p=>!!p.award91,'Delivery review':p=>!!review91(p,87),'New alignments':p=>!!review91(p,88)?.changes,'Freight checks':p=>!!p.service91,'Newly paired':p=>p.reviews91?.some(r=>r.gained),'All investments':()=>true
};
let active80=[];
function tools80(ps){
 active80=ps;
 return '<div class="actions80">'+toMap80(ps,'Map '+ps.length+(ps.length===1?' record':' records'),lens==='Research'?'priority':'type','primary')+cmd80('export','','Download CSV','',!ps.length?'disabled':'')+(!useSelection?cmd80('copy','','Copy link'):'')+'</div>'
}
function table80(ps,review=false){
 if(!ps.length)return note80('No records match these filters. Change the year or clear the filters.');
 const rows=ps.slice().sort((p,q)=>evidenceAt(q,year80()).latest[0]-evidenceAt(p,year80()).latest[0]||p.name.localeCompare(q.name,'en'));
 const row=p=>{
  const r=selectedReview91(p),ev=evidenceAt(p,year80()).highest;
  return '<article><button data-insight="'+p.id+'" class="record80">'+symbol(p.type)+'<span>'+esc(p.name)+'<small>'+esc(p.country)+' · '+p.id+'</small></span><span>'+tag(ev[1])+label(ev[1])+' · '+ev[0]+'</span><span>'+esc(p.priority)+'</span></button>'+(review&&r?'<details><summary>'+esc(r.decision)+' · '+esc(r.mode)+'</summary>'+note80(esc(r.note))+sourceLinks40(r)+'</details>':'')+'</article>'
 };
 return card80('Investment records','<div class="records80">'+rows.slice(0,12).map(row).join('')+(rows.length>12?'<details class="more80"><summary>Show '+(rows.length-12)+' more investments</summary><div class="extra80">'+rows.slice(12).map(row).join('')+'</div></details>':'')+'</div>','<small>'+ps.length+' · Select a record for sources</small>')
}
function money80(ps){
 const found=ps.filter(p=>p.money.length),included=ps.filter(figure);
 return card80('What the figures cover',bars80(rank80(found,p=>figures(p).map(v=>v.kind)),'',6)+note80('Of '+found.length+' investments with amounts, '+included.length+' have a comparable project cost. A project may appear above in several categories. The amounts can overlap.')+toMap80(included,'Map comparable costs','costBand','link'))
}
function ranks80(ps,k){
 return card80(k==='fund'?'Named financiers':'Named contractors',bars80(rank80(ps,p=>roleNames80(p,k)),k,5)+note80('Counts distinct investments per name. Select a participant for its profile.'))
}


let shapes80;
function geography80(){
 if(shapes80)return shapes80;
 const labels={'United Republic of Tanzania':'Tanzania','Ivory Coast':'Côte d’Ivoire','Western Sahara':'Laayoune–Dakhla',Gambia:'The Gambia',Somaliland:'Somalia'};
 const project=([x,y])=>[+(5*(x+27)).toFixed(1),+(5*(39-y)).toFixed(1)].join(' ');
 const path=f=>{const g=f.geometry,ps=g.type==='Polygon'?[g.coordinates]:g.coordinates;
 return ps.flatMap(rings=>rings.map(pts=>'M'+pts.map(project).join('L')+'Z')).join('')};
 const a=world.countries.features.filter(f=>f.properties.CONTINENT==='Africa');
 shapes80=a.map(f=>[labels[f.properties.ADMIN]||f.properties.ADMIN,path(f)]);
 return shapes80
}
function hostMap80(ps,host){
 const counts=new Map(rank80(ps,origins).map(([k,a])=>[k,a.length]));
 const ramp=['#f8faf8','#cce6df','#95cbbf','#5aa99a','#277f74','#114f48'];
 const scale=n=>ramp[n>=40?5:n>=20?4:n>=10?3:n>=5?2:n?1:0];
 const value=host?host+' · '+(counts.get(host)||0):'Select a host area';
 const code=geography80().slice().sort(([a],[b])=>Number(a===host)-Number(b===host)).map(([k,d])=>{
  const n=counts.get(k)||0,txt=k+' · '+countOf(n,'investment');
  return '<path d="'+d+'" fill="'+scale(n)+'" class="'+(k===host?'picked80':'')+'" '+(n?'data-host80="'+esc(k)+'" data-info80="'+esc(txt)+'"':'')+'><title>'+esc(txt)+'</title></path>'
 }).join('');
 const key=['None','1–4','5–9','10–19','20–39','40+'];
 return '<div class="geo80"><div id="geoLabel80" data-label="'+esc(value)+'">'+esc(value)+'</div><svg aria-label="Investments by host area. Use the host selector for keyboard navigation." role="img" viewBox="0 0 405 380" fill-rule="evenodd">'+code+'</svg><div class="ramp80">'+key.map((k,i)=>'<span><i style="background:'+ramp[i]+'"></i>'+k+'</span>').join('')+'</div></div>'
}
function countries80(records){
 const host=lab.labCountry||'',ps=when80(records);
 const peers=when80(pool().filter(p=>(!lab.labRoute||p.c.includes(+lab.labRoute))&&(!lab.labKind||p.type===lab.labKind||subject(p)===lab.labKind)));
 const shared=ps.filter(p=>origins(p).length>1);
 const pairs=rank80(shared,p=>host?origins(p).filter(n=>n!==host):[origins(p).sort().join(' · ')]);
 const hosts=rank80(peers,origins);
 return '<div class="desk80">'+tools80(ps)+'<div class="duo80"><div class="map80">'+hostMap80(peers,host)+note80('Investment counts by host, including shared projects. Shading follows the atlas reporting areas and implies no position on boundaries. A blank area has no matching record.')+'</div><div class="stack80">'+summary80(ps,records,host||'Africa · '+hosts.length+' host areas')+card80('Infrastructure',bars80(rank80(ps,p=>[p.type]),'',7,x=>x,colour))+'</div></div>'+
 '<div class="pair80">'+card80(host?'Corridors in this area':'Explore host areas',host?bars80(rank80(ps,p=>p.c),'corridor',6,k=>rte(k).name):bars80(hosts,'host',6))+
 card80('Shared investments',bars80(pairs,'',6)+note80('Each joint investment appears in both host profiles and counts once in the combined figure. The register identifies hosts, not how the cost is split.'),toMap80(shared,'Map '+shared.length,'type','link'))+ranks80(ps,'fund')+ranks80(ps,'build')+money80(ps)+card80('Origin evidence',bars80(rank80(ps,p=>[p.priority]),'',10,x=>x,colour)+cmd80('lens','Research','Review evidence →','link'))+'</div>'+table80(ps)+'</div>'
}
function organisations80(records){
 const k=focus80(),other=opposite80(),org=lab.labOrg80||'',party=lab.labPartner80||'',origin=lab.labGeo80||'';
 const names=rank80(records,p=>p[k].filter(a=>!origin||a[1]===origin).map(a=>a[0]));
 const related=records.filter(p=>isRole80(p,k));
 const originsFor=p=>p[k].filter(a=>!org||a[0]===org).map(a=>a[1]);
 const entries=related.filter(p=>!party||roleNames80(p,other).includes(party)),ps=when80(entries);
 const others=rank80(when80(related),p=>roleNames80(p,other)),bases=rank80(when80(records),originsFor);
 const controls='<div class="org80"><div class="switch80">'+['fund','build'].map(t=>cmd80('role',t,t==='fund'?'Financiers':'Contractors','','aria-pressed="'+(k===t)+'"')).join('')+'</div>'+
 select('labOrg80',option50('All named '+(k==='fund'?'financiers':'contractors'),names.map(t=>t[0]).concat(org||[])),org,'Choose organisation')+
 select('labGeo80',option50('All origins',records.flatMap(originsFor).concat(origin||[])),origin,'Choose participant origin')+
 select('labPartner80',option50('Any '+(other==='fund'?'financier':'contractor'),related.flatMap(p=>roleNames80(p,other)).concat(party||[])),party,'Choose co-participant')+'</div>';
 const title=org||(k==='fund'?'Named financiers':'Named contractors');
 const originRows=rank80(ps,p=>originsFor(p).filter(v=>!origin||v===origin));
 const rankRows=rank80(ps,p=>p[k].filter(a=>(!origin||a[1]===origin)&&(!org||a[0]===org)).map(a=>a[0]));
 return '<div class="desk80">'+controls+tools80(ps)+'<div class="duo80"><div class="map80">'+hostMap80(ps,lab.labCountry)+note80('Host areas for the selected participants. A shared investment counts once in each host area.')+'</div><div class="stack80">'+summary80(ps,entries,title)+(org?card80('Infrastructure',bars80(rank80(ps,p=>[p.type]),'',7,x=>x,colour)):card80(title,bars80(rankRows,k,6)+note80('Counts use exact names and distinguish related institutions. Choose a row to narrow the results.')))+'</div></div>'+
 '<div class="pair80">'+card80('Host areas',bars80(rank80(ps,origins),'host',6))+card80(other==='fund'?'Financiers on the same investments':'Contractors on the same investments',bars80(others,'partner',6)+note80('These are shared project records. No direct contract or flow of money between participants is implied. Select a partner to filter the records.'))+
 card80('Origin of '+(k==='fund'?'financiers':'contractors'),bars80(originRows,'origin',6)+note80('The reported base may refer to a group or subsidiary. Institutional origins remain separate from countries.'))+money80(ps)+'</div>'+matrix80(ps,k,originsFor,origin)+table80(ps)+'</div>'
}
function matrix80(ps,k,originsFor,origin){
 const originsOf=p=>originsFor(p).filter(v=>!origin||v===origin);
 const rows=rank80(ps,origins),cols=rank80(ps,originsOf).slice(0,7);
 if(!cols.length)return '';
 let peak=1;
 const cells=rows.slice(0,10).map(([host,a])=>[host,cols.map(([c])=>{const v=a.filter(p=>originsOf(p).includes(c));peak=Math.max(peak,v.length);return v})]);
 const grid='<div class="matrix80" tabindex="0" role="region" aria-label="Participant origin and host table"><table><thead><tr><th>Host area</th>'+cols.map(([c])=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
 cells.map(([h,row])=>'<tr><th scope="row">'+esc(h)+'</th>'+row.map((a,i)=>'<td>'+(a.length?'<button data-hub="map" data-idx="'+(sets.push(a)-1)+'" style="--v:'+Math.sqrt(a.length/peak).toFixed(3)+'" aria-label="Map '+a.length+' in '+esc(h)+' · '+esc(cols[i][0])+'">'+a.length+'</button>':'–')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 return card80('Participant origins by host',note80('Showing '+cells.length+' of '+rows.length+' hosts and '+cols.length+' of '+rank80(ps,originsOf).length+' origins, ranked by distinct investments. Select a cell to map its projects. Several cells may include the same investment.')+grid+cmd80('matrix','','Download full table','link'))
}
function matrixCSV80(){
 const k=focus80();
 const rows=[['role','host','origin','count','investment_ids']];
 for(const [h,ps]of rank80(active80,origins))for(const [o,a]of rank80(ps,p=>p[k].filter(v=>(!lab.labOrg80||lab.labOrg80===v[0])&&(!lab.labGeo80||lab.labGeo80===v[1])).map(v=>v[1])))rows.push([k==='fund'?'Financier':'Contractor',h,o,a.length,a.map(p=>p.id).join(' | ')]);
 export50('Origin_by_host',rows)
}


function research80(records){
 const rows=when80(records),mode=lab.labGap80||'Latest checks',ps=rows.filter(reviewTypes80[mode]);
 const gaps=rows.filter(gap80),groups=rank80(gaps,p=>p.c),latest=rows.filter(p=>p.checks80||p.previous91);
 const choice=Object.entries(reviewTypes80).map(([v,f])=>cmd80('review',v,esc(v)+' <b>'+rows.filter(f).length+'</b>','','aria-pressed="'+(mode===v)+'"')).join('');
 const a=rows.filter(bothOrigins).length,b=a-latest.filter(reviewTypes80['New origin pairs']).length-rows.filter(p=>p.sectionCheck&&bothOrigins(p)).length;
 return '<div class="desk80"><div class="pair80">'+card80('Origins since the 891-record baseline',
 '<div class="steps80"><div><strong>'+b+'</strong><span>Previously paired</span></div><b>→</b><div><strong>'+a+'</strong><span>Now paired</span></div><div><strong>'+gaps.length+'</strong><span>Still missing</span></div></div>'+
 note80('Paired means at least one financier and one contractor have documented origins. Either role may cover a wider programme or a single component. The baseline excludes new investments. This selection includes '+rows.filter(p=>p.sectionCheck).length+' section additions and '+latest.filter(reviewTypes80['New origin pairs']).length+' newly paired existing records.')+
 bars80(rank80(rows.filter(latest91),p=>[latest91(p).mode]),'',4)+note80('Document checks use the source itself. Indexed evidence uses search excerpts. Register screens and record reviews reassess existing material.'))+
 card80('Missing participant origins',bars80(groups,'needs',6,k=>rte(k).name,()=>'#996038')+note80('Ranked by investments missing either origin. A project can appear on multiple corridors. For sections with no records, see <a href="#evidence">section coverage</a>.'),toMap80(gaps,'Map missing origins','priority','link'))+'</div>'+
 '<div class="choose80" aria-label="Filter evidence">'+choice+'</div>'+tools80(ps)+note80('Categories overlap. Changes to amounts include individual contracts and loans. Open a finding underneath a record to inspect the evidence.')+table80(ps,true)+'</div>'
}
function csv80(){
 const header=['id','investment','hosts','infrastructure','through','stage','stage_year','corridors','financiers','contractors','amounts','comparable_cost','coverage','previous_coverage','new_pair','review_method','finding','review_sources','investment_sources',...Object.keys(fundingExport(all[0]))];
 export50('Corridors_'+lens+'_'+year80(),[header,...active80.map(p=>{
 const e=evidenceAt(p,year80()).highest,r=selectedReview91(p),parts=k=>p[k].map(a=>a[0]+' ('+a[1]+')').join(' | ');
 return [p.id,p.name,p.country,p.type,year80(),e[1],e[0],p.c.map(n=>rte(n).name).join(' | '),parts('fund'),parts('build'),uniq(p.money).join(' | '),figure(p)?.text,p.priority,p.sectionCheck?'New record':p.previous91||p.checks80?.[0]?.previous||p.priority,reviewTypes80['New origin pairs'](p)?'Yes':'No',r?.mode,r?.note,r?.urls.join(' | '),p.sources.map(x=>x[1]).join(' | '),...Object.values(fundingExport(p))]
 })])
}
function set80(k,v){
 if(['labGeo80','labOrg80','labRole80'].includes(k))delete lab.labPartner80;
 if(k==='labRole80'){delete lab.labOrg80;delete lab.labGeo80}
 lab[k]=v;
}
function click80(b){
 const {hub:a,val:v,idx:i,mode}=b.dataset;
 if(a==='map'){backToReport();mapSet(sets[+i],mode||'type');return}
 if(a==='matrix'){matrixCSV80();return}
 if(a==='export'){csv80();return}
 if(a==='copy'){save();return}
 if(a==='lens'){route80(v);return}
 if(a==='fund'||a==='build'){route80('Organisations',{labRole80:a,labOrg80:v});return}
 if(a==='host'&&(page!=='Analysis'||b.closest('#matches'))){route80('Countries',{labCountry:v});return}
 if(a==='needs'){lab.labGap80='Outstanding origins';lab.labRoute=v}
 else{
  const k={host:'labCountry',role:'labRole80',partner:'labPartner80',origin:'labGeo80',year:'labYear80',corridor:'labRoute',review:'labGap80'}[a];
  if(!k)return;
  set80(k,lab[k]===v&&['host','partner','origin','corridor'].includes(a)?'':v)
 }
 const y=b.getBoundingClientRect().top;analysis();
 const n=[...$('page').querySelectorAll('[data-hub]')].find(t=>t.dataset.hub===a&&t.dataset.val===v);
 if(n&&['year','review','role'].includes(a)){n.focus({preventScroll:true});window.scrollBy(0,n.getBoundingClientRect().top-y)}
 else $('page').querySelector(a==='needs'?'.choose80':'.labfilters')?.scrollIntoView({block:'start'})
}
function listen80(){
 const target=$('page');
 target.addEventListener('click',e=>{const t=e.target.closest('[data-host80]');if(!t)return;lab.labCountry=t.dataset.host80===lab.labCountry?'':t.dataset.host80;analysis()});
 target.addEventListener('pointerover',e=>{const t=e.target.closest('[data-host80]');if(t&&$('geoLabel80'))$('geoLabel80').textContent=t.dataset.info80});
 target.addEventListener('pointerout',e=>{if(e.target.closest('[data-host80]')&&$('geoLabel80'))$('geoLabel80').textContent=$('geoLabel80').dataset.label})
}
function quick80(term){
 const hosts=hostList80(all).filter(h=>norm(h).includes(term)).sort((a,b)=>a.length-b.length).slice(0,2);
 const parties=['fund','build'].flatMap(k=>rank80(all,p=>roleNames80(p,k)).filter(([n])=>norm(n).includes(term)).slice(0,2).map(([n,ps])=>[k,n,ps.length])).sort((a,b)=>b[2]-a[2]).slice(0,2);
 return hosts.map(k=>cmd80('host',k,esc(k)+'<small>Country or area · '+countOf(all.filter(p=>area80(p,k)).length,'investment')+'</small>')).join('')+parties.map(([k,n,c])=>cmd80(k,n,esc(n)+'<small>'+(k==='fund'?'Financier':'Contractor')+' · '+countOf(c,'investment')+'</small>')).join('')
}


const deepViews40={'#connections':'Connections','#evidence':'Evidence','#railways':'Railways','#crossings':'Crossings','#dates':'Dates','#funding':'Funding','#costs':'Costs','#origins':'Origins'};
function deepLink40(){
 const tab=deepViews40[location.hash];if(!tab)return false;
 if(tab==='Evidence')coverageTab=initialCoverage;
 page='Analysis';lens=tab;useSelection=false;lab={};compareBy=defaults.group;show('Analysis');return true
}
function links40(){
 return '<div class="links40"><a href="#compare=16,17&year=2026&brief=1">Northern and Central briefing</a><a href="#compare=20,42&year=2026&brief=1">Copperbelt briefing</a><a href="#connections">Works packages</a><a href="#countries">Country profiles</a><a href="#organisations">Organisations</a><a href="#research">Recent research</a><a href="#journeys">Routes to Kigali</a><a href="#copperbelt">Copperbelt</a><a href="#railways">Railways</a><a href="#crossings">Border crossings</a><a href="#dates">Milestone dates</a><a href="#funding">Funding records</a><a href="#costs">Project costs</a></div>'
}

function hubHash80(){return Object.values(hubViews80).includes(location.hash.slice(1).split('?')[0])}
function analysis(){if(lens!=='Corridors')briefing91=false;
 sets=[];
 if(hubHash80()&&!isHub80())try{history.replaceState(null,'','#analysis')}catch{}

 const anchor=Object.keys(deepViews40).find(k=>deepViews40[k]===lens);
 if(anchor||deepViews40[location.hash])try{history.replaceState(null,'',anchor||'#analysis')}catch{}
 if(lens!=='Corridors'&&location.hash.startsWith('#compare='))try{history.replaceState(null,'','#analysis')}catch{}
 if(lens==='Corridors'&&location.hash.startsWith('#compare='))try{history.replaceState(null,'',useSelection?'#analysis':'#'+comparisonURL())}catch{}

 sync80();const selection=currentSelection(),base=useSelection?selection:all,records=base.filter(passesLab),through=useSelection?s.year:defaults.year;
 if(lens==='Corridors'&&briefing91&&compareRoutes.length===2){$('page').innerHTML=briefingView91(records);paint91();return}
 const scopeButton=(key,title,count,on)=>'<button data-scope="'+key+'" aria-pressed="'+on+'">'+title+' <span>'+count+'</span></button>';
 const caption=useSelection?((selected?esc(project(selected).name)+' · ':spot.length?'Selected group · ':'')+sub()):'All Africa · 2016–2026';
 const sections={Countries:['Investment by host area',countries80],Organisations:['Organisation profiles',organisations80],Participation:['Who finances and who builds?',participation],Origins:['Where are participants based?',originPanel],Railways:['Rail investment over time',railPanel50],Connections:['Who works together?',connections],Corridors:['Compare corridors',comparison],Crossings:['Border crossings',crossingPanel40],Dates:['Milestones and review dates',datesPanel40],Funding:['Funding records',fundingView],Costs:['What do projects cost?',costs],Evidence:['What can we verify?',evidence],Research:['Evidence and changes',research80]};
 const canGroup=['Participation','Connections'].includes(lens);
 const roleFilters=lens==='Connections'?`<div class="role-filters">${select('labPackage',[['','All shared projects'],['linked','Documented packages only']],lab.labPackage||'','Connection evidence')}${options('labFund',uniq(base.flatMap(p=>vals(p,'fund',compareBy))).sort(),'All financiers')}${options('labBuild',uniq(base.flatMap(p=>vals(p,'build',compareBy))).sort(),'All contractors')}</div>`:'';
 const opts=[options('labCountry',uniq(base.flatMap(origins)).sort(),'All host countries'),options('labRoute',geo.corridors.filter(c=>base.some(p=>p.c.includes(c.i))).map(c=>[c.i,c.name]),'All corridors'),options('labKind',[...types.filter(t=>base.some(p=>p.type===t)),...uniq(base.map(subject).filter(Boolean))],'All asset types')];
 if(isHub80())opts.push(select('labYear80',timeOptions().filter(([n])=>n<=through),year80(),'Evidence through year'));
 if(lens==='Railways')opts[2]=select('labRail',option50('All railway works',base.filter(p=>p.rail).map(p=>p.rail50.kind)),lab.labRail||'','Select railway works');
 if(lens==='Corridors')opts[1]=select('throughCompare',timeOptions().filter(([n])=>n<=through),throughYear(),'Through year');
 $('page').innerHTML=`<div class="pagetop analysis-head"><div><h2>${sections[lens][0]}</h2><p aria-live="polite">${lens==='Corridors'&&!useSelection?'2016–'+throughYear()+' · Shared projects counted once':caption}</p></div><div class="action"><button data-act="print">${lens==='Funding'?'Print this page':'Print'}</button><button data-page="Map" class="primary">Return to map</button></div></div>
 <div class="analysis-tools"><div class="scope" role="group" aria-label="Records to analyse">${scopeButton('all','Full dataset',all.length,!useSelection)}${scopeButton('map','Map selection',selection.length,useSelection)}</div>
 <div class="compact80">${select('lens80',Object.keys(sections).map(t=>[t,t]),lens,'Analysis view')}</div><div class="lens" role="group" aria-label="Analysis view">${Object.keys(sections).map(t=>`<button data-lens="${t}" aria-pressed="${lens===t}">${t}</button>`).join('')}</div></div>
 ${lens==='Corridors'?compareControls():''}<div class="labfilters">${opts.join('')}${canGroup?select('compare',groupChoices,compareBy,'Compare by'):''}${(Object.values(lab).some(Boolean)||lens==='Corridors'&&throughYear()!==through)?'<button data-act="clearLab" class="link">Clear</button>':''}</div>
 ${roleFilters}${lab.labKind?.startsWith("Named ")?`<p>These matches use facility names in project titles. Other investments may include similar works.</p>`:""}<p class="print-note">${esc([lab.labCountry,lab.labYear80&&'Through '+lab.labYear80,lab.labOrg80,lab.labPartner80,lab.labGeo80,lab.labGap80,lab.labRoute&&rte(+lab.labRoute).name,lab.labKind,lab.labFund,lab.labBuild,canGroup&&grouping[compareBy],lens==='Costs'&&lab.labCurrency].filter(Boolean).join(' · '))}</p>
 ${useSelection&&through<2026?'<p>Timeline filters select investments. Participant and cost evidence includes their full history.</p>':''}
 ${!records.length&&lens==='Evidence'?sectionBoard81()+'<p>No investments match your filters.</p>':records.length||lens==='Corridors'?sections[lens][1](records,through):'<p>No investments match this selection. Choose the full dataset or adjust the filters.</p>'}`
 if(lens==='Funding')attachFunding();
}
function saveText(name,body,type){
 const url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function exportFigures(pairs=examined().flatMap(p=>figures(p).map(f=>({p,f})))){
 const table=[['id','name','currency','reported_value','type','basis','in_comparison','reason','indicative_usd_dec2025','rates','record_sources','cost_review_date','cost_decision','cost_note','cost_review_sources','figure_id','review_status','review_note','scope','limitation','source_url','source_location','newly_added','repeat_warning','corrected_basis','evidence_date','claim_id']];
 for(const {p,f} of pairs)table.push([p.id,p.name,f.currency,f.value,f.kind,f.text,f.comparable,f.reason,f.usd??'',geo.rates.source,p.sources.map(s=>s[1]).join(' | '),costAudit40(p)?.date||'',costAudit40(p)?.decision||'',costAudit40(p)?.note||'',(costAudit40(p)?.urls||[]).join(' | '),f.key,f.status,f.note,f.scope||f.text,f.limit||'',f.urls.join(' | '),f.where||'',f.added,f.overlap||'',f.revision||'',f.date||'',f.claim]);
 saveText('Corridor_figures.csv','\ufeff'+table.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
function exportGeo(){
 const features=tableRows().map(p=>{
 const q=where(p),f=figure(p);
 const geometry=p.xy.length===1?{type:'Point',coordinates:p.xy[0]}:p.cuts?{type:'MultiLineString',coordinates:fragments(p)}:{type:'LineString',coordinates:p.xy};
 const properties={id:p.id,name:p.name,country:p.country,type:p.type,corridors:p.c.map(n=>rte(n).name).join(' | '),sections:p.secs.join(' | '),works:p.work,through:s.year,stage:stage(p),form:q.form,location:q.location,scope:q.scope||'',named_ends:JSON.stringify(q.ends||[]),history:JSON.stringify(p.events),financiers:JSON.stringify(p.fund),contractors:JSON.stringify(p.build),amounts:uniq(p.money).join(' | '),cost:f?.value??null,currency:f?.currency??null,usd_dec25:f?.usd??null,review:p.audit?.note||p.quality,fin_origin:p.affiliations.fund.join(' | '),work_origin:p.affiliations.build.join(' | '),origin_status:p.originStatus,finance_evidence:p.fundGap,works_evidence:p.buildGap,participant_note:p.extraEvidence?.note||'',suggested_review:p.extraEvidence?.next||'',participant_batch:p.extraEvidence?.batch||'',followup:p.followup?.status||'',progress:p.followup?.note||'',sources:p.sources.map(s=>s[1]).join(' | '),...exportChecks40(p)};
 return {type:'Feature',id:p.id,geometry,properties}
 });
 saveText('African_trade_corridors_'+rng()+'.geojson',JSON.stringify({type:'FeatureCollection',features}),'application/geo+json')
}


const cache80=new WeakMap();function indexText(p){if(!cache80.has(p))cache80.set(p,norm([p.id,p.name,p.country,p.type,p.work,featureOf(p)?.tags||[],featureOf(p)?.scope||'',p.facility?.form||'',p.audit?.verdict||'',p.followup?.status||'',p.border?.crossing||'',p.border?.side||'',p.money,p.fundingStatus,figures(p).map(f=>[f.status,f.value,f.currency,f.basis]),p.recent,p.note,p.fund.flat(),p.build.flat(),p.c.map(n=>[rte(n).name,rte(n).alias]),p.priority,p.checks80?.[0]?.note,p.note].join(' ')));return cache80.get(p)}
function matches(p,q){return norm(q).split(' ').every(t=>indexText(p).includes(t))}
function tableRows(){return shown.filter(p=>(!tableFunding||p.fundingStatus===tableFunding)&&matches(p,datasetQ)).sort((a,b)=>a.country.localeCompare(b.country)||a.name.localeCompare(b.name))}
function dataset(){
 $('page').innerHTML='<div class="pagetop"><div><h2>Investment records</h2><p>'+sub()+'</p></div><div class="action"><button data-act="clear">Clear filters</button><button data-act="geo">GeoJSON</button><button data-act="export" class="primary">Download CSV</button></div></div><div class="action"><input type="search" id="dq" value="'+esc(datasetQ)+'" aria-label="Filter records" placeholder="Search these records"><select id="dataFunding" aria-label="Funding evidence"><option value="">All funding records</option>'+fundingGroups.map(k=>'<option '+(tableFunding===k?'selected':'')+'>'+esc(k)+'</option>').join('')+'</select><b id="dc"></b><a class="fullpack" href="downloads/African_Corridors_Stage_91_Data.zip" download>27 Dec 2026 archive · Excel and GIS (ZIP)</a></div><p>Live records · 29 December 2026. CSV and GeoJSON follow these filters and include the full milestone history. Open the <a href="#funding">funding register</a> for individual amounts, source notes and a figures CSV.</p><div class="atlas-excel"><strong>Download Excel</strong><a class="fullpack" href="downloads/African_Trade_Corridors_Africa.xlsx?edition=97" download>Africa · 896 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_North_Africa.xlsx?edition=97" download>North Africa · 107 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_West_Africa.xlsx?edition=97" download>West Africa · 257 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_Central_Africa.xlsx?edition=97" download>Central Africa · 111 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_East_Africa.xlsx?edition=97" download>East Africa · 279 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_Southern_Africa.xlsx?edition=97" download>Southern Africa · 235 projects</a><small>Excel includes all projects by corridor or host country, including those without figures. Regions overlap. Use Atlas ID to remove duplicates. CSV and GeoJSON follow your filters</small></div><div class="datawrap"><div class="dataRow heading"><span>Investment</span><span>Country</span><span>Highest stage</span><span>Financiers</span><span>Contractors</span><span>Reported amounts</span></div><div id="rows"></div></div>';
 $('dataFunding').onchange=e=>{tableFunding=e.target.value;table()};$('dq').oninput=e=>{datasetQ=e.target.value;table()};table()
}
function table(){
 const rows=tableRows();$('dc').textContent=rows.length+' of '+all.length+' records';
 $('rows').innerHTML=rows.map(p=>'<button class="dataRow" data-id="'+p.id+'"><span><b>'+esc(p.name)+'</b><small>'+esc(p.type)+(p.work==='Unclassified'?'':' · '+esc(p.work))+'</small></span><span>'+esc(p.country)+'</span><span>'+tag(stage(p))+' '+stageSummary(p)+(p.stageReview?'<small class="fund-flag">Under review</small>':'')+'</span><span>'+esc(p.fund.map(a=>a[0]).join(', ')||p.fundGap)+'</span><span>'+esc(p.build.map(a=>a[0]).join(', ')||p.buildGap)+'</span><span>'+fundingCell(p)+'</span></button>').join('')||'<p style="padding:10px">No matching records.</p>'
}
function download(){
 const data=[['id','investment','country','corridors','asset_type','works','through_year','last_reported_year','last_reported_stage','milestones_full_history','financiers','contractors','amounts_original_currency_and_basis','notes','source_links','corridor_references','indicative_longitude','indicative_latitude','location_basis','review_11','round_10','delivery_review','procurement_review','review_notes','section_ids','highest_stage','highest_stage_year','latest_milestone_stage','latest_milestone_year','latest_milestone_text','rail_works','rail_scope','rail_classification_basis','rail_location_basis','rail_reference_links','rail_endpoints','rail_place_sources','road_works','road_scope','road_basis','road_reference_links','road_endpoints','location_type','location_note','review_finding','review_note','cost_currency','cost_original','illustrative_USD_Dec2025','cost_comparison_status','financier_relationship','contractor_relationship','origin_coverage','origin_notes','delivery_update','delivery_note','finance_evidence','works_evidence','participant_note','suggested_review','participant_batch',...Object.keys(exportChecks40(all[0]))]];
 for(let p of tableRows()){
 const {highest,latest}=evidenceAt(p),x=centreOf(p),str=a=>a.map(row=>row.join(' · ')).join(' | ');
 data.push([p.id,p.name,p.country,p.c.map(n=>rte(n).name).join(' | '),p.type,p.work,s.year,latest[0],label(highest[1]),str(p.events),str(p.fund),str(p.build),uniq(p.money).join(' | '),p.note,str(p.sources),str(p.c.map(n=>rte(n).src)),...x,p.note,p.recent,p.discovery,p.delivery,p.proc,str(p.checks),p.secs.join(" | "),label(highest[1]),highest[0],label(latest[1]),latest[0],latest[2],p.rail?.tags.join(' | ')||'',p.rail?.scope||'',p.rail?.basis||'',p.rail?.location||'',p.rail?.links?.join(' | ')||'',(p.rail?.ends||[]).map(([name,pt])=>name+' '+pt.join(', ')).join(' | '),p.rail?.places?.join(' | ')||'',p.road?.tags.join(' | '),p.road?.scope,p.road?.basis,p.road?.links?.join(' | '),p.road?.ends?.map(([n,pt])=>n+' '+pt.join(', ')).join(' | '),(featureOf(p)||p.facility).form,(featureOf(p)||p.facility).location,p.audit?.verdict,p.audit?.note,figure(p)?.currency,figure(p)?.value,figure(p)?.usd,p.costBand,p.affiliations.fund.join(' | '),p.affiliations.build.join(' | '),p.originStatus,p.attributions?.map(t=>t.name+' · '+t.origin+' · '+t.reason).join(' | '),p.followup?.status,p.followup?.note,p.fundGap,p.buildGap,p.extraEvidence?.note,p.extraEvidence?.next,p.extraEvidence?.batch,...Object.values(exportChecks40(p))].map(v=>v??''))
 }
 const csv=data.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n'),url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='African_trade_corridors_'+rng()+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function methods(){
 $('page').innerHTML='<article class="article"><div class="pagetop"><h2>Sources &amp; method</h2><div class="action"><button data-page="Overview">Corridor index</button><button data-page="Map" class="primary">Return to map</button></div></div>'+
 '<h3>What is included?</h3><p>This research edition covers a selection of international trade corridors across five African regions. Inclusion requires a direct connection to a recognised corridor and evidence of a physical investment. Each route in the index has a reference. The register contains '+all.length+' investment packages on '+uniq(all.flatMap(p=>p.secs)).length+' of the '+geo.corridors.flatMap(c=>c.secs).length+' sections. A package can be a separately identifiable asset within a shared programme or concession. Each investment has its own sources. The map is incomplete, especially for smaller facilities and inland links. A blank area does not establish an absence of investment.</p>'+
 newMethods()+
 '<h3>Round 11 · Checking the evidence</h3><p>The review added 58 packages, removed one routine maintenance contract and revised nine milestone histories. The review revisited the 108 additions, 115 unresolved leads and nine blank sections from Round 10. Choose Map by → Round 11 review to see the status of each record. The follow-up targeted known gaps. It cannot establish completeness. Corroborated marks further documentary support for the milestone. A second URL can repeat earlier reporting, particularly where a project participant issued both reports. Four contested records remain visible under Needs review. The independent evidence behind each decision varies.</p><p>Outside the railway review, the original register or the package title identifies new works and upgrades. Other packages remain unclassified. Some locations are reference towns. Locations include <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0), UN/LOCODE and Mapcarta using © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL). Source dates can differ from the dates when works began.</p>'+
 '<h3>How to read the map</h3><p>The bars above the timeline count dated milestones each year for the selected filters. A project can have multiple milestones. The faint lines and hollow seaport circles show selected infrastructure from the <a target="_blank" rel="noopener" href="https://github.com/nvkelso/natural-earth-vector/tree/24181daeea339ba2d8224773854b316b3bfba97f/10m_cultural">2013 Natural Earth archive</a>. Roads show generalised connections with gaps including Bissau–Conakry, Ouesso–Bangui and Tete–Blantyre.</p>'+
 '<h3>Historic railways</h3><p><button class="link" data-act="openArchive">Explore the railway archive</button> to inspect selected links on recognised trade corridors. The reference layer uses Natural Earth Railroads 2.0.0 at 1:10 million, archived on 2 June 2013. The date identifies the source snapshot. It cannot establish which tracks were open in 2015, when a route opened or whether it carried freight. Some routes closed, and later additions before 2016 may be missing.</p>'+
 '<p>The map follows archived track vertices between named places, using the earlier atlas paths as guides. We kept discontinuities in the source and left questionable detours out. The map simplifies small bends. Each corridor counts its own links, including shared track. Links indicate geography, not a count of physical lines or investment packages. An empty section can reflect incomplete mapping. When you select Analysis or Dataset from this view, it opens the railway investment selection for that geography. Analysis starts on the full dataset as usual.</p>'+
 '<p>Coloured symbols identify investments. A number counts distinct investments grouped at this scale. Its ring shows the mix of categories in the selected view. Financier and contractor colours represent mentions, so one investment can contribute to several colours. Select a large group to zoom in. In a small group the symbols spread apart. Fine lines connect the symbols to their original reference points. Their screen positions do not indicate separate sites. Coloured route sections show approximate extents based on published endpoints, intermediate locations or the older alignment. Some records locate a single point on a longer project. The positions are for regional comparison. They cannot establish exact works boundaries, route lengths or navigable paths.</p>'+
 '<p>Country outlines and disputed lines use <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> geography shared with the Political Transitions atlas. No position on legal status or boundaries is implied.</p>'+
 '<h3>Railway change</h3><p>Choose Map by → Railway change and press play. Highlighted projects have at least one milestone in the selected year. The milestone figures count dated reports by stage. Project colours describe the works across the whole investment. The animation shows evidence over time and cannot establish how far construction had advanced along a route.</p>'+
 '<p>Railway packages include new investments, upgrades and combinations of both. The earlier use of the Kongolo workshop site remains unclear. New works include extensions and facilities. Additional tracks and modernisation of existing track count as upgrades. A new line alongside an older gauge does not establish a gauge conversion. A project can have several work tags. Electrification includes electric equipment on new lines.</p>'+
 '<p>Solid lines approximate matched routes or their documented portions. Broken lines show wider routes and indicative alignments. Other projects have pairs of endpoint places visible on selection or a single place reference. Endpoints represent localities. Some markers locate a corridor or the midpoint of a route. The project record explains each decision. Never use these geometries to calculate track length or cost per kilometre.</p>'+
 '<h3>How the timeline works</h3><p>Through year includes investments with a milestone by the selected year. Single year requires a milestone in that year. Both show the highest stage documented through the selected year and the latest year of evidence for that stage. Later financing appears separately and leaves the stage unchanged. With a stage filter, each bar counts all milestones for investments at that stage at the end of that year. Selecting a project always opens its full history. An old report of construction may remain the latest evidence. That does not establish that work is still under way today.</p>'+
 '<p>Formally financed requires documented financing, such as a signed agreement. Construction requires evidence of works. Completed records the documented handover, completion or opening to use, as specified for that project. Where only a reporting year is known, the record indicates that limitation. Works already under construction at the beginning of 2016 can appear in the opening year. Proposals alone are excluded.</p>'+
 '<h3>Analysis</h3><p>Full dataset covers all investments through 2026. Map selection uses the highlighted investment or group when one is open. Otherwise it follows the map filters and timeline, including records outside the current zoom. Changing the comparison leaves the map intact. Select a bar to map the records it counts.</p>'+
 fundingMethod()+'<h3>How to interpret funding and contracts</h3><p>Country reflects the reported origin of a financier or contractor. EU bodies and multilateral institutions retain separate labels. Groupings distinguish Africa, Europe, the Americas, China, Japan, the Gulf, other Asian providers and multilateral institutions. They are editorial categories. A joint venture may carry the nationality used in its procurement notice. Unconfirmed means the present sources do not establish that field.</p>'+
 '<p>Financiers include governments, development banks, donors and other funding partners. Contractor entries identify documented works providers. The register may contain only part of a financing or construction package. The figures keep their original currency and scope because estimates, loans, contract awards and final payments often overlap. The analysis counts records and makes no estimate of market share.</p>'+
 '<h3>Research edition · December 2026</h3><p>Mapping by Hugh Lamarque. Sources are linked from each record and included in the CSV export. Map software by <a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a>.</p></article>'
}

function search(){
 const term=norm($('search').value);$('matches').hidden=!term;if(!term)return;
 const cs=geo.corridors.filter(c=>norm(c.name+' '+c.code+' '+c.alias+' '+c.cities.join(' ')).includes(term)).slice(0,5);
 const list=all.filter(p=>matches(p,term)),profiles=term.length>1?quick80(term):'';
 $('matches').innerHTML=profiles+cs.map(c=>'<button data-route="'+c.i+'">'+esc(c.name)+'<small>Corridor · '+esc(c.alias)+'</small></button>').join('')+list.slice(0,10).map(p=>'<button data-id="'+p.id+'">'+esc(p.name)+'<small>'+esc(p.country)+' · '+esc(p.type)+'</small></button>').join('')+(list.length?'<button data-act="find">Show '+list.length+' matching records</button>':'')+(!profiles&&!list.length&&!cs.length?'<p>No matching corridor or investment.</p>':'')
}
function reset(){
 stop();selected='';spot=[];focusOrigin='';panelKey='';s={...defaults};datasetQ='';tableFunding='';
 if(page!=='Map'){show(page);return}
 map.stop();map.closePopup();closeSheet();
 $('search').value='';$('matches').hidden=true;
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 update(true)
}
function bind(){
 $('panel').addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const el=e.target.closest('.key, .projectRow');if(el?.dataset.key)emphasisGroup(el.dataset.key);if(el?.dataset.id)emphasis(el.dataset.id)});
 $('panel').addEventListener('pointerout',e=>{const el=e.target.closest('.key, .projectRow');if(el&&!el.contains(e.relatedTarget)){emphasisGroup('');emphasis('')}});
 $('panel').addEventListener('focusin',e=>{const el=e.target.closest('.key, .projectRow');if(el?.dataset.key)emphasisGroup(el.dataset.key);if(el?.dataset.id)emphasis(el.dataset.id)});
 $('panel').addEventListener('focusout',()=>{emphasisGroup('');emphasis('')});
 $('search').oninput=search;$('search').onfocus=search;
 $('search').onkeydown=e=>{if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();const b=$('matches').querySelector('button');if(e.key==='Enter')b?.click();else b?.focus()}};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('jyDialog')?.open)return;if(!$('matches').hidden){$('matches').hidden=true;$('search').blur()}else if(page!=='Map')show('Map');else if(s.archive){if($('stage').classList.contains('open'))closeSheet();else if(s.track)chooseTrack('');else viewRail('exit')}else if(selected&&spot.length){selected='';panel();draw();if(mobile())closeSheet()}else back()}});
 $('filters').onclick=()=>{spot=[];selected='';panel();showSheet();draw()};
 $('play').onclick=play;$('slider').oninput=e=>{stop();s.year=Number(e.target.value);selected='';spot=[];update()};
 $('period').onclick=()=>{stop();selected='';s.one=!s.one;spot=[];update()};
 $('today').onclick=()=>{stop();s.one=false;s.year=2026;selected='';spot=[];update()};
 document.addEventListener('change',e=>{const el=e.target;if(el.dataset.field)change(el.dataset.field,el.type==='checkbox'?el.checked:el.value)});
 document.addEventListener('click',e=>{
  if(!e.target.closest('.header-search'))$('matches').hidden=true;
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.brief){if(['back','open'].includes(d.brief))openBrief91(d.brief==='open');else exportBrief91(d.brief);return}
  if(d.funding){fundingClick(d.funding);return}
  if(d.awardcsv){packageCSV91();return}
  if(d.coverage){switchCoverage81(d.coverage);return}
  if(d.act==='coverageCSV'){exportSections81();return}
  if(d.hub){click80(b);return}
  if(d.jy){journeyClick(b);return}
  if(d.action50){act50(b);return}
  if(d.roadLink){const c=rte(s.route),t=c.roadKey.find(l=>l[0]===d.roadLink);
   if(t){s.base=true;stop();closeSheet();update();const lines=t[2].map(n=>c.roads[n]);fit(lines.flat(),9);
    const trace=L.polyline(lines.map(l=>l.map(ll)),{color:'#164e4a',weight:5,opacity:.85,interactive:false}).addTo(map);
    setTimeout(()=>trace.remove(),5000);notify(t[1]+' · 2013 archive')}return}
  if(analysisAction(d))return;
  if(page==='Analysis'&&(d.set||d.insight||d.role))backToReport();
  if(d.act==='reset'||d.act==='release'||d.act==='clear')returnAnalysis=null;
  if(d.page){if(d.page==='Analysis')returnAnalysis=null;show(d.page);return}
  if(d.act==='openArchive'){s={...defaults,archive:true};selected='';spot=[];const loaded=!!map;show('Map');closeSheet();if(loaded)fitArea();archiveLink();return}
  if(d.act==='archive'){viewRail('archive');return}
  if(d.act==='exitRail'){viewRail('exit');return}
  if(d.act==='profileRail'){viewRail('profile');return}
  if(d.act==='annual'){stop();railEvents($('panel'));$('panel').querySelector('button').focus({preventScroll:true});return}
  if(d.act==='allRail'){panel();$('panel').querySelector('[data-act=annual]')?.focus({preventScroll:true});return}
  if(d.act==='roads'){viewRail('roads');return}
  if(d.act==='railInvestments'){viewRail('investments');return}
  if(d.railRoute!==undefined){change('route',d.railRoute);return}
  if(d.track!==undefined){map.closePopup();chooseTrack(d.track);return}
  if(d.profile){openProfile(Number(d.profile),d.sec);return}
  if(d.section!==undefined){profileSection=d.section;profileYear=0;refreshProfile('[data-section="'+d.section+'"]');return}
  if(d.period!==undefined){choosePeriod(Number(d.period));return}
  if(d.locate){mapProfile(d.locate);return}
  if(d.act==='mapProfile'){mapProfile();return}
  if(d.act==='copyProfile'){save();return}
  if(d.lens){if(d.lens==='Evidence')coverageTab=initialCoverage;if(d.lens!==lens){clearFunding();for(const k of Object.keys(bind80))if(k.endsWith('80'))delete lab[k];if(d.lens==='Corridors'){if(lab.labRoute)compareRoutes=[+lab.labRoute,compareRoutes.find(n=>n!==+lab.labRoute)];delete lab.labRoute;compareThrough=useSelection?s.year:2026}delete lab.labFund;delete lab.labBuild;delete lab.labCurrency;delete lab.labPackage;delete lab.labPost;delete lab.labOp;delete lab.labLast;delete lab.labRail;delete lab.labForm;delete lab.labTick;delete lab.labWork50;delete lab.labQueue;if(d.lens==="Railways")delete lab.labKind}lens=d.lens;analysis();$('page').querySelector('[data-lens="'+lens+'"]').focus({preventScroll:true});return}
  if(d.set){mapSet(sets[Number(d.set)],d.colour);return}
  if(d.insight){openProject(d.insight,true);return}
  if(d.act==='clearLab'){lab={};compareThrough=useSelection?s.year:2026;analysis();return}
  if(d.act==='figures'){exportFigures();return}
  if(d.act==='geo'){exportGeo();return}
  if(d.act==='print'){stop();window.print();return}
  if(d.scope){
   if(useSelection===(d.scope==='map'))return;
   useSelection=d.scope==='map';lab={};compareThrough=useSelection?s.year:2026;analysis();
   $('page').querySelector('[data-scope="'+d.scope+'"]').focus({preventScroll:true});return
  }
  if(d.region){change('region',d.region);return}
  if(d.route){routeOpen(Number(d.route));return}
  if(d.year){stop();s.year=Number(d.year);selected='';spot=[];update();return}
  if(d.key){const k=legendField();change(k,s[k]===d.key?'':d.key);return}
  if(d.id){openProject(d.id,panelKey==='year'||!!b.closest('#matches,#rows'));return}
  if(d.role){
   if(d.party&&page==='Analysis'){mapBar(d.role,d.party);return}
   if(d.person){s={...defaults,group:0}}
   selected='';spot=[];s.view=d.role;s.party=d.party||d.person;show('Map');closeSheet();fitResults();return
  }
  switch(d.act){
   case 'back':back();break;
   case 'near':zoomMembers();break;
   case 'members':panel();showSheet();$('panel').querySelector('button')?.focus({preventScroll:true});break;
   case 'minimise':closeSheet();$('stripList').focus({preventScroll:true});break;
   case 'list':selected='';panel();draw();showSheet();break;
   case 'controls':spot=[];selected='';update();showSheet();break;
   case 'done':closeSheet();break;
   case 'zoom':fit(boundsOf(project(selected)),Math.max(map.getZoom(),9));closeSheet();break;
   case 'reset':case 'clear':reset();break;
   case 'release':change('within','');break;
   case 'fit':fitResults();closeSheet();break;
   case 'save':save();break;
   case 'export':download();break;
   case 'find':{const q=$('search').value;s={...defaults};selected='';show('Dataset');datasetQ=q;dataset();break}
  }
 });
 window.addEventListener('hashchange',()=>{
  const params=new URLSearchParams(location.hash.slice(1));
  if(landing80()||deepLink40()||journeyLanding(params))return;
  if(compareLanding(params))return;
  if(readProfile(params)){show('Profile');return}
  const name=['Overview','Analysis','Dataset','Methods'].find(n=>location.hash==='#'+n.toLowerCase());
  if(name){show(name);return}
  if(!location.hash&&page==='Profile'){show('Map');return}
  selected='';spot=[];s={...defaults};closeSheet();
  const pos=restore();show('Map');fitInitial(pos);if(selected)showSheet()
 });
 window.addEventListener('beforeprint',paint91);window.addEventListener('afterprint',paint91);
 window.addEventListener('resize',()=>{paint91();if(page==='Analysis'&&lens==='Railways')drawRail50();if(page==='Journeys'){if(!journeySmall()&&(!$('jyInfo').children.length||$('jyDialog').open))journeyPage();else journeyDraw()}if(page==='Profile')profileLocator();if(page==='Map'){map.invalidateSize({pan:false});update()}});
}

// A briefing is a snapshot of the filtered comparison, with a unique row per ID.
let briefing91=false;
function openBrief91(on){
 briefing91=on;
 if(!useSelection)try{history.replaceState(null,'','#'+comparisonURL())}catch{}
 analysis();window.scrollTo(0,0);
 $('page').querySelector(on?'#brief91 h2':'[data-brief="open"]')?.focus({preventScroll:true})
}
function paint91(){
 if(!$('brief91'))return;
 const {groups}=compareRows(examined());
 for(const [i,{c,list}]of groups.entries()){
  const canvas=$('map91-'+i);
  if(canvas)drawLocator(c,list,canvas,comparisonPalette[i])
 }
}
function briefingView91(records){
 const {rows,shared,groups}=compareRows(records),year=throughYear();
 const years=Array.from({length:year-2015},(_,i)=>2016+i);
 const times=groups.map(g=>years.map(y=>g.list.reduce((a,p)=>a+p.events.filter(e=>e[0]===y).length,0)));
 const max=Math.max(1,...times.flat());
 const line=(left,right)=>`<div class="bline91"><span>${left}</span><b>${right}</b></div>`;
 const best=(ps,role)=>rank80(ps,p=>p[role].filter(x=>x[0]&&x[0]!=='Unconfirmed').map(x=>x[0])).slice(0,2).map(([k,a])=>line(esc(k),a.length)).join('')||'<span>None identified</span>';
 function card({c,list},i){
  const values=list.map(figure).filter(Boolean).map(f=>f.usd).sort((a,b)=>a-b);
  const mid=values.length>>1,med=values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
  const n=list.length,t=times[i];
  const sample=list.slice().sort((a,b)=>Number(!!b.award91)-Number(!!a.award91)|| (figure(b)?.usd||0)-(figure(a)?.usd||0)||a.id.localeCompare(b.id))[0];
  const linkTo=p=>'https://lamarque-mapping.github.io/Transport-Corridors/#id='+encodeURIComponent(p.id);
  return `<article style="--tone:${comparisonPalette[i]}">
  <div class="btitle91"><h3>${esc(c.name)}</h3><span>${countOf(n,'investment')}</span></div>
  <canvas id="map91-${i}" role="img" aria-label="${esc(c.name)} with ${n} selected investment locations"></canvas>
  <div class="binside91">
  <div class="blegend91">${stages.map(st=>'<span>'+tag(st)+esc(label(st))+' <b>'+list.filter(p=>stageAt(p,year)===st).length+'</b></span>').join('')}</div>
  <h4>Milestones by year</h4>
  <div class="btime91">${years.map((y,j)=>`<span title="${y} · ${t[j]} milestones"><b>${t[j]}</b><i style="height:${34*t[j]/max}px"></i><small>${String(y).slice(2)}</small></span>`).join('')}</div>
  <div class="bpair91"><div><h4>Financiers</h4>${best(list,'fund')}</div><div><h4>Contractors</h4>${best(list,'build')}</div></div>
  <div class="bmetrics91">
  ${line('Both origins documented',list.filter(bothOrigins).length+' / '+n)}
  ${line('Comparable costs',values.length+' / '+n)}
  ${line('Median project cost',values.length?'US$'+compact(med):'—')}
  </div>
  ${sample?`<div class="bsource91"><b>${sample.award91?'Documented package':'Investment example'}</b><a href="${linkTo(sample)}" target="_blank" rel="noopener">${esc(sample.name)}</a>
  <span>${esc(sample.award91?.lot||sample.id)} · ${link(['Source',(sample.award91?.refs||[])[0]||sample.sources[0][1]])}</span></div>`:'<div class="bsource91">No records match the selection.</div>'}
  </div></article>`
 }
 return `<section id="brief91">
  <div class="bactions91 action"><button data-brief="back">← Comparison</button>${listButton(rows,'Map','type','quiet')}<button data-brief="csv">CSV</button><button data-brief="geo">GeoJSON</button>${useSelection?'':'<button data-act="shareCompare">Copy link</button>'}<button class="primary" data-act="print">Print / PDF</button></div>
  <div class="bbrand91">African trade corridors &nbsp; / &nbsp; 2016–${year}</div>
  <div class="bhead91"><h2 tabindex="-1">Corridor briefing</h2><strong>${rows.length} distinct · ${shared.length} shared</strong></div>
  <p>${esc([useSelection?'Map selection':'Full dataset',lab.labCountry||'All host countries',lab.labKind||'All asset types'].join(' · '))}. Shared investments appear in both columns and count once in the combined figure.</p>
  <div class="bgrid91">${groups.map(card).join('')}</div>
  <div class="bfoot91"><p><b>Map</b> &nbsp; Grey lines show the 2013 network. Coloured lines follow approximate investment routes. Dashed colour indicates a wider or indicative route. Dots can represent nearby places.</p>
  <p><b>Figures</b> &nbsp; Stages reflect the highest milestone through ${year}. Each bar counts events. Names rank by investment count. A median based on one cost equals that single value. Costs and names use all available sources. Medians use individual project costs at ${link(['December 2025 rates',geo.rates.source])}.</p></div>
  <div class="bcredit91">Mapping by Hugh Lamarque &nbsp; · &nbsp; Natural Earth &nbsp; · &nbsp; ${link(['Atlas and sources','https://lamarque-mapping.github.io/Transport-Corridors/'])}</div>
 </section>`
}
function exportBrief91(format){
 const {rows}=compareRows(examined()),year=throughYear();
 const data=rows.map(p=>({id:p.id,investment:p.name,host:p.country,through:year,stage:stageAt(p,year),type:p.type,selected_corridors:compareRoutes.filter(i=>p.c.includes(i)).map(i=>rte(i).name).join(' | '),milestones:JSON.stringify(p.events.filter(e=>e[0]<=year)),financiers:JSON.stringify(p.fund),contractors:JSON.stringify(p.build),lot:p.award91?.lot||'',cost:figure(p)?.value??'',currency:figure(p)?.currency||'',usd_dec25:figure(p)?.usd??'',location:where(p).location,form:where(p).form,sources:p.sources.map(x=>x[1]).join(' | ')}));
 if(!data.length)return;
 const name='Corridor_brief_'+compareRoutes.join('-')+'_'+year;
 if(format==='csv')export50(name,[Object.keys(data[0]),...data.map(Object.values)]);
 else saveText(name+'.geojson',JSON.stringify({type:'FeatureCollection',features:rows.map((p,i)=>({type:'Feature',id:p.id,geometry:geometry91(p),properties:data[i]}))}),'application/geo+json')
}
const geometry91=p=>p.xy.length===1?{type:'Point',coordinates:p.xy[0]}:p.cuts?{type:'MultiLineString',coordinates:fragments(p)}:{type:'LineString',coordinates:p.xy};
const review91=(p,k)=>p.reviews91?.find(t=>t.stage===k);
const latest91=p=>p.reviews91?.[0]||p.sectionCheck||p.checks80?.[0];
function selectedReview91(p){
 const key=lens==='Research'?lab.labGap80:'';
 const list=[...(p.reviews91||[]),...(p.checks80||[])];
 const stage={'Documented packages':85,'Delivery review':87,'New alignments':88,'Freight checks':90}[key];
 if(stage)return review91(p,stage);
 if(key==='Section additions')return p.sectionCheck;
 if(key?.startsWith('New')||key?.startsWith('Changed')||key==='Indexed evidence')return list.find(r=>reviewTypes80[key]({reviews91:[r]}))||latest91(p);
 return latest91(p)
}
function serviceNote91(p){
 const z=p.service91,r=review91(p,90);if(!z||!r)return '';
 return `<details class="service91"><summary>Freight and direction · ${esc(z.asOf)}</summary><p>${esc(z.direction)} · ${esc(z.freight)}</p>${reviewBody40(r)}${z.facilities.map(id=>`<button class="link" data-insight="${id}">${esc(project(id).name)}</button>`).join(' ')}</details>`
}
function awardNote91(p){
 const a=p.award91;
 return `<div class="lot91"><strong>${esc(a.lot)}</strong><dl>${[['Agency',a.agency],['Finance',a.funders.join(' · ')],['Instrument',a.instrument],['Works',a.builders.join(' · ')]].map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p>${esc(a.scope)}</p>${sourceLinks40({urls:a.refs})}</div>`
}
function packageMatch91(p){return p.award91&&['fund','build'].every(role=>{const key=role==='fund'?'labFund':'labBuild',names=role==='fund'?p.award91.funders:p.award91.builders;return !lab[key]||p[role].some(x=>names.includes(x[0])&&x[compareBy]===lab[key])})}
function awards91(records){
 const a=records.filter(packageMatch91);

 return `<section class="section packages91"><div class="head40"><h3>Documented works packages · ${a.length}</h3><div class="action">${listButton(a,'Map packages','type','quiet')}<button data-awardcsv="1" ${a.length?'':'disabled'}>CSV</button></div></div>
 <p>The sources link financing and a works provider to the same package. The procuring agency may sign the contract. The list excludes pairs based on project membership alone. One package combines an indexed award with tender and site documents.</p>
 <div class="packages-grid91">${a.map(p=>`<details data-award="${p.id}"><summary>${esc(p.name)}</summary>${awardNote91(p)}${linkedProject40(p)}</details>`).join('')}</div></section>`
}
function packageCSV91(){
 const data=[['id','package','agency','finance','instrument','contractors','scope','sources']];
 for(const el of document.querySelectorAll('[data-award]')){
  const p=project(el.dataset.award),a=p.award91;
  data.push([p.id,a.lot,a.agency,a.funders.join(' | '),a.instrument,a.builders.join(' | '),a.scope,a.refs.join(' | ')])
 }
 export50('Documented_works_packages',data)
}
function section91(id){
 const t=geo.sparse[id]?.check91;
 return t?`<details class="service91"><summary>${esc(t.decision)}</summary><p>${esc(t.note)}</p>${sourceLinks40(t)}</details>`:''
}


async function start(){
 const [ref,projects,earth,checks,additions,evidence]=await Promise.all(['data/reference.json','data/investments.json','assets/world.json','data/funding-checks.json','data/funding-additions.json','data/project-checks.json'].map(async url=>{const r=await fetch(url+'?edition=97');if(!r.ok)throw Error('Missing '+url);return r.json()}));
 geo=ref;all=projects;world=earth;
 fundingMerge(all,geo,checks,additions,evidence);
 indexEvidence();
 fnames=uniq(all.flatMap(p=>[...p.fund,...p.build].flatMap(a=>a.slice(0,3)).concat(reviewModes.flatMap(v=>vals(p,v))))).filter(x=>!Object.hasOwn(colours,x)).sort();
 bind();listen80();if(landing80())return;const pos=restore();
 if(journeyLanding(new URLSearchParams(location.hash.slice(1))))return;
 if(compareLanding(new URLSearchParams(location.hash.slice(1))))return;
 if(deepLink40())return;
 const landing=['Overview','Analysis','Dataset','Methods'].find(n=>location.hash==='#'+n.toLowerCase());
 if(!profileId&&!landing){initMap();update();fitInitial(pos);boot=false;draw();if(selected)showSheet()}
 if(profileId)show('Profile');
 else if(landing)show(landing)
 document.fonts?.ready.then(()=>{if(page==='Map')draw();else if(page==='Profile')profileLocator()});
}
start().catch(e=>{console.error(e);$('status').innerHTML='The atlas could not load. <br>Refresh the page to try again.'});

;(() => {
 const dialog = document.getElementById('citation');
 const reference = document.getElementById('reference');
 const status = document.getElementById('copyStatus');
 function showCitation(){
  document.getElementById('accessDate').textContent = new Date().toLocaleDateString('en-GB',{day:'numeric', month:'long', year:'numeric'});
  status.textContent = '';
  dialog.showModal();
 }
 document.getElementById('citeAtlas').onclick = showCitation;
 document.getElementById('copyReference').onclick = async () => {
  try {
   await navigator.clipboard.writeText(reference.textContent);
   status.textContent = 'Copied';
  } catch {
   const selection = window.getSelection();
   selection.selectAllChildren(reference);
   status.textContent = 'Text selected. Use your device’s Copy command.';
  }
 };
 if(new URLSearchParams(location.search).has('cite')) showCitation();
})();
