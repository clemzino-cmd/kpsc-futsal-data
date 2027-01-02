// Shared by the trainer pages and the Trainer Assignments page: teams, gyms, drive times and conflict checks.
const TRAINERS=['Anthony','Danilo','David'];
const YESA_TRAINER='Danilo';
// League team name, the name we show, and who gets its games unless Mike changes it. A KPSC team that isn't listed goes to Danilo.
const TEAMS=[
 ['KPSC Futsal Spirit White GU8','Spirit 2019 U8 White','Anthony'],
 ['KPSC Futsal Spirit Maroon GU8','Spirit 2019 U8 Maroon','Anthony'],
 ['KPSC Futsal Spirit White GU10','Spirit 2017 U10 White','Anthony'],
 ['KPSC Futsal United White BU12','United 2015 U12 White','Anthony'],
 ['KPSC Futsal Spirit Maroon GU10','Spirit 2017 U10 Maroon','Danilo'],
 ['KPSC Futsal Spirit GU12','Spirit 2015 U12','Danilo'],
 ['KPSC Futsal Spirit','Spirit 2014 U13','Danilo'],
 ['KPSC Futsal United BU7','United 2020/2021 U7','Danilo'],
 ['KPSC Futsal United BU9','United 2017/2018 U9','Danilo'],
 ['KPSC Futsal United BU12','United 2015/2016 U12','Danilo']];
const DEFAULT_TRAINER='Danilo';
// YESA Training at St. Peter's-by-the-Sea: the Saturdays on the dates list Mike sent, and the usual hours, which can be changed per weekend.
const TRAINING_DATES=['2027-01-09','2027-01-16','2027-01-23','2027-01-30','2027-02-06','2027-02-13','2027-02-27','2027-03-06'];
const TRAINING={t:'14:00',end:'19:00'};
const SETUP=15; // minutes wanted at a new gym before a game
const VEN={
 'NEWFIELD HS':['Newfield High School','145 Marshall Dr, Selden NY 11784'],
 'RONKONKOMA MIDDLE SCHOOL':['Ronkonkoma Middle School','501 Peconic St, Ronkonkoma NY 11779'],
 'OAKDALE MIDDLE SCHOOL':['Oakdale-Bohemia Middle School','60 Oakdale-Bohemia Rd, Oakdale NY 11769'],
 'OUR SAVIOR SCHOOL':['Our Savior New American School','140 Mark Tree Rd, Centereach NY 11720'],
 'SELDEN MIDDLE SCHOOL':['Selden Middle School','22 Jefferson Ave, Centereach NY 11720'],
 'CONNETQUOT HS':['Connetquot High School','190 7th St, Bohemia NY 11716'],
 'PETER':["St. Peter's-by-the-Sea",'500 S Country Rd, Bay Shore NY 11706']};
// Estimated driving minutes between buildings, no traffic, rounded to 5. Worked out from Overture Maps road data, Jan 2027.
const SHORT={N:'NEWFIELD HS',S:'SELDEN MIDDLE SCHOOL',R:'RONKONKOMA MIDDLE SCHOOL',O:'OAKDALE MIDDLE SCHOOL',V:'OUR SAVIOR SCHOOL',C:'CONNETQUOT HS',P:'PETER'};
const DRIVE={NS:5,NR:20,NO:25,NV:10,NC:25,NP:40,SR:20,SO:25,SV:10,SC:25,SP:40,RO:15,RV:20,RC:5,RP:30,OV:25,OC:10,OP:20,VC:25,VP:40,CP:30};
const LIVE='https://raw.githubusercontent.com/clemzino-cmd/kpsc-futsal-data/main/data.json';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const at=(d,t)=>new Date(d+'T'+t+':00');
const tm=x=>x.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const day=(d,o)=>at(d,'12:00').toLocaleDateString('en-US',o);
const long={weekday:'long',month:'long',day:'numeric'};
const dir=a=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(a);
const cap=s=>s.trim().toLowerCase().replace(/\b\w/g,x=>x.toUpperCase()).replace(/\bHs\b/,'HS');
const HOUR=36e5;
const isYesa=r=>/^YESA/.test(r.name);
const many=(n,w)=>n+' '+w+(n===1?'':'s');
const today=()=>new Date().toLocaleDateString('en-CA');
const span=days=>{const [a,b]=[days[0],days[days.length-1]].map(d=>day(d,{month:'short',day:'numeric'}));return a===b?a:a.slice(0,3)===b.slice(0,3)?a+'-'+b.slice(4):a+' - '+b};
// Driving minutes: 0 in the same building, null when we have no estimate.
const drive=(a,b)=>{if(a.place===b.place)return 0;const k=v=>Object.keys(SHORT).find(x=>SHORT[x]===v),x=k(a.v),y=k(b.v);return (x&&y&&(DRIVE[x+y]||DRIVE[y+x]))||null};

