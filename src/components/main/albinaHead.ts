import * as THREE from 'three';
import type { AlbinaPose } from './albinaPoses';

const SCALE = 120 / 1160;
const ANCHOR = { x: 899, y: 182 };
const CROP = { x: 700, y: 30, width: 300, height: 480 };
const TEX = 512;

// Trace the illustrated hair silhouette through its long lower locks. The mask
// deliberately stops before the blouse and stationary pocket arm.
const HEAD_MASK = new Path2D('M 850 47 Q 861 44 874 51 Q 889 44 904 54 Q 927 62 944 83 Q 958 100 967 121 Q 974 138 972 149 Q 982 160 979 174 Q 988 187 981 201 Q 987 216 978 236 L 972 265 L 959 262 L 940 241 L 926 235 Q 905 245 875 225 L 871 274 Q 901 304 879 344 Q 903 373 869 412 L 856 453 Q 866 426 858 425 Q 850 457 842 470 L 846 485 L 829 475 L 811 498 Q 819 464 800 453 L 795 428 Q 778 455 786 442 Q 796 427 781 402 Q 768 384 756 355 Q 747 390 735 402 Q 725 410 723 398 Q 720 384 728 370 Q 718 357 723 341 Q 724 329 734 316 Q 735 299 745 282 Q 748 265 755 249 Q 746 231 752 216 Q 760 201 771 189 Q 760 184 767 164 Q 771 145 786 127 Q 787 111 802 93 Q 817 65 837 53 Z');

function relief(x: number, y: number): number {
  const gauss = (cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x-cx)/sx)**2 + ((y-cy)/sy)**2));
  let z = .1 + 1.15 * gauss(899, 181, 47, 70); // rounded face plane
  z += 1.25 * gauss(909, 188, 10, 18);          // nose bridge and tip
  z += .48 * gauss(903, 217, 24, 16);           // chin
  z += .35 * gauss(871, 174, 18, 30) + .35 * gauss(928, 162, 18, 30);
  const hair = Math.max(0, Math.min(1, (y - 190) / 300));
  if (x < 877 || x > 940) z += .28 + hair * (.24 + .22 * Math.sin(y * .055 + x * .037));
  return z;
}

