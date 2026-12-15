"""V62 exact noise regression against the original V16 arithmetic."""
import importlib.util
from pathlib import Path
import numpy as np
spec=importlib.util.spec_from_file_location('fast',Path(__file__).with_name('v62-noise.py'));fast=importlib.util.module_from_spec(spec);spec.loader.exec_module(fast)
def ref(x,y,m,seed):
    x,y=x/m,y/m
    i,j=np.floor(x).astype(np.int64),np.floor(y).astype(np.int64)
    def ss(t):
        v=np.clip(t,0,1);return v*v*(3-2*v)
    u,v=ss(x-i),ss(y-j)
    def h(a,b):
        k=((a+95)*374761393+(b+181)*668265263+seed*104729)&0xffffffff
        k=(k^(k>>13))*1274126177&0xffffffff
        return ((k^(k>>16))&0xffff)/65535.
    return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
rng=np.random.default_rng(19)
cases=[np.meshgrid(np.linspace(-95,1201,257),np.linspace(-181,901,263)),(rng.uniform(-200,1500,(257,263)),rng.uniform(-200,1500,(257,263)))]
count=0;pixels=0
for x,y in cases:
    for scale in (.66,2.6,8.,30.,209.):
        for seed in (0,2**32-1,4221920134):
            a,b=ref(x,y,scale,seed),fast.noise(x,y,scale,seed)
            assert a.shape==b.shape and np.array_equal(a.view(np.uint64),b.view(np.uint64)),(scale,seed)
            count+=1;pixels+=a.size
print(f'V62 PASS: {count} exact float64 noise comparisons, {pixels} values')
