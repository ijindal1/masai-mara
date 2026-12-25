import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.querySelector('canvas');
const note = document.querySelector('#message');
async function study() {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = .90;
  const scene = new THREE.Scene();
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = generator.fromScene(room,0.04).texture;
  scene.environmentIntensity = 0.48;
  generator.dispose();
  room.dispose();

  // Match the 48 mm Blender camera after glTF's Z-up to Y-up conversion.
  const camera = new THREE.PerspectiveCamera(2*Math.atan(36*9/16/96)*180/Math.PI,16/9,0.002,20);
  camera.position.set(.065,.16,.30);
  const orbit = new OrbitControls(camera,canvas);
  orbit.target.set(.008,.039,0);
  orbit.minDistance = .17;
  orbit.maxDistance = .58;
  // Keep the top ray below the horizon even at the lowest allowed elevation.
  orbit.maxPolarAngle = Math.PI*.42;
  orbit.enablePan = false;
  orbit.update();
  orbit.saveState();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshStandardMaterial({
    color:new THREE.Color(.24,.106,.048),roughness:.87
  }));
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI/2;
  scene.add(floor);
  const key = new THREE.DirectionalLight(new THREE.Color(1,.74,.46), 6);
  key.position.set(-.3,.2,-.2);
  key.castShadow = true;
  Object.assign(key.shadow.camera,{left:-.18,right:.18,top:.18,bottom:-.18,near:.02,far:1});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias = .0002;
  scene.add(key,new THREE.HemisphereLight(0xe0eaff,0x946046,.55));
  const {scene:cup} = await new GLTFLoader().loadAsync('./cup.glb');
  cup.traverse(obj => {if (obj.isMesh) obj.castShadow = obj.receiveShadow = true;});
  scene.add(cup);
  const draw = () => renderer.render(scene,camera);
  const resize = () => {
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    draw();
  };
  new ResizeObserver(resize).observe(canvas);
  orbit.addEventListener('change',draw);
  document.querySelector('button').onclick = () => orbit.reset();
  resize();
  note.textContent='Drag to orbit the cup. Scroll or pinch to zoom.';
  canvas.dataset.triangles=String(renderer.info.render.triangles);
}
study().catch(err=>{
  note.textContent='The 3D study could not load. Check WebGL 2 and the local cup.glb export.';
  console.error(err);
});
