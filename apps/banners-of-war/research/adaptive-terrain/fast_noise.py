"""Exact scalar specialization; leave array-valued noise on original NumPy path."""
import math,numpy as np
def accelerate(scope):
 old=scope['noise']
 def noise(x,y,m,seed):
  if not (np.isscalar(x) and np.isscalar(y)):return old(x,y,m,seed)
  x,y=float(x)/m,float(y)/m
  i,j=math.floor(x),math.floor(y);u,v=x-i,y-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
  def h(a,b):
   k=((a+95)*374761393+(b+181)*668265263+int(seed)*104729)&0xffffffff
   k=((k^(k>>13))*1274126177)&0xffffffff
   return ((k^(k>>16))&0xffff)/65535.
  return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
 scope['noise']=noise
 return old
