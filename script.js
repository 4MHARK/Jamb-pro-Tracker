
// ═══════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════
const SK = 'jambpro_v1';
let S = (() => { try { return JSON.parse(localStorage.getItem(SK)) || ds(); } catch { return ds(); } })();
function ds() {
  return {
    scores:{english:0,maths:0,physics:0,chemistry:0},
    chain:{}, mocks:[], examDate:'',
    sessions:0, sessionDate:'',
    topicsDone:{english:[],maths:[],physics:[],chemistry:[]},
    tasks:{}, goals:[], pq:{total:0,correct:0,wrong:0},
    weekOffset:0
  };
}
function save() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch {} }

// ═══════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════
function nav(id, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  el.classList.add('active');
  if (id === 'analytics') renderAnalytics();
  if (id === 'mocks') renderMocks();
  if (id === 'questions') { if (!document.getElementById('questionArea').innerHTML) loadQuestion(); }
  if (id === 'planner') renderPlanner();
  if (id === 'overview') renderOverview();
}

// ═══════════════════════════════════════════
// GREETING
// ═══════════════════════════════════════════
function renderOverview() {
  const h = new Date().getHours();
  const g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('overviewGreeting').textContent = g + ' — let\'s get to work.';
  renderChain();
  updateOverviewStats();
}

// ═══════════════════════════════════════════
// COUNTDOWN
// ═══════════════════════════════════════════
function saveExamDate() {
  S.examDate = document.getElementById('examDateInput').value; save(); startCountdown();
}
function startCountdown() {
  if (S.examDate) document.getElementById('examDateInput').value = S.examDate;
  function tick() {
    if (!S.examDate) return;
    const diff = new Date(S.examDate + 'T00:00:00') - new Date();
    const days = Math.max(0, Math.floor(diff / 86400000));
    const hrs = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    document.getElementById('cdMain').textContent = days;
    document.getElementById('sidebarDays').textContent = days;
    document.getElementById('ov-days').textContent = days;
    document.getElementById('cdSub').textContent = days <= 7 ? '⚠️ Exam is very soon!' : days <= 30 ? 'Stay consistent every day!' : 'Keep grinding. You\'ve got this.';
    document.getElementById('ov-exam-label').textContent = 'days to exam';
    document.getElementById('cdUnits').hidden = false;
    document.getElementById('cdH').textContent = String(hrs).padStart(2,'0');
    document.getElementById('cdM').textContent = String(mins).padStart(2,'0');
    document.getElementById('cdS').textContent = String(secs).padStart(2,'0');
    document.getElementById('ov-days-bar').style.width = Math.min(100, Math.max(0, (1 - days/365)*100)) + '%';
  }
  tick(); setInterval(tick, 1000);
}

// ═══════════════════════════════════════════
// TIMER
// ═══════════════════════════════════════════
let tInt = null, tRun = false, tDur = 1500, tLeft = 1500, tBreak = false;
const TARC = 289;
function timerChangeDur() { if (!tRun) { tDur = parseInt(document.getElementById('timerSel').value)*60; tLeft = tDur; renderTimer(); } }
function timerToggle() {
  if (tRun) { clearInterval(tInt); tRun = false; document.getElementById('timerBtn').textContent = '▶ Resume'; }
  else {
    tRun = true; document.getElementById('timerBtn').textContent = '⏸ Pause';
    tInt = setInterval(() => {
      tLeft--;
      renderTimer();
      if (tLeft <= 0) {
        clearInterval(tInt); tRun = false;
        if (!tBreak) {
          const td = todayStr();
          if (S.sessionDate !== td) { S.sessions = 0; S.sessionDate = td; }
          S.sessions++; save();
          document.getElementById('sessCount').textContent = S.sessions;
          tBreak = true; tDur = 300; tLeft = 300;
          document.getElementById('timerLabel').textContent = 'Break';
          document.getElementById('timerBtn').textContent = '▶ Break';
          document.getElementById('timerArc').style.stroke = 'var(--math)';
          showToast('🎉 Session done! 5-min break.'); burst();
        } else {
          tBreak = false;
          tDur = parseInt(document.getElementById('timerSel').value)*60; tLeft = tDur;
          document.getElementById('timerLabel').textContent = 'Focus';
          document.getElementById('timerBtn').textContent = '▶ Start';
          document.getElementById('timerArc').style.stroke = 'var(--eng)';
          showToast('💪 Break over. Back to it!');
        }
        renderTimer();
      }
    }, 1000);
  }
}
function timerReset() { clearInterval(tInt); tRun = false; tBreak = false; tDur = parseInt(document.getElementById('timerSel').value)*60; tLeft = tDur; document.getElementById('timerLabel').textContent = 'Focus'; document.getElementById('timerBtn').textContent = '▶ Start'; document.getElementById('timerArc').style.stroke = 'var(--eng)'; renderTimer(); }
function renderTimer() {
  const m = Math.floor(tLeft/60), s = tLeft%60;
  document.getElementById('timerDisp').textContent = String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  document.getElementById('timerArc').style.strokeDashoffset = TARC*(1-(tLeft/tDur));
}

