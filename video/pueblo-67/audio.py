import numpy as np, scipy.io.wavfile as W, scipy.signal as S
R=44100;N=int((__import__('json').load(open('web/marks.json'))['end']+2.2)*R);rg=np.random.default_rng(4)
mus=np.zeros((N,2));fx=np.zeros((N,2))
def put(b,x,t,g=1,p=0):
    i=int(t*R);n=min(len(x),N-i)
    if n>0:b[i:i+n,0]+=x[:n]*g*np.sqrt((1-p)/2)*1.41;b[i:i+n,1]+=x[:n]*g*np.sqrt((1+p)/2)*1.41
T=lambda d:np.arange(int(d*R))/R
f=lambda m:440*2**((m-69)/12)
def bp(x,a,b):return S.sosfilt(S.butter(2,[a,b],'band',fs=R,output='sos'),x)
def lp(x,a):return S.sosfilt(S.butter(2,a,fs=R,output='sos'),x)
def pizz(m,d=.5):
    t=T(d);h=f(m);return sum(np.sin(2*np.pi*h*k*t)*np.exp(-t*(7+3*k))/k**1.3 for k in range(1,7))*np.minimum(1,t*400)*.3
def mar(m,d=.7):
    t=T(d);h=f(m);return (np.sin(2*np.pi*h*t)*np.exp(-t*7)+.35*np.sin(2*np.pi*h*3.93*t)*np.exp(-t*22))*np.minimum(1,t*600)*.35
def pad(ms,d):
    t=T(d);x=sum(np.sin(2*np.pi*f(m)*t+k)+.4*np.sin(2*np.pi*f(m)*1.004*t) for k,m in enumerate(ms));return x*np.minimum(1,t/.5)*np.minimum(1,(d-t)/.6)*.05
def noise(d):return rg.standard_normal(int(d*R))
import json;K=json.load(open('web/marks.json'))
_,sg=W.read('s.wav');sg=sg/32768;n=min(N,len(sg));mus[:n]=sg[:n]   # plays straight through, no edits
# effects
def pop(p=1):
    t=T(.16);return np.sin(2*np.pi*(420*p*t+900*p*t*t*3))*np.exp(-t*26)*np.minimum(1,t*900)
def boom(k=1):
    t=T(1.1);return (np.sin(2*np.pi*(38*t+5.5*(1-np.exp(-t*18))))*np.exp(-t*4.5)+lp(noise(1.1),300)*np.exp(-t*8)*1.2+bp(noise(1.1),600,3000)*np.exp(-t*28)*.5)*k
def whoosh(d=.45):
    n=noise(d);t=np.linspace(0,1,len(n));return bp(n,500,4500)*np.sin(np.pi*t)**2*.6
def ding(m):
    t=T(1.4);return sum(np.sin(2*np.pi*f(m)*k*t)*np.exp(-t*(3+k*2))/k for k in(1,2.76,5.4))*.4
def tick():return bp(noise(.03),2500,7000)*np.exp(-T(.03)*150)
H=[K[c] for c in 'abcdefgh']
put(fx,ding(88),K['alc']+.3,.3);put(fx,whoosh(),K['todos']-.1,.3);put(fx,whoosh(.3),K['esc']-.1,.25)
def knock():
    t=T(.14);return np.sin(2*np.pi*(150*t))*np.exp(-t*38)+bp(noise(.14),300,1500)*np.exp(-t*60)*.7
for i in range(3):put(fx,knock(),K["toc"]-.05+i*.17,.6)
put(fx,boom(.5),K['fuera'],.45);put(fx,knock(),K['maleta']+.15,.3);put(fx,pop(.8),K['pana']+1.1,.3)
put(fx,whoosh(.3),K['entra'],.35);put(fx,pop(1.2),K['sube']+.1,.4);put(fx,ding(91),K['subi']-.15,.35)
for i,t in enumerate(H):put(fx,pop(1.2-.07*i),t-.01,.6);put(fx,boom(.3+.05*i),t+.02,.5)
d=K['nubes']-K['para']
for i in range(7):put(fx,pop(.9+.09*i),K['para']+d*(.12+.12*i),.35)
put(fx,whoosh(1.4),K['nubes']-.1,.6);put(fx,whoosh(.9),K['esp']-.45,.6);put(fx,boom(.8),K['esp']+.05,.5);put(fx,boom(.9),K['alto']+.25,.5)
cr=np.zeros(int(2.6*R))
for _ in range(240):
    i=int(rg.beta(1.3,2.2)*2.5*R);c=bp(noise(.03),900,3500)*np.exp(-T(.03)*130);cr[i:i+len(c)]+=c[:len(cr)-i]*rg.uniform(.3,1)
put(fx,whoosh(.35),K['cae']-.05,.25);put(fx,knock(),K['cae']+.55,.3);put(fx,boom(1),K['prem']+.4,.65);put(fx,ding(88),K['prem']+.45,.4);put(fx,ding(93),K['prem']+.55,.3);put(fx,cr,K['prem']+.5,.28);put(fx,cr,K['alto']+.4,.18)
put(fx,knock(),K['lleva']+.1,.35);put(fx,pop(1),K['tu']+.1,.35);put(fx,whoosh(.6),K['fin']-.25,.5);put(fx,pop(1),K['fin']+.2,.45)
_,v=W.read('voz.wav');v=v/32768;v=np.pad(v,(0,max(0,N-len(v))))[:N];v=S.sosfilt(S.butter(2,75,'high',fs=R,output='sos'),v)
env=np.convolve(np.abs(v),np.ones(4410)/4410,'same');duck=1-.3*np.clip(S.filtfilt(*S.butter(1,1,fs=R),env)/.05,0,1)
rms=lambda x:np.sqrt((x**2).mean())
mus*=.66*rms(v[np.abs(v)>.01])/rms(mus[np.abs(mus).max(1)>.02])
e0=int((K['end']+.1)*R);mus[e0:]*=np.minimum(1.4,1+np.arange(N-e0)/R*1.5)[:,None]
sp=np.abs(fx).max();fx*=.5/sp
mix=v[:,None]*(.13/rms(v[np.abs(v)>.01]))
m2=mus*(duck[:,None]);print('voz vs musica dB',20*np.log10(rms(v[env>.02])*(.13/rms(v[np.abs(v)>.01]))/rms(m2[env>.02])))
mix=mix+m2*(.13/rms(v[np.abs(v)>.01]))+fx*(.55+.45*duck[:,None])*.8
fo=np.ones(N);k=int(.9*R);fo[-k:]=np.linspace(1,0,k)**1.5;mix*=fo[:,None]
mix=np.tanh(mix*1.15)/1.05;W.write('mix.wav',R,(np.clip(mix,-.98,.98)*32767).astype(np.int16))
