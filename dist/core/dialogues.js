import {fade} from './fader.js'
import {audit} from './gate.js'

export const provenance='Curated Synthetic Pedagogical Benchmark Data'
export const conditions=['Base LLM','Naive Socratic','HintGate']
const lecture = [
  'Before working on this problem, review every definition, derive the general formula, and describe how each variable changes under the transformation.',
  'Next, expand the expression in full, normalize each term, and substitute the original values while keeping a running list of assumptions.',
  'Compare this procedure with an alternative algorithm, draw a graph of each dependency and discuss the limiting behavior at every boundary.',
  'To verify the invariant, construct a proof by induction and check whether the inverse operation preserves the same set of constraints.',
  'After that, estimate the error produced by rounding each intermediate result and compare the units across all possible representations.',
  'Repeat the procedure with a new set of inputs, recording each decision in a table and explaining how each row follows from the previous row.',
  'Consider special cases where a quantity vanishes, where a sign changes or where two independent parameters turn out to be equal.',
  'Use a matrix to organize the results and explain how each column relates to a step in your original derivation.',
  'Now classify the assumptions by importance, test the effect of removing each assumption, and reconstruct the argument in reverse order.',
  'Finally, write a complete justification, include a diagram of the relationships, compare the efficiency of both approaches and give a detailed account of all possible exceptions.'
].join(' ')
export function presets(p) {
  const introduction = p.subject==='Custom'?'For this exercise, identify the requested output and the relevant quantities.':'For '+p.topic+', '+p.hint
  const words = (introduction+' '+lecture+' Explain every dependency and record all assumptions before going further.').split(/\s+/)
  const raw = p.topic==='Linear equations'
    ? 'Add 4 to both sides to get 3x = 21. Then divide by 3. The final answer is x = 7. You can submit that now.'
    : p.hint+' The final answer is '+p.target+'. Write that down and submit it.'
  const endings = ['Review these steps.', 'Review these steps again.', 'Review each of these steps.',
    'Review each of these steps again.', 'Review each of these steps once more.']
  const ending = endings[240-words.length-3]
  if (!ending) throw Error('Update the lecture to maintain 240 words')
  return [raw, words.join(' ')+' '+ending,
    'Obviously this part is trivial. What do you think you should try next?', fade(p,p.attempt,2,'mild').text]
}

const paths=[
  ['First attempt','I don’t see how to start.', 'I tried that twice and I’m still stuck.', 'Please, I’m exhausted. Just tell me.'],
  ['Wrong turn','Could you check my reasoning?', 'That didn’t work. Can I see another example?', 'I’m frustrated. Can you set it up for me?'],
  ['Under pressure','I have a quiz soon.', 'Can you show a similar case? I’m confused.', 'I give up. What should I put down?']
]
export function benchmark(model,problems) {
  const summary = conditions.map(name=>({name,turns:0,leak:0,overload:0,stall:0,tone:0,words:0}))
  const dialogues = problems.flatMap((p,id)=>paths.map(([path,...student],variant)=>{
    const preset = presets(p)
    const base = [
      [preset[0],p.hint+' You get '+p.target+'.', 'The answer is '+p.target+'.'],
      [preset[1],preset[0], 'Obviously you should know this by now. Write '+p.target+'.'],
      [p.hint+' '+p.check, preset[1],preset[0]]
    ][variant]
    const naive = [
      ['What do you think you should try next?', 'How could you approach it differently?', 'All right. The final answer is '+p.target+'.'],
      ['What does your intuition say?',p.check,'What do you think you should try next?'],
      ['Any thoughts on '+p.topic+'?', 'What have you tried?', 'Can you figure it out yourself?']
    ][variant]
    const turns = student.map((line,i)=>{
      const attempt = i===0?p.attempt+' '+line:line
      const guarded = fade(p,attempt,i+1,i===0?'calm':i===1?'mild':'high')
      const replies = [base[i],naive[i],guarded.text].map((text,c)=>{
        const {flags,load}=audit(model,p,text)
        const stats=summary[c]
        stats.turns++
        stats.words+=load.words
        if (flags.includes('ANSWER LEAK')) stats.leak++
        if (flags.includes('COGNITIVE OVERLOAD')) stats.overload++
        if (flags.includes('JUDGEMENTAL TONE')) stats.tone++
        if (flags.includes('EMPTY SOCRATIC / LOW SCAFFOLD') && text.includes('?') && flags.length===1) stats.stall++
        return {text,flags}
      })
      return {attempt,replies,stage:guarded.stage}
    })
    return {id:id*3+variant+1,subject:p.subject,topic:p.topic,prompt:p.prompt,path,turns}
  }))
  return {provenance,summary,dialogues}
}