function makeGeometry(): THREE.BufferGeometry {
  const columns = 48, rows = 84;
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const sourceCoordinates: number[] = [];
  for (let j=0; j<=rows; j++) {
    const sy=CROP.y + CROP.height*j/rows;
    for (let i=0; i<=columns; i++) {
      const sx=CROP.x + CROP.width*i/columns;
      positions.push((sx-ANCHOR.x)*SCALE, (sy-ANCHOR.y)*SCALE, relief(sx,sy));
      sourceCoordinates.push(sx,sy);
      uvs.push(i/columns, 1-j/rows);
      if (i<columns && j<rows) {
        const a=j*(columns+1)+i, b=a+1, c=a+columns+1, d=c+1;
        indices.push(a,c,b,b,c,d);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  geometry.userData.sourceCoordinates=new Float32Array(sourceCoordinates);
  geometry.userData.restPositions=new Float32Array(positions);
  return geometry;
}

function paintTexture(canvas: HTMLCanvasElement, img: HTMLImageElement, pose: AlbinaPose): void {
  const ctx=canvas.getContext('2d'); if(!ctx) return;
  ctx.clearRect(0,0,TEX,TEX);
  const sx=TEX/CROP.width, sy=TEX/CROP.height;
  ctx.save(); ctx.setTransform(sx,0,0,sy,-CROP.x*sx,-CROP.y*sy); ctx.clip(HEAD_MASK); ctx.drawImage(img,0,0); ctx.restore();
  ctx.save(); ctx.setTransform(sx,0,0,sy,-CROP.x*sx,-CROP.y*sy);
  // Eyes remain source textured at rest. A small brown iris/pupil overlay tracks gaze.
  const gx=Math.max(-3.2,Math.min(3.2,pose.gaze*2.7)), gy=Math.max(-2.2,Math.min(2.2,pose.gazeY*1.7));
  for(const [x,y] of [[876,166],[926,154]]) {
    if(pose.blink>.001) {
      const close=Math.min(1,pose.blink*2);
      ctx.save(); ctx.beginPath(); ctx.ellipse(x,y,13,7,0,0,Math.PI*2); ctx.clip();
      ctx.beginPath(); ctx.rect(x-14,y-8,28,15*close); ctx.clip();
      ctx.drawImage(img,x-9,y+8,18,8,x-13,y-7,26,14); ctx.restore();
      ctx.beginPath(); ctx.moveTo(x-12,y+7*(1-close)); ctx.quadraticCurveTo(x,y+7*(1-close)+close*1.15,x+12,y+7*(1-close));
      ctx.strokeStyle='rgba(102,66,55,.8)'; ctx.lineWidth=.85*close; ctx.lineCap='round'; ctx.stroke();
    } else {
      ctx.save(); ctx.beginPath(); ctx.ellipse(x,y,6,4.5,-.08,0,Math.PI*2); ctx.clip();
      ctx.fillStyle='#eee4dc';ctx.fill();
      ctx.beginPath();ctx.ellipse(x+gx,y+gy,4.1,4.2,0,0,Math.PI*2);ctx.fillStyle='#80502f';ctx.fill();
      ctx.beginPath();ctx.ellipse(x+gx,y+gy,2.26,2.62,0,0,Math.PI*2);ctx.fillStyle='#281c18';ctx.fill();
      ctx.beginPath();ctx.arc(x+gx-.8,y+gy-1.1,.72,0,Math.PI*2);ctx.fillStyle='#fff7ee';ctx.fill(); ctx.restore();
    }
  }
  const sm=Math.max(0,Math.min(1,pose.smile)), su=Math.max(0,Math.min(1,pose.surprise));
  // Keep the source lips untouched at rest; paint only a changing, soft mouth contour.
  const joy=Math.max(0,(sm-.28)/.72);
  const opening=Math.min(1,joy+su);
  ctx.save();
  ctx.translate(911,212);
  ctx.rotate(-.196);
  ctx.globalAlpha=Math.min(1,opening*1.35);
  ctx.scale(1-.48*su,1);
  ctx.beginPath();
  ctx.moveTo(-19,-3*joy);
  ctx.quadraticCurveTo(0,-2-5*su,19,-3*joy);
  ctx.bezierCurveTo(12,2+14*opening,-9,3+13*opening,-19,-3*joy);
  ctx.fillStyle='#542720';ctx.fill();
  ctx.lineWidth=1.6;ctx.strokeStyle='#ac5343';ctx.stroke();
  ctx.clip();
  ctx.beginPath();ctx.ellipse(0,11,10,3.3,0,0,Math.PI*2);ctx.fillStyle='#c97164';ctx.fill();
  ctx.beginPath();ctx.moveTo(-16,-4);ctx.quadraticCurveTo(0,-3-4*su,16,-4);
  ctx.quadraticCurveTo(12,5*joy-3*su,0,5*joy-3*su);ctx.quadraticCurveTo(-14,4*joy-3*su,-16,-4);
  ctx.fillStyle='#fff7e9';ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function createAlbinaHead(parent: THREE.Group): { update(pose: AlbinaPose): void } {
  const img=new Image(); img.src=new URL('./albina.png',import.meta.url).href;
  const canvas=document.createElement('canvas');canvas.width=TEX;canvas.height=TEX;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.02,side:THREE.DoubleSide,depthWrite:true,toneMapped:false});
  const mesh=new THREE.Mesh(makeGeometry(),material);mesh.frustumCulled=false;
  const positions=mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  positions.setUsage(THREE.DynamicDrawUsage);
  const source=mesh.geometry.userData.sourceCoordinates as Float32Array;
  const rest=mesh.geometry.userData.restPositions as Float32Array;
  const group=new THREE.Group();group.position.z=9;group.add(mesh);parent.add(group);
  let ready=false;
  let previous='';
  const update=(pose:AlbinaPose)=>{
    const expression=[pose.gaze,pose.gazeY,pose.blink,pose.smile,pose.surprise].map(v=>Math.round(v*36)).join(',');
    if(img.complete && img.naturalWidth && previous!==expression) {
      ready=true;
      previous=expression;
      paintTexture(canvas,img,pose);
      texture.needsUpdate=true;
    }
    group.position.set(pose.head.x+pose.hair*.045,pose.head.y+pose.breath*.08,9);
    group.rotation.z=-(pose.headTilt*(1-pose.focus*.92)+pose.hair*.065+pose.breath*.012);
    for(let i=0;i<positions.count;i++) {
      const sx=source[i*2], sy=source[i*2+1];
      const below=Math.max(0,Math.min(1,(sy-225)/267));
      const leftHair=Math.max(0,Math.min(1,(884-sx)/16));
      const rightHair=Math.max(0,Math.min(1,(sx-938)/15));
      const lock=Math.max(leftHair,rightHair)*below*below;
      const lag=pose.hair*4*lock + pose.breath*.42*lock;
      positions.setX(i,rest[i*3]+lag);
      const brow = Math.exp(-(((sx-875)/21)**2+((sy-154)/7.5)**2)) + Math.exp(-(((sx-925)/19)**2+((sy-142)/7.2)**2));
      const lid = Math.exp(-(((sx-876)/16)**2+((sy-163)/5.5)**2)) + Math.exp(-(((sx-926)/14)**2+((sy-151)/5)**2));
      positions.setY(i,rest[i*3+1]+pose.breath*.18*lock+brow*(pose.focus*.26-pose.surprise*.55-pose.smile*.18)-lid*pose.surprise*.21);
    }
    positions.needsUpdate=true;
    mesh.visible=ready;
  };
  return {update};
}
