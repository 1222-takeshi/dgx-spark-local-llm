import assert from 'node:assert/strict';
import {suites} from './problems.mjs';
import {validateProblems,grade} from './grading.mjs';
import {mock} from './backends.mjs';
assert.equal(validateProblems(),true);
for(const ps of Object.values(suites))for(const p of ps){
 assert.equal(grade(p,mock(p,'perfect')).status,'pass',p.id);
 assert.equal(grade(p,mock(p,'partial')).status,'wrong',p.id);
 assert.equal(grade(p,mock(p,'malformed')).status,'parse_error',p.id);
}
console.log('SELFTEST PASSED: reasoning_math=24 doc_review=16; perfect/partial/malformed');
