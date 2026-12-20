import {leak} from './leak.js'

export const stages = ['Calm nudge','Worked analog','Partial step','Self-explanation']
export function stageFor(attempt, number=1, signal='') {
  if (signal==='solved' || number>=4) return 4
  if (signal==='calm' && number===1) return 1
  if (signal==='mild' && number<=2) return 2
  if (number>=3 || signal==='high' || /exhausted|give up|frustrat|desperate/i.test(attempt)) return 3
  if (number>=2 || signal==='mild' || /stuck|confus|again/i.test(attempt)) return 2
  return 1
}

// Unknown domains use an explicit transferable representation task.
export function customProblem(prompt,target,attempt) {
  return {subject:'Custom',topic:'Custom problem',prompt,target,attempt,
    hint:'Underline the quantity or output the task asks for.',
    check:'Which given fact constrains that output?',
    analog:'Find a fare from a rate and distance → output = cost → first link = rate × distance',
    step:'First link between a given and the requested output = [ ___ ]',
    why:'your first step connects the given information to the goal'}
}

export function fade(problem, attempt=problem.attempt, number=1, signal='') {
  const stage = stageFor(attempt,number,signal)
  const p = problem.hint?problem:{...customProblem(problem.prompt,problem.target,attempt),...problem}
  const analog = stage===2?p.analog:null
  const lead = [
    p.hint,
    'Try the same move on your problem.',
    'It’s okay to pause. Let’s fill just one gap.',
    'You’ve got it. Take a moment to look back.'
  ][stage-1]
  const task = [p.check,p.step,p.step,'In one sentence, explain why '+p.why+'.'][stage-1]
  const check = stage===2 || stage===3 ? p.check : ''
  const text = (analog?'[Analog Example] '+analog+' [/Analog Example] ':'')+lead+' '+task+(check?' '+check:'')
  if (leak(text,p) || (analog && p.subject==='Custom' && leak(analog,p.target)) ||
      (stage===1 && (text.split(/\s+/).length>45 || text.split('?').length!==2)) ||
      ((stage===2 || stage===3) && task.split('[ ___ ]').length!==2)) return {stage,held:true,text:'Held for review. Check the target and the hint format.'}
  return {stage,name:stages[stage-1],lead,analog,task,check,text}
}
