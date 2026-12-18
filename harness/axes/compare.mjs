import {readFileSync} from 'node:fs';
import {comparisonTable} from './grading.mjs';
const files=process.argv.slice(2);
if(!files.length)throw Error('Usage: node harness/axes/compare.mjs <summary.json> ...');
const summaries=files.map(f=>JSON.parse(readFileSync(f,'utf8')));
for(const s of summaries)if(!s.axis||!s.axisVersion||!s.problemHash||!Number.isInteger(s.problemCount)||!s.conditions)throw Error('Summary missing comparison metadata');
console.log(comparisonTable(summaries));
