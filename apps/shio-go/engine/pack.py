"""Pack the public g170 b6c96 text network for the fixed inference graph."""
import gzip
import sys
import numpy as np

with gzip.open(sys.argv[1], 'rt') as f:
    stream = iter(f.read().split())
weights = []

def take(n):
    return [next(stream) for _ in range(n)]

def floats(n):
    return np.array(take(n), dtype='<f4')

def conv():
    name = next(stream)
    h, w, i, o, dy, dx = map(int, take(6))
    assert h == w and dx == dy == 1
    a = floats(h*w*i*o).reshape(h,w,i,o)
    # Four consecutive output weights for each tap in each input plane.
    if o > 1:
        a = a.transpose(3,2,0,1).reshape(o//4,4,i,h,w).transpose(0,2,3,4,1)
    weights.append(a.flatten())

def dense():
    name, i, o = take(3)
    weights.append(floats(int(i)*int(o)))

def bias():
    name,n = take(2)
    weights.append(floats(int(n)))

def norm():
    name,n,eps,scale,beta = take(5)
    n = int(n)
    mean, var = floats(n), floats(n)
    gain = (floats(n) if int(scale) else 1) / np.sqrt(var+float(eps))
    offset = (floats(n) if int(beta) else 0) - gain*mean
    weights.extend([gain,offset])
    assert 'actv' in next(stream)

assert take(11) == 'b6c96-s175395328-d26788732 8 22 19 trunk 6 96 96 64 32 32'.split()
conv()
dense()
for b in range(6):
    kind, name = take(2)
    norm()
    conv()
    if kind == 'gpool_block':
        assert b in (2,4)
        conv()
        norm()
        dense()
    norm()
    conv()
norm()
assert next(stream) == 'policyhead'
conv()
conv()
norm()
dense()
norm()
conv()
dense()
assert next(stream) == 'valuehead'
conv()
norm()
dense()
bias()
assert next(stream) == 'v2/actv'
dense()
bias()
# Keep the original packed trunk file identical for offline upgrades.
# Compile the 1x1 ownership readout into both kernels.
tail=list(stream)
pos=tail.index("vownership/w")
assert tail[pos+1:pos+7]==['1','1','32','1','1','1']
ownership=tail[pos+7:]
assert len(ownership)==32
from pathlib import Path
Path(__file__).with_name('ownership.h').write_bytes(
    ('// g170 vownership/w, extracted by pack.py\n'
     'static const float point_weights[32] = {\n  '
     +',\n  '.join(x+'f' for x in ownership)+'\n};\n').encode()
)
out=np.concatenate(weights)
assert np.isfinite(out).all()
print(out.size, out.nbytes)
out.astype('<f4').tofile(sys.argv[2])