// ═══════════════════════════════════════════
// SCORES
// ═══════════════════════════════════════════
const SUBJS = ['english','maths','physics','chemistry'];
const COLORS = {english:'var(--eng)',maths:'var(--math)',physics:'var(--phy)',chemistry:'var(--chem)'};

function onSlider(inp) { const s=inp.dataset.s; S.scores[s]=parseInt(inp.value); applySUI(s,inp.value); updateTotals(); save(); }
function applySUI(s, v) {
  const el = document.getElementById('sv-'+s);
  if (el && el.tagName !== 'INPUT') el.textContent = v;
  const f = document.getElementById('sf-'+s);
  if (f) f.style.width = v + '%';
  const sl = document.querySelector(`input[data-s="${s}"]`);
  if (sl) sl.value = v;
}
function updateTotals() {
  const vals = SUBJS.map(s => S.scores[s]||0);
  const total = vals.reduce((a,b)=>a+b,0);
  const avg = Math.round(total/4);
  const gap = Math.max(0,200-total);
  const pct = Math.min(100,Math.round(total/200*100));
  document.getElementById('scoreTotal').textContent = total;
  document.getElementById('scoreAvg').textContent = avg;
  document.getElementById('scoreGap').textContent = gap;
  document.getElementById('scorePct').textContent = pct + '%';
  document.getElementById('ringNum').textContent = total;
  document.getElementById('tpPct').textContent = pct + '%';
  document.getElementById('tpFill').style.width = pct + '%';
  document.getElementById('ringFill').style.strokeDashoffset = 326.7 - (326.7*Math.min(total,400)/400);
  const pill = document.getElementById('scorePill');
  const ts = document.getElementById('scoreTotal');
  if (total >= 200) { pill.className='status-pill sp-green'; pill.textContent='🎉 Target reached! You\'re getting in!'; ts.style.color='var(--green)'; }
  else if (total >= 150) { pill.className='status-pill sp-amber'; pill.textContent=`🔥 Almost there — ${gap} more to go!`; ts.style.color='var(--amber)'; }
  else { pill.className='status-pill sp-red'; pill.textContent=`💪 Keep pushing — ${gap} more needed`; ts.style.color='var(--text)'; }
  document.getElementById('ov-total').textContent = total;
  document.getElementById('ov-total-bar').style.width = (total/400*100) + '%';
}
function editScore(s) {
  const el = document.getElementById('sv-'+s);
  if (!el || el.tagName==='INPUT') return;
  const cur = S.scores[s]||0;
  const inp = document.createElement('input');
  inp.type='number'; inp.min=0; inp.max=100; inp.value=cur; inp.className='sr-score-input';
  el.replaceWith(inp); inp.focus(); inp.select();
  function commit() {
    const v = Math.min(100,Math.max(0,parseInt(inp.value)||0));
    S.scores[s]=v; const div=document.createElement('div');
    div.className='sr-score'; div.id='sv-'+s; div.title='Click to type'; div.textContent=v; div.onclick=()=>editScore(s);
    inp.replaceWith(div); applySUI(s,v); updateTotals(); save();
  }
  inp.addEventListener('blur',commit);
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter')inp.blur(); if(e.key==='Escape'){inp.value=cur;inp.blur();} });
}
function resetScores() {
  if (!confirm('Reset all scores?')) return;
  SUBJS.forEach(s=>{S.scores[s]=0; applySUI(s,0);}); updateTotals(); save();
}

// ═══════════════════════════════════════════
// CHAIN
// ═══════════════════════════════════════════
function renderChain() {
  const grid = document.getElementById('chainGrid');
  if (!grid) return;
  grid.innerHTML=''; const today=todayStr();
  for(let i=34;i>=0;i--){
    const d=new Date(); d.setDate(d.getDate()-i);
    const k=d.toISOString().slice(0,10);
    const el=document.createElement('div');
    el.className='chain-day'+(S.chain[k]?' done':'')+(k===today?' today-day':'');
    el.textContent=S.chain[k]?'✓':d.getDate(); el.title=k; el.onclick=()=>{S.chain[k]=!S.chain[k];save();renderChain();updateOverviewStats();};
    grid.appendChild(el);
  }
  let streak=0,best=0,tmp=0,total=0;
  const d=new Date();
  while(true){const k=d.toISOString().slice(0,10);if(S.chain[k]){streak++;d.setDate(d.getDate()-1);}else break;}
  for(let i=0;i<=365;i++){const dx=new Date();dx.setDate(dx.getDate()-i);const k=dx.toISOString().slice(0,10);if(S.chain[k]){tmp++;best=Math.max(best,tmp);}else tmp=0;}
  Object.values(S.chain).forEach(v=>{if(v)total++;});
  document.getElementById('chainStreak').textContent=streak;
  document.getElementById('chainBest').textContent=best;
  document.getElementById('chainTotal').textContent=total;
  document.getElementById('ov-streak').textContent=streak;
  document.getElementById('ov-streak-bar').style.width=Math.min(100,streak/30*100)+'%';
  if(streak===7)showToast('🔥 7-day streak! On fire!');
  if(streak===14){showToast('🚀 14-day streak! Legendary!');burst();}
  if(streak===30){showToast('👑 30 days! UNSTOPPABLE!');burst();}
}
function markToday(){S.chain[todayStr()]=true;save();renderChain();showToast('✅ Today marked! Keep the chain! 🔥');burst();}

