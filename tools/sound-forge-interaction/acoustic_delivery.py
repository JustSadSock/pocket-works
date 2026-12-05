"""Logical delivery reference, not an audio engine. Persistent beds are separate from local voices."""
import math
class AcousticDelivery:
    def __init__(self,cap=8,hysteresis=.25,fade=.4):
        if type(cap) is not int or cap<1 or not math.isfinite(hysteresis) or not math.isfinite(fade) or not 0<hysteresis or not 0<fade:raise ValueError('configuration')
        self.cap=cap;self.h=hysteresis;self.fade=fade;self.time=0.;self.zone=0;self.start=0.;self.source=0.;self.target=0.;self.voices={};self.seen=set()
    def advance(self,t):
        if not math.isfinite(t) or t<self.time:raise ValueError('non-monotonic time')
        self.time=t
        for k in list(self.voices):
            if self.voices[k]['end']<=t:del self.voices[k]
    def weights(self):
        f=min(1,max(0,(self.time-self.start)/self.fade));a=self.source+(self.target-self.source)*f
        return (math.sqrt(1-a),math.sqrt(a))
    def boundary(self,t,distance):
        self.advance(t)
        if not math.isfinite(distance):raise ValueError('distance')
        z=1 if distance>=self.h else 0 if distance<=-self.h else self.zone
        if z!=self.zone:
            self.source=self.weights()[1]**2;self.target=float(z);self.start=t;self.zone=z
        return self.weights()
    def event(self,t,actor,action,priority,duration,tail):
        self.advance(t);key=(actor,action)
        if not actor or not action or not all(math.isfinite(x) for x in (priority,duration,tail)) or duration<=0 or tail<0:raise ValueError('event')
        if key in self.seen:return 'duplicate'
        self.seen.add(key)
        if len(self.voices)==self.cap:return 'budget-drop'
        self.voices[key]=dict(priority=priority,end=t+duration+tail,tail=tail)
        return 'accepted'
    def batch(self,t,events):
        return [(e['actor'],e['action'],self.event(t,**e)) for e in sorted(events,key=lambda e:(-e['priority'],e['actor'],e['action']))]
    def cancel(self,t,actor,action):
        self.advance(t);key=(actor,action)
        if key in self.voices:self.voices[key]['end']=min(self.voices[key]['end'],t+self.voices[key]['tail'])
        self.seen.add(key)
    def retire_actor(self,t,actor):
        self.advance(t)
        if any(k[0]==actor for k in self.voices):raise ValueError('active actor')
        self.seen={k for k in self.seen if k[0]!=actor}
