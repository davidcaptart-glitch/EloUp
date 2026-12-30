import numpy as np
from PIL import Image
rng=np.random.default_rng(3)
def noise(h,w,fy,fx):
    g=rng.random((fy+3,fx+3)); y,x=np.linspace(0,fy,h),np.linspace(0,fx,w); yi,xi=y.astype(int),x.astype(int); ty,tx=(y-yi)[:,None],(x-xi)[None]; ty,tx=ty*ty*(3-2*ty),tx*tx*(3-2*tx)
    a,b,c,d=g[np.ix_(yi,xi)],g[np.ix_(yi,xi+1)],g[np.ix_(yi+1,xi)],g[np.ix_(yi+1,xi+1)]
    return (a*(1-tx)+b*tx)*(1-ty)+(c*(1-tx)+d*tx)*ty
def plank(h,w,col,s,name):
    y=np.linspace(0,1,h)[:,None]+.16*noise(h,w,2,2)+.03*noise(h,w,6,4)
    rings=.5+.5*np.sin(y*7*2*np.pi+4*noise(h,w,2,2)); fib=noise(h,w,h//3,7); pores=noise(h,w,h//2,40)>.9
    sh=1+s*(.8*(rings-.5)+.6*(fib-.5))-.22*s*pores
    Image.fromarray((np.array(col)[None,None]*sh[...,None]).clip(0,255).astype('uint8')).save(name,quality=86)
plank(1000,900,(72,44,27),.34,'walnut.jpg')
C=128
def tile(col,s):
    x=np.linspace(0,1,C)[None]+.1*noise(C,C,2,2); r=.5+.5*np.sin((x*rng.uniform(4,7)+rng.random())*2*np.pi+3*noise(C,C,1,3)); f=noise(C,C,2,26)
    return np.array(col)[None,None]*((1+s*(.5*(r-.5)+.7*(f-.5)))*rng.uniform(.98,1.02))[...,None]
def board(l,d,sl,sd,name):
    b=np.zeros((1024,1024,3))
    for i in range(8):
        for j in range(8): b[i*C:(i+1)*C,j*C:(j+1)*C]=tile(l,sl) if (i+j)%2==0 else tile(d,sd)
    Image.fromarray(b.clip(0,255).astype('uint8')).save(name,quality=86)
board((222,199,165),(121,79,51),.07,.16,'b1.jpg'); board((226,206,176),(104,66,42),.06,.18,'b3.jpg')