// ═══════════════════════════════════════════
// OVERVIEW STATS
// ═══════════════════════════════════════════
function updateOverviewStats() {
  const done = SUBJS.reduce((a,s)=>(a+(S.topicsDone[s]||[]).length),0);
  document.getElementById('ov-topics').textContent = done;
  document.getElementById('ov-topics-sub').textContent = 'of 40 topics';
  document.getElementById('ov-topics-bar').style.width = (done/40*100)+'%';
}

// ═══════════════════════════════════════════
// MOCK TESTS
// ═══════════════════════════════════════════
function logMock() {
  const date=document.getElementById('mockDate').value||todayStr();
  const e=clamp(document.getElementById('mi-english').value);
  const m=clamp(document.getElementById('mi-maths').value);
  const p=clamp(document.getElementById('mi-physics').value);
  const c=clamp(document.getElementById('mi-chemistry').value);
  if(e+m+p+c===0){showToast('⚠️ Enter at least one score');return;}
  S.mocks.push({date,e,m,p,c,total:e+m+p+c});
  S.mocks.sort((a,b)=>a.date.localeCompare(b.date));
  save(); renderMocks(); showToast('✅ Mock test logged!');
  ['mi-english','mi-maths','mi-physics','mi-chemistry'].forEach(id=>document.getElementById(id).value='');
}
function clamp(v){return Math.min(100,Math.max(0,parseInt(v)||0));}
function renderMocks() {
  const hist=document.getElementById('mockHistory');
  if(!S.mocks.length){hist.innerHTML='<div style="text-align:center;padding:1.5rem;color:var(--muted2);font-size:.85rem">No mock tests yet. Log one above ☝️</div>';return;}
  hist.innerHTML=[...S.mocks].reverse().map((mk,i,arr)=>{
    const prev=arr[i+1]; let delta='',dc='eq';
    if(prev){const d=mk.total-prev.total;delta=(d>0?'+':'')+d;dc=d>0?'up':d<0?'dn':'eq';}
    return `<div class="mock-entry">
      <div class="me-date">${mk.date}</div>
      <div class="me-scores">
        <span class="me-badge" style="background:rgba(129,140,248,.12);color:var(--eng)">${mk.e}</span>
        <span class="me-badge" style="background:rgba(52,211,153,.1);color:var(--math)">${mk.m}</span>
        <span class="me-badge" style="background:rgba(244,114,182,.1);color:var(--phy)">${mk.p}</span>
        <span class="me-badge" style="background:rgba(251,191,36,.1);color:var(--chem)">${mk.c}</span>
      </div>
      <div class="me-total">${mk.total}</div>
      ${delta?`<div class="me-delta delta-${dc}">${delta}</div>`:''}
      <button class="btn btn-xs" style="background:rgba(248,113,113,.1);color:var(--red);border:1px solid rgba(248,113,113,.2)" onclick="delMock(${S.mocks.length-1-i})">✕</button>
    </div>`;
  }).join('');
  const row=document.getElementById('mockSummaryRow');
  if(row){
    const tots=S.mocks.map(m=>m.total);
    const best=Math.max(...tots),avg=Math.round(tots.reduce((a,b)=>a+b,0)/tots.length);
    row.innerHTML=`
      <div class="pq-stat"><div class="ps-val" style="color:var(--green)">${best}</div><div class="ps-label">Best Mock</div></div>
      <div class="pq-stat"><div class="ps-val" style="color:var(--eng)">${avg}</div><div class="ps-label">Average</div></div>
      <div class="pq-stat"><div class="ps-val" style="color:var(--amber)">${S.mocks.length}</div><div class="ps-label">Tests Taken</div></div>
    `;
  }
}
function delMock(i){S.mocks.splice(i,1);save();renderMocks();}

