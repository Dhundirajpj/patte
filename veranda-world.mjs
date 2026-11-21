// A small static mesh and a view that redraws only when the visitor moves.
const homes = {
  seat: {x: -.75, z: -.93, radius: 1.22},
  lookout: {x: 5.55, z: -4.55, radius: 1.2}
};
const barriers = [
  [-2.1, .6, -3.37, -1.57], // Table
  [-1.16, -.34, -1.26, -.63], // South chair
  [-2.66, -2.12, -2.84, -2.14],
  [.64, 1.24, -2.84, -2.14],
  [-6.85, 2.6, -6.1, -5.55], // Back wall
  [-6.8, -6.47, -5.59, -.8], // Side wall
  [4.86, 6.1, -3.45, -3.0], // Lookout bench
  [-5.5, -4.32, .75, 1.65], [5.07, 6.18, 2.32, 3.4],
  [-6.32, -5.96, -.98, -.59], [2.12, 2.5, -.98, -.59]
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const blocked = (x, z) => barriers.some(([x0,x1,z0,z1]) =>
  x > x0-.22 && x < x1+.22 && z > z0-.22 && z < z1+.22
);
export function walkStep(position, x, z) {
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x),Math.abs(z))/.17));
  for(let i=0;i<steps;i++){
    const nextX=clamp(position.x+x/steps,-6.44,6.62);
    if(!blocked(nextX,position.z))position.x=nextX;
    const nextZ=clamp(position.z+z/steps,-5.34,5.95);
    if(!blocked(position.x,nextZ))position.z=nextZ;
  }
}
export function nearestVerandaStop(position) {
  for(const [label,point] of Object.entries(homes)){
    if(Math.hypot(point.x-position.x,point.z-position.z)<point.radius)return label;
  }
  return '';
}

