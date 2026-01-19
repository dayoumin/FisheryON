const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (res.error) throw res.error;
  return res.status;
}

function main() {
  const root = path.resolve(__dirname, '..');
  const script = path.join(root, 'lpsn-sync', 'process-data.js');

  // 1) Run processor
  const code = run(process.execPath, [script], { cwd: root });
  if (code !== 0) {
    console.error('process-data.js exited with code', code);
    process.exit(code);
  }

  // 2) Check outputs
  const processedDir = path.join(root, 'lpsn-sync', 'processed');
  const dataFile = path.join(processedDir, 'lpsn_data.json');
  const statsFile = path.join(processedDir, 'stats.json');
  const metaFile = path.join(processedDir, 'metadata.json');

  [dataFile, statsFile, metaFile].forEach(p => {
    if (!fs.existsSync(p)) {
      console.error('Missing output file:', p);
      process.exit(1);
    }
  });

  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  const stats = JSON.parse(fs.readFileSync(statsFile, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));

  console.log('Records:', data.length);
  console.log('Stats total_records:', stats.total_records);
  console.log('Metadata version:', meta.data_version);

  if (stats.total_records !== data.length) {
    console.error('Mismatch: stats.total_records != data.length');
    process.exit(1);
  }

  console.log('OK: process-data outputs are consistent.');
}

if (require.main === module) {
  main();
}

