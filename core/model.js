// Attribute each feature occurrence to its token. Split bigrams equally.
export function predict(model, text) {
  const tokens = [], occurrences = new Map()
  function add(key, first, second) {
    const term = model.terms[key]
    if (!term) return
    let item = occurrences.get(term)
    if (!item) occurrences.set(term, item = {count: 0, owners: []})
    item.count++
    item.owners.push(first)
    if (second) item.owners.push(second)
  }
  let previous
  for (const match of text.matchAll(/[a-zA-Z0-9_]+/g)) {
    const word = match[0].toLowerCase()
    const token = {word, offset: match.index, delta: [0,0,0,0]}
    tokens.push(token)
    add('w'+word, token)
    if (previous) add('b'+previous.word+' '+word, previous, token)
    previous = token
    const padded = '^'+word+'$'
    for (let n=3;n<=5;n++)
      for (let i=0;i+n<=padded.length;i++) add('c'+padded.slice(i,i+n), token)
  }
  let norm = 0
  for (const [term, item] of occurrences) norm += (term[0]*item.count)**2
  norm = Math.sqrt(norm) || 1
  const intercept = model.calibration.map(([a,b],i)=>a*model.intercept[i]+b)
  const logits = intercept.slice()
  for (const [term,{owners,count}] of occurrences) {
    const value = term[0]*count/norm
    for (let i=0;i<4;i++) {
      const contribution = value*term[i+1]*model.calibration[i][0]
      logits[i] += contribution
      for (const owner of owners) owner.delta[i] += contribution/owners.length
    }
  }
  return {scores: logits.map(z=>1/(1+Math.exp(-z))), tokens, intercept, logits}
}
