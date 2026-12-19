#!/usr/bin/env python3
import argparse,json,math,subprocess
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from numba import njit
from audit import read_glb,sample_transforms,skin

FPS=24
@njit(cache=True)
def raster(img,zbuf,xy,depth,faces,normals):
    h,w,_=img.shape
    light=np.array([.35,.82,.45]);light=light/np.sqrt((light*light).sum())
    base=np.array([194.0,160.0,132.0])
    for ti in range(len(faces)):
        a,b,c=faces[ti,0],faces[ti,1],faces[ti,2]
        x0,y0=xy[a,0],xy[a,1];x1,y1=xy[b,0],xy[b,1];x2,y2=xy[c,0],xy[c,1]
        area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
        if abs(area)<1e-8:continue
        minx=max(0,int(math.floor(min(x0,x1,x2))));maxx=min(w-1,int(math.ceil(max(x0,x1,x2))))
        miny=max(0,int(math.floor(min(y0,y1,y2))));maxy=min(h-1,int(math.ceil(max(y0,y1,y2))))
        n=normals[ti];shade=.26+.74*abs(n[0]*light[0]+n[1]*light[1]+n[2]*light[2])
        col=base*shade
        for py in range(miny,maxy+1):
            for px in range(minx,maxx+1):
                w0=((x1-px)*(y2-py)-(y1-py)*(x2-px))/area
                w1=((x2-px)*(y0-py)-(y2-py)*(x0-px))/area
                w2=1.0-w0-w1
                if w0>=-1e-5 and w1>=-1e-5 and w2>=-1e-5:
                    z=w0*depth[a]+w1*depth[b]+w2*depth[c]
                    if z<zbuf[py,px]:
                        zbuf[py,px]=z
                        img[py,px,0]=col[0];img[py,px,1]=col[1];img[py,px,2]=col[2]

def projected_xy(vertices,angle,center,span,size=320):
    v=np.asarray(vertices,dtype=np.float64);c=np.asarray(center,dtype=np.float64);rel=v-c
    ca,sa=math.cos(angle),math.sin(angle)
    x=ca*rel[:,0]-sa*rel[:,2];z=sa*rel[:,0]+ca*rel[:,2];y=rel[:,1]
    xy=np.empty((len(v),2),dtype=np.float64);xy[:,0]=(x/span+.5)*(size-1);xy[:,1]=(.5-y/span)*(size-1)
    return xy,z

def assert_full_body_visible(vertices,angle,center,span,label,size=320):
    xy,_=projected_xy(vertices,angle,center,span,size)
    bounds=[float(xy[:,0].min()),float(xy[:,1].min()),float(xy[:,0].max()),float(xy[:,1].max())]
    if bounds[0]<0 or bounds[1]<0 or bounds[2]>size-1 or bounds[3]>size-1:
        raise AssertionError(f'Full-body evidence camera clips {label}: bounds={bounds}, size={size}')
    return bounds

def render_mesh(vertices,faces,angle,center,span,size=320):
    v=np.asarray(vertices,dtype=np.float64);c=np.asarray(center,dtype=np.float64)
    xy,z=projected_xy(v,angle,center,span,size)
    depth=-z
    tri=v[faces];n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);ln=np.linalg.norm(n,axis=1);n=n/np.maximum(ln[:,None],1e-12)
    img=np.zeros((size,size,3),dtype=np.uint8);img[:]=[24,29,34]
    zbuf=np.full((size,size),np.inf,dtype=np.float64)
    raster(img,zbuf,xy,depth,faces.astype(np.int64),n.astype(np.float64))
    out=Image.fromarray(img,'RGB');d=ImageDraw.Draw(out)
    ground_y=int((.5-(0-c[1])/span)*(size-1))
    if 0<=ground_y<size:d.line((0,ground_y,size,ground_y),fill=(115,123,126),width=1)
    return out

def pair_frame(a,b,faces,angle,center,span,title,size=320,overlay=None):
    ia=render_mesh(a,faces,angle,center,span,size);ib=render_mesh(b,faces,angle,center,span,size)
    canvas=Image.new('RGB',(size*2+12,size+42),(238,235,228));d=ImageDraw.Draw(canvas)
    d.text((8,5),title+' · MakeHuman',fill=(30,30,30));d.text((size+18,5),title+' · Human Form II',fill=(30,30,30))
    canvas.paste(ia,(0,26));canvas.paste(ib,(size+12,26))
    if overlay:d.text((8,size+27),overlay,fill=(30,30,30))
    return canvas

def phase_label(p,side):
    u=(p+(0 if side=='L' else .5))%1
    if u<.12:return 'heel'
    if u<.46:return 'flat'
    if u<.58:return 'toe'
    return 'swing'

