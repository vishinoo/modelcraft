import numpy as np, json
from scipy.signal import butter, sosfilt
SR=44100; BT=.4; S16=BT/4; L=int(SR*(92*BT)); rng=np.random.default_rng(3)
bus={k:np.zeros(L+SR*3) for k in('drum','bass','lead','arp','fx')}
hz=lambda m:440*2**((m-69)/12)
def lp(x,f,o=2): return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def add(b,at,x,v): i=int(round(at*SR)); x=x[:max(0,len(bus[b])-i)]; bus[b][i:i+len(x)]+=x*v
def env(n,a=.004,r=.03,d=0):
    t=np.arange(n)/SR; e=np.minimum(1,t/a)*np.minimum(1,(n/SR-t)/r); return e*np.exp(-t*d)
def tone(m,d,kind='sq',duty=.5,dec=3,to=None):
    n=int(d*SR); t=np.arange(n)/SR; f=hz(m); fr=np.full(n,f) if to is None else f*(hz(to)/f)**(t/d)
    ph=np.cumsum(fr)/SR; x=np.zeros(n)
    if kind=='tri':
        for k in(1,3,5,7): x+=np.sin(2*np.pi*k*ph)*(-1)**((k-1)//2)/k**2
    else:
        k=1
        while k*f<9000 and k<24: x+=np.sin(np.pi*k*duty)*np.cos(2*np.pi*k*ph)/k; k+=1
        x*=.75
    return x*env(n,d=dec)
def noise(d,dec,lo=0,hi=0):
    n=int(d*SR); x=rng.uniform(-1,1,n)
    if lo: x=hp(x,lo)
    if hi: x=lp(x,hi)
    return x*env(n,.001,.01,dec)
def kick(b,v=1):
    n=int(.22*SR); t=np.arange(n)/SR; f=45+110*np.exp(-t*38); add('drum',b*BT,np.sin(2*np.pi*np.cumsum(f)/SR)*env(n,.001,.03,13),.95*v); kicks.append(b*BT)
def snare(b,v=1): add('drum',b*BT,noise(.16,24,900,7500)*.6+tone(57,.16,'tri',dec=26)*.5,.55*v)
def hat(b,v=1): add('drum',b*BT,noise(.05,90,6500),.16*v)
def crash(b,v=1): add('drum',b*BT,noise(1.4,3.2,3500,11000),.2*v)
def boom(b,v=1):
    n=int(.9*SR); t=np.arange(n)/SR; add('drum',b*BT,np.sin(2*np.pi*np.cumsum(38+70*np.exp(-t*14))/SR)*env(n,.002,.1,4),.9*v)
kicks=[]
def beat(a,z,pat,v=1):
    for s in range(int((z-a)*4)):
        c=pat[s%len(pat)]; b=a+s/4
        if c=='k': kick(b,v)
        if c=='s': snare(b,v)
        if c in 'h': hat(b,v)
        if c in 'ks': hat(b,.5*v)
def seq(a,notes,b,v,d=1.5,**k):
    for i,m in enumerate(notes):
        if m: add(b,(a+i/4)*BT,tone(m,S16*d,**k),v)
def chord(b,ms,d,v=.16):
    for m in ms: add('arp',b*BT,tone(m,d,'sq',.25,dec=1.6),v)
def arp(a,z,ms,v=.14):
    for s in range(int((z-a)*4)): add('arp',(a+s/4)*BT,tone(ms[s%len(ms)],S16*.9,'sq',.25,dec=9),v)
T1=[72,0,0,76,0,0,79,0,77,0,76,0,74,0,0,0,71,0,0,74,0,0,77,0,76,0,74,0,72,0,0,0]
BA=[69,0,69,72,0,69,0,76,0,74,72,0,71,0,72,0,67,0,67,71,0,67,0,74,0,72,71,0,69,0,71,0,65,0,65,69,0,65,0,72,0,71,69,0,67,0,69,0,68,0,71,0,76,0,80,0,76,0,74,0,71,0,68,0]
BB=[45,45,0,45,45,0,45,0,45,45,0,45,45,0,45,0,43,43,0,43,43,0,43,0,43,43,0,43,43,0,43,0,41,41,0,41,41,0,41,0,41,41,0,41,41,0,41,0,40,40,0,40,40,0,40,0,40,40,0,40,44,0,47,0]
DK=[0,0,64,0,67,0,71,0,0,0,69,0,0,0,0,0,0,0,62,0,65,0,69,0,0,0,67,0,0,0,0,0]
DB=[40,0,0,52,47,0,0,0,40,0,0,52,47,0,50,0,38,0,0,50,45,0,0,0,43,0,0,55,47,0,43,0]
lead=dict(kind='sq',duty=.5,dec=4); bs=dict(kind='tri',dec=2)
# hook: pulse and threat
boom(.67); crash(.67,.7)
for i in range(16): add('bass',(i/2)*BT,tone(33 if i<12 else 32,.17,'tri',dec=5),.62)
for b in(2,4,6): chord(b,[57,60,64],.5,.07); kick(b,.7)
beat(2,8,'..h.',.8)
for i in range(8): snare(6+i/4,.25+.08*i)
# title
crash(8); boom(8,.8); beat(8,16,'k.h.s.hhk.k.s.h.')
seq(8,T1,'lead',.3,1.7,**lead); seq(8,[48,0,48,0,55,0,48,0,48,0,48,0,55,0,52,0,43,0,43,0,50,0,43,0,43,0,43,0,50,0,47,0],'bass',.6,1.6,**bs)
arp(8,12,[60,64,67,72]); arp(12,16,[59,62,67,71])
# story
crash(16,.7); beat(16,21,'k.h.k.h.'); beat(21,22,'ssss',.5); crash(22,.7); beat(22,28,'k.h.s.h.')
seq(16,BB[:48],'bass',.6,1.4,**bs); seq(22,BA[24:48],'lead',.24,1.6,**lead)
for i,m in enumerate([69,72,76,79,81,79,83,86,88,57]): add('fx',(16.5+i*.5)*BT,tone(m,.16,'sq',.25,dec=14),.2)
boom(21,.6); arp(16,20,[57,60,64,69],.1); arp(20,24,[55,59,62,67],.1); arp(24,28,[53,57,60,65],.1)
# learn: light
beat(28,40,'k.h...h.k.h.s.h.',.75)
for a,r,c in((28,41,[65,69,72,76]),(32,43,[67,71,74,79]),(36,45,[69,72,76,81])):
    seq(a,[r,0,0,r,0,0,r+12,0,r,0,0,r,0,r+7,0,0],'bass',.55,1.5,**bs); arp(a,a+4,c,.13)
seq(28,[0,0,0,0,72,0,0,0,0,0,69,0,0,0,0,0,0,0,0,0,74,0,0,0,0,0,71,0,0,0,0,0,0,0,0,0,76,0,0,0,0,0,72,0,71,0,0,0],'lead',.18,3,**lead)
# versus
crash(40); boom(40)
for i in range(8): add('bass',(40+i/2)*BT,tone(40,.17,'tri',dec=5),.6)
for b in(42,43): kick(b)
# battle theme ends exactly on the knockout
beat(44,46,'k...k.ss'); crash(46,.8); beat(46,59,'k.hhs.hhk.khs.hh'); beat(59,60,'ssss',.8)
seq(44,BA,'lead',.27,1.6,**lead); seq(44,BB,'bass',.62,1.4,**bs)
for a,c in((46,[57,60,64,69]),(48,[55,59,62,67]),(52,[53,57,60,65]),(56,[56,59,64,68])): arp(a,{46:48,48:52,52:56,56:60}[a],c,.09)
# knockout
boom(60,1.1); crash(60,1.1); chord(60,[48,60,64,67],1.4,.15); add('bass',60*BT,tone(36,1.3,'tri',dec=1.5),.7)
# inbox: sneaky half time
for k in(0,1): seq(64+8*k,DK,'lead',.2,2.4,**lead); seq(64+8*k,DB,'bass',.6,1.8,**bs)
beat(64,72,'k.....h.s.....h.',.8); beat(72,79,'k.h..kh.s.h...h.',.85); beat(79,80,'ssss',.6)
arp(72,76,[64,67,71,76],.08); arp(76,80,[62,65,69,74],.08)
# the question, then home
boom(80); chord(80,[52,56,59,62],1.5,.12)
for i in range(16): add('drum',(80+i/4)*BT,noise(.1,30,900,6000),.05+.018*i)
for i in range(8): add('bass',(80+i/2)*BT,tone(40,.17,'tri',dec=5),.6)
crash(84); boom(84,.8); beat(84,90,'k.h.s.hhk.k.s.h.')
seq(84,T1[:16]+[71,0,74,0,77,0,79,0],'lead',.3,1.7,**lead); seq(84,[48,0,48,0,55,0,48,0,48,0,48,0,55,0,52,0,43,0,43,0,50,0,47,0],'bass',.6,1.6,**bs)
arp(84,88,[60,64,67,72]); arp(88,90,[59,62,67,71])
crash(90,.8); boom(90,.7); chord(90,[60,64,67,72],.78,.14); add('bass',90*BT,tone(36,.78,'tri',dec=1.5),.7); add('lead',90*BT,tone(84,.75,dec=3),.2)
# the game's own effects, from the recording
def run(at,ns,g,d,v,kind='sq'):
    for i,m in enumerate(ns): add('fx',at+i*g,tone(m,d,kind,.5,dec=8),v)
FX={'key':lambda t:add('fx',t,noise(.02,220,2000,6000),.07),'good':lambda t:run(t,[76,81],.07,.12,.2),'pick':lambda t:run(t,[72,79],.06,.1,.2),
'count':lambda t:run(t,[64],0,.2,.34),'go':lambda t:run(t,[76],0,.4,.36),'text':lambda t:run(t,[84,84],.1,.05,.1),
'hit':lambda t:(add('fx',t,noise(.12,26,300,5000),.3),add('fx',t,tone(76,.12,to=57,dec=8),.2)),'combo':lambda t:(add('fx',t,noise(.16,20,300,5000),.32),run(t,[72,76,79,84],.05,.09,.2)),
'hurt':lambda t:(add('fx',t,noise(.1,24,200,2500),.22),add('fx',t,tone(52,.14,'tri',to=40,dec=6),.3)),'win':lambda t:run(t,[67,67,67,72,76,79,76,79,84],.1,.13,.28)}
miss=set()
for f,n in json.load(open('cues.json')):
    b=f/12; q=round(b*4)/4 if n!='key' else b          # land on the grid
    if n in FX: FX[n](q*BT)
    elif n!='blipA' and n!='blipB': miss.add(n)
print('unmapped cues',miss)
# mix
duck=np.ones(L+SR*3); w=int(.16*SR)
for k in kicks: i=int(k*SR); duck[i:i+w]=np.minimum(duck[i:i+w],.62+.38*np.linspace(0,1,w)[:len(duck[i:i+w])])
def echo(x,d,g): y=x.copy(); n=int(d*SR)
def dly(x,d,g):
    y=np.zeros_like(x); n=int(d*SR)
    for k in range(1,5): y[n*k:]+=lp(x,3200)[:len(x)-n*k]*g**k
    return y
ld=lp(bus['lead'],5200); ar=lp(bus['arp'],4200); fx=lp(bus['fx'],6500)
dr=bus['drum']; ba=lp(bus['bass'],2400)*duck
e1=dly(ld,S16*3,.38); e2=dly(fx,S16*3,.22); a2=dly(ar,S16*2,.3)
l=dr*.8+ba*.8+ld*.7*duck+ar*.95*duck+a2*.2+e1*.75+fx*.62+e2*.5
r=dr*.8+ba*.8+ld*.7*duck+ar*.6*duck+a2*.9+e1*.35+fx*.62+e2*.9
m=np.stack([hp(l,32),hp(r,32)])[:,:L]; m=np.tanh(m*1.05)
fo=int(.25*SR); m[:,-fo:]*=np.linspace(1,0,fo); m*=.84/np.abs(m).max()
import wave
with wave.open('mix.wav','wb') as o: o.setnchannels(2);o.setsampwidth(2);o.setframerate(SR);o.writeframes((m.T*32767).astype('<i2').tobytes())
