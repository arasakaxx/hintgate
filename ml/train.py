"""Sparse TF-IDF, convex logistic regression and out-of-fold Platt calibration."""
import json
import math
import re
from collections import Counter
from pathlib import Path
from build_dataset import DIMS, DATA

MODEL = Path('app/assets/hintgate-model.json')
def dataset(split):
    return [r for r in map(json.loads,(DATA/'tutor_turns.jsonl').read_text().splitlines()) if r['split']==split]

def features(text):
    previous = None
    for token in re.findall('[a-z0-9_]+',text.lower()):
        yield 'w'+token
        if previous:
            yield 'b'+previous+' '+token
        previous = token
        padded = '^'+token+'$'
        for n in (3,4,5):
            for i in range(len(padded)-n+1):
                yield 'c'+padded[i:i+n]

def vocabulary(counts):
    df = Counter(key for row in counts for key in row)
    return {k:math.log((1+len(counts))/(1+df[k]))+1 for k in sorted(df,key=lambda k:(-df[k],k))[:3600] if df[k]>=3}

def vector(counts,idf):
    x = {k:n*idf[k] for k,n in counts.items() if k in idf}
    norm = math.sqrt(sum(v*v for v in x.values())) or 1
    return {k:v/norm for k,v in x.items()}

def dot(a,b):
    return math.sumprod(a,b)

def sigmoid(z):
    return 1/(1+math.exp(-max(-700,z)))

def margin(weights,x):
    return weights[-1]+sum(weights[i]*v for i,v in x)

def fit(xs,ys,size,l2=1.0):
    # Last coordinate is the unpenalized intercept. Two-loop L-BFGS with Armijo backtracking.
    def objective(w):
        g = [l2*v for v in w[:-1]]+[0.]
        loss = dot(w,g)/2
        for x,y in zip(xs,ys):
            z = margin(w,x)
            loss += max(z,0)-y*z+math.log1p(math.exp(-abs(z)))
            residual = sigmoid(z)-y
            g[-1] += residual
            for i,v in x:
                g[i] += residual*v
        return loss,g
    w = [0.]*(size+1)
    loss,g = objective(w)
    history = []
    for iteration in range(300):
        if max(map(abs,g)) < 1e-6:
            return w
        direction = g[:]
        alphas = []
        for s,y,sy in reversed(history):
            alpha = dot(s,direction)/sy
            alphas.append(alpha)
            direction = [d-alpha*v for d,v in zip(direction,y)]
        if history:
            _,last,prod = history[-1]
            direction = [d*prod/dot(last,last) for d in direction]
        for (s,y,sy),alpha in zip(history,reversed(alphas)):
            beta = dot(y,direction)/sy
            direction = [d+(alpha-beta)*v for d,v in zip(direction,s)]
        step = 1.
        slope = dot(g,direction)
        while step>1e-14:
            candidate = [v-step*d for v,d in zip(w,direction)]
            value,grad = objective(candidate)
            if value<=loss-0.0001*step*slope:
                break
            step /= 2
        else:
            raise ArithmeticError('Line search stalled')
        s = [a-b for a,b in zip(candidate,w)]
        y = [a-b for a,b in zip(grad,g)]
        sy = dot(s,y)
        if sy>1e-15:
            history = history[-8:]+[(s,y,sy)]
        w,loss,g = candidate,value,grad
    raise ArithmeticError('No convergence')

def train():
    rows = dataset('train')
    counts = [Counter(features(r['text'])) for r in rows]
    ys = [[r['labels'][name] for r in rows] for name in DIMS]
    oof = [[None]*len(rows) for _ in DIMS]
    for fold in [0,1,2,3,None]:
        train_ids = [i for i,r in enumerate(rows) if int(r['group'].split('-')[1])%4 != fold]
        idf = vocabulary([counts[i] for i in train_ids])
        ids = {k:i for i,k in enumerate(idf)}
        xs = [[(ids[k],v) for k,v in vector(c,idf).items()] for c in counts]
        weights = []
        for d,labels in enumerate(ys):
            w = fit([xs[i] for i in train_ids],[labels[i] for i in train_ids],len(ids))
            weights.append(w)
            for i in set(range(len(rows)))-set(train_ids):
                oof[d][i] = margin(w,xs[i])
        print('fit', fold, len(ids), 'terms', flush=True)
    calibration = []
    for z,labels in zip(oof,ys):
        pos = sum(labels)
        neg = len(labels)-pos
        soft = [(pos+1)/(pos+2) if y else 1/(neg+2) for y in labels]
        calibration.append(fit([[(0,v)] for v in z],soft,1,0))
    model = dict(names=DIMS, calibration=calibration, intercept=[w[-1] for w in weights],
                 terms={k:[idf[k]]+[w[i] for w in weights] for k,i in ids.items()})
    MODEL.write_text(json.dumps(model,separators=(',',':')))
    print(MODEL.stat().st_size, 'bytes')
    assert MODEL.stat().st_size<500000

def predict(model,text):
    terms = model['terms']
    x = vector(Counter(features(text)),{k:v[0] for k,v in terms.items()})
    return [sigmoid(a*(model['intercept'][d]+sum(terms[k][1+d]*v for k,v in x.items()))+b)
            for d,(a,b) in enumerate(model['calibration'])]

if __name__=='__main__':
    train()
