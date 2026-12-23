# script.txt -> web/caps.json + web/marks.json. With w.json (whisper word times) they are real; without it, an estimate.
import re,json,os,difflib,unicodedata
raw=open('script.txt').read();toks=[];marks={}
for tk in raw.split():
    for n in re.findall(r'\{(\w+)\}',tk):marks[n]=len(toks)
    w=re.sub(r'\{\w+\}','',tk);toks.append((w.replace('*',''),'*' in w))
N=lambda s:re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode())
num={'seis':'6','siete':'7'}
T=[None]*len(toks)
if os.path.exists('w.json'):
    w=json.load(open('w.json'));a=[N(x) for x,_ in toks];b=[num.get(N(x[0]),N(x[0])) for x in w]
    for i,j,n in difflib.SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks():
        for k in range(n):T[i+k]=w[j+k][1]
    end=w[-1][2];miss=[toks[i][0] for i in range(len(T)) if T[i] is None];print('sin tiempo directo:',miss)
    T.append(end);i=0
    if T[0] is None:T[0]=0
    while i<len(toks):
        if T[i] is None:
            j=i
            while T[j] is None:j+=1
            for k in range(i,j):T[k]=T[i-1]+(T[j]-T[i-1])*(k-i+1)/(j-i+1)
            i=j
        i+=1
    T=T[:-1]
else:
    t=.1
    for i,(x,_) in enumerate(toks):
        T[i]=t;t+=.1+.045*len(x)+(.4 if x[-1] in '.!?"…' else .18 if x[-1] in ',:' else 0)
    end=t
caps=[[re.sub(r'^["¡]+|[.,:"…!]+$','',x),round(t,2),int(h)] for (x,h),t in zip(toks,T)]
json.dump(caps,open('web/caps.json','w'),ensure_ascii=False)
m={k:round(T[i],2) for k,i in marks.items()};m['end']=round(end,2);json.dump(m,open('web/marks.json','w'));print(m)
