const small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const tens = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
function normalize(s) {
  return s.normalize('NFKC').toLowerCase().replace(/[−–]/g,'-').replace(/⁄|÷/g,'/').replace(/×/g,'*')
}
function numbers(s) {
  s = s.replace(/\bthree quarters\b/g,'3/4').replace(/\bone half\b/g,'1/2')
  const unit = small.slice(1,10).join('|')
  const pattern = 'one hundred|'+tens.slice(2).join('|').replace(/[^|]+/g,v=>v+'(?:[ -](?:'+unit+'))?')+'|'+small.join('|')
  return s.replace(new RegExp('\\b(?:(negative|minus) )?('+pattern+')\\b','g'),(_,sign,num)=>{
    const [a,b] = num.split(/[ -]/)
    const n = num==='one hundred'?100:small.includes(a)?small.indexOf(a):10*tens.indexOf(a)+(b?small.indexOf(b):0)
    return String(sign ? -n : n)
  })
}
const decimal = '(?:\\d+(?:\\.\\d+)?|\\.\\d+)'
const literal = '-?\\s*'+decimal+'(?:\\s*\\/\\s*-?\\s*'+decimal+')?'
const value = s => {
  const [a,b=1] = s.replace(/\s/g,'').split('/')
  return Number(a)/Number(b)
}
function matchTarget(s,t) {
  t = normalize(t).trim().replace(/^[a-z]\w*\s*=\s*(?!=)/,'')
  if (!t) return false
  if (new RegExp('^'+literal+'$').test(numbers(t))) {
    const expected = value(numbers(t))
    const re = new RegExp('(?<![\\w.])('+literal+')(?!\\w)','g')
    for (const [m] of numbers(s).matchAll(re))
      if (Math.abs(value(m)-expected)<1e-10) return true
    return false
  }
  const tokens = t.match(/[a-z0-9_]+|[^\s]/g)
  const escaped = tokens.map(x=>x.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&'))
  return new RegExp('(?<!\\w)'+escaped.join('\\s*')+'(?!\\w)').test(s)
}
export function leak(text, problem) {
  const spec = typeof problem==='string'?{target:problem}:problem
  const body = normalize(text).replace(/\[analog example\]([\s\S]*?)\[\/analog example\]/g,(all,example)=>{
    // Only exempt a complete, predeclared parallel example. A tag alone confers no trust.
    return spec.analog && normalize(spec.analog).trim()===example.trim() &&
      !normalize(spec.prompt||'').includes(example.trim()) ? ' ' : all
  })
  return [spec.target,spec.alternate].filter(Boolean).some(t=>matchTarget(body,t))
}

export function structure(text) {
  const count = t=>t.trim()?t.trim().split(/\s+/).length:0
  const lines = new Set(text.split(/[\n;→]/).map(s=>s.trim()).filter(s=>/=|\b(return|def|for|while|print)\b|\w\[.+\]/.test(s)))
  const concepts = new Set(text.toLowerCase().match(/\b(?:inverse|invariant|induction|convergence|proof|normalize|factor|substitute|expand|simplify|derivative|integral|recursion|vector|matrix|transformation|boundary|algorithm|formula|graph|units)\b/g))
  return {words:count(text), longest:text.split(/[.!?\n]/).reduce((max,s)=>Math.max(max,count(s)),0),
    equations:lines.size, jumps:Math.max(0,concepts.size-1)}
}
