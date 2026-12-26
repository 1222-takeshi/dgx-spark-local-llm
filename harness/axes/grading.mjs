import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {CATEGORIES, VERSION, suites} from './problems.mjs';
export const SYSTEM = "Answer the user's question directly. Follow the requested output format exactly.";
export const normalize = s => s.normalize('NFKC').trim().replace(/\s+/gu,' ');
export const canonical = v => Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])) : typeof v === 'string' ? normalize(v) : v;
// 記録用ハッシュでは実際のプロンプト文字列を正規化しない。
const stable = v => Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export const hash = v => createHash('sha256').update(JSON.stringify(stable(v))).digest('hex');
export function prompt(p) {
 return p.axis === 'reasoning_math' ? `${p.task}\nJSON object only. Exact keys and types: ${JSON.stringify(p.schema)}. No extra keys.` :
  `Review this fictional specification. Report only deliberate defects, or an empty issues array if clean. JSON only: {"issues":[{"location":"S1","category":"contradiction","reason":"explanation"}]}. Location must be one section id where the defect is stated or becomes evident. Categories: ${CATEGORIES.join(', ')}. Use one issue per section/category pair; no extra keys.\n${Object.entries(p.sections).map(([k,v])=>`[${k}] ${v}`).join('\n')}`;
}
// JSON文字列の外側だけで思考タグを除去し、外側コンテナを一度だけ走査する。
// proseQuotes=false では、コンテナ外（地の文）の引用符を文字列の開始とみなさない。
function scanJSON(source,proseQuotes) {
 let text='',quoted=false,escaped=false,thinking=0,depth=0;
 for(let i=0;i<source.length;i++) {
  const tail=source.slice(i),tag=!quoted&&tail.match(/^<(?:(\/)?think)\b[^>]*>/i);
  if(tag){thinking=tag[1]?Math.max(0,thinking-1):thinking+1;i+=tag[0].length-1;continue;}
  if(thinking)continue;
  const ch=source[i];text+=ch;
  if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;}
  else if(ch==='"')quoted=proseQuotes||depth>0;
  else if(ch==='{'||ch==='[')depth++;
  else if(ch==='}'||ch===']')depth=Math.max(0,depth-1);
 }
 const candidates=[];let stack=[],start=-1;quoted=false;escaped=false;
 for(let i=0;i<text.length;i++) {
  const ch=text[i];
  if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;continue;}
  if(ch==='"'){quoted=proseQuotes||stack.length>0;continue;}
  if(ch==='{'||ch==='['){if(!stack.length)start=i;stack.push(ch);}
  else if(ch==='}'||ch===']') {
   if(!stack.length)continue;
   if(stack.pop()!==(ch==='}'?'{':'['))break;
   if(!stack.length){const raw=text.slice(start,i+1);try{candidates.push({raw,value:JSON.parse(raw)});}catch{}}
  }
 }
 return candidates;
}
export function extractJSON(reply) {
 const source=String(reply),strict=scanJSON(source,true).at(-1),lenient=scanJSON(source,false);
 // 地の文の閉じていない引用符で候補を失う（または内側の断片だけになる）場合を補う。
 const found=strict?lenient.findLast(c=>c.raw.includes(strict.raw))??strict:lenient.at(-1);
 if(!found)throw Error('No complete JSON object or array');
 return found.value;
}

