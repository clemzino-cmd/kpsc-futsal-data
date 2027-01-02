{
// One plan for every trainer page. Each page names its trainer in <body data-trainer>. Shared gyms, drive times and conflict checks are in logistics.js.
// Jan 2-3 is typed below. Every later weekend is published from /assignments and read from /trainer-schedule.
const ME=document.body.dataset.trainer;
const SET_DAYS=['2027-01-02','2027-01-03'];
// v: key in VEN, c: court. note: shown to the other trainers, mine: shown on that trainer's own page. us/opp: league team names, used to pick up time, gym and score changes from the hourly league copy.
// Rows without us/opp (YESA Training) are not league games and stay as typed here.
// YESA league games on those days that are missing from the plan are added by themselves, under YESA_TRAINER.
const SET_PLAN=[
 {d:0,t:'14:00',end:'19:00',who:'Danilo',name:'YESA Training',v:'PETER',note:'Overlaps his 6:00 PM KPSC game at Oakdale.',mine:'Overlaps your 6:00 PM KPSC game at Oakdale.'},
 {d:0,t:'18:00',who:'Danilo',name:'Spirit 2015 U12',us:'KPSC Futsal Spirit GU12',opp:'Atlantic United Sparks I GU12',v:'OAKDALE MIDDLE SCHOOL',note:'Danilo is doing this game. It overlaps YESA Training, which runs until 7:00.',mine:"You're down for this KPSC game. It overlaps YESA Training, which runs until 7:00."},
 {d:0,t:'20:00',who:'Danilo',name:'YESA GU12',us:'YESA GU12',opp:'Long Island Futsal Academy GU12',v:'OAKDALE MIDDLE SCHOOL'},
 {d:1,t:'08:00',who:'Danilo',name:'Spirit 2014 U13',us:'KPSC Futsal Spirit',opp:'YESA GU13',v:'NEWFIELD HS',c:'New Gym',note:'Danilo is listed for both teams in this game.',mine:"You're listed for both teams in this game."},
 {d:1,t:'09:00',who:'Anthony',name:'Spirit 2019 U8 White',us:'KPSC Futsal Spirit White GU8',opp:'Sachem Slammers Academy GU8',v:'NEWFIELD HS',c:'Upper Gym'},
 {d:1,t:'10:00',who:'Anthony',name:'Spirit 2019 U8 Maroon',us:'KPSC Futsal Spirit Maroon GU8',opp:'Susa Carolina GU8',v:'NEWFIELD HS',c:'Upper Gym'},
 {d:1,t:'13:00',who:'Danilo',name:'United 2015 U12 White',us:'KPSC Futsal United White BU12',opp:'Brentwood SC Green BU12',v:'OAKDALE MIDDLE SCHOOL'},
 {d:1,t:'13:00',who:'Anthony',name:'Spirit 2017 U10 Maroon',us:'KPSC Futsal Spirit Maroon GU10',opp:'Court Queens 2 GU10',v:'RONKONKOMA MIDDLE SCHOOL'},
 {d:1,t:'15:00',who:'Danilo',name:'United 2020/2021 U7',us:'KPSC Futsal United BU7',opp:'West Islip Futsal BU7',v:'NEWFIELD HS',c:'Upper Gym',note:'Ends at 4:00, when his next game starts at Selden.'},
 {d:1,t:'15:00',who:'Anthony',name:'Spirit 2017 U10 Maroon',us:'KPSC Futsal Spirit Maroon GU10',opp:'Baymen Ripcurl GU10',v:'RONKONKOMA MIDDLE SCHOOL'},
 {d:1,t:'16:00',who:'Anthony',name:'Spirit 2017 U10 White',us:'KPSC Futsal Spirit White GU10',opp:'FC South Bay I GU10',v:'RONKONKOMA MIDDLE SCHOOL'},
 {d:1,t:'16:00',who:'Danilo',name:'United 2017/2018 U9',us:'KPSC Futsal United BU9',opp:'Sachem Team #3 BU9',v:'SELDEN MIDDLE SCHOOL',note:"Conflict: ends at 5:00, when his YESA game starts at Ronkonkoma."},
 {d:1,t:'17:00',who:'Danilo',name:'YESA GU11',us:'YESA GU11',opp:'TB Elite GU11',v:'RONKONKOMA MIDDLE SCHOOL',note:'Starts just as his KPSC game at Selden ends.'},
 {d:1,t:'18:00',who:'Danilo',name:'YESA GU14',us:'YESA GU14',opp:'Sound Beach Arsenal',v:'CONNETQUOT HS',c:'New Gym'},
 {d:1,t:'18:30',who:'Anthony',name:'United 2015/2016 U12',us:'KPSC Futsal United BU12',opp:'Atlantic United SC Revolution 1 BU12',v:'OUR SAVIOR SCHOOL'}];
const SHOW_PAST=true; // false hides weekends that are over from the weekend buttons
const SET={days:SET_DAYS,rows:SET_PLAN};
let weeks=[SET],week=SET,DAYS=SET_DAYS,PLAN=SET_PLAN,picked=null,planError=false;
const lastDay=w=>w.days[w.days.length-1];
// Show the weekend that is on now or next, unless the trainer picked another one.
function choose(){
  const up=weeks.filter(w=>lastDay(w)>=today()),list=SHOW_PAST?weeks:up;
  week=list.find(w=>w.days[0]===picked)||up[0]||weeks[weeks.length-1];DAYS=week.days;PLAN=week.rows;
  document.getElementById('weeks').innerHTML=list.length>1?list.map(w=>`<button data-week="${w.days[0]}" aria-pressed="${w===week}">${esc(span(w.days))}${lastDay(w)<today()?' (Past)':''}</button>`).join(''):'';
}

const shell=()=>{document.body.innerHTML=`<header><div class="hd"><img src="/trainers/crest.png" width="76" height="72" alt="Kings Park Soccer Club"><div><h1>Coach ${esc(ME)}'s Weekend Schedule</h1><p id="range"></p></div></div>
<nav aria-label="Other pages"><a href="/" target="_blank" rel="noopener">Schedules &amp; Standings</a><a href="/rosters" target="_blank" rel="noopener">Team Rosters</a></nav></header>
<main>
  <div id="weeks" class="weeks" role="group" aria-label="Weekend"></div>
  <div id="mine"></div>
  <section class="others">
    <h2>Other Trainers, If Coverage Is Needed</h2>
    <p class="sum">"You're Free" means you have nothing at that time. It doesn't count travel.${ME===YESA_TRAINER?'':" YESA is Danilo's own schedule. It's here only to spot conflicts with KPSC games and doesn't need coverage."}</p>
    <div id="others"></div>
  </section>
</main>
<footer><span id="source"></span> End times assume one-hour games. Drive times are estimates without traffic. <span id="fresh"></span></footer>`};
let live=null;

// Merge the typed plan with the league's current time, gym and score.
function rows(){
  const yesa=live&&live.yesa?live.yesa.games:[],all=live?Object.values(live.div).flatMap(x=>x.games).concat(yesa):[];
  const same=(g,p)=>(g[2]===p.us&&g[3]===p.opp)||(g[3]===p.us&&g[2]===p.opp);
  const set=week===SET,added=set?'Added from the league schedule. It was not on the Dec 31 schedule.':'Added by the league after this schedule was published.';
  const missing=toRows(live,DAYS).filter(r=>!PLAN.some(p=>same([0,0,r.us,r.opp],p)));
  // A new KPSC game has no trainer until the next publish. Jan 2-3 only ever adds YESA games.
  const extra=missing.filter(r=>isYesa(r)||!set).map(r=>({...r,who:isYesa(r)?YESA_TRAINER:'',note:added,mine:added}));
  const R=[...PLAN,...extra].map(p=>{
    const r={...expand(p,DAYS),flags:[]};
    if(live&&p.us&&(live.yesa||!p.us.startsWith('YESA'))){
      const pair=all.filter(g=>same(g,p));
      const g=pair.find(g=>g[0]===r.date&&g[1]===r.t)||pair.find(g=>g[0]===r.date)||pair.find(g=>DAYS.includes(g[0]));
      if(!g)r.flags.push('No longer on the league schedule. Check with Danilo');
      else{
        if(g[0]!==r.date||g[1]!==r.t){r.flags.push('Time changed by the league, was '+tm(at(r.date,r.t)));r.date=g[0];r.t=g[1]}
        const k=Object.keys(VEN).find(k=>g[4].startsWith(k)),court=k?cap(g[4].slice(k.length)):'';
        if(k!==p.v||court!==r.court||(!k&&g[4]!==p.raw)){r.v=k;r.flags.push('Gym changed by the league');r.place=k?VEN[k][0]:cap(g[4]);r.addr=k?VEN[k][1]:'';r.court=court}
        if(g[5]!=null&&g[6]!=null)r.score=g[2]===p.us?g[5]+'–'+g[6]:g[6]+'–'+g[5];
      }
    }
    return times(r)}).sort((a,b)=>a.s-b.s);
  // Jan 2-3 has typed notes. Later weekends get theirs from the conflict check, using the league's current times.
  if(!set){findIssues(R);R.forEach(r=>{r.note=r.mine=[r.note,...r.issues.map(x=>x.kind+': '+x.text)].filter(Boolean).join(' ')})}
  return R;
}
const flags=r=>r.flags.map(f=>`<div><span class="tag">${esc(f)}</span></div>`).join('');
const loc=r=>r.place+(r.court?', '+r.court:'');
const trip=(a,b)=>{const m=drive(a,b);if(!m)return'';const spare=(b.s-a.e)/6e4;
  return `<div class="trip"><b>About ${m} min drive</b> to ${esc(b.place)}${spare<m?' <span class="tag">Not Enough Time</span>':''}</div>`};
const count=gs=>{const y=gs.filter(isYesa).length,k=gs.length-y;return y?(k?many(k,'KPSC game')+' and ':'')+many(y,'YESA event'):many(k,'game')};
const gap=(a,b)=>`<div class="gap">Free ${tm(a.e)} to ${tm(b.s)}</div>`;

function draw(){
  choose();
  const R=rows(),mine=R.filter(r=>r.who===ME),now=Date.now(),next=mine.find(r=>r.e>now);
  document.getElementById('range').textContent=DAYS.map(d=>day(d,{weekday:'long',month:'short',day:'numeric'})).join(' and ');
  document.getElementById('mine').innerHTML=!mine.length?'<h2 class="day">This Weekend</h2><p class="off">You have no games this weekend.</p>':DAYS.map(d=>{
    const gs=mine.filter(r=>r.date===d),head=`<h2 class="day">${day(d,long)}</h2>`;
    if(!gs.length)return head+'<p class="off">No games for you.</p>';
    const stops=[];
    for(const g of gs){const s=stops[stops.length-1];s&&loc(s[0])===loc(g)?s.push(g):stops.push([g])}
    return head+`<p class="sum">${count(gs)} at ${many(new Set(gs.map(g=>g.place)).size,'location')}, ${tm(gs[0].s)} to about ${tm(new Date(Math.max(...gs.map(g=>g.e))))}</p>`+
    stops.map((s,i)=>{const prev=i&&stops[i-1][stops[i-1].length-1],f=s[0];
      return (prev?`<div class="gap">${trip(prev,f)}${f.s>prev.e?`Free ${tm(prev.e)} to ${tm(f.s)}`:prev.e>f.s?'These two overlap':'No break before the next one'}</div>`:'')+
      `<div class="stop"><div class="top"><div><h3>${esc(loc(f))}</h3><p class="addr">${esc(f.addr)}</p></div>${f.addr?`<a class="btn" href="${esc(dir(f.addr))}" aria-label="Directions to ${esc(f.place)}">Directions</a>`:''}</div>`+
      s.map((g,j)=>(j&&g.s>s[j-1].e?gap(s[j-1],g):'')+`<div class="g"><div class="t">${tm(g.s)}${g.end?`<div class="to">to ${tm(g.e)}</div>`:''}</div><div><div class="n">${esc(g.name)}</div>${g.vs?`<div class="o">vs ${esc(g.vs)}${g.score?` · <b>Final ${g.score}</b>`:''}</div>`:''}${g===next?`<span class="tag">${g.s<=now?'On Now':'Up Next'}</span>`:''}${flags(g)}${g.mine&&(week!==SET||!g.flags.length)?`<div class="warn">${esc(g.mine)}</div>`:''}</div></div>`).join('')+'</div>'}).join('')}).join('');
  document.getElementById('others').innerHTML=DAYS.map(d=>`<h3>${day(d,long)}</h3>`+(R.filter(r=>r.who!==ME&&r.date===d).map(r=>{
    const nx=R.filter(x=>x.who===r.who&&x.date===r.date&&x!==r&&x.s>=(week===SET?r.s:r.e))[0],m=nx&&!r.issues?.some(x=>x.next)?drive(r,nx):0,yesa=isYesa(r),busy=mine.some(m=>m.s<r.e&&m.e>r.s);
    return `<div class="r${yesa?' y':''}"><div class="t">${tm(r.s)}${r.end?`<div class="w">to ${tm(r.e)}</div>`:''}</div><div><b>${esc(r.name)}</b>${r.vs?' vs '+esc(r.vs):''}${r.score?` · <b>Final ${r.score}</b>`:''}<div class="w">${esc(loc(r))}${r.addr?` · <a href="${esc(dir(r.addr))}">Directions</a>`:''}</div>${flags(r)}${r.note&&(week!==SET||!r.flags.length)?`<div class="warn">${esc(r.note)}</div>`:''}${m?`<div class="w">Next: ${tm(nx.s)} at ${esc(nx.place)}, about ${m} min drive</div>`:''}</div><div class="who">${esc(r.who||(week===SET?'Not Listed':'Not Assigned Yet'))}${yesa?'':`<div class="${busy?'busy':'free'}">${busy?'You Have a Game':"You're Free"}</div>`}</div></div>`}).join('')||'<p class="w">Nothing listed.</p>')).join('')+
    TRAINERS.filter(n=>n!==ME&&!R.some(r=>r.who===n)).map(n=>`<p class="off" style="margin-top:22px"><b>${esc(n)}</b> has no games listed this weekend.</p>`).join('');
  document.getElementById('source').textContent=(week===SET?'Trainer assignments are from the Dec 31 schedule':'Trainer assignments were published '+new Date(week.at).toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))+', with all YESA under Danilo.'+(planError?" Couldn't check for a newer schedule just now.":weeks.every(w=>lastDay(w)<today())?" The next weekend's schedule isn't published yet.":'');
  document.getElementById('fresh').textContent=live?'League times, gyms and scores last checked '+new Date(live.checked).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'})+(live.yesa?'. YESA games last checked '+new Date(live.yesa.checked).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'}):'')+'. YESA Training is not a league game, so it is not checked.':"Couldn't check the league for changes just now.";
}
async function refresh(){
  const [league,plans]=await Promise.all([getLeague(),fetch('/trainer-schedule',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null)]);
  if(league)live=league;
  planError=!plans||!Array.isArray(plans.weeks);
  if(!planError)weeks=[SET,...plans.weeks.filter(w=>w.days[0]>SET_DAYS[0])].sort((a,b)=>a.days[0].localeCompare(b.days[0]));
  draw();
}
shell();
document.getElementById('weeks').addEventListener('click',e=>{const b=e.target.closest('button');if(b){picked=b.dataset.week;draw();document.querySelector('#weeks [aria-pressed=true]')?.focus()}});
if(lastDay(SET)>=today())draw(); // after Jan 3, wait for the published weekends instead of flashing an old one
refresh();setInterval(refresh,6e5);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
}
