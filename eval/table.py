import json,sys,glob,os
out,truth=sys.argv[1],{r['id']:r for r in json.load(open(sys.argv[2]))} if len(sys.argv)>2 else {}
bad=0
for p in sorted(glob.glob(out+'/*.json')):
    o=json.load(open(p)); r=truth.get(o['id'],{}); ok=o['loopScore']>.55 and abs(o['turnDeg']-360)<9; bad+=not ok
    print(o['id'],'R',r.get('radiusPx','?'),o['R'],'d',r.get('distance','?'),o['d'],'turn',o['turnDeg'],'loop',o['loopScore'],'held',o['held'],'ms',o['ms'],'' if ok else '  <-- not closed')
print('closed',len(glob.glob(out+'/*.json'))-bad,'not',bad)
