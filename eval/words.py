"""python eval/words.py results/words.json part.json...   adds up what eval/words.mjs found"""
import json, sys
out, *parts = sys.argv[1:]; r = sorted(sum((json.load(open(p, encoding='utf8')) for p in parts), []), key=lambda x: x['id'])
for x in r:
    print(x['id'], f"{x['read']}/{x['words']}", 'name', f"{x['name']}/{x['nameWords']}", 'side', f"{x['side']}/{x['sideWords']}", 'said', x['said'], 'doubted', x['doubted'], 'wrong', x['wrong'], 'unmarked', x['wrongUnmarked'], '|', x['first'])
s = lambda k: sum(x[k] for x in r); t = dict(cans=len(r), words=s('words'), read=s('read'), nameWords=s('nameWords'), name=s('name'), sideWords=s('sideWords'), side=s('side'), said=s('said'), doubted=s('doubted'), wrong=s('wrong'), wrongUnmarked=sum(len(x['wrongUnmarked']) for x in r), complete=sum(x['read'] == x['words'] for x in r))
print(json.dumps(t)); json.dump(dict(total=t, cans=r), open(out, 'w', newline='\n'), indent=1)
