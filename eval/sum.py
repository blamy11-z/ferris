"""Adds up the reading results. python eval/sum.py results/read.json part.json..."""
import json,sys
out,*parts=sys.argv[1:]
r=sorted(sum((json.load(open(p,encoding='utf8')) for p in parts),[]),key=lambda x:x['id'])
for x in r: print(x['id'],'words',x['words'],'photo',x['photo'],'album',x['album'],'unrolled',x['unrolled'],'flat',x['flat'],'arc',x.get('arc'),'glare',x.get('glare'))
keys=('photo','album','unrolled','flat'); n=sum(x['words'] for x in r)
total=dict(cans=len(r),words=n,**{k:dict(words=sum(x[k] for x in r),share=round(sum(x[k] for x in r)/n,4),complete=sum(x[k]==x['words'] for x in r)) for k in keys})
print(json.dumps(total,indent=1)); json.dump(dict(total=total,cans=r),open(out,'w',newline='\n'),indent=1)
