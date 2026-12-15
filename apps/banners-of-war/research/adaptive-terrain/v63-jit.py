"""Strict float64 compiled lattice evaluator, opt-in for offline exports."""
import math
import numpy as np
from numba import njit

@njit(inline='always',fastmath=False)
def h(a,b,c):
    k=((a+95)*374761393+(b+181)*668265263+c)&0xffffffff
    k=((k^(k>>13))*1274126177)&0xffffffff
    return ((k^(k>>16))&65535)/65535.0

@njit(inline='always',fastmath=False)
def point(x,y,m,c):
    x,y=x/m,y/m
    i,j=math.floor(x),math.floor(y)
    u,v=x-i,y-j
    u,v=u*u*(3-2*u),v*v*(3-2*v)
    return (h(i,j,c)*(1-u)+h(i+1,j,c)*u)*(1-v)+(h(i,j+1,c)*(1-u)+h(i+1,j+1,c)*u)*v

@njit(fastmath=False)
def plane(x,y,m,c):
    out=np.empty(x.shape,np.float64)
    for j in range(x.shape[0]):
        for i in range(x.shape[1]):out[j,i]=point(x[j,i],y[j,i],m,c)
    return out

@njit(fastmath=False)
def regular(x,y,m,c):
    out=np.empty((y.size,x.size),np.float64)
    for j in range(y.size):
        for i in range(x.size):out[j,i]=point(x[i],y[j],m,c)
    return out

def install(scope):
    original=scope['noise'];module=scope['forest_edge_extent'].__globals__['R'];forest=module.noise
    def wrapper(f):
        def noise(x,y,m,seed):
            if not isinstance(x,np.ndarray) or not isinstance(y,np.ndarray) or x.ndim!=2 or x.shape!=y.shape or x.dtype!=np.float64 or y.dtype!=np.float64:return f(x,y,m,seed)
            if not math.isfinite(m) or m<=0:return f(x,y,m,seed)
            c=(int(seed)*104729)&0xffffffff
            if np.all(x==x[:1,:]) and np.all(y==y[:,:1]):return regular(x[0,:],y[:,0],float(m),c)
            return plane(x,y,float(m),c)
        return noise
    scope['noise']=wrapper(original);module.noise=wrapper(forest)
    def restore():scope['noise']=original;module.noise=forest
    return restore

def warmup():
    a=np.zeros((2,2),np.float64);plane(a,a,2.,1);regular(a[0,:],a[:,0],2.,1)