function mesh(){
  const vertices=[];
  function triangle(a,b,c,tint,glow){
    const u=sub(b,a),v=sub(c,a),n=normalize(cross(u,v));
    for(const point of [a,b,c])vertices.push(...point,...n,...tint,glow);
  }
  function quad(a,b,c,d,tint,glow=0){
    triangle(a,b,c,tint,glow);triangle(a,c,d,tint,glow);
  }
  function box(x,y,z,w,h,d,tint,angle=0,glow=0){
    const u=w/2,v=h/2,s=d/2,cos=Math.cos(angle),sin=Math.sin(angle);
    const points=[[-u,-v,-s],[-u,-v,s],[-u,v,-s],[-u,v,s],
      [u,-v,-s],[u,-v,s],[u,v,-s],[u,v,s]].map(([a,b,c])=>
      [x+a*cos-c*sin,y+b,z+a*sin+c*cos]);
    for(const face of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]){
      quad(...face.map(i=>points[i]),tint,glow);
    }
  }
  function column(x,y,z,rx,rz,height,tint,sides=12,topScale=1,glow=0){
    for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides,b=(i+1)*2*Math.PI/sides;
      const at=(angle,level,r)=>[x+Math.cos(angle)*rx*r,y+level,z+Math.sin(angle)*rz*r];
      const base=at(a,0,1),next=at(b,0,1),top=at(a,height,topScale),topNext=at(b,height,topScale);
      quad(base,top,topNext,next,tint,glow);
      triangle([x,y+height,z],topNext,top,tint,glow);
    }
  }
  return {vertices,triangle,quad,box,column};
}
const sub=(a,b)=>a.map((value,i)=>value-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function normalize(values){
  const size=Math.hypot(...values)||1;
  return values.map(value=>value/size);
}
const wood=[.38,.22,.15], darkWood=[.24,.15,.13], brass=[.77,.53,.28];
const clay=[.64,.36,.24], cream=[.84,.65,.42], green=[.20,.38,.27];

function environment(){
  const m=mesh(),{box,column,triangle,quad}=m;
  const tileColors=[[.57,.34,.26],[.62,.37,.27],[.66,.41,.29],[.54,.32,.26],[.58,.38,.30]];
  box(0,-.39,.2,14.65,.74,13.3,[.39,.27,.26]);
  box(0,-.085,.25,14.3,.15,13,[.30,.25,.22]);
  for(let x=-7;x<=7;x++){
    for(let z=-6;z<=6;z++){
      const cx=x*.96,cz=z*.96;
      quad([cx-.471,.039,cz-.471],[cx-.471,.039,cz+.471],[cx+.471,.039,cz+.471],[cx+.471,.039,cz-.471],
        tileColors[(x*x+z*z+Math.abs(x*z))%tileColors.length]);
    }
  }
  for(let z=0;z<=5;z++){
    column(-.75,.041,z*.93,.27,.28,.014,[.69,.46,.29],6);
    column(-.75,.056,z*.93,.10,.11,.012,[.93,.76,.46],5);
  }
  // West wing, timber beams, and layered clay roof.
  box(-2.2,1.82,-5.82,8.95,3.65,.23,cream);
  box(-6.65,1.55,-3.23,.24,3.1,4.98,[.70,.51,.36]);
  box(-2.18,.28,-5.64,8.94,.38,.16,darkWood);
  for(const x of [-6.13,-3.95,-1.65,.82,2.3]){
    box(x,1.84,-5.60,.15,3.64,.16,wood);
  }
  for(const x of [-4.9,.2]){
    box(x,1.95,-5.64,1.31,1.35,.15,wood);
    box(x,1.95,-5.53,1.06,1.13,.07,[.25,.23,.18]);
    box(x,1.95,-5.49,.94,1.01,.026,[.77,.46,.19],0,.46);
    box(x,1.95,-5.44,.07,1.03,.08,wood);
    box(x,1.95,-5.44,.96,.065,.08,wood);
    box(x,1.33,-5.42,1.32,.11,.30,wood);
  }
  box(-2.78,1.2,-5.59,1.04,2.37,.17,darkWood);
  for(let i=0;i<4;i++)box(-3.18+i*.25,1.21,-5.48,.22,2.18,.05,[.46,.28,.20]);
  column(-2.39,1.22,-5.45,.048,.033,.045,brass,6);
  for(const x of [-6.14,2.32]){
    box(x,1.72,-.78,.25,3.42,.25,wood);
    box(x,.16,-.78,.44,.35,.45,cream);
    box(x,3.15,-.78,.39,.17,.37,wood);
    box(x,3.36,-3.15,.20,.27,5.01,darkWood);
  }
  box(-1.83,3.33,-.72,9.15,.24,.24,darkWood);
  const roofHeight=z=>3.43+(-z-.44)*.18;
  for(let i=0;i<11;i++){
    const z=-.44-i*.51,end=z-.53;
    quad([-6.88,roofHeight(z),z],[2.81,roofHeight(z),z],
      [2.81,roofHeight(end),end],[-6.88,roofHeight(end),end],i%2?clay:[.55,.29,.24]);
    box(-2.035,roofHeight(z)-.012,z,9.69,.075,.11,[.40,.24,.19]);
  }
  for(let i=0;i<22;i++){
    const x=-6.75+i*.44;
    quad([x,3.442,-.43],[x+.08,3.45,-.43],[x+.08,4.425,-5.86],[x,4.425,-5.86],[.72,.42,.29]);
  }
  for(const x of [-.75,-4.12]){
    box(x,3.21,-2.57,.045,.44,.045,darkWood);
    column(x,2.79,-2.57,.31,.31,.27,[.24,.26,.19],10,.30);
    column(x,2.72,-2.57,.219,.219,.1,[1,.68,.26],10,1,.76);
  }
  // An oval felt table, deck, and physical seats.
  column(-.75,.045,-2.47,1.64,1.15,.012,[.36,.24,.20],24);
  for(const x of [-1.5,0])for(const z of [-2.91,-2.04])box(x,.46,z,.12,.85,.12,darkWood);
  column(-.75,.86,-2.47,1.35,.89,.13,wood,24);
  column(-.75,.981,-2.47,1.30,.845,.026,brass,24);
  column(-.75,1.002,-2.47,1.24,.785,.024,[.20,.43,.34],24);
  box(-.73,1.053,-2.41,.33,.05,.43,[.93,.80,.57],-.2);
  box(-.73,1.082,-2.41,.31,.012,.42,[.61,.27,.27],-.2);
  box(-.53,1.046,-2.03,.22,.013,.31,[.92,.77,.56],.40);
  column(-1.56,1.028,-2.48,.083,.083,.16,[.86,.66,.45],9,1.27);
  column(-1.56,1.185,-2.48,.092,.092,.006,[.38,.23,.17],9);
  function chair(x,z,angle){
    box(x,.42,z,.57,.12,.57,wood,angle);
    const offset=(a,b)=>[x+a*Math.cos(angle)-b*Math.sin(angle),z+a*Math.sin(angle)+b*Math.cos(angle)];
    const [bx,bz]=offset(0,.245);
    box(bx,.78,bz,.58,.32,.09,[.58,.36,.23],angle);
    for(const px of [-.21,.21])for(const pz of [-.21,.21]){
      const [legX,legZ]=offset(px,pz);
      box(legX,.21,legZ,.075,.40,.075,darkWood,angle);
    }
  }
  chair(-.75,-.94,0);chair(-2.42,-2.48,Math.PI/2);chair(.94,-2.48,-Math.PI/2);

  // Railings open onto the hillside and the shaded bench.
  for(const z of [-6.07,6.36]){
    box(z<0?4.78:0,.23,z,z<0?4.63:14,.35,.28,cream);
    box(z<0?4.78:0,1.02,z,z<0?4.63:14,.15,.34,[.73,.49,.33]);
    const count=z<0?10:27;
    for(let i=0;i<count;i++)box((z<0?2.66:-6.68)+i*(z<0?.46:.515),.65,z,.14,.66,.16,[.67,.48,.34]);
  }
  box(7.03,.25,.14,.27,.40,12.3,cream);
  box(7.03,.95,.14,.31,.13,12.3,[.73,.49,.33]);
  for(let i=0;i<18;i++)box(7.03,.61,-5.88+i*.69,.15,.63,.15,[.68,.49,.34]);
  box(5.49,.47,-3.21,1.2,.10,.39,wood);
  for(const x of [5.03,5.94])box(x,.25,-3.21,.09,.4,.23,darkWood);
  const plantColors=[[.30,.43,.25],[.34,.50,.29],[.50,.52,.27]];
  for(const [x,z] of [[-4.95,1.16],[5.64,2.86],[6.31,-5.08],[1.75,-5.18],[-5.97,-.34]]){
    column(x,.04,z,.28,.28,.39,[.67,.34,.25],10,1.26);
    column(x,.425,z,.334,.334,.015,[.32,.26,.21],10);
    for(let i=0;i<8;i++){
      const angle=i*Math.PI*.78;
      const dx=Math.cos(angle),dz=Math.sin(angle),height=.75+i%3*.18;
      const edge=[x+dx*.67,height,z+dz*.67];
      triangle([x,.49,z],edge,[x+dx*.26-dz*.15,height+.10,z+dz*.24+dx*.15],plantColors[i%3],0);
      triangle([x,.49,z],[x+dx*.26+dz*.14,height+.11,z+dz*.24-dx*.14],edge,plantColors[i%3],0);
    }
  }
  // Landscape built from shaded triangles, beyond the walkable terrace.
  box(0,-3.3,-17,110,.28,118,[.23,.35,.37]);
  for(let i=0;i<17;i++){
    const x=-42+i*5.9,z=-19-(i%4)*5.3,peak=1.6+Math.sin(i*4.1)*1.6+(i%3)*.7;
    const base=[x-7,-3.1,z+3.5],middle=[x-1,-3.1,z+6.8],tip=[x+Math.cos(i)*2,peak,z],right=[x+7,-3.1,z+2.8];
    triangle(base,tip,middle,[.30,.42,.44],0);triangle(middle,tip,right,[.24,.38,.41],0);
    triangle(right,tip,[x,-3.1,z-6],[.33,.44,.48],0);
  }
  for(const [x,z,height] of [[9.2,-8.8,5.9],[13.1,-8.5,6.9],[10.7,-12.4,5.6],[-8.7,-10.5,6.1],[5.1,-10.4,4.1],[16,-16.7,7.1]]){
    column(x,-3.12,z,.27,.24,height,[.46,.34,.24],7,.52);
    const y=-3.12+height;
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7,dx=Math.cos(a),dz=Math.sin(a);
      const crown=[x+dx*.81,y+.38,z+dz*.81],tip=[x+dx*1.92,y-.51,z+dz*1.92];
      triangle([x,y,z],crown,[x+dx*.96-dz*.42,y-.10,z+dz*.96+dx*.42],green,0);
      triangle(crown,tip,[x+dx*.96+dz*.38,y-.15,z+dz*.96-dx*.38],[.26,.41,.30],0);
      triangle(crown,[x+dx*.96-dz*.42,y-.10,z+dz*.96+dx*.42],tip,[.29,.47,.33],0);
    }
  }
  return m.vertices;
}

