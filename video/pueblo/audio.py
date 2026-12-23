import numpy as np, scipy.io.wavfile as W, scipy.signal as S
R=44100;N=int(68.6*R);rg=np.random.default_rng(4)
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
B=60/112
day=[(57,[69,72,76]),(53,[69,72,77]),(48,[67,72,76]),(55,[67,71,74])]  # Am F C G
def groove(a,b,full=1,tr=0):
    t=a;i=0
    while t<b-.05:
        root,ch=day[(i//4)%4];q=i%4
        put(mus,pizz(root-12+(7 if q==2 else 0)+tr),t,.8)
        if full:
            put(mus,mar(ch[[0,1,2,1][q]]+tr),t+B/2,.42,.3);
            if q in(1,3):[put(mus,pizz(c+tr,.25),t,.28,-.35) for c in ch]
            put(mus,bp(noise(.05),5000,12000)*np.exp(-T(.05)*70),t+B/2,.09)
            if q%2==0:put(mus,np.sin(2*np.pi*(50*T(.18)+30*(1-np.exp(-T(.18)*40))/40))*np.exp(-T(.18)*16),t,.5)
            if q%2:put(mus,bp(noise(.09),1500,6000)*np.exp(-T(.09)*40),t,.12)
        t+=B;i+=1
groove(0,25.1);
for i,m in enumerate([69,68,67,66]):put(mus,pizz(m-12,.6),25.3+i*.45,.7)
for a,b,c in[(27.2,31,[45,57,60,64]),(31,34.1,[41,57,60,65]),(34.1,38.4,[40,56,59,64])]:put(mus,pad(c,b-a+.5),a,1)
t=27.3;i=0
while t<34:put(mus,mar([76,72,81,71][i%4],1.1),t,.2,.4*(-1)**i);t+=B*1.5;i+=1
for i in range(8):put(mus,pizz(45+i//2,.4),34.2+i*.45,.35+.05*i)
for i,(t,m) in enumerate([(39.42,45),(40.3,47),(41.22,48),(42.32,52)]):
    for c in(0,7,12,15):put(mus,pizz(m+c,.8),t,.4)
put(mus,pad([41,57,60,64],3),43.1,1.1);put(mus,pad([45,57,61,64,69,73],3.2),46.3,1.9)
for i,m in enumerate([69,73,76,81,85,88]):put(mus,mar(m,1.4),46.42+i*.09,.5)
groove(49.2,53.2);put(mus,pad([45,57,64,69],2.4),53.2,1.1)
put(mus,pad([41,53,60,65,69,72],3),55.4,2);put(mus,pad([43,55,62,67,71],2.6),57.9,1.7)
for i in range(16):put(mus,mar([65,69,72,77,76,72,69,72][i%8]+(2 if i>7 else 0),.9),55.4+i*.27,.3,.4*(-1)**i)
groove(59.9,63.9,1)
for i,m in enumerate([69,73,76,81]):put(mus,mar(m,2),64.75+i*.1,.55)
put(mus,pad([45,57,61,64,69],4.2),64.4,1.6);put(mus,pizz(45,1.6),64.75,1)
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
put(fx,whoosh(),2.45,.35);put(fx,pop(1),5.72,.5);put(fx,pop(1.2),7.08,.5);put(fx,pop(.8),9.52,.3)
put(fx,boom(.6),15.86,.55);put(fx,whoosh(.6),16.8,.4);put(fx,ding(88),19.95,.4);put(fx,ding(93),20.03,.25);put(fx,ding(84),21.48,.35);put(fx,ding(91),22.8,.3)
cr=np.zeros(int(2.4*R))   # clapping
for _ in range(210):
    i=int(rg.beta(1.3,2.2)*2.3*R);c=bp(noise(.03),900,3500)*np.exp(-T(.03)*130);cr[i:i+len(c)]+=c[:len(cr)-i]*rg.uniform(.3,1)
put(fx,cr,21.3,.32)
for t,p in((24.15,1),(24.42,1.12)): # small bark
    q=T(.13);put(fx,(S.sawtooth(2*np.pi*(430*p*q-900*q*q))*np.exp(-((q-.05)/.035)**2)),t,.22,-.2)
for a,b,g in((27.2,34.1,.05),(34.1,49.1,.05)): # crickets
    q=T(b-a);put(fx,np.sin(2*np.pi*4300*q)*(np.sin(2*np.pi*22*q)>0)*(np.sin(2*np.pi*.9*q)>.1)*np.minimum(1,q*3)*np.minimum(1,(b-a-q)*3),a,g*.5,.6)
for i in range(6):put(fx,tick(),30.36+i*.105,.6)
put(fx,ding(76),30.98,.5);put(fx,pop(.9),31.9,.45);put(fx,whoosh(.35),34.05,.3)
q=T(1.45);fr=130+190*(q/1.45)**2;cre=S.sawtooth(2*np.pi*np.cumsum(fr)/R)*(.5+.5*np.sin(2*np.pi*np.cumsum(14+16*q)/R));put(fx,bp(cre,300,2500)*(q/1.45)*np.minimum(1,(1.45-q)*40),36.98,.3)
put(fx,whoosh(.3),38.42,.6);put(fx,pop(.7),38.5,.6)
for i,t in enumerate((39.42,40.3,41.22,42.32)):put(fx,pop(1.1-.17*i),t-.01,.7);put(fx,boom(.45+.17*i),t+.04,.75)
put(fx,whoosh(.9),45.5,.5);put(fx,boom(1),46.45,.55);put(fx,whoosh(.3),49.05,.35)
put(fx,bp(cre,300,2500)*(q/1.45),50.2,.22)
for i,t in enumerate((51.68,51.95,52.2)):put(fx,pop(1.2-.15*i),t,.6);put(fx,boom(.5+.15*i),t+.03,.6)
for i in range(9):put(fx,pop(.6+.05*i),52.5+i*.07,.1)
put(fx,whoosh(1.6),54.6,.55)
for i in range(18):put(fx,pop(.8+.05*(i%7)),55.55+i*.05,.16,((i%5)-2)*.3)
put(fx,whoosh(.35),61.75,.25);put(fx,whoosh(.8),63.3,.6);put(fx,pop(1),64.85,.5);put(fx,ding(93),65.5,.25)
_,v=W.read('voz.wav');v=v/32768;v=np.pad(v,(0,max(0,N-len(v))))[:N];v=S.sosfilt(S.butter(2,75,'high',fs=R,output='sos'),v)
env=np.convolve(np.abs(v),np.ones(4410)/4410,'same');duck=1-.55*np.clip(S.filtfilt(*S.butter(1,3,fs=R),env)/.05,0,1)
rms=lambda x:np.sqrt((x**2).mean())
mus*=.30*rms(v[np.abs(v)>.01])/rms(mus)*1.6
sp=np.abs(fx).max();fx*=.5/sp
mix=v[:,None]*(.13/rms(v[np.abs(v)>.01]))
m2=mus*(duck[:,None]);print('voz vs musica dB',20*np.log10(rms(v[env>.02])*(.13/rms(v[np.abs(v)>.01]))/rms(m2[env>.02])))
mix=mix+m2*(.13/rms(v[np.abs(v)>.01]))+fx*(.55+.45*duck[:,None])*.8
fo=np.ones(N);k=int(.7*R);fo[-k:]=np.linspace(1,0,k)**1.5;mix*=fo[:,None]
mix=np.tanh(mix*1.15)/1.05;W.write('mix.wav',R,(np.clip(mix,-.98,.98)*32767).astype(np.int16))
