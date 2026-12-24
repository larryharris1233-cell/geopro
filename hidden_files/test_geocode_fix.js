#!/usr/bin/env node
/*
 * Build #37 (item 6) — exercise the REAL parseUsAddress + matchLevel
 * extracted from app/(tabs)/map.tsx against the two recorded live
 * Nominatim candidates for "3000 S Ashland Ave, Chicago, IL"
 * (live repro, Nov 22, 2026 ~9:32 PM CT):
 *   - WRONG: 3000 North Ashland Avenue, 41.9362117,-87.6688215 (60657)
 *   - RIGHT: 3000-3002 South Ashland Avenue (Anthony Marano Co),
 *            41.8400214,-87.6686686 (60608), house_number "3000-3002"
 */
const fs = require('fs');
const src = fs.readFileSync(
  '/home/hatch/workspace/trucker-app/geopro/app/(tabs)/map.tsx',
  'utf8',
);

function extract(name, srcText) {
  const start = srcText.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`not found: ${name}`);
  let i = srcText.indexOf('{', start);
  let depth = 0;
  for (let j = i; j < srcText.length; j++) {
    if (srcText[j] === '{') depth++;
    else if (srcText[j] === '}') {
      depth--;
      if (depth === 0) return srcText.slice(start, j + 1);
    }
  }
  throw new Error(`unbalanced: ${name}`);
}

// STATE_NAME_BY_CODE const (referenced by matchLevel)
const snbcStart = src.indexOf('const STATE_NAME_BY_CODE');
const snbcEnd = src.indexOf('\n  };', snbcStart) + 4;
let snbc = src.slice(snbcStart, snbcEnd);
snbc = snbc.replace(/: Record<string, string>/, '');

const parse = extract('parseUsAddress', src);
const match = extract('matchLevel', src);

// Transpile the REAL TS sources with the repo's own TypeScript,
// then eval — no hand-stripped annotations to drift from the code.
const ts = require('/home/hatch/workspace/trucker-app/geopro/node_modules/typescript');
const js = ts.transpileModule(`${snbc}\n${parse}\n${match}`, {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
}).outputText;
const { parseUsAddress, matchLevel } = eval(
  `${js}\n;({ parseUsAddress, matchLevel });`,
);

const want = parseUsAddress('3000 S Ashland Ave, Chicago, IL');
console.log('parsed:', JSON.stringify(want));

const north = {
  display_name: '3000 North Ashland Avenue, Chicago, IL 60657, United States',
  road: 'North Ashland Avenue',
  city: 'Chicago',
  state: 'Illinois',
  postcode: '60657',
  house_number: '3000',
  lat: 41.9362117,
  lon: -87.6688215,
};
const south = {
  display_name:
    'Anthony Marano Co, 3000-3002 South Ashland Avenue, Chicago, IL 60608, United States',
  road: 'South Ashland Avenue',
  city: 'Chicago',
  state: 'Illinois',
  postcode: '60608',
  house_number: '3000-3002',
  lat: 41.8400214,
  lon: -87.6686686,
};

function rank(it) {
  const lvl = matchLevel(
    it.display_name,
    want,
    it.road,
    it.city,
    it.state,
    it.postcode,
    it.house_number,
  );
  return lvl;
}

const nLvl = rank(north);
const sLvl = rank(south);
console.log(`North candidate (WRONG side): matchLevel = ${nLvl}`);
console.log(`South candidate (CORRECT):    matchLevel = ${sLvl}`);

const structuredStreet = `${want.house} ${want.streetQuery}`;
console.log(`structured Nominatim street param: "${structuredStreet}"`);

let ok = true;
if (nLvl !== null) { console.log('FAIL: North candidate must be a hard miss (null)'); ok = false; }
if (sLvl !== 'exact') { console.log('FAIL: South candidate must rank exact'); ok = false; }
if (!structuredStreet.includes('S ASHLAND')) { console.log('FAIL: structured query lost the directional'); ok = false; }

// Regression checks: ordinary addresses must still parse/rank as before.
const w2 = parseUsAddress('904 Edwards Dr, Lebanon, IN 46052');
console.log('regression parse (904 Edwards Dr):', JSON.stringify(w2));
if (w2.streetDir !== null || w2.streetQuery !== 'EDWARDS DR' || w2.house !== '904') {
  console.log('FAIL: regression parse changed'); ok = false;
}
const w3 = parseUsAddress('200 N Banquet Dr, Marshall, MO');
console.log('regression parse (200 N Banquet Dr):', JSON.stringify(w3));
if (w3.streetDir !== 'N' || w3.streetQuery !== 'N BANQUET DR') {
  console.log('FAIL: regression parse (directional street)'); ok = false;
}

console.log(ok ? '\nALL CHECKS PASSED' : '\nCHECKS FAILED');
process.exit(ok ? 0 : 1);