// ═══════════════════════════════════════════
// ANALYTICS
// ═══════════════════════════════════════════
let radarChart=null, trendChart=null;
function renderAnalytics() {
  // weakness list
  const wl=document.getElementById('weaknessList');
  const sorted=[...SUBJS].sort((a,b)=>(S.scores[a]||0)-(S.scores[b]||0));
  const names={english:'English',maths:'Maths',physics:'Physics',chemistry:'Chemistry'};
  wl.innerHTML=sorted.map((s,i)=>{
    const v=S.scores[s]||0;
    const tag=v<40?'<span class="wi-tag tag-red">Needs work</span>':v<65?'<span class="wi-tag tag-amber">Improving</span>':'<span class="wi-tag tag-green">Strong</span>';
    return `<div class="weakness-item">
      <div class="wi-rank">#${i+1}</div>
      <div class="wi-subj" style="color:${COLORS[s]}">${names[s]}</div>
      <div class="wi-bar-wrap"><div class="wi-bar-outer"><div class="wi-bar-fill" style="width:${v}%;background:${COLORS[s]}"></div></div></div>
      <div class="wi-score" style="color:${COLORS[s]}">${v}</div>
      ${tag}
    </div>`;
  }).join('');
  // radar
  const ctx=document.getElementById('radarChart').getContext('2d');
  if(radarChart)radarChart.destroy();
  radarChart=new Chart(ctx,{type:'radar',data:{labels:['English','Maths','Physics','Chemistry'],datasets:[{label:'Score',data:SUBJS.map(s=>S.scores[s]||0),backgroundColor:'rgba(129,140,248,.15)',borderColor:'var(--eng)',pointBackgroundColor:'var(--eng)',pointRadius:4,borderWidth:2},{label:'Target',data:[50,50,50,50],backgroundColor:'rgba(52,211,153,.05)',borderColor:'rgba(52,211,153,.4)',borderDash:[5,5],pointRadius:0,borderWidth:1.5}]},options:{responsive:true,maintainAspectRatio:false,scales:{r:{min:0,max:100,ticks:{display:false,stepSize:25},grid:{color:'rgba(255,255,255,.06)'},angleLines:{color:'rgba(255,255,255,.06)'},pointLabels:{color:'#6b7299',font:{family:"'Outfit'",size:11}}}},plugins:{legend:{labels:{color:'#6b7299',font:{family:"'Outfit'"},boxWidth:10}}}}});
  // trend chart
  const ctx2=document.getElementById('trendChart').getContext('2d');
  if(trendChart)trendChart.destroy();
  if(S.mocks.length){
    const labels=S.mocks.map(m=>m.date.slice(5));
    trendChart=new Chart(ctx2,{type:'line',data:{labels,datasets:[
      {label:'Total',data:S.mocks.map(m=>m.total),borderColor:'#fff',backgroundColor:'rgba(255,255,255,.05)',tension:.4,pointRadius:4,borderWidth:2.5},
      {label:'English',data:S.mocks.map(m=>m.e),borderColor:'var(--eng)',backgroundColor:'transparent',tension:.4,pointRadius:2,borderWidth:1.5},
      {label:'Maths',data:S.mocks.map(m=>m.m),borderColor:'var(--math)',backgroundColor:'transparent',tension:.4,pointRadius:2,borderWidth:1.5},
      {label:'Physics',data:S.mocks.map(m=>m.p),borderColor:'var(--phy)',backgroundColor:'transparent',tension:.4,pointRadius:2,borderWidth:1.5},
      {label:'Chemistry',data:S.mocks.map(m=>m.c),borderColor:'var(--chem)',backgroundColor:'transparent',tension:.4,pointRadius:2,borderWidth:1.5},
    ]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#6b7299',font:{family:"'Outfit'"},boxWidth:10}},tooltip:{backgroundColor:'#0c0e18',borderColor:'#252a3d',borderWidth:1}},scales:{x:{ticks:{color:'#4a5070',font:{family:"'JetBrains Mono'",size:10}},grid:{color:'rgba(255,255,255,.04)'}},y:{min:0,max:400,ticks:{color:'#4a5070',font:{family:"'JetBrains Mono'",size:10}},grid:{color:'rgba(255,255,255,.04)'}}}}});
  } else {
    const c=ctx2.canvas; c.getContext('2d').fillStyle='var(--muted2)'; // placeholder
  }
  // summary stats
  if(S.mocks.length){
    const tots=S.mocks.map(m=>m.total);
    document.getElementById('an-best').textContent=Math.max(...tots);
    document.getElementById('an-avg').textContent=Math.round(tots.reduce((a,b)=>a+b,0)/tots.length);
    document.getElementById('an-improve').textContent=(tots[tots.length-1]-tots[0]>0?'+':'')+(tots[tots.length-1]-tots[0]);
  }
  const acc=S.pq.total>0?Math.round(S.pq.correct/S.pq.total*100):0;
  document.getElementById('an-acc').textContent=acc+'%';
  // insights
  const insights=document.getElementById('insightCards');
  const weakest=SUBJS.reduce((a,b)=>(S.scores[a]||0)<=(S.scores[b]||0)?a:b);
  const strongest=SUBJS.reduce((a,b)=>(S.scores[a]||0)>=(S.scores[b]||0)?a:b);
  const total=SUBJS.reduce((a,s)=>a+(S.scores[s]||0),0);
  const gap=Math.max(0,200-total);
  const insightList=[
    {icon:'🎯',text:`You need <strong>${gap} more points</strong> to hit your 200 target. That's just <strong>${Math.ceil(gap/4)} points per subject</strong> on average.`},
    {icon:'⚠️',text:`Your weakest subject is <strong style="color:${COLORS[weakest]}">${weakest.charAt(0).toUpperCase()+weakest.slice(1)}</strong> at ${S.scores[weakest]||0}/100. Focus more time here.`},
    {icon:'💪',text:`Your strongest subject is <strong style="color:${COLORS[strongest]}">${strongest.charAt(0).toUpperCase()+strongest.slice(1)}</strong> at ${S.scores[strongest]||0}/100. Use this as your confidence base.`},
    {icon:'📈',text:S.mocks.length>=2?`Your mock scores are <strong>${S.mocks[S.mocks.length-1].total > S.mocks[0].total ? 'trending up' : 'trending down'}</strong>. ${S.mocks[S.mocks.length-1].total > S.mocks[0].total ? 'Keep up the momentum!' : 'Review your weak areas and try again.'}`:`<strong>Log at least 2 mock tests</strong> to see your trend and get performance insights.`},
  ];
  insights.innerHTML=insightList.map(i=>`<div class="insight-card"><div class="ic-icon">${i.icon}</div><div class="ic-text">${i.text}</div></div>`).join('');
}

// ═══════════════════════════════════════════
// PRACTICE QUESTIONS
// ═══════════════════════════════════════════
const QUESTIONS = [
  {subj:'maths',diff:'easy',q:'Simplify: 2³ × 2²',opts:['2⁵','2⁶','4⁵','2'],ans:0,exp:'When multiplying powers with the same base, add the exponents: 2³ × 2² = 2^(3+2) = 2⁵ = 32.'},
  {subj:'maths',diff:'medium',q:'Find x if 3x + 7 = 22',opts:['x = 3','x = 5','x = 4','x = 6'],ans:1,exp:'3x = 22 − 7 = 15, so x = 15/3 = 5.'},
  {subj:'maths',diff:'medium',q:'The sum of the roots of x² − 5x + 6 = 0 is:',opts:['6','−5','5','−6'],ans:2,exp:'By Vieta\'s formula, for ax²+bx+c=0, sum of roots = −b/a = −(−5)/1 = 5.'},
  {subj:'maths',diff:'hard',q:'If log₂8 = x, find x.',opts:['2','4','3','8'],ans:2,exp:'log₂8 = x means 2^x = 8 = 2³. Therefore x = 3.'},
  {subj:'physics',diff:'easy',q:'The SI unit of force is:',opts:['Watt','Joule','Newton','Pascal'],ans:2,exp:'Force is measured in Newtons (N). One Newton is the force needed to accelerate 1 kg by 1 m/s².'},
  {subj:'physics',diff:'medium',q:'A body moves with velocity 20 m/s and decelerates at 4 m/s². Time to stop:',opts:['4 s','5 s','8 s','10 s'],ans:1,exp:'Using v = u + at: 0 = 20 + (−4)t → t = 20/4 = 5 s.'},
  {subj:'physics',diff:'medium',q:'Which of these is a scalar quantity?',opts:['Velocity','Force','Speed','Displacement'],ans:2,exp:'Speed is a scalar — it has magnitude only. Velocity, force, and displacement are vectors (they have direction too).'},
  {subj:'physics',diff:'hard',q:'A wave has frequency 500 Hz and wavelength 0.6 m. Its speed is:',opts:['300 m/s','250 m/s','500 m/s','830 m/s'],ans:0,exp:'v = fλ = 500 × 0.6 = 300 m/s.'},
  {subj:'chemistry',diff:'easy',q:'The atomic number of Carbon is:',opts:['6','12','14','8'],ans:0,exp:'Carbon (C) has 6 protons, so its atomic number is 6. Its mass number is 12.'},
  {subj:'chemistry',diff:'medium',q:'Which gas is produced when zinc reacts with dilute H₂SO₄?',opts:['O₂','CO₂','SO₂','H₂'],ans:3,exp:'Zn + H₂SO₄ → ZnSO₄ + H₂. Hydrogen gas is produced when an active metal reacts with a dilute acid.'},
  {subj:'chemistry',diff:'medium',q:'What is the pH of a neutral solution at 25°C?',opts:['0','14','7','5'],ans:2,exp:'A neutral solution has equal concentrations of H⁺ and OH⁻ ions, giving pH = 7.'},
  {subj:'chemistry',diff:'hard',q:'Calculate moles in 22g of CO₂ (Molar mass = 44 g/mol):',opts:['0.25','0.5','1','2'],ans:1,exp:'Moles = mass/molar mass = 22/44 = 0.5 mol.'},
  {subj:'english',diff:'easy',q:'Choose the word closest in meaning to "Benevolent":',opts:['Cruel','Kind','Lazy','Stubborn'],ans:1,exp:'"Benevolent" means well-meaning and kind. It comes from Latin bene (well) + volent (wishing).'},
  {subj:'english',diff:'medium',q:'Identify the figure of speech: "The wind whispered through the trees."',opts:['Simile','Metaphor','Personification','Hyperbole'],ans:2,exp:'Personification gives human qualities (whispering) to non-human things (wind). Simile uses "like/as", metaphor directly equates two things.'},
  {subj:'english',diff:'medium',q:'Which sentence is grammatically correct?',opts:['He don\'t know the answer.','She have gone to school.','They are playing football.','We was late for class.'],ans:2,exp:'"They are playing football" is correct. Option A needs "doesn\'t", B needs "has gone", D needs "were".'},
  {subj:'english',diff:'hard',q:'The plural of "criterion" is:',opts:['criterions','criteria','criterias','criterion'],ans:1,exp:'"Criteria" is the correct plural of "criterion" (Greek origin). "Criterias" is incorrect as criteria is already plural.'},
  {subj:'maths',diff:'hard',q:'If a matrix A = [[2,1],[3,4]], its determinant is:',opts:['5','8','11','–5'],ans:0,exp:'det(A) = (2×4) − (1×3) = 8 − 3 = 5.'},
  {subj:'physics',diff:'hard',q:'Which law states that pressure of a gas is inversely proportional to volume at constant temperature?',opts:['Charles\'s Law','Avogadro\'s Law','Boyle\'s Law','Dalton\'s Law'],ans:2,exp:'Boyle\'s Law: P ∝ 1/V at constant temperature. PV = constant.'},
  {subj:'chemistry',diff:'easy',q:'NaCl is an example of a:',opts:['Covalent compound','Ionic compound','Metallic bond','Hydrogen bond'],ans:1,exp:'NaCl (sodium chloride) is formed by ionic bonding — Na donates an electron to Cl, forming Na⁺ and Cl⁻ ions.'},
  {subj:'english',diff:'easy',q:'What is the antonym of "Abundant"?',opts:['Plentiful','Scarce','Rich','Common'],ans:1,exp:'"Scarce" means insufficient in quantity — the opposite of abundant (plentiful/more than enough).'},
];

let currentQ = null;
function loadQuestion() {
  const subj = document.getElementById('pqSubject').value;
  const diff = document.getElementById('pqDiff').value;
  let pool = QUESTIONS.filter(q => (subj==='all'||q.subj===subj) && (diff==='all'||q.diff===diff));
  if (!pool.length) pool = QUESTIONS;
  currentQ = pool[Math.floor(Math.random()*pool.length)];
  renderQuestion();
}
function renderQuestion() {
  if (!currentQ) return;
  const q = currentQ;
  const tagColors = {english:'rgba(129,140,248,.15)',maths:'rgba(52,211,153,.1)',physics:'rgba(244,114,182,.1)',chemistry:'rgba(251,191,36,.1)'};
  const tagTextColors = {english:'var(--eng)',maths:'var(--math)',physics:'var(--phy)',chemistry:'var(--chem)'};
  const diffColors = {easy:'var(--green)',medium:'var(--amber)',hard:'var(--red)'};
  document.getElementById('questionArea').innerHTML = `
    <div class="question-card" id="qCard">
      <div class="qc-meta">
        <span class="qc-tag" style="background:${tagColors[q.subj]};color:${tagTextColors[q.subj]}">${q.subj.charAt(0).toUpperCase()+q.subj.slice(1)}</span>
        <span class="qc-tag" style="background:rgba(255,255,255,.05);color:${diffColors[q.diff]}">${q.diff}</span>
      </div>
      <div class="qc-text">${q.q}</div>
      <div class="options-grid">
        ${q.opts.map((o,i)=>`<button class="option-btn" id="opt-${i}" onclick="answerQ(${i})"><span class="opt-key">${String.fromCharCode(65+i)}.</span>${o}</button>`).join('')}
      </div>
      <div class="explanation-box" id="explanationBox"><strong>Explanation:</strong> ${q.exp}</div>
      <div class="qc-actions">
        <button class="btn btn-primary btn-sm" onclick="loadQuestion()">Next Question →</button>
      </div>
    </div>`;
}
function answerQ(i) {
  const q = currentQ; if (!q) return;
  document.querySelectorAll('.option-btn').forEach(b => b.disabled = true);
  document.getElementById('opt-'+i).classList.add(i===q.ans?'correct':'wrong');
  if (i!==q.ans) document.getElementById('opt-'+q.ans).classList.add('reveal-correct');
  document.getElementById('explanationBox').style.display='block';
  S.pq.total++; if(i===q.ans){S.pq.correct++;showToast('✅ Correct!');}else{S.pq.wrong++;showToast('❌ Wrong — see explanation');}
  save(); updatePQStats();
}
function updatePQStats() {
  document.getElementById('pq-total').textContent=S.pq.total;
  document.getElementById('pq-correct').textContent=S.pq.correct;
  document.getElementById('pq-wrong').textContent=S.pq.wrong;
  const acc=S.pq.total>0?Math.round(S.pq.correct/S.pq.total*100):0;
  document.getElementById('pq-acc').textContent=acc+'%';
}
function resetPQStats(){if(!confirm('Reset practice stats?'))return;S.pq={total:0,correct:0,wrong:0};save();updatePQStats();showToast('Stats reset');}

// ═══════════════════════════════════════════
// PLANNER
// ═══════════════════════════════════════════
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const SUBJ_COLORS = {english:'#818cf8',maths:'#34d399',physics:'#f472b6',chemistry:'#fbbf24',general:'#60a5fa'};
let pendingTaskDay = null;

function getWeekDates(offset=0) {
  const today = new Date(); today.setDate(today.getDate() - today.getDay() + offset*7);
  return Array.from({length:7},(_,i)=>{ const d=new Date(today); d.setDate(today.getDate()+i); return d; });
}
function renderPlanner() {
  const dates = getWeekDates(S.weekOffset||0);
  const today = todayStr();
  document.getElementById('weekLabel').textContent = dates[0].toLocaleDateString('en',{month:'short',day:'numeric'}) + ' – ' + dates[6].toLocaleDateString('en',{month:'short',day:'numeric'});
  const grid = document.getElementById('weekGrid');
  grid.innerHTML = dates.map(d => {
    const k = d.toISOString().slice(0,10);
    const isToday = k===today;
    const tasks = (S.tasks[k]||[]);
    return `<div class="day-col${isToday?' today-col':''}">
      <div class="day-header${isToday?' today-h':''}">${DAYS[d.getDay()]}<br><small>${d.getDate()}</small></div>
      <div class="day-tasks" id="dt-${k}">
        ${tasks.map((t,i)=>`<div class="day-task${t.done?' done-task':''}" style="background:${SUBJ_COLORS[t.subj]||'#60a5fa'}22;color:${SUBJ_COLORS[t.subj]||'#60a5fa'}" onclick="toggleTask('${k}',${i})">
          <span class="dt-dot" style="background:${SUBJ_COLORS[t.subj]||'#60a5fa'}"></span>${t.text}
        </div>`).join('')}
        <button class="add-task-btn" onclick="openTaskModal('${k}')">+ add</button>
      </div>
    </div>`;
  }).join('');
  renderGoals();
}
function openTaskModal(day) { pendingTaskDay=day; document.getElementById('taskText').value=''; document.getElementById('taskModal').classList.add('open'); setTimeout(()=>document.getElementById('taskText').focus(),100); }
function saveTask() {
  const text=document.getElementById('taskText').value.trim();
  if(!text)return;
  const subj=document.getElementById('taskSubj').value;
  if(!S.tasks[pendingTaskDay])S.tasks[pendingTaskDay]=[];
  S.tasks[pendingTaskDay].push({text,subj,done:false});
  save(); closeModal('taskModal'); renderPlanner();
}
function toggleTask(day,i){if(!S.tasks[day])return;S.tasks[day][i].done=!S.tasks[day][i].done;save();renderPlanner();}
function openGoalModal(){document.getElementById('goalText').value='';document.getElementById('goalModal').classList.add('open');setTimeout(()=>document.getElementById('goalText').focus(),100);}
function saveGoal(){const text=document.getElementById('goalText').value.trim();if(!text)return;const subj=document.getElementById('goalSubj').value;S.goals.push({text,subj,done:false});save();closeModal('goalModal');renderGoals();}
function toggleGoal(i){S.goals[i].done=!S.goals[i].done;save();renderGoals();}
function renderGoals(){
  const el=document.getElementById('goalsList');
  if(!S.goals.length){el.innerHTML='<div style="color:var(--muted2);font-size:.82rem;padding:.5rem 0">No goals yet. Add one to keep yourself accountable.</div>';return;}
  el.innerHTML=S.goals.map((g,i)=>`<div class="goal-item">
    <div class="goal-check${g.done?' checked':''}" onclick="toggleGoal(${i})">${g.done?'✓':''}</div>
    <div class="goal-text${g.done?' done-goal':''}">${g.text}</div>
    <span class="goal-subj" style="background:${SUBJ_COLORS[g.subj]||'#60a5fa'}22;color:${SUBJ_COLORS[g.subj]||'#60a5fa'}">${g.subj}</span>
    <button class="btn btn-xs" style="background:rgba(248,113,113,.1);color:var(--red);border:none;padding:.2rem .4rem" onclick="S.goals.splice(${i},1);save();renderGoals()">✕</button>
  </div>`).join('');
}
function prevWeek(){S.weekOffset=(S.weekOffset||0)-1;save();renderPlanner();}
function nextWeek(){S.weekOffset=(S.weekOffset||0)+1;save();renderPlanner();}
function goToday(){S.weekOffset=0;save();renderPlanner();}
function closeModal(id){document.getElementById(id).classList.remove('open');}
document.querySelectorAll('.task-modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('open');}));

// ═══════════════════════════════════════════
// AI TUTOR
// ═══════════════════════════════════════════
let aiSubject = '';
let aiLoading = false;
function setAiSubj(s, el) {
  aiSubject=s;
  document.querySelectorAll('.chat-pill').forEach(p=>p.classList.remove('active-pill'));
  el.classList.add('active-pill');
}
function useChip(el) { document.getElementById('chatInput').value=el.textContent; document.getElementById('chatInput').focus(); }
function chatKeydown(e) { if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat();} }
function autoResize(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,120)+'px';}
async function sendChat() {
  if(aiLoading)return;
  const inp=document.getElementById('chatInput');
  const msg=inp.value.trim();
  if(!msg)return;
  inp.value=''; inp.style.height='auto';
  appendMsg(msg,'user');
  document.getElementById('suggChips').style.display='none';
  aiLoading=true;
  document.getElementById('chatSendBtn').disabled=true;
  const typingId=appendTyping();
  const systemPrompt=`You are a focused JAMB exam tutor for a Nigerian secondary school student. Your job is to help them understand exam topics across English Language, Mathematics, Physics, and Chemistry — the 4 JAMB subjects.

Be concise, encouraging, and clear. Use simple language. When explaining maths or science, show steps. When relevant, relate answers to JAMB exam patterns.${aiSubject?` The student is currently focused on: ${aiSubject}.`:''}

The student's current scores: English ${S.scores.english||0}/100, Maths ${S.scores.maths||0}/100, Physics ${S.scores.physics||0}/100, Chemistry ${S.scores.chemistry||0}/100. Total: ${SUBJS.reduce((a,s)=>a+(S.scores[s]||0),0)}/400. Target: 200.

Keep responses under 250 words unless solving a complex problem. Use line breaks for readability.`;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        model:'claude-sonnet-4-20250514',
        max_tokens:1000,
        system:systemPrompt,
        messages:[{role:'user',content:msg}]
      })
    });
    const data=await res.json();
    removeTyping(typingId);
    const text=data.content?.find(b=>b.type==='text')?.text||'Sorry, I had trouble answering that. Please try again.';
    appendMsg(text,'ai');
  } catch(err) {
    removeTyping(typingId);
    appendMsg('Connection error. Please check your internet and try again.','ai');
  }
  aiLoading=false;
  document.getElementById('chatSendBtn').disabled=false;
}
function appendMsg(text,role){
  const box=document.getElementById('chatMessages');
  const div=document.createElement('div');
  div.className='msg '+(role==='user'?'user-msg':'ai-msg');
  div.innerHTML=`<div class="msg-avatar ${role==='user'?'user-av':'ai-av'}">${role==='user'?'You':'🎓'}</div><div class="msg-bubble">${text.replace(/\n/g,'<br>')}</div>`;
  box.appendChild(div);
  box.scrollTop=box.scrollHeight;
  return div;
}
function appendTyping(){
  const box=document.getElementById('chatMessages');
  const div=document.createElement('div');
  div.className='msg ai-msg'; div.id='typing-indicator';
  div.innerHTML=`<div class="msg-avatar ai-av">🎓</div><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>`;
  box.appendChild(div); box.scrollTop=box.scrollHeight;
  return 'typing-indicator';
}
function removeTyping(id){const el=document.getElementById(id);if(el)el.remove();}

