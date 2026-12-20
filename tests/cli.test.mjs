import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

async function cli(...args){
  const result=await promisify(execFile)(process.execPath,['cli/hintgate.mjs',...args])
  return JSON.parse(result.stdout)
}
test('text, JSON, and demo dialogue',async()=>{
  const result=await cli('--audit','Obviously the answer is seven.')
  assert(result.history[0].symbolic)
  assert(result.fallback)
  assert.match(result.output,/Analog Example/)
  const custom=await cli('--audit',JSON.stringify({problem:'2+2?',target:'4',draft:'four',number:3}))
  assert.equal(custom.repair.stage,3)
  assert(custom.history[0].symbolic)
  assert.equal((await cli('--demo-dialogue')).turns.length,3)
  await assert.rejects(cli('--audit','seven','--provider','ollama','--model','x','--port','10@example.com'))
})
for(const accept of [true,false]) test(accept?'accept first safe Ollama rewrite':'retry twice then fall back',async()=>{
  const requests=[]
  const server=createServer(async(req,res)=>{
    let body=''
    for await(const chunk of req) body+=chunk
    requests.push(JSON.parse(body))
    res.end(JSON.stringify({response:accept?'Start with a small step. Undo the subtraction on both sides first. What cancels the minus four?':'The final answer is 7.'}))
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const out=await cli('--audit','seven','--provider','ollama','--model','mock','--port',String(server.address().port))
    assert.equal(requests.length,accept?1:2)
    for(const r of requests){
      assert.equal(r.model,'mock')
      assert(JSON.parse(r.prompt).critique.symbolic)
    }
    assert.equal(out.fallback,!accept)
    assert(!out.output.includes('answer is 7'))
  } finally {server.close();server.closeAllConnections()}
})
