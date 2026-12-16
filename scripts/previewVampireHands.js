import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
mkdirSync('artifacts/fix26',{recursive:true});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:900,height:900}});
 await page.goto('http://127.0.0.1:4173/');
 await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js');
  const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js');
  const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/vampire_hands.glb');
  const scene=new T.Scene();scene.background=new T.Color(0x252329);scene.add(g.scene,new T.HemisphereLight(0xffffff,0x444444,2));
  const light=new T.DirectionalLight(0xffe3c0,3);light.position.set(3,4,5);scene.add(light);
  const center=new T.Box3().setFromObject(g.scene,true).getCenter(new T.Vector3());
  document.body.innerHTML='';const canvas=document.createElement('canvas');canvas.width=900;canvas.height=900;document.body.append(canvas);const ctx=canvas.getContext('2d');
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(450,300);
  const camera=new T.OrthographicCamera(-.88,.88,.59,-.59,.01,10);
  const dirs=[[0,0,3],[3,0,0],[0,3,.001],[0,0,-3],[-3,0,0],[2,2,3]];
  dirs.forEach((dir,i)=>{camera.position.copy(center).add(new T.Vector3(...dir));camera.lookAt(center);renderer.render(scene,camera);const x=i%2*450,y=Math.floor(i/2)*300;ctx.drawImage(renderer.domElement,x,y);ctx.fillStyle='white';ctx.font='18px sans-serif';ctx.fillText(['+Z','+X','+Y','-Z','-X','3/4'][i],x+12,y+24);});
 });
 await page.screenshot({path:'artifacts/fix26/asset-views.png'});
}finally{await browser.close();}
