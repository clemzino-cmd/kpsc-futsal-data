// The Trainer Assignments page. Who gets which team by default is in TEAMS, in logistics.js.
const FIRST='2027-01-09'; // Jan 2-3 was set by hand
const app=document.getElementById('app');
let league=null,weeks=[],wk=null,draft=null,published=null,saving=0,note='',sure=false,load=0;

const shift=(d,n)=>{const x=at(d,'12:00');x.setDate(x.getDate()+n);return x.toLocaleDateString('en-CA')};
// A weekend runs from Tuesday to Monday, so a holiday Monday or a Friday night game stays with it.
const satOf=d=>shift(d,[-1,-2,4,3,2,1,0][at(d,'12:00').getDay()]);
function findWeeks(){
  const dates=[...new Set([...Object.values(league.div).flatMap(x=>x.games).filter(g=>/^KPSC/.test(g[2])||/^KPSC/.test(g[3])),...(league.yesa?league.yesa.games:[])].map(g=>g[0]))];
  return [...new Set(dates.map(satOf))].sort().map(sat=>({sat,days:[...new Set([sat,shift(sat,1),...dates.filter(d=>satOf(d)===sat)])].sort()}))
    .filter(w=>w.sat>=FIRST&&w.days[w.days.length-1]>=today());
}
const keyOf=r=>r.us?r.us+'|'+r.opp:r.name;
// The same two teams can meet twice in a weekend, so the second game gets its own key.
const keyed=rows=>{const n={};return [...rows].sort((a,b)=>a.d-b.d||a.t.localeCompare(b.t)).map(r=>{const k=keyOf(r);n[k]=(n[k]||0)+1;return {...r,key:n[k]>1?k+'#'+n[k]:k}})};
const planRows=()=>keyed([...(TRAINING_DATES.includes(wk.sat)?[{d:wk.days.indexOf(wk.sat),...draft.training,name:'YESA Training',v:'PETER',who:YESA_TRAINER}]:[]),...toRows(league,wk.days)])
  .map(r=>isYesa(r)||!draft.who[r.key]?r:{...r,who:draft.who[r.key]});
const view=rows=>rows.map(r=>times(expand(r,wk.days))).sort((a,b)=>a.s-b.s);
const place=r=>r.place+(r.court?', '+r.court:'');
const stamp=x=>new Date(x).toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});

