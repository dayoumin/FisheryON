const path = require('path');
const fs = require('fs');
const dataPath = path.resolve(__dirname, '..', 'lpsn-sync', 'processed', 'lpsn_data.json');
if (!fs.existsSync(dataPath)) {
  console.error('Processed data file not found:', dataPath);
  process.exit(1);
}
const data = require(dataPath);

// Risk group이 있는 데이터 찾기
const withRiskGroup = data.filter(item => item.risk_group && item.risk_group > 0);
console.log('Total records:', data.length);
console.log('Records with risk_group:', withRiskGroup.length);
console.log('\nSample with risk_group:');
if (withRiskGroup.length > 0) {
  const sample = withRiskGroup[0];
  console.log(JSON.stringify(sample, null, 2));
}

// 어떤 필드들이 실제로 값을 가지고 있는지 확인
const fieldStats = {};
data.forEach(item => {
  Object.keys(item).forEach(key => {
    if (!fieldStats[key]) fieldStats[key] = 0;
    if (item[key] && item[key] !== '') fieldStats[key]++;
  });
});

console.log('\nField statistics:');
Object.entries(fieldStats).sort((a, b) => b[1] - a[1]).forEach(([field, count]) => {
  console.log(`${field}: ${count} (${(count/data.length*100).toFixed(1)}%)`);
});
