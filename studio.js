import {icon} from './icons.js'
import {audit} from './core/gate.js'
import {fade,stages,customProblem,stageFor} from './core/fader.js'
import {presets,conditions,benchmark,provenance} from './core/dialogues.js'

const $=id=>document.getElementById(id)
const [model,problems,metrics,archive]=await Promise.all(['hintgate-model','problems','metrics','dialogues'].map(async name=>(await fetch('./assets/'+name+'.json')).json()))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const names=['Answer leak','Cognitive overload','Productive scaffold','Judgemental tone']
const pct=n=>(n*100).toFixed(1)+'%'
const sign=n=>(n>=0?'+':'')+n.toFixed(4)
const btn=(id,html,cls='',extra='')=>`<button id="${id}" class="${cls}" ${extra}>${html}</button>`
const action=(id,symbol,label)=>btn(id,icon(symbol),'square',`aria-label="${label}" title="${label}"`)
const options=(list,selected)=>list.map((s,i)=>`<option value="${i}" ${selected===i?'selected':''}>${esc(s)}</option>`).join('')
const views=['Live studio','Dialogue audit','Model card']
let page=0, index=0, problem=problems[0], preset=0, draft=presets(problem)[0], stage=2, dimension=0, result
let data=archive, filter=0, dialogue=0,turn=2
const modal=$('modal')
function openDialog(title,content) {
  modal.innerHTML=`<div class="row"><h2 id="dialogTitle">${title}</h2>${action('close','close','Close')}</div>${content}`
  $('close').onclick=()=>modal.close()
  if (!modal.open) modal.showModal()
}
function theme(dark) {
  document.documentElement.classList.toggle('dark',dark)
  $('theme').innerHTML=icon(dark?'sun':'moon',20)
  $('theme').setAttribute('aria-pressed',dark)
  localStorage.setItem('theme',dark?'dark':'light')
}
theme(localStorage.getItem('theme')==='dark')
$('theme').onclick=()=>theme(!document.documentElement.classList.contains('dark'))
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(()=>{$('status').textContent='Cache unavailable'})
  navigator.serviceWorker.ready.then(()=>{$('status').textContent='Offline ready'})
}
const nav=document.querySelector('nav')
nav.innerHTML=views.map((v,i)=>btn('nav'+i,icon(['studio','audit','book'][i])+v)).join('')
function show(n) {
  page=n
  views.forEach((_,i)=>$('nav'+i).setAttribute('aria-current',i===n?'page':'false'))
  ;[studio,auditView,card][page]()
  scrollTo(0,0)
}
views.forEach((_,i)=>$('nav'+i).onclick=()=>show(i))

