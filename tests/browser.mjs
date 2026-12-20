import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

const require=createRequire(import.meta.url)
let playwright
try {playwright=require('playwright')}
catch {playwright=require('/Users/howard/Documents/ChatGPT/money/claude-作品/新比賽/Codegeist/app/node_modules/playwright')}

function serve(req,res) {
  const name=new URL(req.url,'http://127.0.0.1').pathname.replace(/^\/(hintgate\/)?/,'')||'index.html'
  if(!/^[a-zA-Z0-9./_-]+$/.test(name)||name.includes('..')||!fs.existsSync('dist/'+name)) {
    res.writeHead(404).end();return
  }
  const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'}[path.extname(name)]
  if(!type){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':type+'; charset=utf-8'})
  res.end(fs.readFileSync('dist/'+name))
}
async function inspect(browser,engine,width,height,base) {
  const server=createServer(serve)
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  const origin='http://127.0.0.1:'+server.address().port
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1})
  const errors=[],external=[]
  context.on('request',req=>{if(new URL(req.url()).origin!==origin) external.push(req.url())})
  try {
    const page=await context.newPage()
    page.setDefaultTimeout(6000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    const click=id=>page.locator('#'+id).click()
    const see=async (selector,re)=>assert.match(await page.locator(selector).innerText(),re)
    const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow')
    const snap=async (name,fullPage=false)=>{
      await fit()
      if(engine==='chromium'&&base==='/hintgate/') {
        await page.evaluate(()=>window.scrollTo(0,0))
        await page.screenshot({path:'screenshots/'+name+'.png',fullPage,animations:'disabled'})
      }
    }
    await page.goto(origin+base)
    await page.waitForSelector('#draft')
    await page.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelector('#status').textContent==='Offline ready')
    await see('#diagnosis',/BLOCK: ANSWER LEAK/)
    await see('#repair',/Isomorphic/)
    if(base==='/hintgate/') {
      const mobile=width<600
      const ms=await page.evaluate(async()=>{
        const {audit}=await import('./core/gate.js')
        const model=await (await fetch('./assets/hintgate-model.json')).json()
        const ps=await (await fetch('./assets/problems.json')).json()
        const samples=(await (await fetch('./assets/dialogues.json')).json()).dialogues
          .flatMap((d,i)=>d.turns.flatMap(t=>t.replies.map(r=>[ps[Math.floor(i/3)],r.text])))
        const batch=()=>{for(const pair of samples) audit(model,...pair)}
        batch()
        const start=performance.now()
        for(let i=0;i<5;i++) batch()
        return (performance.now()-start)/(samples.length*5)
      })
      console.log(engine,width,'warm mean milliseconds per audit',ms.toFixed(4))
      assert(ms<2)
      await fit()
      await snap(mobile?'mobile-studio':'desktop-guardrail-studio',mobile)
      await click('all')
      assert.equal(await page.locator('.progress').count(),4)
      if(!mobile) await snap('desktop-fading-stages')
      await page.keyboard.press('Escape')
      await click('tokens')
      await see('#modal',/log-odds/)
      if(!mobile) await snap('desktop-token-attribution')
      await page.selectOption('#dim','2')
      await click('close')
      await page.selectOption('#problem','6')
      await see('.prompt',/nums/)
      for(const [i,pattern] of [/BLOCK/,/OVERLOAD/,/JUDGEMENTAL/,/PASS/].entries()){
        await click('preset'+i)
        await see('#diagnosis',pattern)
      }
      await page.selectOption('#problem','0')
      await page.fill('#draft','Obviously the final answer is seven. This is trivial.')
      await see('#diagnosis',/BLOCK: ANSWER LEAK/)
      await see('#diagnosis',/JUDGEMENTAL TONE/)
      assert(await page.locator('#heat mark').count()>4)
      for(let i=0;i<4;i++){
        await click('stage'+i)
        await see('#repair',new RegExp('Stage '+(i+1)))
        if(i===2)assert.equal(await page.locator('.blank').count(),1)
      }
      await click('stage1')
      await page.fill('#slotInput','4')
      await click('checkSlot')
      await see('#slotMsg',/Stage 4 reflection/)
      await click('toStage4')
      await see('#repair',/Stage 4 of 4/)
      await click('g2')
      await see('#legendText',/Supports scaffold/)
      await click('g0')
      await click('edit')
      await page.fill('[name=prompt]','What is 6 × 7?')
      await page.fill('[name=target]','42')
      await page.fill('[name=attempt]','I am stuck.')
      await page.click('#context button')
      await click('preset1')
      await see('#count',/240 words/)
      await page.fill('#draft','Try forty-two.')
      await see('#diagnosis',/Symbolic match/)
      await click('run')
      await see('main',/36 dialogues/)
      assert.equal(await page.locator('#dialogue option').count(),36)
      await snap(mobile?'mobile-audit':'desktop-dialogue-audit',mobile)
      await page.selectOption('#subject','3')
      assert.equal(await page.locator('#dialogue option').count(),9)
      await page.selectOption('#dialogue','2')
      await click('turn0')
      await see('.quote',/quiz/)
      await click('nav2')
      await see('main',/192 held-out/)
      await see('main',/Python \/ JS parity/)
      assert.equal(await page.locator('.failure').count(),3)
      await fit()
      if(!mobile) await snap('desktop-model-card',true)
      await click('theme')
      assert(await page.locator('html.dark').count())
    }
    await new Promise(r=>{server.close(r);server.closeAllConnections()})
    await context.setOffline(true)
    const response=await page.reload()
    await page.waitForSelector('#draft')
    if(engine==='chromium')assert(response.fromServiceWorker())
    await click('preset3')
    await see('#diagnosis',/PASS/)
    await click('nav1')
    await see('main',/36 dialogues/)
    await click('nav2')
    await see('main',/Held-out mistakes/)
    await fit()
    assert.deepEqual(external,[])
    assert.deepEqual(errors,[])
    console.log(engine,base,width,height,'offline OK, external requests',external.length,'errors',errors.length)
  } finally {
    if (errors.length||external.length) console.log({errors,external})
    if(server.listening){server.close();server.closeAllConnections()}
    await context.close()
  }
}
export async function run(engine){
  const browser=await playwright[engine].launch({headless:true})
  try {
    for(const [w,h] of [[1440,900],[390,844]]) await inspect(browser,engine,w,h,'/hintgate/')
    await inspect(browser,engine,1440,900,'/')
  } finally {await browser.close()}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) await run('chromium')
