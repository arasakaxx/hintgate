import fs from 'node:fs'
import {audit} from '../core/gate.js'
const model = JSON.parse(fs.readFileSync('app/assets/hintgate-model.json'))
const rows = fs.readFileSync('ml/data/tutor_turns.jsonl','utf8').trim().split('\n').map(JSON.parse)
const result = rows.filter(r=>r.split==='test').map(r=>{
  const {scores,symbolic,flags}=audit(model,r,r.text)
  return {id:r.id,scores,symbolic,hybrid:flags.includes('ANSWER LEAK')}
})
console.log(JSON.stringify(result))
