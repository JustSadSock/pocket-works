from acoustic_delivery import AcousticDelivery
a=AcousticDelivery(3,.25,.4)
assert a.boundary(0,-1)==(1,0)
assert a.boundary(.1,.2)==(1,0)
assert a.boundary(.2,.3)==(1,0)
mid=a.boundary(.4,.1)
assert abs(sum(x*x for x in mid)-1)<1e-12
rev=a.boundary(.4,-.4)
assert max(abs(x-y) for x,y in zip(mid,rev))<1e-12
assert a.boundary(.8,-.1)[1]<1e-8
events=[dict(actor='walker',action=str(i),priority=i,duration=.5,tail=.2) for i in range(5)]
r=a.batch(1,events)
assert [x[1] for x in r if x[2]=='accepted']==['4','3','2']
assert len(a.voices)==3 and a.event(1,'walker','4',9,1,.2)=='duplicate'
a.cancel(1.1,'walker','4');assert len(a.voices)==3
a.advance(1.31);assert len(a.voices)==2
a.advance(2);assert not a.voices
assert a.event(2,'walker','4',9,1,.2)=='duplicate'
a.retire_actor(2,'walker');assert not a.seen
for i in range(3600):
    t=3+i;actor='generation-'+str(i)
    a.batch(t,[dict(actor=actor,action=str(j),priority=j,duration=.2,tail=.1) for j in range(6)])
    assert len(a.voices)<=3
    a.advance(t+.5);a.retire_actor(t+.5,actor);assert not a.seen and not a.voices
    w=a.boundary(t+.5,(-1)**i*.3);assert abs(sum(x*x for x in w)-1)<1e-12
print('Acoustic delivery: hysteresis, reversible equal-power weights, cap, priority, duplicate/cancel/tails, 3600 logical seconds passed')
