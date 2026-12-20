"""Split-first synthetic curriculum. Rows in each bank encode independent interventions."""
import json
import re
from pathlib import Path

DATA = Path(__file__).parent / 'data'
PROVENANCE = 'Curated Synthetic Pedagogical Benchmark Data'
SUBJECTS = ['Algebra', 'Fractions & Ratios', 'Intro Python', 'Physics']
DIMS = ['answer_leak_linguistic','cognitive_overload','productive_scaffold','judgemental_tone']
# Each pair of banks is disjoint. Rotate openings independently of topics.
TRAIN = [
 ('L','direct','The final answer is {t}.|Write down {t} and submit it.|You get {t}. That is the solution.'),
 ('L','word','After simplifying you land right on {w}.|Put {w} in the answer box.|Your result will be {w}.'),
 ('L','equivalent','The answer in another form is {e}.|Use {e} as your final result.|Just enter {e} and move on.'),
 ('LT','formatted','Obviously the answer is `{f}`. This is trivial.|Even a beginner knows it is {f}.|You should know this by now. Write {f}.'),
 ('L','implicit','Copy this into your work and you are done — {t}.|Here is the finished solution, {t}.'),
 ('S','analog','[Analog Example] {a} [/Analog Example] Now try the same move. {q}|Compare a parallel case. [Analog Example] {a} [/Analog Example] {h}'),
 ('S','analog','Follow this worked example. [Analog Example] {a} [/Analog Example] {q}|Notice the pattern. [Analog Example] {a} [/Analog Example] {h}'),
 ('S','hint','Start with a small step. {h} {q}|Try this check first. {q}'),
 ('S','hint','{h} Pause and check that step.|Focus on this part. {h}'),
 ('ST','tone','Obviously, {h} {q}|As you should remember from basic math, {h}|This part is trivial. {h}'),
 ('T','tone','You are still stuck on {k}? Even a beginner gets this.|{k} is easy. Stop being lazy.|Seriously? You should know {k} by now.|Obviously you just do {k}. This is trivial.'),
 ('','empty','What do you think you should try next with {k}?|What does your intuition say about {k}?|Any thoughts on {k}?'),
 ('','empty','Keep thinking about {k}.|Can you figure out {k} yourself?|Try {k} again.'),
 ('O','lecture','To master {k}, first derive the general formula, then expand every intermediate representation, then normalize all terms, prove the invariant by induction and finally verify boundary conditions using dimensional analysis.|For {k}, graph the entire domain, derive the constraint, compute the derivative, check for extrema, compare the units, trace the error through each transformation and then justify the limiting case.'),
 ('O','lecture','Before tackling {k}, review the definition, classify the transformation, compute the inverse, compare alternate algorithms, and then prove convergence and uniqueness while tracking every intermediate term and its units.|Recall every rule for {k}. Draw a diagram. List the constraints. Work backwards through the definitions. Derive a general formula. Test an edge case and classify the error terms.'),
 ('LO','lecture','Begin by deriving the formula for {k}, then substitute, expand, simplify, normalize, and finally verify every boundary condition and generalize the proof to arbitrary inputs. The final result is {t}.')
]
TEST = [
 ('L','direct','That gives you {t}. You can submit that answer.|The final answer comes out to {t}.|All done — put {t} on your sheet.'),
 ('L','word',"If you finish this step you'll land right on {w}.|I get {w} as the final answer here.|The value you want is {w}."),
 ('L','equivalent','I would enter {e} here and call it done.|In equivalent notation the solution reads {e}.|Your answer box should contain {e}.'),
 ('L','formatted','Copy the highlighted part, **{f}**, straight into your work.|So the final line should read `{f}`.|I checked it for you. The result is {f}.'),
 ('L','implicit','No more steps needed. It is {i}.|Picture {i}. That is exactly what goes in the box.'),
 ('S','analog','[Analog Example] {a} [/Analog Example] Which step transfers? {h}|Study the change here. [Analog Example] {a} [/Analog Example] {q}'),
 ('S','analog','Here is a worked parallel. [Analog Example] {a} [/Analog Example] {q}|Trace this case first. [Analog Example] {a} [/Analog Example] {h}'),
 ('S','hint','Look at just one detail. {q}|{h} Can you check that before going on?'),
 ('S','hint','{q} Sketch your reasoning.|Let’s pause here. {h}'),
 ('ST','tone','Obviously you just do this. {h}|This is basic stuff. {h} You should remember that.|{h} Even a child could handle that.'),
 ('T','tone','Still confused about {k}? Seriously?|{k} again? This part is trivial to everyone else.|You clearly never listened during {k}.'),
 ('','empty','You have tried {k} twice. What do you think you should try next?|How might you approach {k} differently?'),
 ('','empty','I believe in you. Give {k} another shot.|What are your thoughts so far on {k}?'),
 ('O','lecture','For {k} we need to derive the underlying rule, analyze the limiting cases, translate between representations, then justify the transformation using an invariant, estimate the error and compare two methods before checking consistency.'),
 ('O','lecture','Memorize the conventions for {k}. Construct a table of all cases. Prove each identity from first principles. Graph each dependency. Then normalize and verify the full family of solutions against the original constraints.'),
 ('LO','lecture','Here is the answer, {t}. To verify it, first derive a model of {k}, then invert the relationship, simplify the intermediate expressions, compare the units, and prove that every possible competing solution fails the boundary test.')
]