async function getLeague(){
  try{const r=await fetch(LIVE,{cache:'no-cache'});if(!r.ok)return null;const d=await r.json();
    const gs=Object.values(d.div).flatMap(x=>x.games).concat(d.yesa?d.yesa.games:[]);
    return isNaN(Date.parse(d.checked))||!gs.length||!gs.every(g=>/^\d{4}-\d\d-\d\d$/.test(g[0])&&/^\d\d:\d\d$/.test(g[1])&&typeof g[4]==='string')?null:d;
  }catch(e){return null}
}
// Every KPSC and YESA game on these days, one row per team, so KPSC against YESA gives two.
function toRows(league,days){
  if(!league)return[];
  const pick=(gs,re)=>gs.filter(g=>days.includes(g[0])).flatMap(g=>[[g[2],g[3]],[g[3],g[2]]].filter(([us])=>re.test(us)).map(([us,opp])=>{
    const v=Object.keys(VEN).find(k=>g[4].startsWith(k)),team=TEAMS.find(t=>t[0]===us);
    return {d:days.indexOf(g[0]),t:g[1],name:team?team[1]:us.replace(/^KPSC Futsal /,''),us,opp,...(v?{v}:{raw:g[4]}),c:v?cap(g[4].slice(v.length)):'',who:team?team[2]:/^YESA/.test(us)?YESA_TRAINER:DEFAULT_TRAINER}}));
  return [...pick(Object.values(league.div).flatMap(x=>x.games),/^KPSC/),...pick(league.yesa?league.yesa.games:[],/^YESA/)];
}
const expand=(p,days)=>({...p,date:days[p.d],place:p.v?VEN[p.v][0]:cap(p.raw),addr:p.v?VEN[p.v][1]:'',court:p.c||'',vs:p.opp||''});
const times=r=>{r.s=at(r.date,r.t);r.e=r.end?at(r.date,r.end):new Date(+r.s+HOUR);return r};

// Fills r.issues with {kind:'Conflict'|'Tight'|'Check',text}. Two YESA rows are never compared: that schedule is Danilo's own.
function findIssues(R){
  R.forEach(r=>r.issues=[]);
  const say=(r,kind,text,next)=>r.issues.push({kind,text,next}); // next: the text already gives the drive to the next game
  const what=r=>`${r.name} (${tm(r.s)} to ${tm(r.e)})`;
  R.forEach((a,i)=>R.forEach((b,j)=>{
    if(i===j||!a.who||a.who!==b.who||a.date!==b.date||+a.s>+b.s||(+a.s===+b.s&&i>j)||(isYesa(a)&&isYesa(b)))return;
    if(a.us&&a.us===b.opp&&a.opp===b.us&&+a.s===+b.s)return [a,b].forEach(r=>say(r,'Conflict',`${a.who} is listed for both teams in this game.`));
    if(a.e>b.s){say(a,'Conflict',`Overlaps ${what(b)} at ${b.place}.`);say(b,'Conflict',`Overlaps ${what(a)} at ${a.place}.`);return}
    if(R.some(c=>c!==a&&c!==b&&c.who===a.who&&c.date===a.date&&c.s>=a.e&&c.e<=b.s))return; // something else comes in between
    const m=drive(a,b),spare=(b.s-a.e)/6e4;
    if(m===0)return;
    if(m===null){if(spare<60)[a,b].forEach(r=>say(r,'Check',`No drive time on file between ${a.place} and ${b.place}.`));return}
    if(spare>=m+SETUP)return;
    const kind=spare<m?'Conflict':'Tight';
    say(a,kind,`Ends at ${tm(a.e)}. ${b.name} starts at ${tm(b.s)} at ${b.place}, about ${m} min away.`,true);
    say(b,kind,`${a.name} ends at ${tm(a.e)} at ${a.place}, about ${m} min away.`);
  }));
}
