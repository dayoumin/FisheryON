import { KOREA_FILTER_KEYWORDS } from '../app/config/first-record';

const tests = [
  ['First record from Korean waters', true],
  ['Fish fauna of Jeju Island', true],
  ['Biodiversity in the Sea of Japan', true],
  ['Fishes of Chosen historical', true],
  ['New species from Corea waters', true],
  ['Yellow Sea fish community', true],
  ['Ulleungdo marine life', true],
  ['Fish diversity in Tsushima', false],
  ['Marine biology of Hokkaido', false],
  ['Taiwan Strait fishes', false],
];

console.log('Keywords:', KOREA_FILTER_KEYWORDS.length);
console.log(KOREA_FILTER_KEYWORDS.join(', '));
console.log('');

let pass = 0;
let fail = 0;

for (const [title, shouldMatch] of tests) {
  const text = (title as string).toLowerCase();
  const matched = KOREA_FILTER_KEYWORDS.some(k => text.includes(k.toLowerCase()));
  
  if (shouldMatch === matched) {
    console.log('PASS:', title);
    pass++;
  } else {
    console.log('FAIL:', title, shouldMatch ? '-> not matched!' : '-> false positive!');
    fail++;
  }
}

console.log('');
console.log('Result:', pass, '/', pass + fail);
