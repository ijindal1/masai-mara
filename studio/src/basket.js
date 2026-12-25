import * as T from 'three';
import {scans} from './surfaces.js';

const tau = Math.PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);

// Periodic hide grain and wear, with the fibres running down the length
// of the cane. The same relief also catches the low light on the handrail.
function patina(random, hide) {
  const n = 256;
  const grain = new Float32Array(n * n);
  for (const [sx, sy, strength] of (hide
    ? [[4, 5, 32], [13, 16, 24], [62, 90, 24], [201, 217, 70]]
    : [[5, 25, 38], [6, 99, 46], [27, 167, 40], [187, 255, 27]])) {
    const samples = Float32Array.from({length:sx * sy}, () => strength * (random() - .5));
    for (let j = 0; j < n; j++) {
      const y = j * sy / n, k = Math.floor(y), t = y - k;
      const a = k * sx, b = (k + 1) % sy * sx;
      for (let i = 0; i < n; i++) {
        const x = i * sx / n, l = Math.floor(x), h = (l + 1) % sx, s = x - l;
        grain[i + j * n] += (1 - t) * ((1 - s) * samples[a + l] + s * samples[a + h])
          + t * ((1 - s) * samples[b + l] + s * samples[b + h]);
      }
    }
  }
  if (hide) {
    for (let i = 0; i < 65; i++) {
      const start = Math.floor(random() * grain.length);
      const len = 6 + random() * 36, angle = random() * tau;
      for (let k = 0; k < len; k++) {
        const a = start + Math.round(k * Math.cos(angle)) + n * Math.round(k * Math.sin(angle));
        grain[(a + grain.length) % grain.length] += 42 * Math.sin(Math.PI * k / len);
      }
    }
  }
  const pixels = new Uint8Array(n * n * 4);
  grain.forEach((v, i) => {
    const light = Math.max(48, Math.min(255, 200 + v + (random() - .5) * 21));
    pixels.set([light,light,light,255], i * 4);
  });
  const map = new T.DataTexture(pixels, n, n, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export function makeBasket(scene,cast) {
  const basket = new T.Group();
  basket.name = 'Balloon gondola';
  scene.add(basket);
  let seed = 1974;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const leather = patina(rand, true), reed = patina(rand, false);
  const materials = {
    hide: {map:leather, bumpMap:scans.vinyl, bumpScale:.00065, roughness:.437},
    cane: {map:reed, bumpMap:reed, bumpScale:.0018, roughness:.91},
    brass: {map:leather, roughness:.36, metalness:.49},
    cable: {roughness:.52, metalness:.35},
    cloth: {map:reed, bumpMap:reed, bumpScale:.001, roughness:.96}
  };

  // A single indexed mesh per surface. Points are local to the moving basket.
  const sections = {}, colors = new Map();
  function grid(name, n, m, sample, tint, width = 1, height = 1) {
    const geo = sections[name] ??= {p:[], c:[], uv:[], i:[]};
    const mStride = n + 2;
    const variable = typeof tint === 'function';
    const du = rand(), dv = rand();
    for (let j = 0; j <= m; j++) {
      for (let i = 0; i <= n; i++) {
        const u = i / n, v = j / m, p = sample(u,v);
        const [color, value = 1] = variable ? tint(u,v) : [tint];
        if (!colors.has(color)) colors.set(color, new T.Color(color));
        const c = colors.get(color), a = geo.p.length / 3;
        geo.p.push(p.x, p.y, p.z);
        geo.c.push(value * c.r, value * c.g, value * c.b);
        geo.uv.push(du + u * width, dv + v * height);
        if (i && j) geo.i.push(a - mStride, a - mStride + 1, a, a - mStride, a, a - 1);
      }
    }
  }

  function pipe(name, col, a, b, radius, slices = 9, end = radius) {
    const axis = b.clone().sub(a), length = axis.length();
    const normal = axis.normalize().cross(Math.abs(axis.y) < .9 ? V(0,1,0) : V(1,0,0)).normalize();
    const tangent = normal.clone().cross(b.clone().sub(a)).normalize();
    grid(name, 1, slices, (u,v) => {
      const r = radius + u * (end - radius);
      return a.clone().lerp(b,u).addScaledVector(normal, Math.cos(v*tau)*r).addScaledVector(tangent, Math.sin(v*tau)*r);
    }, col, length * 3.5, radius * 16);
  }
  function buckle(center, radius, depth, color) {
    grid('brass', 12, 5, (u,v) => center.clone().add(V(
      radius * Math.cos(tau*u) * Math.sin(Math.PI*v),
      radius * Math.sin(tau*u) * Math.sin(Math.PI*v),
      depth * Math.cos(Math.PI*v)
    )), color);
  }

  // Continuous rounded corner radius and a small bow in the middle of each rail.
  const path = new T.CatmullRomCurve3([
    V(0,0,-.886),V(.61,0,-.868),V(.986,0,-.842),V(1.14,0,-.802),
    V(1.21,0,-.66),V(1.234,0,0),V(1.21,0,.67),V(1.14,0,.81),
    V(.98,0,.86),V(0,0,.879),V(-.98,0,.86),V(-1.14,0,.81),
    V(-1.21,0,.67),V(-1.234,0,0),V(-1.21,0,-.66),V(-1.14,0,-.802),
    V(-.986,0,-.842),V(-.61,0,-.868)
  ], true);
  path.arcLengthDivisions = 900;
  const length = path.getLength();
  const sectionsAt = new Map();
  function frame(t) {
    const k = (t + 1) % 1;
    if (!sectionsAt.has(k)) {
      const p = path.getPointAt(k);
      const d = path.getPointAt((k+.0005)%1).sub(path.getPointAt((k+.9995)%1)).normalize();
      sectionsAt.set(k, {p, normal:V(d.z,0,-d.x)});
    }
    return sectionsAt.get(k);
  }
  function ring(t, h, radial) {
    const {p,normal} = frame(t);
    return p.clone().addScaledVector(normal, radial).setY(h);
  }
  const curve = t => .013 * (1 - Math.cos(2*tau*t)) + .0023 * Math.sin(tau*8*t);
  const rim = (t,theta,extra=0) => {
    const pinch = .0009*Math.cos(56*tau*t) + .00055*Math.sin(18*tau*t);
    return ring(t,.954 + curve(t) + (.066+extra+pinch)*Math.sin(theta), (.078+extra+pinch)*Math.cos(theta));
  };

  const grip=-.378/length;
  const hand=cast.passenger(),normal=frame(grip).normal;
  hand.position.copy(ring(grip,.954+curve(grip),0));
  hand.rotation.y=Math.atan2(-normal.x,-normal.z);
  basket.add(hand);

  // Hand-burnished top, shaded undercut and two rows of recessed saddle stitch.
  grid('hide', 458, 42, (u,v) => rim(u,v*tau), (u,v) => {
    const a = v*tau, sun = Math.max(0,Math.sin(a));
    const shade = .55 + .66 * sun + .12 * Math.sin(19*tau*u) * Math.sin(7*tau*u);
    const gap=Math.abs(u-1-grip)*length;
    const occlusion=1.-.64*Math.exp(-((gap/.066)**2))*Math.max(0.,Math.sin(a));
    return [0xa65f38,shade*(.8+.2*occlusion)];
  }, length/.38, 1.28);
  for (const theta of [2.12,2.46]) {
    grid('hide', 192, 1, (u,v) => rim(u,theta + (v-.5)*.081,.0015),0x734128,16,.03);
    const count = Math.floor(length/.016);
    for (let i=0; i<count; i++) {
      grid('cloth', 1, 2, (u,v) => rim((i+.19+.69*u)/count, theta+.028*(v-.5)+.017*(u-.5),.0028+.00045*Math.sin(Math.PI*v)),0xf3cf95,.03,.01);
    }
  }

  // A join just to the right of the hand. The thick covering is
  // compressed along each stitched edge, leaving a raised worn lip.
  const join=grip+.149/length;
  grid('hide',22,60,(u,v)=>rim(join+.028*(u-.5)/length,tau*v,.0035*Math.sin(u*Math.PI)**.61+.00127),
    (u,v)=>[0x94502b,.52+.46*Math.sin(Math.PI*u)+.21*Math.sin(2*tau*u)],.066,1.17);
  for(const side of [-1,1]){
    const t=join+side*.0112/length;
    grid('hide',8,61,(u,v)=>rim(t+(u-.5)*.0049/length,tau*v,.00305+.0014*Math.sin(Math.PI*u)),
      (u,v)=>[0xcb8764,.4+.67*Math.pow(Math.sin(Math.PI*u),1.8)],.016,.96);
    const n=54;
    for(let i=0;i<n;i++){
      grid('cloth',2,4,(u,v)=>rim(t-(.006+.00143*(u-.5))*side/length,tau*(i+.16+.61*v)/n,
        .00475+.00083*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),0xcf9c64,.028,.035);
    }
  }

  // Each wand winds alternately behind and in front of the uprights.
  const posts = 94;
  for (let k=0; k<posts; k++) {
    const t = k/posts;
    pipe('cane',0xba7c46,ring(t,.025,-.052),ring(t,.944+curve(t),0),.012,6);
  }
  for (let row=0; row<39; row++) {
    const top = row>25, color = [0xcd9150,0xe2ae66,0xd29f5e,0xb67a3f,0xca8946][Math.floor(rand()*5)];
    grid('cane', posts*(top?4:2), top?5:3, (u,v) => {
      const y=.013+.02355*row+.0129*Math.sin((v-.5)*Math.PI);
      const wave = Math.cos(u*posts*Math.PI + row*Math.PI);
      const offset = .0135 * wave - .0085*Math.sin(Math.PI*v);
      return ring(u,y+.0019*Math.sin(tau*u*13)+curve(u)*y,offset-.056*(.926-y));
    }, (u,v) => [color,(.44+.62*Math.sin(Math.PI*v))*(.93-.1*Math.cos(u*posts*Math.PI + row*Math.PI))],length*2.1,.09);
  }
  grid('cane',94,1,(u,v)=>ring(u,v*.95,.031-.052*(1-v)),0x644023,length*2,2);
  grid('cane',94,1,(u,v)=>ring(u,0,-.056).multiplyScalar(v),0x916238,length*2,2);

  // Reinforced leather over the rail where the bridle pulls on the basket.
  const bronze = 0xc89753, dark = 0x59301f;
  const strap = (t, width, col) => {
    grid('hide', 8, 32, (u,v) => rim(t+(u-.5)*width/length, v*tau,
      .0059+.0019*Math.sin(Math.PI*u)), col, width*3,1.3);
    for (const s of [-1,1]) {
      const edge = t+s*(width-.016)/(2*length);
      for (let i=0; i<28; i++) {
        grid('cloth',1,2,(u,v)=>rim(edge+.00022*(v-.5),tau*(i+.7*u)/28,.0089),0xdbb780);
      }
      const p = rim(edge-s*.0022,2.95,.009);
      buckle(p,.0085,.0049,bronze);
    }
  };
  const braided = (a,b) => {
    const rise = b.y-a.y;
    for (let k = 0; k < 3; k++) {
      const tint = [0xc5a475,0xe3c291,0xb48d5b][k];
      grid('cloth', 172, 5, (u,v) => {
        const theta = tau * (rise*12*u+k/3);
        const r = .0076 + .0074*Math.cos(v*tau);
        return a.clone().lerp(b,u).add(V(r*Math.cos(theta),.0074*Math.sin(v*tau),r*Math.sin(theta)));
      },tint,rise*7,.17);
    }
  };

  for (const s of [-1,1]) {
    // A dark padded upright at each actual corner, leaving the centre open.
    for (const z of [-1,1]) {
      const pole = y => V(s*(1.174-.036*(y-1)),y,z*(.753-.017*(y-1)));
      pipe('hide',0x683e29,pole(.05),pole(3.04),.061,20,.05);
      for (const y of [1.049,1.194,2.78]) {
        pipe('brass',bronze,pole(y),pole(y+.036),.064,20);
        pipe('cable',0x49352c,pole(y+.036),pole(y+.042),.064,20);
      }
      for (let k=0; k<6; k++) {
        const y = 1.095+k*.015;
        pipe('cloth',0xb08d62,pole(y),pole(y+.014),.065,16);
      }
      pipe('cable',0x605a4e,pole(3.04),V(s*1.63,5.6,z*.98),.013);
    }

    const t = s*.853/length;
    strap(t,.134,0x824326);
    strap(s*.247,.102,0x925035);
    strap(s*.393,.142,dark);

    // Forged eye, brass pin and a wrapped load rope. Second safety cable
    // separates slightly overhead, a useful cue to the size of the envelope.
    const eye = ring(t,1.055+curve(t),-.003);
    const p = (x,y,z=0) => eye.clone().add(V(s*x,y,z));
    grid('brass',30,9,(u,v) => {
      const r = .036+.009*Math.cos(tau*v);
      return p(r*Math.cos(tau*u), r*Math.sin(tau*u), .009*Math.sin(tau*v));
    },bronze);
    pipe('hide',dark,p(-.046,-.041),p(.046,-.041),.027,12);
    for (const side of [-1,1]) {
      pipe('brass',bronze,p(side*.036,-.041),p(side*.048,-.041),.028,12);
      buckle(p(side*.044,-.041,.021),.009,.006,bronze);
    }
    const a = p(-.008,.034), b = V(s*.374,2.88,-.799);
    braided(a,b);
    const at = u => a.clone().lerp(b,u);
    for (let i=0; i<8; i++) {
      const u=.006+i*.006;
      pipe('cloth',i===0||i===7 ? 0x664a30 : 0xb28353,at(u),at(u+.00599),.0205,12);
    }
    pipe('cable',0x716552,p(.026,.023),V(s*.93,3.26,-.806),.0045,7);
    pipe('cable',0x524d43,p(-.03,.017),V(s*.448,2.91,-.83),.0035,7);
    pipe('brass',bronze,at(.966),b,.023,12);
    pipe('cable',0x524536,b,V(s*1.89,6,-1.45),.016);
  }

  // A narrow handwoven band looped over the left corner. The stripes run
  // across the cloth and the loose end falls inside the gondola.
  const band = -.704/length;
  const fabric = (u,v) => {
    const theta = -.4 + Math.min(1,v/.71)*3.43;
    const drop = Math.max(0,(v-.71)/.29);
    const fold = Math.sin(14*u+v)*.0017 + Math.sin(29*u-2*v)*.0012;
    const t = band+(.113*(u-.5)+.014*Math.sin(v*3)+.022*drop)/length;
    const p = rim(t,theta,.0054 + fold + .003*Math.sin(8*v+2*u));
    p.y -= .128*drop+.009*drop*Math.sin(u*5);
    p.z += drop*(.014+fold*4);
    return p;
  };
  const palette = [0x251f1a,0xffefd2,0xad2b20,0xffefd2,0x216142];
  const bounds = [0,.29,.36,.64,.71,1];
  for (let i=0; i<3; i++) for (let k=0;k<5;k++) {
    const a = (i+bounds[k])/3, b = (i+bounds[k+1])/3;
    grid('cloth', 26, 7, (u,v) => fabric(u,a+(b-a)*v), palette[k],.48,.2);
  }
  for (let k=0; k<28; k++) {
    const p = fabric(k/27,1);
    pipe('cloth',0xd9c3a1,p,p.clone().add(V(.004*(rand()-.5),-.018-.014*rand(),.004)),.0016,4,.0009);
  }

  for (const [name, data] of Object.entries(sections)) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(data.p,3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(data.uv,2));
    geometry.setAttribute('color', new T.Float32BufferAttribute(data.c,3));
    geometry.setIndex(data.i);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const material = new T.MeshStandardMaterial({
      ...materials[name], vertexColors:true, side:T.DoubleSide
    });
    if(name==='hide'){
      material.onBeforeCompile=s=>{
        s.uniforms.palmRest={value:new T.Matrix4().compose(hand.position,hand.quaternion,hand.scale).invert()};
        s.vertexShader='uniform mat4 palmRest; varying vec3 byHand;\n'+s.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nbyHand=(palmRest*vec4(position,1.)).xyz;');
        s.fragmentShader='varying vec3 byHand;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 fineGrain=texture2D(bumpMap,vMapUv*1.41).rgb;
          float rubbed=smoothstep(.118,.59,fineGrain.r+.246*texture2D(bumpMap,vMapUv*.71).r);
          float top=smoothstep(.017,.074,byHand.y);
          vec2 grasp=vec2(byHand.x-.001,byHand.z-.033);
          float touch=length(grasp*vec2(1.,.51));
          float thumb=length(vec2(byHand.x-.068+.465*(byHand.z-.037),byHand.z-.037)*vec2(.93,.51));
          float contact=min(touch-.038,thumb-.009);
          float palmShade=1.-smoothstep(-.019,.026,contact);
          palmShade*=smoothstep(-.012,.045,byHand.y);
          float side=1.-smoothstep(.044,.169,length(vec2(grasp.x-.029,grasp.y*.51)));
          side*=smoothstep(-.021,.052,byHand.y);
          diffuseColor.rgb*=.483+1.41*fineGrain.r+.87*(fineGrain.r-fineGrain.g)+.211*rubbed;
          diffuseColor.rgb*=vec3(1.022,.917,.884);
          diffuseColor.rgb+=vec3(.046,.037,.023)*top*rubbed;
          vec2 rubbedGrain=texture2D(map,vMapUv*vec2(.741,1.65)).rg;
          float worn=smoothstep(.808,.953,rubbedGrain.r+.19*(fineGrain.r-.25));
          float along=smoothstep(.29,.82,texture2D(bumpMap,vMapUv*vec2(.439,4.27)).r);
          diffuseColor.rgb*=vec3(.944,.928,.992)+.093*worn;
          diffuseColor.rgb+=vec3(.144,.097,.048)*top*worn*(.213+along);
          float nearHand=(1.-.776*palmShade)*(1.-.37*side);
          diffuseColor.rgb*=nearHand;
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+.067-.159*top-.057*worn+.11*(fineGrain.r-.29),.245,.71);
        `).replace('#include <opaque_fragment>',`
          float gloss=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float reflected=top*pow(gloss,3.)*nearHand*(1.25-.74*rubbed);
          // The sunny sky reflects in the smoother, polished top.
          vec3 spec=transpose(mat3(viewMatrix))*reflect(-normalize(vViewPosition),normal);
          float skyLight=smoothstep(-.16,.16,spec.y);
          float edgeLight=pow(max(0.,1.-abs(spec.y-.058)),5.);
          float streak=texture2D(map,vMapUv*vec2(.74,2.11)).r;
          skyLight*=max(.2,.995+2.72*(streak-.771));
          float oily=top*nearHand*(.56+.74*worn+.75*(fineGrain.r-.36));
          outgoingLight+=vec3(.109,.084,.073)*reflected;
          outgoingLight+=oily*skyLight*(vec3(.022,.013,.010)+vec3(.098,.063,.043)*edgeLight)*(1.+2.56*gloss);
          outgoingLight*=.74+.26*nearHand;
          #include <opaque_fragment>
        `);
      };
    }
    const mesh = new T.Mesh(geometry, material);
    mesh.name = 'Gondola · ' + name;
    mesh.castShadow = mesh.receiveShadow = true;
    basket.add(mesh);
  }
  return basket;
}
