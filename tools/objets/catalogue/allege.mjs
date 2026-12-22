import {readFileSync,writeFileSync,existsSync} from 'fs';import {MeshoptSimplifier as S} from 'meshoptimizer';await S.ready;
const [,,n,but]=process.argv,buf=x=>{const b=readFileSync(n+x);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const pos=new Float32Array(buf('.pos')),uv=new Float32Array(buf('.uv')),idx=new Uint32Array(buf('.idx')),nv=pos.length/3;
const nor=existsSync(n+'.nor')?new Float32Array(buf('.nor')):new Float32Array(pos.length);
const at=new Float32Array(nv*5);for(let i=0;i<nv;i++){at[5*i]=uv[2*i];at[5*i+1]=uv[2*i+1];at[5*i+2]=nor[3*i];at[5*i+3]=nor[3*i+1];at[5*i+4]=nor[3*i+2]}
let [r,e]=S.simplifyWithAttributes(idx,pos,3,at,5,[+process.argv[5]||1,+process.argv[5]||1,.1,.1,.1],null,+but*3,.05,process.argv[4]==='p'?['Prune','Permissive']:['Prune']);
const mp=new Int32Array(nv).fill(-1),P=[],U=[],N=[],I=new Uint32Array(r.length);let k=0;r.forEach((v,i)=>{if(mp[v]<0){mp[v]=k++;P.push(pos[3*v],pos[3*v+1],pos[3*v+2]);U.push(uv[2*v],uv[2*v+1]);N.push(nor[3*v],nor[3*v+1],nor[3*v+2])}I[i]=mp[v]});
for(const [x,a] of [['.pos',new Float32Array(P)],['.uv',new Float32Array(U)],['.nor',new Float32Array(N)],['.idx',I]])writeFileSync(n+(process.argv[6]||'-f')+x,Buffer.from(a.buffer));console.log(n,idx.length/3,'->',r.length/3,'sommets',k,'écart',e.toFixed(4));
