const fs = require('fs');
const data = JSON.parse(fs.readFileSync('./scripts/lpsn-sync/processed/lpsn_data.json', 'utf8'));

// 다양한 reference 샘플
console.log('=== Reference 샘플 ===\n');
const samples = data.filter(d => d.reference).slice(0, 10);
samples.forEach((item, i) => {
  console.log(`${i+1}. ${item.scientific_name}`);
  console.log(`   길이: ${item.reference.length}자`);
  console.log(`   내용: ${item.reference.substring(0, 150)}${item.reference.length > 150 ? '...' : ''}`);
  console.log('');
});

// 길이 통계
const lengths = data.filter(d => d.reference).map(d => d.reference.length);
console.log('\n=== Reference 길이 통계 ===');
console.log(`평균: ${Math.round(lengths.reduce((a,b) => a+b, 0) / lengths.length)}자`);
console.log(`최대: ${Math.max(...lengths)}자`);
console.log(`최소: ${Math.min(...lengths)}자`);