def write_video(path,ga,gf,model,form_model,action,angle,center,span,slow=1.0,world_overlay=False):
    duration=ga['clips'][action]['duration'];frames=max(2,int(round(duration*FPS*slow)))
    size=320;w=size*2+12;h=size+42;path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    cmd=['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p',str(path)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    P=np.asarray([x['position'] for x in model['joints']],dtype=np.float64);PF=np.asarray([x['position'] for x in form_model['joints']],dtype=np.float64)
    root0=sample_transforms(ga,action,0,P)[2]
    for i in range(frames):
        phase=i/(frames-1);t=phase*duration
        mats,trans,root=sample_transforms(ga,action,t,P);matsf,transf,rootf=sample_transforms(gf,action,t,PF)
        va=skin(ga,ga['V'],P,mats,trans);vb=skin(gf,gf['V'],PF,matsf,transf)
        assert_full_body_visible(va,angle,center,span,'MakeHuman '+action+' '+str(i))
        assert_full_body_visible(vb,angle,center,span,'Human Form II '+action+' '+str(i))
        overlay=None
        if world_overlay and action=='walk':
            distance=float(np.linalg.norm((root-root0)[[0,2]]))
            overlay=f'Root travel {distance:.3f} m / 0.720 m   ·   L {phase_label(phase,"L")}   ·   R {phase_label(phase,"R")}   ·   {duration:.2f} s cycle'
        frame=pair_frame(va,vb,ga['F'],angle,center,span,action.upper(),size,overlay)
        proc.stdin.write(np.asarray(frame,dtype=np.uint8).tobytes())
    proc.stdin.close();code=proc.wait()
    if code:raise RuntimeError('ffmpeg failed for '+str(path))
    return {'file':path.name,'frames':frames,'fps':FPS,'durationSeconds':frames/FPS,'slowFactor':slow,'bytes':path.stat().st_size}

def details_image(ga,gf,source_model,form_model,out):
    phase=.25;action='walk';t=phase*ga['clips'][action]['duration']
    P=np.asarray([x['position'] for x in source_model['joints']],dtype=np.float64);PF=np.asarray([x['position'] for x in form_model['joints']],dtype=np.float64)
    mats,trans,_=sample_transforms(ga,action,t,P);matsf,transf,_=sample_transforms(gf,action,t,PF)
    va=skin(ga,ga['V'],P,mats,trans);vb=skin(gf,gf['V'],PF,matsf,transf)
    views=[
      ('Shoulders / arms',0,(0,1.36,.02),.72),
      ('Hands',0,(0,1.02,.20),.42),
      ('Torso',0,(0,1.12,0),.82),
      ('Pelvis / hips',0,(0,.83,0),.60),
      ('Knees',math.pi/2,(0,.43,.36),.56),
      ('Feet / rocker',math.pi/2,(0,.10,.36),.42)]
    size=320;tile=(size*2+12,size+42);sheet=Image.new('RGB',(tile[0]*2,tile[1]*3),(238,235,228));d=ImageDraw.Draw(sheet)
    for i,(label,angle,center,span) in enumerate(views):
        frame=pair_frame(va,vb,ga['F'],angle,center,span,label,size)
        x=(i%2)*tile[0];y=(i//2)*tile[1];sheet.paste(frame,(x,y))
    sheet.save(out)

def main():
    ap=argparse.ArgumentParser()
    for x in ['archive-source','archive-form','artist-source','artist-form','source-model','form-model','out-dir']:ap.add_argument('--'+x,required=True)
    args=ap.parse_args();out=Path(args.out_dir);out.mkdir(parents=True,exist_ok=True)
    archive_s=read_glb(args.archive_source);archive_f=read_glb(args.archive_form)
    artist_s=read_glb(args.artist_source);artist_f=read_glb(args.artist_form)
    source_model=json.loads(Path(args.source_model).read_text());form_model=json.loads(Path(args.form_model).read_text())
    views={'front':(0.0,(0,.90,.06),2.05),'side':(math.pi/2,(0,.90,.06),2.05),'threequarter':(math.pi/4,(0,.90,.06),2.05)}
    receipts=[]
    for label,ga,gf in [('archive',archive_s,archive_f),('artist',artist_s,artist_f)]:
        for action in ['idle','walk']:
            for view,(angle,center,span) in views.items():
                if label=='artist' and action=='walk' and view in ['side','threequarter']:
                    center=(0,.90,.36);span=2.20
                name=label+'-'+action+'-'+view+'.mp4'
                receipts.append(write_video(out/name,ga,gf,source_model,form_model,action,angle,center,span,1.0,label=='artist' and action=='walk'))
    receipts.append(write_video(out/'artist-idle-slow-front.mp4',artist_s,artist_f,source_model,form_model,'idle',0,(0,.90,.06),2.05,2.0,False))
    receipts.append(write_video(out/'artist-walk-slow-side.mp4',artist_s,artist_f,source_model,form_model,'walk',math.pi/2,(0,.90,.36),2.20,2.0,True))
    details_image(artist_s,artist_f,source_model,form_model,out/'artist-motion-details.png')
    (out/'video-receipt.json').write_text(json.dumps({'fps':FPS,'videos':receipts,'details':'artist-motion-details.png','geometry':'actual skinned mesh; no proxy geometry','framing':{'verticalProjection':'centered 0.5','fullBodyBoundsChecked':True,'walkingSideAndThreeQuarterCenteredOnMidCycleRootTravel':True}},indent=2))
    print(json.dumps({'videos':len(receipts),'details':str(out/'artist-motion-details.png')},indent=2))

if __name__=='__main__':main()
