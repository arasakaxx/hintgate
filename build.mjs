import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {benchmark} from './core/dialogues.js'
import model from './app/assets/hintgate-model.json' with {type:'json'}
import problems from './app/assets/problems.json' with {type:'json'}
const data=benchmark(model,problems)
fs.writeFileSync('eval/dialogues.json',JSON.stringify(data,null,2)+'\n')
fs.rmSync('dist',{recursive:true,force:true})
fs.cpSync('app','dist',{recursive:true})
fs.cpSync('core','dist/core',{recursive:true})
for (const file of ['metrics','dialogues']) fs.copyFileSync('eval/'+file+'.json','dist/assets/'+file+'.json')
const files=fs.readdirSync('dist',{recursive:true}).filter(f=>fs.statSync('dist/'+f).isFile()&&f!=='sw.js').sort()
const hash=createHash('sha256')
for (const f of [...files,'sw.js']) hash.update(f).update(fs.readFileSync('dist/'+f))
const worker=fs.readFileSync('app/sw.js','utf8').replace('__HASH__',hash.digest('hex').slice(0,16)).replace('__FILES__',JSON.stringify(['./',...files]))
fs.writeFileSync('dist/sw.js',worker)
console.table(data.summary)