function playerMesh(){
  const {box,column,vertices}=mesh();
  const shirt=[.73,.43,.25],skin=[.78,.54,.36],pants=[.23,.25,.26],hair=[.25,.18,.16];
  for(const x of [-.094,.094]){
    box(x,.19,0,.14,.27,.135,pants);
    box(x,.075,-.034,.148,.10,.20,hair);
  }
  box(0,.442,0,.35,.31,.22,shirt);
  for(const x of [-.21,.21]){
    box(x,.43,0,.09,.19,.13,shirt);
    box(x,.29,0,.075,.11,.10,skin);
  }
  column(0,.59,0,.147,.132,.255,skin,8,.86);
  column(0,.78,.024,.151,.137,.112,hair,8,.76);
  box(-.047,.723,-.123,.025,.029,.009,hair);
  box(.047,.723,-.123,.025,.029,.009,hair);
  return vertices;
}

function shaders(gl){
  const program=gl.createProgram();
  const vertex=`
    attribute vec3 position, normal, tint;
    attribute float glow;
    uniform mat4 projection, view;
    uniform vec3 offset;
    uniform float bearing;
    varying mediump vec3 shade;
    varying mediump float depth;
    void main() {
      float c = cos(bearing), s = sin(bearing);
      vec3 point = vec3(position.x*c-position.z*s,position.y,position.x*s+position.z*c)+offset;
      vec3 n = vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c);
      float evening = .71 + .27 * max(0., dot(n,normalize(vec3(-.48,.92,.62))));
      float lamp = max(0.,1.-length((point-vec3(-.75,2.12,-2.19))*vec3(.29,.24,.32)));
      float windowLight = max(0.,1.-length((point-vec3(-4.4,1.55,-4.1))*vec3(.38,.26,.4)));
      shade = tint * (evening + glow*.44) + vec3(.15,.055,.012)*lamp*lamp + vec3(.12,.044,.008)*windowLight*windowLight;
      vec4 camera = view * vec4(point,1.);
      depth = -camera.z;
      gl_Position = projection * camera;
    }`;
  const fragment=`
    precision mediump float;
    varying mediump vec3 shade;
    varying mediump float depth;
    void main() {
      float fog = smoothstep(10.,53.,depth) * .82;
      gl_FragColor = vec4(mix(shade,vec3(.40,.51,.57),fog),1.);
    }`;
  const compiled=[];
  try{
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      compiled.push(shader);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)||'3D shader unavailable');
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'3D program unavailable');
    return program;
  }catch(error){gl.deleteProgram(program);throw error;}
  finally{for(const shader of compiled)gl.deleteShader(shader);}
}

const dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0);
function lookAt(eye,target){
  const rear=normalize(sub(eye,target)),right=normalize(cross([0,1,0],rear)),up=cross(rear,right);
  return new Float32Array([
    right[0],up[0],rear[0],0,right[1],up[1],rear[1],0,right[2],up[2],rear[2],0,
    -dot(right,eye),-dot(up,eye),-dot(rear,eye),1
  ]);
}
function projection(aspect){
  const zoom=1/Math.tan(Math.PI/6.4),near=.12,far=94,range=near-far;
  return new Float32Array([zoom/aspect,0,0,0,0,zoom,0,0,0,0,(far+near)/range,-1,0,0,2*far*near/range,0]);
}

function gpuRenderer(gl, terrain, walker){
  const program=shaders(gl);
  const ask=name=>gl.getUniformLocation(program,name);
  const uniforms={view:ask('view'),projection:ask('projection'),offset:ask('offset'),bearing:ask('bearing')};
  const attributes=Object.fromEntries(['position','normal','tint','glow'].map(name=>[name,gl.getAttribLocation(program,name)]));
  function upload(vertices){
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    return {buffer,count:vertices.length/10};
  }
  const world=upload(terrain),player=upload(walker);
  gl.enable(gl.DEPTH_TEST);gl.useProgram(program);
  gl.clearColor(.36,.47,.55,1);
  for(const attr of Object.values(attributes))gl.enableVertexAttribArray(attr);
  function draw(model,x,y,z,bearing){
    gl.bindBuffer(gl.ARRAY_BUFFER,model.buffer);
    gl.vertexAttribPointer(attributes.position,3,gl.FLOAT,false,40,0);
    gl.vertexAttribPointer(attributes.normal,3,gl.FLOAT,false,40,12);
    gl.vertexAttribPointer(attributes.tint,3,gl.FLOAT,false,40,24);
    gl.vertexAttribPointer(attributes.glow,1,gl.FLOAT,false,40,36);
    gl.uniform3f(uniforms.offset,x,y,z);gl.uniform1f(uniforms.bearing,bearing);
    gl.drawArrays(gl.TRIANGLES,0,model.count);
  }
  return {
    limited:false,maxWidth:1600,maxHeight:960,
    resize(width,height){
      gl.viewport(0,0,width,height);
      gl.uniformMatrix4fv(uniforms.projection,false,projection(width/height));
    },
    paint(view,position,bob,facing){
      gl.uniformMatrix4fv(uniforms.view,false,view);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      draw(world,0,0,0,0);draw(player,position.x,bob,position.z,facing);
    },
    dispose(){gl.deleteBuffer(world.buffer);gl.deleteBuffer(player.buffer);gl.deleteProgram(program);}
  };
}

