// Frozen fragment shader from e363035; same-frame evidence only.
export const referenceFragment=`#version 300 es
precision highp float;
in vec3 world;
in vec3 N;
in vec4 geography;
in vec2 surface;
uniform sampler2D grassTex;
uniform sampler2D dryTex;
uniform sampler2D earthTex;
uniform sampler2D stoneTex;
uniform vec3 viewDirection;
uniform float ppm;
out vec4 outputColor;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);}
float broad(vec2 p){return noise(p*.017)*.63+noise(p*.043+13.1)*.37;}
// Two incommensurate rotated samples of existing natural textures.
vec3 material(sampler2D tex,vec2 p,float size,float w){
 vec2 a=p/size,b=mat2(.819,-.574,.574,.819)*p/(size*1.731)+vec2(.371,.683);
 return mix(texture(tex,a).rgb,texture(tex,b).rgb,w);
}
void main(){
 vec2 p=world.xy;
 float wet=geography.x,can=geography.y,river=geography.z,crossing=geography.w;
 float regional=broad(p),small=noise(p*.22+7.0),blend=smoothstep(.12,.88,regional);
 vec3 grass=material(grassTex,p,7.5,blend),dry=material(dryTex,p+23.0,11.7,1.0-blend);
 vec3 earth=material(earthTex,p+51.0,8.1,blend),stone=material(stoneTex,p-17.0,6.3,1.0-blend);
 vec3 normal=normalize(N);float slope=length(normal.xy),woods=smoothstep(.38,.84,can);
 float meadow=smoothstep(.23,.8,wet+(.5-regional)*.24);
 vec3 land=mix(dry,grass,meadow*.78+.12);
 land=mix(land,stone,smoothstep(.19,.55,slope)*.42*(1.0-woods));
 land=mix(land,earth*.70,woods*.67);land*=mix(.87,1.13,regional);
 float micro=smoothstep(1.0,3.5,ppm);
 vec2 bump=vec2(noise(p*1.31+vec2(.18,0))-noise(p*1.31-vec2(.18,0)),noise(p*1.31+vec2(0,.18))-noise(p*1.31-vec2(0,.18)));
 normal=normalize(normal+vec3(bump*.12*micro,0));
 float roadWidth=4.8+noise(p*.075)*1.9;
 float road=1.0-smoothstep(roadWidth-2.5,roadWidth+3.8,surface.x);
 float trackDistance=(surface.x-1.65)/.74;
 float track=exp(-trackDistance*trackDistance)*road;
 vec3 lane=mix(earth,stone,.22+small*.18)*vec3(1.11,1.02,.92);
 land=mix(land,lane,road*.87);land*=1.0-track*.10;
 float aa=max(.015,fwidth(river)*.65);
 float water=smoothstep(.48-aa,.48+aa,river);
 float bank=(1.0-smoothstep(.07,.45,abs(river-.48)))*(1.0-water);
 land=mix(land,mix(earth,stone,.35)*.78,bank*.50);
 vec3 sun=normalize(vec3(-.61,.47,.638));
 float direct=max(0.0,dot(normal,sun)),occlusion=surface.y;
 vec3 light=vec3(.48,.53,.58)+vec3(1.04,.94,.79)*direct*(1.0-occlusion);
 vec3 shaded=land*light*(1.0-woods*.08);
 // Crossing affects optical depth only. Never erase the river at the ford.
 float depth=smoothstep(.48,.99,river)*(1.0-crossing*.91);
 float ripple=noise(vec2(p.x*.73,p.y*.24))+noise(vec2(p.x*.22,p.y*.095)+19.3);
 vec2 wave=vec2(noise(p*vec2(.52,.17)+vec2(.18,0))-noise(p*vec2(.52,.17)-vec2(.18,0)),noise(p*vec2(.52,.17)+vec2(0,.18))-noise(p*vec2(.52,.17)-vec2(0,.18)));
 vec3 waterN=normalize(vec3(wave*.11,1.0));
 float fresnel=.045+.42*pow(1.0-max(0.0,dot(waterN,viewDirection)),4.0);
 float highlight=pow(max(0.0,dot(waterN,normalize(sun+viewDirection))),38.0);
 vec3 gravel=mix(stone,earth,.35)*vec3(.76,.90,.88);
 vec3 waterBody=mix(gravel,vec3(.038,.105,.112),depth*.92+.04);
 vec3 reflection=vec3(.22,.33,.36)*(.86+.17*ripple);
 vec3 waterLit=mix(waterBody,reflection,fresnel)+vec3(.28,.29,.26)*highlight;
 waterLit*=1.0-occlusion*.45;
 float edge=(1.0-smoothstep(.48,.64,river))*water;
 waterLit=mix(waterLit,gravel*.93,edge*.42);
 vec3 result=mix(shaded,waterLit,water);
 outputColor=vec4(pow(clamp(result,0.0,1.0),vec3(1.0/2.2)),1.0);
}`;