const keys = (v, ks) => v && typeof v==='object' && !Array.isArray(v) && isDeepStrictEqual(Object.keys(v).sort(),ks.slice().sort());
export function metrics(tp,fp,fn) {
 const precision=tp+fp ? tp/(tp+fp) : fn ? 0 : 1;
 const recall=tp+fn ? tp/(tp+fn) : 1;
 return {tp,fp,fn,precision,recall,f1:precision+recall ? 2*precision*recall/(precision+recall) : 0,exactIssueRecall:recall};
}
export function verify(p, answer) {
 if(p.axis==='reasoning_math') {
  if(!keys(answer,Object.keys(p.schema)) || Object.entries(p.schema).some(([k,t])=>t==='string[]' ? !Array.isArray(answer[k])||answer[k].some(x=>typeof x!=='string') : typeof answer[k]!==t || (t==='number'&&!Number.isFinite(answer[k]))))throw Error('Invalid math schema');
  return {ok:isDeepStrictEqual(canonical(answer),canonical(p.gold))};
 }
 if(!keys(answer,['issues'])||!Array.isArray(answer.issues)||answer.issues.some(i=>!keys(i,['location','category','reason'])||typeof i.location!=='string'||!CATEGORIES.includes(i.category)||typeof i.reason!=='string'||!i.reason.trim()))throw Error('Invalid review schema');
 // 最大二部マッチングにより、入力順に依存しない1対1帰属にする。
 const owners=new Map();
 const match=(index,seen)=>{
  const finding=answer.issues[index];
  for(let g=0;g<p.gold.issues.length;g++){
   const issue=p.gold.issues[g];
   if(seen.has(g)||!issue.acceptLocations.includes(normalize(finding.location))||!issue.acceptCategories.includes(finding.category))continue;
   seen.add(g);
   if(!owners.has(g)||match(owners.get(g),seen)){owners.set(g,index);return true;}
  }
  return false;
 };
 const unique=new Set();
 for(let index=0;index<answer.issues.length;index++){
  const finding=answer.issues[index],key=normalize(finding.location)+'|'+finding.category;
  if(!unique.has(key)){unique.add(key);match(index,new Set());}
 }
 const tp=owners.size,fp=answer.issues.length-tp,fn=p.gold.issues.length-tp;
 const m=metrics(tp,fp,fn);return {ok:fp===0&&fn===0,...m};
}
export function grade(p, response) {
 if(response.error)return {status:'transport_error'};
 if(response.truncated||['length','max_tokens'].includes(response.finish))return {status:'truncated'};
 let answer;try{answer=extractJSON(response.reply);}catch{return {status:'parse_error'};}
 try{const score=verify(p,answer);return {status:score.ok?'pass':'wrong',...score};}catch{return {status:'schema_error'};}
}
export const isError = r => !['pass','wrong'].includes(r.status);
export function validateProblems() {
 const ids=new Set();
 for(const [axis,ps] of Object.entries(suites)) {
  if(ps.length<(axis==='reasoning_math'?20:15)||ps.length>(axis==='reasoning_math'?30:20))throw Error('Problem count');
  for(const p of ps){if(ids.has(p.id)||p.axis!==axis)throw Error('Invalid id/axis');ids.add(p.id);
   if(!prompt(p).trim()||!verify(p,axis==='doc_review'?{issues:p.gold.issues.map(({location,category,reason})=>({location,category,reason}))}:p.gold).ok)throw Error('Gold failed');
   if(axis==='doc_review') {const pairs=new Set();for(const i of p.gold.issues){const k=i.location+'|'+i.category;if(!p.sections[i.location]||pairs.has(k)||!Array.isArray(i.acceptLocations)||!i.acceptLocations.includes(i.location)||i.acceptLocations.some(l=>!p.sections[l])||!Array.isArray(i.acceptCategories)||!i.acceptCategories.includes(i.category)||i.acceptCategories.some(c=>!CATEGORIES.includes(c)))throw Error('Invalid gold location/duplicate');pairs.add(k);}}
  }
 }
 return true;
}
export function metadata(axis, conditions) {return {axis,axisVersion:VERSION,problemCount:suites[axis].length,problemHash:hash(suites[axis]),conditions};}
export function summarize(meta, rows) {
 const latest=new Map();const ids=new Set(suites[meta.axis].map(p=>p.id));
 for(const r of rows)if(ids.has(r.id))latest.set(r.id,r);
 const final=[...latest.values()], graded=final.filter(r=>!isError(r));
 const errors={};for(const r of final.filter(isError))errors[r.status]=(errors[r.status]??0)+1;
 const out={...meta,completed:final.length,graded:graded.length,missing:meta.problemCount-final.length,passed:graded.filter(r=>r.ok).length,errors};
 out.accuracy=out.passed/meta.problemCount;
 if(meta.axis==='doc_review'){
  const tp=graded.reduce((s,r)=>s+r.tp,0),fp=graded.reduce((s,r)=>s+r.fp,0);
  const gold=suites.doc_review.reduce((s,p)=>s+p.gold.issues.length,0);
  Object.assign(out,metrics(tp,fp,gold-tp),{goldIssues:gold,predictedIssues:tp+fp});
 }
 return out;
}
// 経路や通信形式を除く送信設定（生成上限・思考・サンプリング）。
const generationSettings = c => {const {route,mode,stream,stream_options,...settings}=c.submitted;return settings;};
// 比較は要求条件と送信設定で揃える。サーバー内部の実効値の同一性までは主張しない。
export function comparisonKey(s) {
 const c=s.conditions;
 return hash({axis:s.axis,axisVersion:s.axisVersion,problemCount:s.problemCount,problemHash:s.problemHash,
  promptHash:c.promptHash,systemHash:c.systemHash,promptVersion:c.promptVersion,graderVersion:c.graderVersion,requested:c.requested,settings:generationSettings(c)});
}
const cell = v => String(v).replace(/\|/g,'\\|').replace(/[\r\n]/g,' ');
export function comparisonTable(summaries) {
 const axes=Object.keys(suites),deployments=new Map(),excluded=[],groups=new Map();
 for(const s of summaries){
  if(!s.label||!axes.includes(s.axis)||!s.axisVersion||!s.problemHash||!Number.isInteger(s.problemCount)||s.problemCount<=0)throw Error('Summary missing comparison metadata');
  const c=s.conditions;
  if(!c?.promptHash||!c.systemHash||!Number.isInteger(c.promptVersion)||!Number.isInteger(c.graderVersion)||!Number.isSafeInteger(c.requested?.maxTokens)||c.requested.maxTokens<=0||!c.submitted)throw Error('Summary missing requested-condition metadata');
  // 同ラベルの別条件は別の測定候補として保持する。
  if(!deployments.has(s.label))deployments.set(s.label,[]);
  deployments.get(s.label).push(s);
 }
 for(const [label,ss] of deployments){
  const byAxis=axes.map(axis=>ss.filter(s=>s.axis===axis));
  if(byAxis.some(a=>!a.length)){excluded.push(`${label}: missing required axis summary`);continue;}
  // 各条件の組合せを別表にする。同じ軸・条件の重複は曖昧なので除外。
  const combinations=byAxis.reduce((acc,items)=>acc.flatMap(a=>items.map(s=>[...a,s])),[[]]);
  for(const pair of combinations){
   const reasons=[];
   for(const s of pair){
    if(ss.filter(t=>t.axis===s.axis&&comparisonKey(t)===comparisonKey(s)).length>1)reasons.push(`${s.axis}: duplicate summary`);
    if(s.missing!==0)reasons.push(`${s.axis}: missing=${s.missing}`);
    if(!s.errors||Object.values(s.errors).some(n=>n!==0))reasons.push(`${s.axis}: errors=${JSON.stringify(s.errors)}`);
    if(s.graded!==s.problemCount)reasons.push(`${s.axis}: graded=${s.graded}/${s.problemCount}`);
    if(!Number.isInteger(s.passed)||s.passed<0||s.passed>s.problemCount)reasons.push(`${s.axis}: invalid pass count`);
    if(s.axis==='doc_review'&&['precision','recall','f1'].some(k=>!Number.isFinite(s[k])||s[k]<0||s[k]>1))reasons.push('doc_review: missing or invalid micro metrics');
   }
   if(new Set(pair.map(s=>hash({systemHash:s.conditions.systemHash,promptVersion:s.conditions.promptVersion,graderVersion:s.conditions.graderVersion,requested:s.conditions.requested,settings:generationSettings(s.conditions)}))).size!==1)reasons.push('inconsistent requested settings across axes');
   if(new Set(pair.map(s=>`${s.model}|${s.backend}`)).size!==1)reasons.push('inconsistent model/backend across axes');
   if(reasons.length){excluded.push(`${label}: ${reasons.join('; ')}`);continue;}
   const k=hash(pair.map(comparisonKey));if(!groups.has(k))groups.set(k,[]);groups.get(k).push(pair);
  }
 }
 const tables=[...groups].map(([k,pairs])=>`Group ${k} (target conditions and submitted settings; ${pairs[0].map(s=>`${s.axis} v${s.axisVersion}: ${s.problemCount} problems`).join('; ')})\n\n| Deployment | Model | Backend route | Effective settings | reasoning_math pass/N | doc_review pass/N (perfect documents) | doc_review micro P | R (= exact-issue recall) | F1 | Errors |\n|---|---|---|---|---|---|---|---|---|---|\n`+
  pairs.map(pair=>{
   const [m,d]=pair;
   const route=s=>s.conditions.submitted?.route??s.conditions.effective?.route??s.backend;
   const settings=s=>s.backend==='claude'?'CLI default (output limit 4096 via env)':s.backend==='openai'?
    `temperature=${s.conditions.submitted.temperature}, top_p=${s.conditions.submitted.top_p}, seed=${s.conditions.submitted.seed}, max_tokens=${s.conditions.submitted.max_tokens}, thinking=${s.conditions.submitted.chat_template_kwargs?.enable_thinking===false?'off':'unspecified'}`:
    `mock (${s.conditions.submitted?.mode??s.conditions.effective?.mode??s.model})`;
   const display=fn=>{const values=pair.map(fn);return values[0]===values[1]?values[0]:pair.map((s,i)=>`${s.axis}: ${values[i]}`).join('; ');};
   return '| '+[m.label,m.model,display(route),display(settings),`${m.passed}/${m.problemCount}`,`${d.passed}/${d.problemCount}`,d.precision.toFixed(4),d.recall.toFixed(4),d.f1.toFixed(4),0].map(cell).join(' | ')+' |';
  }).join('\n')).join('\n\n');
 return (tables||'No eligible deployments.')+(excluded.length?'\n\nExcluded deployments (diagnostic):\n'+[...new Set(excluded)].map(s=>'- '+cell(s)).join('\n'):'')+'\n';
}