function softwareRenderer(canvas,terrain,walker){
  const context=canvas.getContext('2d',{alpha:false});
  if(!context)throw Error('3D is unavailable');
  const light=normalize([-.48,.92,.62]);
  const littleEndian=new Uint8Array(Uint32Array.of(1).buffer)[0]===1;
  const byte=n=>clamp(Math.round(n*255),0,255);
  const color=(r,g,b)=>littleEndian?
    (255<<24)|(byte(b)<<16)|(byte(g)<<8)|byte(r):
    (byte(r)<<24)|(byte(g)<<16)|(byte(b)<<8)|255;
  let width,height,frame,pixels,depth,scale,view;
  const camera=(x,y,z)=>[
    view[0]*x+view[4]*y+view[8]*z+view[12],
    view[1]*x+view[5]*y+view[9]*z+view[13],
    -(view[2]*x+view[6]*y+view[10]*z+view[14])
  ];
  const front=.12;
  function project([x,y,z]){
    const inverse=1/z;
    return [width/2+x*scale*inverse,height/2-y*scale*inverse,inverse];
  }
  function rasterize(a,b,c,paint){
    const [ax,ay,az]=project(a),[bx,by,bz]=project(b),[cx,cy,cz]=project(c);
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(Math.abs(area)<.01)return;
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5));
    const right=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)-.5));
    const top=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5));
    const bottom=Math.min(height-1,Math.floor(Math.max(ay,by,cy)-.5));
    if(left>right||top>bottom)return;
    const dxA=(by-cy)/area,dxB=(cy-ay)/area;
    const dyA=(cx-bx)/area,dyB=(ax-cx)/area;
    let rowA=((cx-bx)*(top+.5-by)-(cy-by)*(left+.5-bx))/area;
    let rowB=((ax-cx)*(top+.5-cy)-(ay-cy)*(left+.5-cx))/area;
    for(let y=top;y<=bottom;y++){
      let wa=rowA,wb=rowB,index=y*width+left;
      for(let x=left;x<=right;x++,index++){
        const wc=1-wa-wb;
        if(wa>=0&&wb>=0&&wc>=0){
          const inverse=az*wa+bz*wb+cz*wc;
          if(inverse>depth[index]){depth[index]=inverse;pixels[index]=paint;}
        }
        wa+=dxA;wb+=dxB;
      }
      rowA+=dyA;rowB+=dyB;
    }
  }
  function clip(points){
    const result=[];
    for(let i=0;i<3;i++){
      const a=points[i],b=points[(i+1)%3];
      if(a[2]>=front)result.push(a);
      if((a[2]>=front)!==(b[2]>=front)){
        const blend=(front-a[2])/(b[2]-a[2]);
        result.push([a[0]+(b[0]-a[0])*blend,a[1]+(b[1]-a[1])*blend,front]);
      }
    }
    return result;
  }
  function draw(vertices,x=0,y=0,z=0,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<vertices.length;i+=30){
      const a=camera(vertices[i]*c-vertices[i+2]*s+x,vertices[i+1]+y,vertices[i]*s+vertices[i+2]*c+z);
      const b=camera(vertices[i+10]*c-vertices[i+12]*s+x,vertices[i+11]+y,vertices[i+10]*s+vertices[i+12]*c+z);
      const d=camera(vertices[i+20]*c-vertices[i+22]*s+x,vertices[i+21]+y,vertices[i+20]*s+vertices[i+22]*c+z);
      if(a[2]<front&&b[2]<front&&d[2]<front)continue;
      const [nx,ny,nz]=[vertices[i+3],vertices[i+4],vertices[i+5]];
      const sun=Math.max(0,(nx*c-nz*s)*light[0]+ny*light[1]+(nx*s+nz*c)*light[2]);
      const brightness=.71+.27*sun+vertices[i+9]*.44;
      const px=vertices[i]*c-vertices[i+2]*s+x,py=vertices[i+1]+y,pz=vertices[i]*s+vertices[i+2]*c+z;
      const lamp=Math.max(0,1-Math.hypot((px+.75)*.29,(py-2.12)*.24,(pz+2.19)*.32))**2;
      const window=Math.max(0,1-Math.hypot((px+4.4)*.38,(py-1.55)*.26,(pz+4.1)*.4))**2;
      const far=clamp(((a[2]+b[2]+d[2])/3-10)/43,0,1),fog=.82*far*far*(3-2*far);
      const paint=color(
        (vertices[i+6]*brightness+.15*lamp+.12*window)*(1-fog)+.40*fog,
        (vertices[i+7]*brightness+.055*lamp+.044*window)*(1-fog)+.51*fog,
        (vertices[i+8]*brightness+.012*lamp+.008*window)*(1-fog)+.57*fog
      );
      if(a[2]>=front&&b[2]>=front&&d[2]>=front){rasterize(a,b,d,paint);continue;}
      const polygon=clip([a,b,d]);
      for(let corner=2;corner<polygon.length;corner++)rasterize(polygon[0],polygon[corner-1],polygon[corner],paint);
    }
  }
  return {
    limited:true,maxWidth:768,maxHeight:445,
    resize(w,h){
      width=w;height=h;scale=(height/2)*projection(width/height)[5];
      frame=context.createImageData(w,h);
      pixels=new Uint32Array(frame.data.buffer);
      depth=new Float32Array(w*h);
    },
    paint(cameraMatrix,position,bob,facing){
      view=cameraMatrix;
      depth.fill(0);pixels.fill(color(.36,.47,.55));
      draw(terrain);draw(walker,position.x,bob,position.z,facing);
      context.putImageData(frame,0,0);
    },
    dispose(){}
  };
}

