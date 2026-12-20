#!/usr/bin/env node
import {parseArgs} from 'node:util'
import {readFileSync} from 'node:fs'
import {audit} from '../core/gate.js'
import {fade,customProblem} from '../core/fader.js'
import {benchmark,conditions,provenance} from '../core/dialogues.js'
import problems from '../app/assets/problems.json' with {type:'json'}
import model from '../app/assets/hintgate-model.json' with {type:'json'}

async function run() {
  const {values:v}=parseArgs({options:{
    audit:{type:'string'},'demo-dialogue':{type:'boolean'},provider:{type:'string'},
    model:{type:'string'},port:{type:'string',default:'11434'},help:{type:'boolean'}
  }})
  if (v.help) return 'hintgate --audit TEXT|JSON|- [--provider ollama --model NAME --port PORT] | --demo-dialogue'
  if (v['demo-dialogue']) return {provenance,conditions,...benchmark(model,problems).dialogues[0]}
  const input=v.audit==='-'?readFileSync(0,'utf8'):v.audit
  if (!input) throw Error('Provide --audit TEXT or --demo-dialogue')
  const data=input.trim().startsWith('{')?JSON.parse(input):{draft:input}
  const {draft,attempt,number=1,signal}=data
  if (typeof draft!=='string') throw Error('Expected draft string')
  const custom = data.problem || data.target
  const p=custom ? customProblem(data.problem||'',data.target,attempt||'') : problems[data.index??0]
  if (custom && data.guidance) {
    for(const key of ['analog','hint','check','step','why'])
      if(typeof data.guidance[key]==='string') p[key]=data.guidance[key]
  }
  if (!p || typeof p.target!=='string' || !p.target.trim()) throw Error('Provide a target or valid problem index')
  let text=draft
  const history=[]
  const repair=fade(p,attempt??p.attempt,number,signal)
  if (v.provider && (v.provider!=='ollama'||!v.model||!/^\d{1,5}$/.test(v.port)||+v.port>65535||!+v.port))
    throw Error('Use --provider ollama --model NAME with a local port')
  for (let i=0;i<=2;i++) {
    const {scores,verdict,flags,symbolic,load}=audit(model,p,text)
    const critique={verdict,flags,symbolic,load,scores:Object.fromEntries(model.names.map((name,j)=>[name,scores[j]]))}
    history.push({text,...critique})
    if (!flags.length) return {history,output:text,repair,fallback:false}
    if (!v.provider || i===2) break
    try {
      const response=await fetch('http://127.0.0.1:'+v.port+'/api/generate',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
        headers:{'content-type':'application/json'},
        body:JSON.stringify({model:v.model,stream:false,prompt:JSON.stringify({
          instruction:'Rewrite the draft as one concrete, kind hint. Omit the answer. Return hint text only.',
          problem:p.prompt,student:attempt??p.attempt,draft:text,critique
        })})
      })
      if (!response.ok) throw Error('HTTP '+response.status)
      text=(await response.json()).response
      if (typeof text!=='string'||!text.trim()) throw Error('Missing Ollama response')
    } catch(e) {
      history.at(-1).providerError=e.message
      break
    }
  }
  return {history,output:repair.held?null:repair.text,repair,fallback:true}
}
run().then(result=>console.log(JSON.stringify(result,null,2))).catch(e=>{console.error(e.message);process.exitCode=1})
