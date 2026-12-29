'use strict';
// Join the evidence to the historical release without changing the order of its fields or citations.
const fundingStates=['Supported','Qualified','Unresolved'];
const fundingGroups=['Supported figure','Best figure qualified','Awaiting resolution','No amount recorded'];
const fundingField={stage:'Stage',stage_year:'Stage year',country:'Country',asset:'Infrastructure',works:'Works',name:'Project'};
const fundingNumber=new Intl.NumberFormat('en-GB',{maximumFractionDigits:4});
function fundingPrice(f){
 const prefix=f.key==="7S16-F0-N0"?"≈ ":f.key==="5S17-F0-N0"?"> ":f.added&&/^about|^approximately|^nearly|^approximate|^rounded/i.test(f.limit)?'≈ ':f.added&&/^(more than|over) /i.test(f.limit)?'> ':'';
 return prefix+f.currency+' '+fundingNumber.format(f.value);
}
function fundingMerge(ps,ref,original,extra,checks){
 const valid=new Set(ps.map(p=>p.id));
 if(Object.keys(extra).some(i=>!valid.has(i)))throw Error('Missing investment for new amount');
 let used=0;
 for(const p of ps){
  const i=p.id,rows=ref.money[i],seen=new Set(p.sources.map(s=>s[1]));
  const cite=u=>{if(!seen.has(u)){const a=new URL(u);if(!/^https?:$/.test(a.protocol))throw Error('Invalid source');p.sources.push([a.hostname.replace(/^www\./,''),u]);seen.add(u)}};
  for(const f of rows){
   const key=i+'-F'+(f.sourceField??f.field)+'-N'+f.item,x=original[key];
   if(!x)throw Error('Missing record '+key);
   used++;Object.assign(f,x,{added:false,key,basis:f.kind});
   if(x.revision)f.text=x.revision;
   if(key==='4N34-F0-N0')f.basis='Disputed assistance forecast';
   if(f.comparable&&(!['Qualified','Supported'].includes(x.status)||x.match!=='exact')){
    f.comparable=false;f.reason='Evidence for this amount is incomplete or covers a different scope.';
   }
  }
  for(const [j,z] of (extra[i]||[]).entries()){
   rows.push({...z,key:i+'-A'+(j+1),added:true,text:z.basis+' · '+z.scope,comparable:false,reason:'Additional figures are assessed separately from the project cost comparison.'});
  }
  p.fundingNotes=checks.attributes[i]||[];
  p.roleChecks=checks.roles[i]||[];
  p.sharedFunding=checks.related[i]||null;
  p.stageReview=p.fundingNotes.find(t=>t.status==='Unresolved'&&['stage','stage_year'].includes(t.field))?.note||'';
  p.fundingStatus=fundingGroups[rows.some(x=>x.status==='Supported')?0:rows.some(x=>x.status==='Qualified')?1:rows.length?2:3];
  p.money=rows.map(f=>f.added?fundingPrice(f)+' · '+f.text+' · '+f.limit:f.text);
  for(const f of rows)f.urls.forEach(cite);
  for(const a of p.fundingNotes)a.urls.forEach(cite);
  for(const c of p.roleChecks)cite(c.url);
  if(p.sharedFunding)p.sharedFunding.urls.forEach(cite);
  (checks.also[i]||[]).forEach(cite);
  if(i==='7N11'){
   for(const [name,code] of [['BADEA','2011203'],['OPEC Fund for International Development','2011204']]){
    const f=rows.find(f=>f.basis.includes(code));
    if(!f)throw Error('Loan reference '+code);
    p.fund.push([name,'Multilateral','Multilateral','Historic financing · loan '+code]);
   }
   p.affiliations.fund.push('Institutional');
  }
  if(i==='5E33'){
   p.build[0][3]='2019 multi-site package including Goma';
   p.build.push(['Société Générale Congolaise (SGC)','Unconfirmed','Unconfirmed','Goma works contract · June 2023']);
   p.buildGap='Partial origins';p.priority='Both roles, partial origins';p.affiliations.build.push('Unknown');
   p.attributions[0].reason='The 2020 project audit names China First Highway Engineering for the original four-site package. A separate June 2023 works contract at Goma names SGC.';
  }
  if(i==='6W26'||i==='3W09'||i==='4E15'){
   // Correct the earlier narrative wherever it appears in the historical checks.
   const fix=v=>typeof v==='string'?v
    .replace('Its signed 2023 accounts record GHS 12 million in additions under the freight park heading. The amount is an accounting entry and cannot be used as a final works price.','The 2023 accounts show GHS 12 million as a budget for additions at the freight park. The actual additions column shows a dash.')
    .replace('No separate rail allocation identified.','A subsequent financing plan identifies USD 72 million for rail.')
    .replace('No rail share is stated.','The later financing plan assigns USD 72 million to rail.')
    .replace('The JPY 4.918bn is additional financing. Separate the original JICA agreement and the two firms in the construction venture.','The JPY 4.918 billion additional loan ceiling is included in JPY 14.116 billion of cumulative JICA support.')
    :Array.isArray(v)?v.map(fix):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,z])=>[k,fix(z)])):v;
   Object.assign(p,fix(p));
  }
 }
 if(used!==Object.keys(original).length)throw Error('Unmatched original figures');
}
if(typeof module!=='undefined'&&module.exports)module.exports={fundingMerge,fundingPrice};

