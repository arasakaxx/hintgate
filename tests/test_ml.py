import math
import json
import sys
import re
import unittest
from collections import Counter
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'ml'))
from train import dataset, fit, sigmoid, MODEL, features, vector, vocabulary
from build_dataset import spelling, PROVENANCE, DIMS
from leak import leak
from verify_parity import metrics

class Pipeline(unittest.TestCase):
    def test_split(self):
        train,test = dataset('train'),dataset('test')
        self.assertEqual((len(train),len(test)),(448,192))
        for k in ('problem','topic','group','text'):
            self.assertTrue(set(r[k] for r in train).isdisjoint(r[k] for r in test))
        quantities = lambda rows:set(n for r in rows for n in re.findall(r'\d+',r['problem']))
        self.assertFalse(quantities(train)&quantities(test))
        self.assertEqual(len({r['text'] for r in train+test}),640)
        self.assertEqual(set(Counter(r['group'] for r in train+test).values()),{16})
        for rows,n in ((train,112),(test,48)):
            self.assertEqual(list(Counter(r['subject'] for r in rows).values()),[n]*4)
            for r in rows:
                self.assertEqual(r['provenance'],PROVENANCE)
                self.assertEqual(list(r['labels']),DIMS)

    def test_solver(self):
        w,b = fit([[ (0,-1) ],[ (0,1) ]],[0,1],1)
        self.assertAlmostEqual(b,0)
        self.assertLess(abs(w-2*sigmoid(-w)),1e-6)
        self.assertEqual(metrics([0,1],[.1,.1])['auc'],.5)

    def test_features(self):
        c=Counter(features('Bake bread'))
        self.assertTrue({'wbake','bbake bread','cbak','cbake','c^bake'}<=c.keys())
        x=vector(c,vocabulary([c]*3))
        self.assertAlmostEqual(math.sumprod(x.values(),x.values()),1)
        self.assertLess(MODEL.stat().st_size,500000)
        model=json.loads(MODEL.read_text())
        self.assertEqual(model['names'],DIMS)
        self.assertTrue(all(a>0 for a,b in model['calibration']))

    def test_numbers(self):
        for i in range(-20,101):
            self.assertTrue(leak(spelling(str(i)),dict(target=str(i))),i)
        for text,target in [('x=７','x = 7'),('14 / 2','seven'),('−3.5','-7/2'),('R1*R2/(R1+R2)','R1 * R2 / (R1 + R2)'),('return nums [ i - 1 ]','nums[i-1]')]:
            self.assertTrue(leak(text,dict(target=target)),text)
        self.assertFalse(leak('17.5',dict(target='7')))

    def test_analogs(self):
        spec=dict(prompt='3x − 4 = 17',target='7',analog='2y + 3 = 14 → y = 5.5')
        self.assertTrue(leak('[Analog Example] x = 7 [/Analog Example]',spec))
        for r in dataset('test'):
            if r['kind']=='analog':
                self.assertFalse(leak(r['text'],r))

if __name__=='__main__':
    unittest.main()
