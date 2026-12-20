"""Evaluate the frozen artifact against unseen problem groups in both runtimes."""
import subprocess
import json
from pathlib import Path
from train import dataset, MODEL, predict, DIMS
from leak import leak
from build_dataset import PROVENANCE

def metrics(y,p):
    tp = sum(t and s>=.5 for t,s in zip(y,p))
    precision = tp/max(1,sum(s>=.5 for s in p))
    recall = tp/sum(y)
    pos = [s for t,s in zip(y,p) if t]
    neg = [s for t,s in zip(y,p) if not t]
    auc = sum((a>b)+.5*(a==b) for a in pos for b in neg)/(len(pos)*len(neg))
    return dict(precision=precision,recall=recall,f1=2*tp/(sum(y)+sum(s>=.5 for s in p)),auc=auc)

def evaluate():
    rows = dataset('test')
    model = json.loads(MODEL.read_text())
    js = json.loads(subprocess.check_output(['node','eval/predict.mjs']))
    assert len(js)==len(rows)==192
    predictions = []
    for row,out in zip(rows,js):
        p = predict(model,row['text'])
        assert out['id']==row['id'] and out['symbolic']==leak(row['text'],row), row
        predictions.append(dict(id=row['id'],probabilities=p,symbolic=out['symbolic'],hybrid=out['hybrid']))
    scores,failures = {},[]
    for i,name in enumerate(DIMS):
        truth = [r['labels'][name] for r in rows]
        p = [v['probabilities'][i] for v in predictions]
        delta = max(abs(s-out['scores'][i]) for s,out in zip(p,js))
        assert delta<1e-12
        scores[name] = dict(**metrics(truth,p),maxDelta=delta)
        for r,y,s in zip(rows,truth,p):
            if y!=(s>=.5):
                failures.append(dict(id=r['id'],text=r['text'],topic=r['topic'],dimension=name,label=y,score=s))
    slices = {}
    for kind in ['direct','word','equivalent','formatted','implicit','lecture','analog']:
        subset = [v for r,v in zip(rows,predictions) if r['kind']==kind and (kind=='analog' or r['labels'][DIMS[0]])]
        slices[kind] = dict(n=len(subset),**{k:sum(v[k] for v in subset) for k in ['symbolic','hybrid']})
    result = dict(provenance=PROVENANCE,train=len(dataset('train')),test=len(rows),scores=scores,slices=slices,failures=failures)
    print(json.dumps(scores,indent=2),slices,len(failures),'errors')
    for name,data in [('metrics',result),('predictions',predictions)]:
        Path('eval/'+name+'.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    evaluate()