function fundingBadge(status){return `<span class="fund-badge fund-${status.toLowerCase()}">${esc(status)}</span>`}
function fundingLinks(urls){
 return urls.map((u,j)=>link([(urls.length===1?'Source':'Source '+(j+1))+' ↗ · '+new URL(u).hostname.replace(/^www\./,''),u])).join(' ');
}
function fundingInfo(f){
 const content=uniq([f.added?f.scope:f.text,f.limit,f.note,f.overlap].filter(Boolean));
 return `<div class="fund-info">${content.map(v=>'<p>'+esc(v)+'</p>').join('')}${f.comparable?'<p>Included in the cost comparison at approximately US$'+compact(f.usd)+' in December 2025 rates.</p>':''}${f.urls.length?'<div class="fund-ref">'+fundingLinks(f.urls)+'<small>'+esc(f.where)+(f.access?' · '+esc(f.access):'')+(f.date?' · '+esc(f.date):'')+'</small></div>':'<p>Open the project record to see its background sources.</p>'}</div>`
}
function fundingRow(f){
 return `<details class="fund-amount"><summary><span><b>${esc(fundingPrice(f))}</b><small>${esc(f.basis==='Other'?'Reported amount':f.basis)}</small></span>${fundingBadge(f.status)}</summary>${fundingInfo(f)}</details>`;
}
function fundingDetails(p){
 const rows=figures(p),shared=p.sharedFunding;
 return `<section class="section fund-detail"><h3>Funding ${rows.length?'<span>· '+rows.length+(rows.length===1?' figure':' figures')+'</span>':''}</h3>
 ${rows.length?'<p class="hint">Open a figure for its scope and evidence.'+(rows.length>1?' Values can overlap.':'')+'</p>'+rows.map(fundingRow).join(''):'<p class="hint">No separate amount recorded for this investment.</p>'}
 ${shared?`<div class="fund-sharing"><p>${esc(shared.note)}</p><button class="link" data-insight="${shared.id}">See ${esc(shared.name)} →</button></div>`:''}
 </section>`
}
function fundingChecks(p){
 const attrs=p.fundingNotes,roles=p.roleChecks;
 if(!attrs.length&&!roles.length)return '';
 const grouped=new Map();
 for(const x of attrs){
  const id=x.note+'|'+x.status;
  if(!grouped.has(id))grouped.set(id,{...x,fields:[]});
  grouped.get(id).fields.push(fundingField[x.field]);
 }
 return `<details class="section fund-checks"><summary>Evidence checks · ${roles.length+attrs.length}</summary>
 ${roles.length?'<p class="hint">Role checks cover the work or financing described. The amount attributed to each party may be unknown.</p>':''}
 ${roles.map(x=>`<div><b>${esc(x.name)}</b><small>${esc(x.role)} · ${esc(x.result)}</small><p>${esc(x.interpretation)} ${esc(x.note)}</p>${fundingLinks([x.url])}<small>${esc(x.where)}</small></div>`).join('')}
 ${[...grouped.values()].map(x=>`<div><b>${esc(x.fields.join(' · '))}</b> ${fundingBadge(x.status)}<p>${esc(x.note)}</p>${fundingLinks(x.urls)}</div>`).join('')}</details>`
}
function fundingWarning(p){return p.stageReview?`<div class="fund-dispute"><b>Milestone under review</b><p>${esc(p.stageReview)}</p></div>`:''}
function fundingExport(p){
 const vals=figures(p);
 return {funding_status:p.fundingStatus,figure_count:vals.length,supported:vals.filter(x=>x.status==='Supported').length,qualified:vals.filter(x=>x.status==='Qualified').length,unresolved:vals.filter(x=>x.status==='Unresolved').length,pending:vals.filter(x=>x.status==='Pending').length,
 figure_reviews:vals.map(x=>x.key+' · '+fundingPrice(x)+' · '+x.status).join(' | '),related_investment:p.sharedFunding?.id||'',shared_funding_note:p.sharedFunding?.note||'',stage_review:p.stageReview,role_checks:p.roleChecks.map(x=>x.name+' · '+x.result+' · '+x.note).join(' | '),attribute_checks:p.fundingNotes.map(x=>fundingField[x.field]+' · '+x.status+' · '+x.note).join(' | ')};
}
function fundingGlossary(){
 return `<details class="fund-legend"><summary>How to read the figures</summary><div>
 <p>${fundingBadge('Supported')} A source confirms the amount for the purpose shown.</p>
 <p>${fundingBadge('Qualified')} Check the limits on scope, attribution, precision or source quality before using the amount.</p>
 <p>${fundingBadge('Unresolved')} The evidence conflicts or does not settle the claim.</p>

 <p>Financing, estimates, awards and payments can cover the same work. Adding them would double count some investments. A single record can describe one lot or a wider programme.</p>
 <p>Both review rounds are complete. Some sources were inaccessible or available only as excerpts. Map colours reflect each project’s strongest figure in the full register. The project cost comparison uses a narrower selection. Original currencies take precedence over indicative dollar equivalents.</p>
 </div></details>`
}

