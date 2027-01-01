import {BufferAttribute} from 'three';

// One baked table for bind-pose occlusion and skin weights.
let skinData=new Map();

export function decodeSkins(bytes){
  const cut=bytes.indexOf(10);
  if(cut<1)throw Error('Missing animal skin table');
  const header=JSON.parse(new TextDecoder().decode(bytes.subarray(0,cut)));
  let offset=cut+1;
  const entries=new Map();
  for(const [name,digest,n,checksum] of header){
    if(entries.has(name)||!Number.isSafeInteger(n)||n<1)throw Error('Invalid animal skin table');
    const data=bytes.subarray(offset,offset+n);
    entries.set(name,{digest,data,checksum});
    offset+=n;
  }
  if(offset!==bytes.length)throw Error('Incomplete animal skin table');
  return entries;
}

export function installSkins(raw){
  skinData=decodeSkins(new Uint8Array(raw));
}

// Joint numbers fit in one byte. Store only the three smaller weights.
// Reconstruct the largest from the sum so each point stays normalised.
export function readWeights(data,weights,joints){
  if(!data||data.length!==weights.length*2.5||joints.length!==weights.length)return false;
  joints.set(data.subarray(0,joints.length));
  const view=new DataView(data.buffer,data.byteOffset+joints.length);
  for(let j=0,k=0;j<weights.length;j+=4){
    let sum=0;
    for(let i=1;i<4;i++,k+=2){
      const v=view.getUint16(k,true);
      weights[j+i]=v/65535;
      sum+=v;
    }
    weights[j]=(65535-sum)/65535;
  }
  return true;
}

export function loadWeights(name,weights,joints){
  return readWeights(skinData.get('joints/'+name)?.data,weights,joints);
}

// The skinned surface carries local self-occlusion with it. The neutral
// value keeps geometry-only tests and a changed sculpt usable before baking.
export function applySkylight(geometry,name){
  const n=geometry.attributes.position.count;
  const data=skinData.get(name)?.data;
  geometry.setAttribute('cavity',new BufferAttribute(data?.length===n?data:new Uint8Array(n),1,true));
}

export function shadeAnimal(shader){
  shader.vertexShader='attribute float cavity; varying float vCavity;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n vCavity=cavity;');
  shader.fragmentShader='varying float vCavity;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    // Only shadow the sky and ground bounce. The moving sun, lamps and
    // shadows cast from one animal onto another are evaluated separately.
    float covered=clamp(vCavity,0.,1.);
    vec3 bounce=mix(vec3(1.),vec3(.267,.232,.197),covered*(1.47-.47*covered));
    // Distinguish the broad, cooler sky from the softer return off
    // the grass. Keep this in world space when the camera orbits.
    float elevation=dot(normal,viewMatrix[1].xyz);
    bounce*=mix(vec3(.686,.648,.585),vec3(1.113,1.131,1.149),
      smoothstep(-.76,.924,elevation));
    reflectedLight.indirectDiffuse*=bounce;
    reflectedLight.indirectSpecular*=bounce;
  `);
}