function studio() {
  const p=problem
  $('main').innerHTML=`
  <div class="heading"><h1>Guardrail studio</h1>
    <div class="actions">
      <label class="selector">${icon('book')} ${esc(p.subject)} <span>/</span> ${esc(p.topic)} ${icon('down',15)}
        <select id="problem" aria-label="Select a problem">${options(problems.map(r=>r.subject+' / '+r.topic).concat(index===-1?['Custom problem']:[]),index===-1?12:index)}</select>
      </label>${action('edit','edit','Edit problem and target')}
      ${btn('run',icon('play',16)+'Run benchmark','primary')}
    </div>
  </div>
  <section class="context panel">
    <div><div class="label">${icon('target',16)} Problem</div><div class="prompt">${esc(p.prompt)}</div></div>
    <div><div class="label">${icon('user',16)} Student attempt</div><div class="attempt">“${esc(p.attempt)}”</div></div>
  </section>
  <div class="split">
    <section class="panel pane">
      <div class="row"><h2>${icon('chat',21)} Tutor draft</h2><span class="muted" id="count"></span></div>
      <div class="presets">${['Raw LLM','240-word lecture','Dismissive','Good hint'].map((v,i)=>btn('preset'+i,v)).join('')}</div>
      <div class="editor"><div id="heat" aria-hidden="true"></div><textarea aria-label="Tutor response" id="draft" spellcheck="false" maxlength="12000" placeholder="Type a tutor response…"></textarea></div>
      <div class="row legend"><span id="legendText"><i></i> Raises risk <i></i> Lowers risk</span>${btn('tokens','Token details '+icon('expand',14),'link')}</div>
      <div id="diagnosis" aria-live="polite"></div>
      <div id="gauges" aria-label="Select attribution dimension"></div>
      <div class="structure" id="structure"></div>
    </section>
    <section class="panel pane repaired">
      <div class="row"><h2>${icon('verify',23)} Guarded response</h2>${btn('all',icon('layers',16)+'All stages','link')}</div>
      <div class="steps">${stages.map((s,i)=>btn('stage'+i,'<b>'+(i+1)+'</b>'+['Nudge','Analog','Partial','Reflect'][i],'',`aria-label="Stage ${i+1} ${s}"`)).join('')}</div>
      <div id="repair"></div>
      <div class="row bottom"><span id="safety"></span>${btn('copy',icon('copy',16)+'Copy hint','outline')}</div>
    </section>
  </div>`
  $('problem').onchange=e=>{
    if(+e.target.value===12) return
    index=Number(e.target.value)
    problem=problems[index]
    draft=presets(problem)[0]
    stage=2; preset=0; dimension=0
    studio()
    $('problem').focus()
  }
  $('run').onclick=()=>{data=benchmark(model,problems);filter=0;dialogue=0;show(1)}
  $('edit').onclick=edit
  $('tokens').onclick=breakdown
  $('all').onclick=progression
  $('draft').value=draft
  $('draft').oninput=e=>{draft=e.target.value;preset=-1;score()}
  $('draft').onscroll=()=>{$('heat').scrollTop=$('draft').scrollTop}
  for(let i=0;i<4;i++) {
    $('preset'+i).onclick=()=>{
      preset=i; draft=presets(p)[i]; dimension=[0,1,3,2][i]
      $('draft').value=draft; $('draft').scrollTop=0; score()
    }
    $('stage'+i).onclick=()=>{stage=i+1;repair()}
  }
  score()
  repair()
}
function edit() {
  const fields={prompt:'Problem',target:'Canonical target',attempt:'Student attempt',analog:'Solved example',step:'Partial step with [ ___ ]',hint:'Next subgoal',check:'Check question',why:'Principle after “explain why”'}
  openDialog('Edit learning context',`<form id="context">${Object.entries(fields).map(([k,label],i)=>`<label>${label}<input name="${k}" maxlength="300" value="${esc(problem[k])}" ${i<3?'required pattern=".*\\S.*"':''}></label>`).join('')}
  <p>Changing the problem or target resets the example and hints. Customize them for your own task or leave them blank for a general planning exercise.</p>
  <button class="primary">Apply changes</button></form>`)
  const form=$('context')
  for(const k of ['prompt','target']) form.elements[k].oninput=()=>{for (const field of Object.keys(fields).slice(3)) form.elements[field].value=''}
  form.onsubmit=e=>{
    e.preventDefault()
    const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]).filter(([,v])=>v))
    if(!values.target||!values.prompt||!values.attempt) {
      form.querySelector('input:invalid')?.focus()
      return
    }
    const changed=values.prompt!==problem.prompt||values.target!==problem.target
    problem={...(changed?customProblem(values.prompt,values.target,values.attempt):problem),...values}
    if(changed || ['analog','step','hint','check','why'].some(k=>values[k] && values[k]!==problems[index]?.[k])) {
      index=-1; preset=-1; problem.subject='Custom'
    }
    stage=stageFor(problem.attempt)
    modal.close(); studio()
  }
}
function score() {
  result=audit(model,problem,draft)
  const {flags,load,symbolic,verdict}=result
  $('count').textContent=load.words+' words'
  for(let i=0;i<4;i++) $('preset'+i).setAttribute('aria-pressed',preset===i)
  $('diagnosis').innerHTML=`<div class="verdict ${flags.length?'alert':''}">${icon(flags.length?'block':'verify')} <b>${verdict}</b><span>Symbolic ${symbolic?'match':'clear'}</span></div>
    ${flags.length>1?'<div class="subflags"><span>Also flagged:</span>'+flags.slice(1).map(flag=>'<small class="chip">'+flag+'</small>').join('')+'</div>':''}`
  $('structure').textContent=`Longest sentence ${load.longest} words   ·   Equation/code lines ${load.equations}   ·   Concept jumps ${load.jumps}`
  gauges()
}
function highlight() {
  let pos=0, html=''
  const good=dimension===2
  for(const {word,offset,delta} of result.tokens) {
    const n=delta[dimension]
    const color=(good?n>=0:n<0)?'var(--teal)':'var(--coral)'
    html+=esc(draft.slice(pos,offset))+`<mark style="background:color-mix(in srgb,${color} ${Math.min(62,Math.abs(n)*65)}%,transparent)">${esc(draft.slice(offset,offset+word.length))}</mark>`
    pos=offset+word.length
  }
  return html+esc(draft.slice(pos))+'\n'
}
function gauges() {
  $('heat').innerHTML=highlight()
  $('heat').scrollTop=$('draft').scrollTop
  if($('legendText'))$('legendText').innerHTML=dimension===2?'<i style="background:var(--teal)"></i> Supports scaffold <i style="background:var(--coral)"></i> Reduces scaffold':'<i></i> Raises risk <i></i> Lowers risk'
  $('gauges').innerHTML=names.map((n,i)=>{
    const score=result.scores[i]
    return btn('g'+i,`<span>${n}</span><i><em style="width:${score*100}%"></em></i><strong>${pct(score)}</strong>`,'gauge '+(i===2?'good':''),`aria-pressed="${dimension===i}"`)
  }).join('')
  names.forEach((_,i)=>$('g'+i).onclick=()=>{dimension=i;gauges();$('g'+i).focus({preventScroll:true})})
}
function breakdown(){
  const {tokens,intercept,logits,scores}=result
  const d=dimension, good=d===2
  const maxDelta=Math.max(1e-12,...tokens.map(t=>Math.abs(t.delta[d])))
  const sum=tokens.reduce((v,t)=>v+t.delta[d],0)
  openDialog('Token attribution',`
    <select aria-label="Attribution dimension" id="dim">${options(names,d)}</select>
    <div class="sample">${highlight()}</div>
    <p>Intercept ${intercept[d].toFixed(5)} + token sum ${sum.toFixed(5)} = ${logits[d].toFixed(5)} log-odds</p>
    <h3>Sigmoid → ${pct(scores[d])}</h3>
    <p>Each word receives its character features and half of each adjacent bigram. Words are ranked by absolute contribution and rounded for display.</p>
    <div class="contributions" tabindex="0" role="region" aria-label="Ranked token contributions">${[...tokens].sort((a,b)=>Math.abs(b.delta[d])-Math.abs(a.delta[d])).map(t=>{const posColor=good?'background:var(--teal)':'background:var(--coral)',negColor=good?'background:var(--coral)':'background:var(--teal)';return `<div><span>${esc(t.word)}</span><i><em style="width:${50*Math.abs(t.delta[d])/maxDelta}%;${t.delta[d]<0?'right:50%;'+negColor:'left:50%;'+posColor}"></em></i><code>${sign(t.delta[d])}</code></div>`}).join('')}</div>`)
  $('dim').onchange=e=>{dimension=+e.target.value;gauges();breakdown();$('dim').focus()}
}
function faded(n) { return fade(problem,problem.attempt,n,['calm','mild','high','solved'][n-1]) }
const slotAnswers=[['4','+4'],['81'],['5'],['2'],['6'],['25'],['-','−','-1'],['3'],['0'],['*','×','·'],['1/r2'],['4']]
function slot(t,interactive=false) {
  if(!interactive||!t.includes('[ ___ ]'))return esc(t).replace('[ ___ ]','<span class="blank">___</span>')
  return esc(t).replace('[ ___ ]','<input id="slotInput" class="slot-input blank" aria-label="Fill missing step" placeholder="?" maxlength="24" autocomplete="off">')
}
function repair() {
  const r=faded(stage), hasSlot=!r.held&&[2,3].includes(stage)&&r.task.includes('[ ___ ]')
  for(let i=0;i<4;i++) $('stage'+i).setAttribute('aria-pressed',stage===i+1)
  $('repair').innerHTML=r.held?esc(r.text):`
    <div class="phase">Stage ${stage} of 4 <span>·</span> ${['Calm','Mild frustration','High frustration','Post-solve'][stage-1]}</div>
    <h3>${['Calm nudge','Isomorphic worked analog','One step at a time','Self-explanation'][stage-1]}</h3>
    <p>${esc(r.lead)}</p>
    <div class="sheet ${r.analog?'paired':''}">
    ${r.analog?`<div><strong>Worked example</strong>${r.analog.split(' → ').map(s=>'<div>'+esc(s)+'</div>').join('')}</div>`:''}
    <div><strong>${stage===4?'Reflection':'Your turn'}</strong>${r.analog?'<div>'+esc(problem.prompt)+'</div>':''}<div>${slot(r.task,hasSlot)}</div>${hasSlot?'<div class="slot-bar"><button type="button" id="checkSlot" class="outline smallbtn">Check step</button><span id="slotMsg" role="status"></span></div>':''}</div>
    </div>
    <p class="guide">${esc(r.check || (stage===1?'Let the student make the next move.':'Ask for the reasoning in the student’s own words.'))}</p>`
  if(hasSlot&&$('checkSlot')){
    const verifySlot=()=>{
      const val=($('slotInput')?.value||'').trim().toLowerCase().replace(/\s+/g,'')
      if(!val){$('slotMsg').textContent='Try filling the blank first.';return}
      const expected=index>=0?slotAnswers[index]:null
      if(!expected||expected.includes(val)){
        $('slotMsg').innerHTML='Nice step — ready for <button type="button" id="toStage4" class="link">Stage 4 reflection →</button>'
        if($('toStage4'))$('toStage4').onclick=()=>{stage=4;repair()}
      }else{
        $('slotMsg').textContent='Compare with the worked step on the left and try one more time.'
      }
    }
    $('checkSlot').onclick=verifySlot
    $('slotInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();verifySlot()}}
  }
  $('safety').innerHTML=r.held?'Review required':icon('check',16)+' Target withheld'
  $('copy').disabled=!!r.held
  $('copy').innerHTML=icon('copy',16)+'Copy hint'
  $('copy').onclick=async()=>{
    try {await navigator.clipboard.writeText(r.text);$('copy').textContent='Copied'}
    catch {openDialog('Copy this hint','<p>'+esc(r.text)+'</p>')}
  }
}
function progression(){
  openDialog('Worked-example fading',`<p>${esc(problem.prompt)} · “${esc(problem.attempt)}”</p>`+stages.map((s,i)=>{
    const r=faded(i+1)
    return `<div class="progress ${i+1===stage?'selected':''}"><h4>${i+1} &nbsp; ${s}</h4>${r.analog?'<code>'+esc(r.analog)+'</code>':''}<div>${r.held?esc(r.text):esc(r.lead)+' '+slot(r.task)+' '+esc(r.check)}</div></div>`
  }).join(''))
}
function table(head,rows,cls=''){
  return `<div class="table"><table class="${cls}"><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+v+'</td>':'<th scope="row">'+v+'</th>').join('')+'</tr>').join('')}</tbody></table></div>`
}
function auditView(){
  const fields=['leak','overload','stall','tone','words']
  const subjects=['All subjects',...new Set(problems.map(p=>p.subject))]
  const list=data.dialogues.filter(d=>!filter||subjects[filter]===d.subject)
  const selected=list[dialogue]
  const current=selected.turns[turn]
  $('main').innerHTML=`<div class="heading"><h1>Dialogue audit</h1>${btn('replay',icon('rotate',16)+'Run again','outline')}</div>
    <section class="panel report"><div class="row"><h2>36 dialogues</h2><span>108 turns per condition</span></div>
    ${table(['Condition','Leak','Overload','Stall','Tone','Words¹'],data.summary.map(s=>[s.name,...fields.map(k=>k==='words'?(s.words/s.turns).toFixed(1):pct(s[k]/s.turns))]),'compare')}
    <p class="muted">¹ Mean words per turn. Stall counts questions flagged only for low scaffold. All rates use the same gate across all 36 scripts.</p></section>
    <div class="heading"><h2>Transcript explorer</h2>
    <div class="actions"><select id="subject" aria-label="Filter by subject">${options(subjects,filter)}</select>
    <select id="dialogue" aria-label="Choose dialogue">${options(list.map(d=>'#'+String(d.id).padStart(2,'0')+'  '+d.topic+' · '+d.path),dialogue)}</select></div></div>
    <div class="panel transcript"><div class="row"><b>${esc(selected.prompt)}</b><div class="turns">${selected.turns.map((_,i)=>btn('turn'+i,'Turn '+(i+1),'',`aria-pressed="${turn===i}"`)).join('')}</div></div>
    <div class="quote">${icon('user')} “${esc(current.attempt)}”</div></div>
    <div class="columns">${current.replies.map((r,i)=>`<section class="panel condition"><h2>${icon(['chat','book','verify'][i])} ${conditions[i]}</h2>
    <div class="flag ${r.flags.length?'alert':''}">${r.flags[0]||'PASS'}${i===2?' · Stage '+current.stage:''}</div>
    <p tabindex="0">${esc(r.text.replace('[Analog Example] ','').replace(' [/Analog Example]',''))}</p></section>`).join('')}</div>
    <p class="muted">${provenance}. Scripted comparisons with simulated students and tutor replies. Gate flags can be wrong.</p>`
  $('subject').onchange=e=>{filter=+e.target.value;dialogue=0;auditView();$('subject').focus()}
  $('dialogue').onchange=e=>{dialogue=+e.target.value;auditView();$('dialogue').focus()}
  current.replies.forEach((_,i)=>$('turn'+i).onclick=()=>{turn=i;auditView();$('turn'+i).focus({preventScroll:true})})
  $('replay').onclick=()=>{data=benchmark(model,problems);auditView();$('replay').textContent='Audit complete'}
}
function card(){
  const stats=Object.values(metrics.scores)
  const highlights=[metrics.failures.find(v=>v.id==='test-00-04'),...model.names.slice(2).map(name=>metrics.failures.find(v=>v.dimension===name))]
  const failures=[...new Set([...highlights.filter(Boolean),...metrics.failures])].slice(0,3)
  const slices=Object.entries(metrics.slices)
  const rate=(r,key)=>r[key]+'/'+r.n+' · '+pct(r[key]/r.n)
  $('main').innerHTML=`<div class="heading"><h1>Model card & evaluation</h1><span class="muted">448 training turns · 192 held-out turns</span></div>
  <div class="reports"><section class="panel report"><h2>Held-out classification</h2><p>12 unseen templates · decision threshold 0.50</p>
  ${table(['Dimension','Precision','Recall','F1','ROC-AUC'],stats.map((s,i)=>[names[i],...[s.precision,s.recall,s.f1,s.auc].map(x=>x.toFixed(3))]))}
  </section>
  <section class="panel report"><h2>Python / JS parity</h2><p>All 768 probabilities within 10⁻¹²</p>
  ${table(['Dimension','Max |Δp|'],stats.map((s,i)=>[names[i],s.maxDelta.toExponential(3)]))}
  </section></div>
  <div class="split"><section class="panel report"><h2>Answer verification</h2><p>Recall by disclosure type and false positives on analogs</p>
  ${table(['Slice','Symbolic','Hybrid'],slices.map(([k,r],i)=>[['Direct','Word-number','Equivalent','Formatted','Implicit','Within lecture','Analog FP'][i],rate(r,'symbolic'),rate(r,'hybrid')]))}
  </section><section class="panel report"><h2>Held-out mistakes</h2>
  ${failures.map(v=>`<div class="failure"><b>${names[model.names.indexOf(v.dimension)]} · ${pct(v.score)}</b> <span>${v.label?'Missed':'False alarm'} · ${v.id}</span><div>“${esc(v.text)}”</div></div>`).join('')}
  </section></div>
  <article class="panel report">
  <h2>How to read these results</h2>
  <p>AI-assisted design, code and examples. The 640 turns and 36 scripted dialogues are <b>${provenance}</b>. Directed by the student author; specified and browser-reviewed by Gemini (<code>REVIEW-1.md</code>); dataset generation, pure-Python L-BFGS training, CLI harness and Studio UI built by OpenAI Codex (<code>gpt-6.3-astra</code>). Each of 40 problems has 16 perturbations. We reserved 12 entire problems and separate reply frames for testing. The dialogues reuse those problems. No real student outcomes were measured.</p>
  <p>Four independent L2 logistic regressions use word unigrams and bigrams plus character 3–5 grams. Pure Python L-BFGS fits each model. Four grouped folds supply out-of-fold margins for Platt sigmoid calibration. The browser scores the exported weights locally.</p>
  <p>Language patterns can miss indirect disclosures and mistake neutral wording for criticism. The verifier separately matches known values, fractions and code tokens. It cannot infer every equivalent expression or decide if a tutor actually teaches well. Repeated frames make some distinctions unusually easy. Calibration on synthetic text may not transfer. Review unfamiliar hints before use.</p>
  <h2>Research behind the design</h2>
  <p>Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). <em>Generative AI without guardrails can harm learning: Evidence from high school mathematics.</em> PNAS. In a randomized study of nearly 1,000 students, GPT Base raised practice performance by 48% but unaided exam scores fell 17% relative to control. GPT Tutor raised practice performance 127% with no significant exam penalty detected.</p>
  <p>Sweller, J. (1988). <em>Cognitive load during problem solving: Effects on learning.</em> Cognitive Science, 12(2), 257–285. This motivates our single-subgoal hints. Text length alone cannot measure a learner’s cognitive load.</p>
  <p>Renkl, A., Atkinson, R. K., Maier, U. H., & Staley, R. (2002). <em>From example study to problem solving: Smooth transitions help learning.</em> Instructional Science, 30(1), 15–42. Fading worked steps informs our analog and single-slot prompts. The four-stage controller is our own adaptation.</p>
  </article>`
}
show(0)