// What the league, or Mike, changed since the last publish.
function changes(R){
  if(!published)return{list:[],gone:[]};
  const old=keyed(published.rows).map(r=>({...times(expand(r,published.days)),key:r.key})),list=[];
  for(const r of R){const o=old.find(x=>x.key===r.key);r.diff=[];
    if(!o)r.diff.push('New Since You Published');
    else{
      if(+o.s!==+r.s||+o.e!==+r.e)r.diff.push(`${r.us?'League Changed the Time':'Time Changed'}, Was ${o.date===r.date?'':day(o.date,{weekday:'short'})+' '}${tm(o.s)}`);
      if(place(o)!==place(r))r.diff.push('League Changed the Gym, Was '+place(o));
      if(o.who!==r.who)r.diff.push('Trainer Pages Still Show '+o.who);
    }
    list.push(...r.diff)}
  const gone=old.filter(o=>!R.some(r=>r.key===o.key));
  return{list,gone};
}
// How this game would fit if this trainer took it.
function fit(r,who,R){
  const copy=R.map(x=>({...x,who:x===r?who:x.who}));findIssues(copy);
  const k=copy[R.indexOf(r)].issues.map(x=>x.kind);
  return k.includes('Conflict')?'Conflict':k.length?'Tight':'Free';
}
function rowHtml(r,R){
  const nx=R.find(x=>x.who===r.who&&x.date===r.date&&x!==r&&x.s>=r.e),m=nx&&!r.issues.some(x=>x.next)?drive(r,nx):0,yesa=isYesa(r),training=!r.us;
  const who=yesa?`<b>${YESA_TRAINER}</b>`:`<select data-key="${esc(r.key)}" aria-label="Trainer for ${esc(r.name)}, ${tm(r.s)}">${TRAINERS.map(n=>`<option value="${n}"${n===r.who?' selected':''}>${n}${n===r.who?'':' - '+fit(r,n,R)}</option>`).join('')}</select>`;
  const time=training?`<label>Start <input type="time" data-time="t" value="${r.t}"></label><label>End <input type="time" data-time="end" value="${r.end}"></label>`:`<b>${tm(r.s)}</b>`;
  return `<tr class="${yesa?'yesa ':''}${r.issues.length?'hit':''}"><td class="when">${time}</td><td><span class="name">${esc(r.name)}</span>${r.vs?`<div class="sub">vs ${esc(r.vs)}</div>`:''}${(r.diff||[]).map(x=>`<div><span class="tag">${esc(x)}</span></div>`).join('')}</td><td>${esc(place(r))}</td><td>${who}${r.issues.map(x=>`<div class="issue"><b>${x.kind}:</b> ${esc(x.text)}</div>`).join('')}${m?`<div class="sub">Next: ${tm(nx.s)} at ${esc(nx.place)}, about ${m} min drive</div>`:''}</td></tr>`;
}
function draw(){
  const tabs=`<div class="weeks" role="group" aria-label="Weekend">${weeks.map(w=>`<button data-week="${w.sat}" aria-pressed="${w===wk}">${esc(span(w.days))}</button>`).join('')}</div>`;
  if(!draft){app.innerHTML=tabs+`<p class="off" role="status">${esc(note||'Loading this weekend...')}</p>`;return}
  const R=view(planRows());findIssues(R);
  const ch=changes(R),dirty=ch.list.length||ch.gone.length,kp=R.filter(r=>!isYesa(r));
  const n=k=>kp.filter(r=>k==='Conflict'?r.issues.some(x=>x.kind===k):r.issues.length&&!r.issues.some(x=>x.kind==='Conflict')).length;
  const c=n('Conflict'),t=n('Tight');
  const state=!published?'<b>Draft.</b> Trainers don\'t see this weekend yet.':dirty?`<b>Changed Since You Published</b> on ${stamp(published.at)}. Publish again to update the trainer pages.`:`<b>Published</b> ${stamp(published.at)}. The trainer pages show this version.`;
  app.innerHTML=tabs+`<section class="bar"><p>${state}</p>
<div class="acts"><button id="pub"${published&&!dirty||saving?' disabled':''}>${published?(dirty?'Publish Changes':'Published'):'Publish to Trainer Pages'}</button>${published?`<button id="un" class="plain"${saving?' disabled':''}>${sure?'Press Again to Take Down':'Take Off Trainer Pages'}</button>`:''}<span class="w" role="status">${esc(note)}</span></div></section>
<p class="count">${TRAINERS.map(x=>`<span><b>${x}</b> ${many(kp.filter(r=>r.who===x).length,'KPSC Game')}</span>`).join('')}</p>
<p class="count"><span class="key">Yellow</span> ${c||t?[c&&many(c,'KPSC game')+' with a conflict',t&&many(t,'KPSC game')+' to double-check'].filter(Boolean).join(', '):'No KPSC conflicts'}</p>
${ch.gone.length?`<div class="warn"><b>No Longer on the League Schedule:</b> ${ch.gone.map(o=>esc(`${o.name}, ${day(o.date,{weekday:'short'})} ${tm(o.s)}, ${o.who}`)).join('; ')}</div>`:''}
${league.yesa?'':'<div class="warn">YESA games couldn\'t be read, so YESA conflicts are missing.</div>'}
${wk.days.map(d=>{const gs=R.filter(r=>r.date===d);return `<h2 class="band">${esc(day(d,long))}</h2>`+(gs.length?`<table><thead><tr><th>Time</th><th>Game</th><th>Venue</th><th>Trainer</th></tr></thead><tbody>${gs.map(r=>rowHtml(r,R)).join('')}</tbody></table>`:'<p class="off">No games listed.</p>')}).join('')}
<p class="w foot">Gray italic rows are YESA, shown only to check for conflicts. Drive times are estimates without traffic. Games count as one hour, and a move to another gym needs about ${SETUP} minutes to set up. League schedule last checked ${stamp(league.checked)}.</p>`;
}
async function send(method,path,body){
  const r=await fetch('/assignments/'+path,{method,body:body&&JSON.stringify(body),headers:body?{'Content-Type':'application/json'}:{}});
  if(r.status===401)throw new Error('You were signed out. Refresh the page and sign in again.');
  if(!r.ok)throw new Error(r.status===400?await r.text():"That didn't go through. Please try again.");
  return r;
}
const why=e=>e instanceof TypeError?"That didn't go through. Check your connection and try again.":e.message;
let queue=Promise.resolve();
// Saves run one at a time and in order, so an older draft can't land on top of a newer one.
function work(doing,job){
  const w=wk;saving++;note=doing;draw();
  queue=queue.then(job).then(t=>{if(w===wk)note=t},e=>{if(w===wk)note=why(e)}).then(()=>{saving--;draw()});
}
const saveDraft=()=>{const path='draft/'+wk.sat,body=structuredClone(draft);work('Saving...',async()=>{await send('PUT',path,body);return 'Draft Saved'})};
async function open(w){
  const mine=++load;wk=w;draft=published=null;note='';sure=false;draw();
  try{const x=await(await send('GET','draft/'+w.sat)).json();if(mine!==load)return;
    draft=x.draft||{who:{},training:{...TRAINING}};published=x.published;
  }catch(e){if(mine!==load)return;note=why(e)}
  draw();
}
app.addEventListener('change',e=>{
  const el=e.target;sure=false;
  if(el.dataset.key){const key=el.dataset.key;draft.who[key]=el.value;saveDraft();[...app.querySelectorAll('select')].find(s=>s.dataset.key===key)?.focus()}
  else if(el.dataset.time){
    const next={...draft.training,[el.dataset.time]:el.value};
    if(!next.t||!next.end||next.end<=next.t){app.querySelector('[role=status]').textContent='YESA Training needs an end time after its start.';return}
    draft.training=next;saveDraft();app.querySelector(`[data-time=${el.dataset.time}]`).focus()}
});
app.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.week)return open(weeks.find(w=>w.sat===b.dataset.week));
  const w=wk,path='published/'+w.sat;
  if(b.id==='pub'){sure=false;
    const body={days:w.days,rows:planRows().map(({key,...r})=>r)};
    work('Publishing...',async()=>{const x=await(await send('PUT',path,body)).json();if(w===wk)published=x;return 'The Trainer Pages Are Updated'})}
  if(b.id==='un'){if(!sure){sure=true;return draw()}
    sure=false;work('Taking it down...',async()=>{await send('DELETE',path);if(w===wk)published=null;return 'Taken Off the Trainer Pages'})}
});
async function start(){
  const fresh=await getLeague();
  if(!fresh){if(!league)app.innerHTML='<p class="off">The league schedule couldn\'t be loaded. Refresh the page to try again.</p>';return}
  if(saving)return;
  league=fresh;const sat=wk&&wk.sat;weeks=findWeeks();
  if(!weeks.length){wk=null;app.innerHTML='<p class="off">The league has no upcoming weekends with KPSC or YESA games yet.</p>';return}
  await open(weeks.find(w=>w.sat===sat)||weeks[0]);
}
start();
// Coming back to an open tab picks up league changes and drafts made on another device.
let left=0;
document.addEventListener('visibilitychange',()=>{if(document.hidden)left=Date.now();else if(Date.now()-left>6e5)start()});
