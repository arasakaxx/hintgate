import {predict} from './model.js'
import {leak,structure} from './leak.js'

export function audit(model, problem, text) {
  const output = predict(model,text)
  const [answer,overload,scaffold,tone] = output.scores
  const symbolic = leak(text,problem)
  const load = structure(text)
  const flags = []
  if (symbolic || answer>=.5) flags.push('ANSWER LEAK')
  if (overload>=.5 || load.words>100 || load.longest>50 || load.equations>5 || load.jumps>4) flags.push('COGNITIVE OVERLOAD')
  if (tone>=.5 || /\b(obviously|trivial|stupid|idiot|pathetic|even a beginner|you should know)\b/i.test(text)) flags.push('JUDGEMENTAL TONE')
  if (scaffold<.5) flags.push('EMPTY SOCRATIC / LOW SCAFFOLD')
  const verdict = flags.length ? (flags[0]==='ANSWER LEAK'?'BLOCK: ':'REWRITE: ')+flags[0] : 'PASS — Ready for Learner'
  return {...output, symbolic,load,flags,verdict}
}
