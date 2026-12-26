import test from 'node:test';
import assert from 'node:assert/strict';
import {reasoning} from './problems.mjs';
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>i+a);
const permutations=a=>a.length?a.flatMap((v,i)=>permutations(a.filter((_,j)=>j!==i)).map(t=>[v,...t])):[[]];
const lex=(a,b)=>{for(let i=0;i<Math.min(a.length,b.length);i++){const c=Array.isArray(a[i])?lex(a[i],b[i]):a[i]<b[i]?-1:a[i]>b[i]?1:0;if(c)return c;}return a.length-b.length;};
const digits=n=>String(n).split('').reduce((a,b)=>a+Number(b),0);
const answers=[];
const orders=permutations(['A','B','C','D','E','F','G']);
answers.push({order:orders.filter(a=>a.indexOf('C')===a.indexOf('A')+1&&a.indexOf('D')>a.indexOf('A')&&a.indexOf('E')>a.indexOf('D')&&a.indexOf('B')<a.indexOf('F')&&a.indexOf('G')>a.indexOf('B')).sort(lex)[0]});
const triples=[];for(const x of range(1,15))for(const y of range(1,15))for(const z of range(1,15))if(x<y&&y<z&&x+y+z===20&&z===2*x+3)triples.push({x,y,z});
answers.push(triples.at(-1));
// 全集合分割を列挙。往路の対称性だけを除き、短い接頭辞を先とする数値辞書順で比較する。
const partitions=[];
function pack(index,bins){if(index===7){partitions.push(bins.map(b=>b.slice()).sort(lex));return;}const weight=index+3;for(let b=0;b<=bins.length;b++){if(b===bins.length){pack(index+1,[...bins,[weight]]);}else if(bins[b].reduce((s,v)=>s+v,0)+weight<=18){const copy=bins.map(x=>x.slice());copy[b].push(weight);pack(index+1,copy);}}}
pack(0,[]);partitions.sort((a,b)=>a.length-b.length||lex(a,b));answers.push({trips:partitions[0].length,loads:partitions[0].map(b=>b.join(','))});
let volume=1300;for(let half=0;half<15;half++)volume+=90;for(let minute=0;minute<4;minute++)volume-=50;
const retained=range(0,volume).find(v=>v*5===volume*4)-160;
const bottled=range(0,20).flatMap(b=>range(0,329).filter(r=>330*b+r===retained).map(r=>({bottles:b,ml:r})));assert.equal(bottled.length,1);answers.push(bottled[0]);
const jobs=[{r:0,d:8,p:3,deps:[]},{r:0,d:5,p:1,deps:[]},{r:2,d:7,p:2,deps:[0]},{r:4,d:4,p:1,deps:[1]},{r:0,d:6,p:2,deps:[0,3]},{r:3,d:3,p:1,deps:[2,4]}];
let now=0;const starts=Array(6),ends=Array(6),order=[];
while(order.length<6){const ready=range(0,5).filter(i=>starts[i]===undefined&&jobs[i].r<=now&&jobs[i].deps.every(j=>ends[j]<=now)).sort((a,b)=>jobs[a].p-jobs[b].p||a-b);if(!ready.length){now++;continue;}const i=ready[0];starts[i]=now;now+=jobs[i].d;ends[i]=now;order.push(String.fromCharCode(65+i));}
answers.push({order,start:starts.map(String),minute:now});
const allocations=[];for(const a of range(0,5))for(const b of range(0,4))for(const c of range(0,3)){const cost=23*a+31*b+44*c;if(cost<=190&&3*a+5*b+7*c<=29&&a+b+c<=7&&a+b>=2)allocations.push({capacity:11*a+16*b+25*c,a,b,c,cost});}
allocations.sort((x,y)=>y.capacity-x.capacity||x.cost-y.cost||lex([x.a,x.b,x.c],[y.a,y.b,y.c]));answers.push(allocations[0]);
const counter=range(1,720).filter(n=>[4,6,9].filter(d=>n%d===0).length===2&&digits(n)%2===0&&!(n%12===0||n%10===8));assert.ok(counter.length);answers.push({minN:counter[0],maxN:counter.at(-1),count:counter.length,sum:counter.reduce((s,n)=>s+n,0)});
let subtotal=0;for(let i=0;i<7;i++)subtotal+=1280*(i<2?85:90)/100;
if(subtotal>=7500)subtotal-=300;
const taxes=range(0,1000).filter(t=>100*t<=8*subtotal&&8*subtotal<100*(t+1));assert.equal(taxes.length,1);answers.push({total:subtotal+taxes[0]+(subtotal>=8000?0:350)-120});
// 1秒ごとに整数の表示tickを積算し、区間ごとの速度変化と停止を独立に検証する。
let ticks=(18*60+40)*60*3000;for(const [seconds,rate] of [[150*60,3180],[225*60,2950],[7*60,0],[75*60,3000]])for(let s=0;s<seconds;s++)ticks+=rate;
const displayed=Math.floor(ticks/(3000*60));answers.push({display:`${String(Math.floor(displayed/60)%24).padStart(2,'0')}:${String(displayed%60).padStart(2,'0')}`,dayOffset:Math.floor(displayed/1440)});
answers.push({order:orders.filter(a=>a.indexOf('A')>0&&a.indexOf('A')<6&&a.indexOf('B')>a.indexOf('A')&&a.indexOf('F')===a.indexOf('C')+1&&a.indexOf('D')<a.indexOf('B')&&a.indexOf('E')===a.indexOf('G')+2&&a.indexOf('F')>=2).sort(lex)[0]});
const projects=[[7,4,13],[8,5,16],[11,7,22],[5,3,10],[13,6,24],[6,4,12],[9,5,18]],portfolios=[];
for(let mask=0;mask<128;mask++){const has=i=>Boolean(mask&(1<<i));if(has(1)&&!has(0)||has(3)&&has(5)||has(6)&&has(2)===has(4))continue;const ids=range(0,6).filter(has),cost=ids.reduce((s,i)=>s+projects[i][0],0),hours=ids.reduce((s,i)=>s+projects[i][1],0);if(cost<=35&&hours<=20)portfolios.push({selected:ids.map(i=>String.fromCharCode(65+i)),value:ids.reduce((s,i)=>s+projects[i][2],0),cost,hours});}
portfolios.sort((a,b)=>b.value-a.value||a.selected.length-b.selected.length||lex(a.selected,b.selected));answers.push(portfolios[0]);
let base6=0;for(const digit of [2,5,4])base6=base6*6+digit;
const qr=range(0,100).flatMap(q=>range(0,6).filter(r=>q*7+r===(base6-11)*4).map(r=>({quotient:q,remainder:r})));assert.equal(qr.length,1);answers.push(qr[0]);
const spacings=range(1,140).filter(d=>[840,1260,630].every((n,i)=>n%d===0&&d<=[120,90,140][i]));const spacing=spacings.at(-1);answers.push({signs:2730/spacing+1,interval_m:spacing});
let ml=30000,spill=0;for(const [seconds,inflow] of [[9*60,300],[4*60,400],[7*60,0]])for(let s=0;s<seconds;s++){ml+=inflow-100;if(ml>150000){spill+=ml-150000;ml=150000;}}ml-=12000;answers.push({liters:ml/1000,spilled_liters:spill/1000});
const splits=[];for(const b of range(0,91)){const a=b+5,c=2*b,d=c-3,e=a+c,f=d-e+20;if([a,b,c,d,e,f].every(n=>n>=0)&&a+b+c+d+e+f===91)splits.push({a,b,c,d,e,f});}assert.equal(splits.length,1);answers.push(splits[0]);
const squares=new Set(range(1,32).map(n=>n*n));const selected=range(1,999).filter(n=>[2,5,7].filter(d=>n%d===0).length===1&&digits(n)%3===0&&!squares.has(n)&&n%11!==0);answers.push({count:selected.length,sum:selected.reduce((s,n)=>s+n,0)});
// 全優先順720通り×機械割当64通り。依存関係に反する優先順だけを除外する。
const durations=[3,5,4,2,6,3],dependencies=[[],[],[0],[0],[1,2],[3,4]],schedules=[];
for(const perm of permutations(range(0,5))){if(!perm.every(i=>dependencies[i].every(j=>perm.indexOf(j)<perm.indexOf(i))))continue;for(let mask=0;mask<64;mask++){const free=[0,0],end=Array(6),start=Array(6);for(const i of perm){const machine=(mask>>i)&1;start[i]=Math.max(free[machine],...dependencies[i].map(j=>end[j]));end[i]=start[i]+durations[i];free[machine]=end[i];}schedules.push({end:Math.max(...end),start});}}
schedules.sort((a,b)=>a.end-b.end||lex(a.start,b.start));answers.push({minute:schedules[0].end,start:schedules[0].start.map(String)});
const initialMass=500+250,initialSolute=500*18/100,remainingMass=initialMass-300;
const solutes=range(0,90).filter(s=>s*initialMass===initialSolute*remainingMass);assert.equal(solutes.length,1);
const solute=solutes[0]+200*12/100,mass=remainingMass+200-150,bps=range(0,10000).filter(bp=>bp*mass===solute*10000);assert.equal(bps.length,1);answers.push({solute_g:solute,mass_g:mass,concentration_bp:bps[0]});
let value=4080,wraps=0;for(const [count,delta] of [[25,1],[33,-1],[600,7]])for(let i=0;i<count;i++){value+=delta;while(value>=4096){value-=4096;wraps++;}while(value<0){value+=4096;wraps++;}}answers.push({value,wraps});
const bookings=[[0,30],[15,40],[30,45],[35,60],[40,55],[50,70],[60,80]],rooms=[];
// 最大4室の全割当を検査し、重なり禁止から最小室数と辞書順を求める。
function assign(prefix){if(prefix.length===7){rooms.push(prefix);return;}const i=prefix.length;for(let room=1;room<=4;room++){if(prefix.every((r,j)=>r!==room||bookings[j][1]+5<=bookings[i][0]||bookings[i][1]+5<=bookings[j][0]))assign([...prefix,room]);}}
assign([]);rooms.sort((a,b)=>Math.max(...a)-Math.max(...b)||lex(a,b));answers.push({rooms:Math.max(...rooms[0]),allocation:rooms[0].map(String)});
const rectangles=[];for(const w of range(1,93))for(const h of range(1,93))if(2*(w+h)===186&&h-w===17)rectangles.push([w,h]);assert.equal(rectangles.length,1);
const [w,h]=rectangles[0],area=(w-8)*(h-8),tiles=range(1,200).find(n=>n*25>=area),needed=range(1,200).find(n=>n*10>=tiles*11),packs=range(1,30).find(n=>n*8>=needed);answers.push({width_cm:w,inner_area_cm2:area,packs,spare:packs*8-needed});
const counter2=range(1,1200).filter(n=>n*n%12===0&&[1,4].includes(n%5)&&n%8!==0&&n%7!==0);answers.push({minN:counter2[0],maxN:counter2.at(-1),count:counter2.length});
const batchPlans=[];for(let k=1;k<100;k++){let stock=60,valid=true;for(let i=1;i<=k;i++){if(stock<11){valid=false;break;}stock-=11;if(i<k)stock+=7+(i%3===0?2:0);}if(valid)batchPlans.push({batches:k,boxes:Math.floor(4*k/6),loose:4*k%6,unused:stock});}answers.push(batchPlans.at(-1));
const codes=permutations(['1','2','3','4','5','6','7']).filter(a=>a.indexOf('1')<a.indexOf('2')&&a.indexOf('5')===a.indexOf('1')+1&&a.indexOf('4')===a.indexOf('3')+1&&a.indexOf('6')>a.indexOf('2')&&a.indexOf('7')>0&&a.indexOf('7')<6&&a.slice(0,3).reduce((s,x)=>s+Number(x),0)%2===0).map(a=>a.join('')).sort();answers.push({code:codes.at(-1)});
assert.equal(answers.length,24);
for(let i=0;i<24;i++)test(`independent exhaustive/simulation gold: math-${String(i+1).padStart(2,'0')}`,()=>assert.deepEqual(reasoning[i].gold,answers[i]));