// ═══════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════
function todayStr(){return new Date().toISOString().slice(0,10);}
let toastT=null;
function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),3000);}
function burst(){
  const c=document.getElementById('confetti');const ctx=c.getContext('2d');
  c.width=window.innerWidth;c.height=window.innerHeight;
  const p=Array.from({length:100},()=>({x:Math.random()*c.width,y:Math.random()*c.height*.4,r:Math.random()*6+2,c:['#818cf8','#34d399','#f472b6','#fbbf24','#fff'][Math.floor(Math.random()*5)],vx:(Math.random()-.5)*5,vy:Math.random()*3+1,life:1}));
  (function draw(){ctx.clearRect(0,0,c.width,c.height);p.forEach(q=>{q.x+=q.vx;q.y+=q.vy;q.life-=.012;ctx.globalAlpha=q.life;ctx.fillStyle=q.c;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.fill();});if(p.some(q=>q.life>0))requestAnimationFrame(draw);else ctx.clearRect(0,0,c.width,c.height);})();
}

// ═══════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════
SUBJS.forEach(s=>applySUI(s,S.scores[s]||0));
updateTotals();
updatePQStats();
renderTimer();
startCountdown();
renderOverview();
document.getElementById('mockDate').value=todayStr();
const td=todayStr();if(S.sessionDate!==td)S.sessions=0;
document.getElementById('sessCount').textContent=S.sessions;