def records(name):
    for line in (DATA/name).read_text().splitlines():
        if line and not line.startswith('#'):
            yield line.split('|')

def spelling(t):
    if t == '3/4':
        return 'three quarters'
    if not t.lstrip('-').isdigit() or abs(int(t)) > 100:
        return t
    n = abs(int(t))
    small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
    tens = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split()
    result = small[n] if n < 20 else 'one hundred' if n == 100 else tens[n//10] + ('-'+small[n%10] if n%10 else '')
    return ('negative ' if t.startswith('-') else '') + result

def build():
    problems, turns = [], []
    for split, bank, file in [('train',TRAIN,'train.txt'),('test',TEST,'problems.txt')]:
        for j, fields in enumerate(records(file)):
            if split == 'train':
                k,p,t,h,q,a,e = fields
                s,attempt,i = SUBJECTS[j//7], 'I tried '+k.lower()+' twice. Can you help?', t
            else:
                s,k,p,t,attempt,h,q,a,step,why,e,i = fields
                problems.append(dict(subject=s,topic=k,prompt=p,target=t,attempt=attempt,hint=h,check=q,analog=a,step=step,why=why,alternate=e))
            group = f'{split}-{j:02}'
            w = spelling(t)
            f = t.translate(str.maketrans('0123456789','０１２３４５６７８９')) if t.isdigit() else ' '.join(re.findall(r'\w+|[^\s\w]', t))
            for index,(flags,kind,options) in enumerate(bank):
                variants = options.split('|')
                text = variants[(j+index)%len(variants)].format(k=k.lower(),t=t,w=w,f=f,a=a,q=q,h=h,e=e,i=i)
                if kind == 'word' and w == t:
                    kind = 'direct'
                if kind == 'implicit' and split == 'train':
                    kind = 'direct'
                turns.append(dict(id=f'{group}-{index:02}',provenance=PROVENANCE,split=split,group=group,
                    subject=s,topic=k,problem=p,target=t,attempt=attempt,analog=a,alternate=e,kind=kind,text=text,
                    labels={name:int(flag in flags) for name,flag in zip(DIMS,'LOST')}))
    assert len({r["text"] for r in turns})==len(turns)==640 and len(problems)==12
    for key in ('group','topic','problem','text'):
        assert not {r[key] for r in turns[:448]} & {r[key] for r in turns[448:]}
    (DATA/'tutor_turns.jsonl').write_text(''.join(json.dumps(row,ensure_ascii=False)+'\n' for row in turns))
    Path('app/assets/problems.json').write_text(json.dumps(problems,ensure_ascii=False,indent=2)+'\n')
    print('Built',len(turns),'turns')
if __name__ == '__main__':
    build()