export function mountVerandaWorld(stage,{onNearby,onInteract,onUnavailable,coarse}){
  const canvas=stage.querySelector('canvas'),joystick=stage.querySelector('.walk-joystick');
  const gl=canvas.getContext('webgl',{antialias:false,alpha:false,powerPreference:'low-power'});
  if(!gl&&coarse)throw Error('3D is unavailable');
  const terrain=environment(),walker=playerMesh();
  const renderer=gl?gpuRenderer(gl,terrain,walker):softwareRenderer(canvas,terrain,walker);
  const abort=new AbortController(),signal=abort.signal;
  let frame=0, last=0, facing=0, yaw=.025, pitch=.025, stride=0, disposed=false;
  let looking=null, steering=null, stickX=0,stickY=0,nearby=null,w=0,h=0;
  const position={x:-.75,z:4.78},keys=new Set();
  const movement=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e']);
  const control=()=>keys.size>0||Math.abs(stickX)+Math.abs(stickY)>.075;
  function wake(){
    if(!frame&&!document.hidden&&!disposed)frame=requestAnimationFrame(render);
  }
  function render(now){
    frame=0;
    if(document.hidden||disposed)return;
    if((coarse||renderer.limited)&&control()&&last&&now-last<31){wake();return;}
    const dt=last?Math.min(.35,(now-last)/1000):1/40;
    last=now;
    const any=(...set)=>set.some(key=>keys.has(key))?1:0;
    yaw+=(any('e')-any('q'))*dt*1.6;
    let forward=any('w','arrowup')-any('s','arrowdown')-stickY;
    let side=any('d','arrowright')-any('a','arrowleft')+stickX;
    const magnitude=Math.hypot(forward,side);
    if(magnitude>.075){
      const speed=dt*3.05/Math.max(1,magnitude),sx=Math.sin(yaw),cz=Math.cos(yaw);
      const x=(forward*sx+side*cz)*speed,z=(-forward*cz+side*sx)*speed;
      const beforeX=position.x,beforeZ=position.z;
      walkStep(position,x,z);
      if(position.x!==beforeX||position.z!==beforeZ){
        facing=Math.atan2(x,-z);
        stride+=dt*13;
      }
    }
    const stop=nearestVerandaStop(position);
    if(stop!==nearby){nearby=stop;onNearby(stop);}
    const bound=canvas.getBoundingClientRect();
    const ratio=Math.min(window.devicePixelRatio||1,coarse?1:1.35,renderer.maxWidth/Math.max(1,bound.width),renderer.maxHeight/Math.max(1,bound.height));
    const width=Math.max(1,Math.round(bound.width*ratio)),height=Math.max(1,Math.round(bound.height*ratio));
    if(width!==w||height!==h){
      canvas.width=w=width;canvas.height=h=height;
      renderer.resize(w,h);
    }
    const sx=Math.sin(yaw),cz=Math.cos(yaw),cameraDistance=2.72;
    const eye=[position.x-sx*cameraDistance,1.93+pitch*.9,position.z+cz*cameraDistance];
    const target=[position.x+sx*3.28,.97+pitch*3.7,position.z-cz*3.28];
    renderer.paint(lookAt(eye,target),position,.04+(magnitude>.075?Math.abs(Math.sin(stride))*.045:0),facing);
    if(control())wake();
    else last=0;
  }
  canvas.addEventListener('keydown',event=>{
    const key=event.key.toLowerCase();
    if(key==='enter'&&nearby){event.preventDefault();onInteract(nearby);return;}
    if(!movement.has(key)||event.metaKey||event.ctrlKey||event.altKey)return;
    event.preventDefault();keys.add(key);wake();
  },{signal});
  window.addEventListener('keyup',event=>{if(keys.delete(event.key.toLowerCase()))wake();},{signal});
  canvas.addEventListener('blur',()=>keys.clear(),{signal});
  window.addEventListener('blur',()=>{keys.clear();stickX=stickY=0;},{signal});
  canvas.addEventListener('pointerdown',event=>{
    if(looking)return;
    canvas.focus({preventScroll:true});
    looking={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  },{signal});
  canvas.addEventListener('pointermove',event=>{
    if(looking?.id!==event.pointerId)return;
    yaw+=(event.clientX-looking.x)*.006;
    pitch=clamp(pitch-(event.clientY-looking.y)*.004,-.58,.72);
    looking.x=event.clientX;looking.y=event.clientY;
    wake();
  },{signal});
  function steer(event){
    const bounds=joystick.getBoundingClientRect(),span=Math.min(bounds.width,bounds.height)*.37;
    const x=(event.clientX-bounds.left-bounds.width/2)/span,y=(event.clientY-bounds.top-bounds.height/2)/span;
    const length=Math.max(1,Math.hypot(x,y));stickX=x/length;stickY=y/length;
    joystick.style.setProperty('--thumb-x',stickX*span+'px');
    joystick.style.setProperty('--thumb-y',stickY*span+'px');
    wake();
  }
  joystick.addEventListener('pointerdown',event=>{
    if(steering!==null)return;
    steering=event.pointerId;joystick.setPointerCapture(steering);steer(event);
  },{signal});
  joystick.addEventListener('pointermove',event=>{if(event.pointerId===steering)steer(event);},{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(type,event=>{if(event.pointerId===looking?.id)looking=null;},{signal});
    joystick.addEventListener(type,event=>{
      if(event.pointerId!==steering)return;
      steering=null;stickX=stickY=0;
      joystick.style.removeProperty('--thumb-x');joystick.style.removeProperty('--thumb-y');wake();
    },{signal});
  }
  const resize=new ResizeObserver(wake);resize.observe(canvas);
  const dispose=()=>{
    if(disposed)return;
    disposed=true;abort.abort();resize.disconnect();cancelAnimationFrame(frame);
    renderer.dispose();
  };
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();dispose();onUnavailable();},{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(frame);frame=0;keys.clear();stickX=stickY=0;}
    else wake();
  },{signal});
  wake();
  return {
    dispose,
    lookOut(){yaw=.40;pitch=.1;wake();}
  };
}
