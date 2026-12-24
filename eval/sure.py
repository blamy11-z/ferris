"""How well does the reader know when it is wrong? python eval/sure.py TRUTH.json part.json...
A word read from the strip counts as right if it is in the known text of that can (or the panel text, which is known too)."""
import json, sys, re
truth, *parts = sys.argv[1:]
known = {t['id']: t for t in json.load(open(truth))}
norm = lambda s: re.sub(r'[.]+$', '', re.sub(r'[^a-z0-9%./]+', '', s.lower()))
panel = "nutrition facts serving size 1 cup 240 g calories total fat 2 sodium mg carbohydrate 18 protein 3 take with food may cause drowsiness".split() + [str(n) for n in list(range(90, 180, 10)) + list(range(410, 540, 20))]
right, wrong = [], []
for p in parts:
    for c in json.load(open(p)):
        t = known[c['id']]; ok = {norm(w) for l in t['lines'] + [t['brand'], t['name']] for w in l.split()} | set(panel)
        for line in c['lines']:
            for w, conf in line:
                n = norm(w)
                if len(n) < 1 or not re.search('[a-z0-9]', n): continue
                (right if n in ok else wrong).append((conf, w, c['id']))
print('right', len(right), 'wrong', len(wrong))
for cut in (50, 60, 70, 75, 80, 85, 90):
    print('below', cut, ': wrong caught', sum(c < cut for c, *_ in wrong), 'of', len(wrong), '| right ones doubted', sum(c < cut for c, *_ in right), f"({100 * sum(c < cut for c, *_ in right) / len(right):.1f} %)")
print('surest mistakes', sorted(wrong, reverse=True)[:24])
