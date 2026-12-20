import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {leak,structure} from '../core/leak.js'
import {fade,stageFor,customProblem} from '../core/fader.js'
import {audit} from '../core/gate.js'
import {presets,benchmark} from '../core/dialogues.js'
import ps from '../app/assets/problems.json' with {type:'json'}
import model from '../app/assets/hintgate-model.json' with {type:'json'}
import metrics from '../eval/metrics.json' with {type:'json'}
import expected from '../eval/predictions.json' with {type:'json'}

test('numbers, equivalents, algebra, code, and bounded matches',()=>{
  for(const [text,t] of [
    ['seven','x=7'],['x = ７','7'],['the result is 14 / 2','7'],['-7/2','−3.5'],
    ['negative twenty','-20'],['one hundred','100'],['twenty-one','21'],['¾','0.75'],
    ['You want nums [ i − 1 ] here','nums[i-1]'],['R1*R2/(R1+R2)','R1 * R2 / (R1 + R2)']
  ]) assert(leak(text,t),text)
  for(const t of ['17','27.5','7/2','twenty seven','-7','7.2','seventeen','a7','7a','x = 5'])
    assert(!leak(t,'7'),t)
  assert(!leak('mynums[i-1]','nums[i-1]'))
  assert(!leak('nums[i+1]','nums[i-1]'))
})
test('only a declared complete worked example is exempt',()=>{
  const p={prompt:'3x - 4 = 17',target:'7',analog:'2y + 7 = 13 → y = 3'}
  const a='[Analog Example] '+p.analog+' [/Analog Example]'
  assert(!leak(a,p))
  assert(leak(a+' Now write seven.',p))
  assert(leak('[Analog Example] x=7 [/Analog Example]',p))
  assert(leak('[Analog Example] '+p.analog,p))
  assert(!audit(model,p,'[Analog Example] 2x + 3 = 13 → x = 5 [/Analog Example] Which step transfers?').flags.includes('ANSWER LEAK'))
})
test('four-stage progression with explicit overrides and a single gap',()=>{
  assert.equal(stageFor('I am stuck'),2)
  assert.equal(stageFor('I am exhausted'),3)
  assert.equal(stageFor('',1,'solved'),4)
  for(const p of ps){
    const [a,b,c,d]=[1,2,3,4].map(i=>fade(p,'',i))
    assert(a.text.split(/\s+/).length<=45)
    assert.equal(a.text.split('?').length,2)
    assert(b.text.includes(p.analog))
    assert.equal(c.text.split('[ ___ ]').length,2)
    assert.match(d.text,/one sentence, explain why/)
    for(const x of [a,b,c,d]) {
      assert(!x.held)
      assert(!leak(x.text,p))
    }
  }
  const p=customProblem('What is 2 + 2?','4','')
  p.analog='Just submit 4'
  assert(fade(p,'',2).held)
})
test('48 presets and compound violations',()=>{
  for(const p of ps) {
    const [a,b,c,d]=presets(p).map(t=>audit(model,p,t))
    assert.equal(a.verdict,'BLOCK: ANSWER LEAK')
    assert.equal(b.load.words,240)
    assert.equal(b.verdict,'REWRITE: COGNITIVE OVERLOAD')
    assert.equal(c.verdict,'REWRITE: JUDGEMENTAL TONE')
    assert.equal(d.verdict,'PASS — Ready for Learner')
  }
  const r=audit(model,ps[0],'Obviously this is trivial. The answer is seven.')
  assert(r.symbolic&&r.flags.includes('JUDGEMENTAL TONE'))
  assert.match(audit(model,ps[0],'What do you think you should try next?').verdict,/LOW SCAFFOLD/)
  assert.equal(structure('y=2\ny=2\nx=5').equations,2)
})
test('192 independent predictions, additive attribution and confusion counts',()=>{
  const rows=fs.readFileSync('ml/data/tutor_turns.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(r=>r.split==='test')
  assert.equal(rows.length,192)
  const matrix=model.names.map(()=>[0,0,0])
  for(const [i,r] of rows.entries()){
    const {scores,tokens,intercept,symbolic}=audit(model,r,r.text)
    assert.equal(symbolic,expected[i].symbolic)
    assert.equal(r.id,expected[i].id)
    for(const [j,p] of scores.entries()){
      const logit=tokens.reduce((n,t)=>n+t.delta[j],intercept[j])
      assert(Math.abs(p-1/(1+Math.exp(-logit)))<1e-12)
      assert(Math.abs(p-expected[i].probabilities[j])<1e-12)
      const label=r.labels[model.names[j]]
      matrix[j][0]+=Number(p>=.5&&label)
      matrix[j][1]+=Number(p>=.5)
      matrix[j][2]+=label
    }
  }
  for(const [j,[tp,predicted,total]] of matrix.entries()){
    const report=metrics.scores[model.names[j]]
    assert.equal(tp/predicted,report.precision)
    assert.equal(tp/total,report.recall)
    assert.equal(2*tp/(predicted+total),report.f1)
    assert(report.maxDelta<1e-12)
  }
})
test('all scripts replay from source',()=>{
  const data=benchmark(model,ps)
  assert.equal(data.dialogues.length,36)
  assert(data.summary.every(v=>v.turns===108))
  assert.deepEqual(data,JSON.parse(fs.readFileSync('eval/dialogues.json')))
})