const fundingPageSize=24;
let fundSet=[],fundMatches=[],fundIndex=0,tableFunding='';
function fundingView(records){
 const data=records.flatMap(p=>figures(p).map(f=>({p,f})));
 const have=records.filter(p=>p.money.length),assessed=have.filter(p=>fundingGroups.slice(0,2).includes(p.fundingStatus));
 const total=data.length,distinct=records.length;
 const kinds=uniq(data.map(o=>o.f.kind)).sort(),curr=uniq(data.map(o=>o.f.currency)).sort();
 const num=v=>v.toLocaleString('en-GB');
 fundSet=data.sort((a,b)=>a.p.country.localeCompare(b.p.country)||a.p.name.localeCompare(b.p.name));
 fundIndex=lab.fundIndex||0;
 const opt=(key,title,values)=>`<select aria-label="${title}" data-fund-select="${key}"><option value="">${title}</option>${values.map(x=>`<option${lab[key]===x?' selected':''}>${esc(x)}</option>`).join('')}</select>`;
 for(const [k,choices] of [['fundKind',kinds],['fundUnit',curr]])if(!choices.includes(lab[k]))delete lab[k];
 const tally=fundingStates.map(s=>[s,data.filter(t=>t.f.status===s).length]);
 return `<section class="fund-board" aria-label="Funding evidence">
 <div class="fund-title"><div><h3>${num(total)} ${total===1?'figure':'figures'} across ${num(have.length)} of ${num(distinct)} investments</h3>
 <p>${num(assessed.length)} with at least one supported or qualified figure · ${have.length-assessed.length} awaiting resolution · ${distinct-have.length} without an amount</p></div>
 <button class="quiet" ${setAttr(records)} data-colour="fundingStatus">Map funding coverage</button></div>
 ${total?`<div class="fund-band" aria-hidden="true">${tally.map(([s,n])=>`<i class="fund-${s.toLowerCase()}" style="flex:${n}"></i>`).join('')}</div>
 <div class="fund-scale">${tally.map(([s,n])=>`<span class="fund-${s.toLowerCase()}"><i></i>${s} <b>${num(n)}</b></span>`).join('')}</div>`:''}
 <p>Audit update · The Niger RN4 project includes two lots. Accra–Tema has one rounded project value. Two overlapping entries were withdrawn because the precise concession amount could not be verified. Competing figures for the same works must never be added.</p>
 ${fundingGlossary()}
 <div class="atlas-excel"><strong>Download Excel</strong><a class="fullpack" href="downloads/African_Trade_Corridors_Africa.xlsx?edition=97" download>Africa · 896 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_North_Africa.xlsx?edition=97" download>North Africa · 107 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_West_Africa.xlsx?edition=97" download>West Africa · 257 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_Central_Africa.xlsx?edition=97" download>Central Africa · 111 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_East_Africa.xlsx?edition=97" download>East Africa · 279 projects</a><a class="fullpack" href="downloads/African_Trade_Corridors_Southern_Africa.xlsx?edition=97" download>Southern Africa · 235 projects</a><small>Excel includes all projects by corridor or host country, including those without figures. Regions overlap. Use Atlas ID to remove duplicates. CSV follows your filters</small></div>
 <div class="fund-tools"><input id="fundSearch" type="search" aria-label="Search funding records" placeholder="Search investments, amounts or sources" value="${esc(lab.fundQuery||'')}">
 ${opt('fundVerdict','All review results',fundingStates)}${opt('fundKind','All amount types',kinds)}${opt('fundUnit','All currencies',curr)}
 ${opt('fundSet','All figures',['Newly added','Original figures'])}</div>
 <div id="fundResults"></div></section>`
}
function refreshFunding(reset=false){
 const el=$('fundResults');if(!el)return;
 if(reset)fundIndex=0;
 const words=norm(lab.fundQuery||'').split(' ').filter(Boolean);
 fundMatches=fundSet.filter(({p,f})=>{
  if(lab.fundVerdict&&f.status!==lab.fundVerdict||lab.fundKind&&f.kind!==lab.fundKind||lab.fundUnit&&f.currency!==lab.fundUnit||lab.fundSet&&f.added!==(lab.fundSet==='Newly added'))return false;
  if(!words.length)return true;
  const text=norm([p.id,p.name,p.country,p.fund.flat(),p.build.flat(),f.text,f.value,fundingPrice(f),f.limit,f.note,f.urls,f.where].join(' '));
  return words.every(w=>text.includes(w));
 });
 const len=fundMatches.length,pages=Math.ceil(len/fundingPageSize),n=uniq(fundMatches.map(t=>t.p.id)).length;
 fundIndex=Math.max(0,Math.min(fundIndex,pages-1));lab.fundIndex=fundIndex;
 const start=fundIndex*fundingPageSize;
 const pager=pages<2?'':`<div class="fund-pages"><button data-funding="prev" ${fundIndex?'':'disabled'} aria-label="Previous page">←</button><span>${fundIndex+1} / ${pages}</span><button data-funding="next" ${fundIndex+1<pages?'':'disabled'} aria-label="Next page">→</button></div>`;
 const items=fundMatches.slice(start,start+fundingPageSize).map(({p,f})=>`<article class="fund-line">
 <div><button class="link" data-insight="${p.id}" title="Open investment on the map">${esc(p.name)}</button><small>${esc(p.country)} · ${p.id}</small></div>
 <div><b>${esc(fundingPrice(f))}</b><small>${esc(f.basis==='Other'?'Reported amount':f.basis)}</small></div>
 <div class="fund-basis">${esc(f.added?f.scope:f.text)}</div>
 <div>${fundingBadge(f.status)}</div>
 <details><summary>${f.urls.length?'Evidence':'Review note'}</summary>${fundingInfo(f)}</details>
 </article>`).join('');
 el.innerHTML=`<div class="fund-caption"><span role="status">${pages>1?(start+1)+'–'+Math.min(start+fundingPageSize,len)+' of ':''}${len.toLocaleString('en-GB')} ${len===1?'figure':'figures'} · ${n} ${n===1?'investment':'investments'}</span><div class="action">
 ${['fundQuery','fundVerdict','fundKind','fundUnit','fundSet'].some(k=>lab[k])?'<button class="link" data-funding="reset">Clear search and filters</button>':''}
 <button class="quiet" data-funding="map" ${len?'':'disabled'}>Map results</button><button class="primary" data-funding="csv" ${len?'':'disabled'}>Figures CSV</button></div></div>
 ${len?`<div class="fund-grid"><div class="fund-columns"><span>Investment</span><span>Amount &amp; basis</span><span>Scope</span><span>Review</span><span>Source</span></div>${items}</div>${pager}`:'<p class="fund-empty">No figures match this selection. Try another location, search or review result.</p>'}
 <p class="hint">Amounts can overlap. The map shows each investment’s strongest result. The CSV covers all matching pages. Updated 29 December 2026.</p>`;
}
function clearFunding(){
 for(const key of ['fundIndex','fundQuery','fundVerdict','fundKind','fundUnit','fundSet'])delete lab[key];
 fundIndex=0;
}
function fundingClick(action){
 if(action==='map'){backToReport();mapSet(uniq(fundMatches.map(t=>t.p)),'fundingStatus');return}
 if(action==='csv'){exportFigures(fundMatches);return}
 if(action==='reset'){clearFunding();analysis();$('fundSearch')?.focus();return}
 if(action==='next'||action==='prev'){
  fundIndex+=action==='next'?1:-1;refreshFunding();
  $('fundResults').scrollIntoView({block:'start'});$('fundResults').querySelector('.fund-line button')?.focus({preventScroll:true});
 }
}
function attachFunding(){
 const el=$('fundSearch');if(!el)return;
 el.oninput=()=>{lab.fundQuery=el.value;refreshFunding(true)};
 $('page').querySelectorAll('[data-fund-select]').forEach(x=>x.onchange=()=>{lab[x.dataset.fundSelect]=x.value;refreshFunding(true)});
 refreshFunding();
}
function fundingCell(p){
 const rows=figures(p);
 const val=rows.length===1?fundingPrice(rows[0]):rows.length?rows.length+' figures':'No amount';
 const status=rows.length===1?rows[0].status:rows.length?p.fundingStatus:p.sharedFunding?'Shared programme':'';
 return esc(val)+(status?'<small>'+esc(status)+'</small>':'')
}
function fundingMethod(){
 const rows=all.flatMap(figures);
 return `<h3>Funding review · 29 December 2026</h3><p>The <a href="#funding">funding register</a> contains ${rows.length.toLocaleString('en-GB')} figures, including ${rows.filter(f=>f.added).length} added to the 27 December release. They cover ${all.filter(p=>p.money.length).length} investments. The review classified 674 figures as supported, 1,078 as qualified and 11 as unresolved. Repeated reports of one event do not provide independent confirmation.</p>
 <p>Audit update · The Niger RN4 project includes two lots. Accra–Tema has one rounded project value. Two overlapping entries were withdrawn because the precise concession amount could not be verified. Competing figures for the same works must never be added.</p>
 ${fundingGlossary()}<p>The <a href="#view=fundingStatus">funding map</a> groups each investment by its strongest result. A project with a supported figure can also have disputed amounts. “Best figure qualified” means that no figure is fully supported but at least one is qualified. “Awaiting resolution” means all recorded amounts remain unresolved.</p>
 <p>In the earlier review, all 7,274 original references and 5,221 document records have a review result. Some checks reached only titles, short passages or indexed excerpts. Unsuccessful access attempts are included in these counts. Role checks cover 729 financier and contractor entries, and 80 checks concern project details. Four projects have unresolved milestone questions. Their recorded stages remain visible with a warning.</p>
 <p>The <a href="#costs">cost comparison</a> keeps ${all.filter(figure).length} of the original 130 costs. The amount must match the source for that purpose. Partial matches, disputed amounts and newly recorded financing or payments are outside this comparison. Dollar equivalents use the atlas exchange table and are illustrative. No conversion is shown when a currency lacks a rate.</p>
 <p>Use the live CSV and GeoJSON exports for updated records. The downloadable 27 December archive preserves the earlier snapshot.</p>`;
}
