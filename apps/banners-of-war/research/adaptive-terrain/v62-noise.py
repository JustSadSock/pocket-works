"""Exact V16 lattice noise, with separable-axis acceleration and uint32 hashes."""
import numpy as np

def noise(x,y,m,seed):
    x,y=np.asarray(x),np.asarray(y)
    if x.ndim==y.ndim==2 and x.shape==y.shape and np.all(x==x[:1,:]) and np.all(y==y[:,:1]):
        x,y=x[:1,:],y[:,:1]
    x,y=x/m,y/m
    i,j=np.floor(x).astype(np.int64),np.floor(y).astype(np.int64)
    u,v=np.clip(x-i,0,1),np.clip(y-j,0,1)
    u,v=u*u*(3-2*u),v*v*(3-2*v)
    a=(i+95).astype(np.uint32)*np.uint32(374761393)
    b=(j+181).astype(np.uint32)*np.uint32(668265263)
    c=np.uint32((int(seed)*104729)&0xffffffff)
    k=a+b+c
    def h(k):
        k=(k^(k>>np.uint32(13)))*np.uint32(1274126177)
        return ((k^(k>>np.uint32(16)))&np.uint32(0xffff))/65535.
    return (h(k)*(1-u)+h(k+np.uint32(374761393))*u)*(1-v)+(h(k+np.uint32(668265263))*(1-u)+h(k+np.uint32((374761393+668265263)&0xffffffff))*u)*v

def install(scope):
    original=scope['noise'];extent=scope['forest_edge_extent'];module=extent.__globals__['R']
    old_forest=module.noise
    def dispatch(x,y,m,seed):
        if np.isscalar(x) and np.isscalar(y):return original(x,y,m,seed)
        return noise(x,y,m,seed)
    def forest_dispatch(x,y,m,seed):
        if np.isscalar(x) and np.isscalar(y):return old_forest(x,y,m,seed)
        return noise(x,y,m,seed)
    scope['noise']=dispatch;module.noise=forest_dispatch
    def restore():scope['noise']=original;module.noise=old_forest
    return restore
