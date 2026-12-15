import importlib.util,sys
from pathlib import Path
import numpy as np
here=Path(__file__).resolve().parent
def load(name):
    spec=importlib.util.spec_from_file_location(name.replace('-','_'),here/(name+'.py'));m=importlib.util.module_from_spec(spec);sys.modules[spec.name]=m;spec.loader.exec_module(m);return m
ref=load('v62-noise');jit=load('v63-jit');jit.warmup()
rng=np.random.default_rng(19)
x,y=np.meshgrid(np.linspace(-95,1201,257),np.linspace(-181,901,263))
cases=[(x,y,True),(rng.uniform(-200,1500,(257,263)),rng.uniform(-200,1500,(257,263)),False),(x[::2,::2],y[::2,::2],True)]
count=0;values=0
for x,y,regular in cases:
    for scale in (.39,.66,2.6,8.,30.,209.):
        for seed in (0,2**32-1,4221920134):
            a=ref.noise(x,y,scale,seed);c=(seed*104729)&0xffffffff
            b=jit.plane(x,y,scale,c)
            assert np.array_equal(a.view(np.uint64),b.view(np.uint64)),(scale,seed)
            count+=1;values+=a.size
            if regular:
                b=jit.regular(x[0,:],y[:,0],scale,c)
                assert np.array_equal(a.view(np.uint64),b.view(np.uint64)),(scale,seed,'regular')
                count+=1;values+=a.size
print(f'V63 PASS: {count} exact comparisons, {values} float64 samples')
