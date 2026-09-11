import { spawnSync } from 'child_process';

interface BootstrapStep {
  name: string;
  script: string;
  productionArgs: string[];
  optional?: boolean;
}

const skipSnapshots =
  process.argv.includes('--skip-snapshots') || process.env.SKIP_REGION_SNAPSHOTS === 'true';
const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production';
const packageManager = process.platform === 'win32' ? 'yarn.cmd' : 'yarn';
const steps: BootstrapStep[] = [
  {
    name: '마이그레이션 실행',
    script: 'migration:run',
    productionArgs: [
      'node_modules/typeorm/cli.js',
      '-d',
      'dist/database/data-source.js',
      'migration:run',
    ],
  },
  {
    name: '지역 기본 데이터 적재',
    script: 'seed:region',
    productionArgs: ['dist/scripts/seed-region.js'],
  },
  {
    name: '지역 중심점 적재',
    script: 'seed:region-centers',
    productionArgs: ['dist/scripts/seed-region-centers.js'],
  },
  {
    name: '지역 경계 적재',
    script: 'seed:region-boundaries',
    productionArgs: ['dist/scripts/seed-region-boundaries.js'],
  },
  {
    name: '시군구 경계 적재',
    script: 'seed:sigungu-boundaries',
    productionArgs: ['dist/scripts/seed-sigungu-boundaries.js'],
  },
  {
    name: '지하철역 적재',
    script: 'seed:station',
    productionArgs: ['dist/scripts/seed-station.js'],
  },
  {
    name: '지역-역 매핑 적재',
    script: 'seed:station-region-mapping',
    productionArgs: ['dist/scripts/seed-station-region-mapping.js'],
  },
  {
    name: 'AI/ML 지역 스냅샷 적재',
    script: 'seed:region-snapshots',
    productionArgs: ['dist/scripts/seed-region-snapshots.js'],
    optional: skipSnapshots,
  },
];

function main(): void {
  console.log('===== noroon database bootstrap =====');

  steps.forEach((step) => {
    if (step.optional) {
      console.log(`skip: ${step.name} (${step.script})`);
      return;
    }

    runStep(step);
  });

  console.log('database bootstrap completed');
  console.log('=====================================');
}

function runStep(step: BootstrapStep): void {
  console.log(`start: ${step.name} (${step.script})`);

  const command = production ? process.execPath : packageManager;
  const args = production ? step.productionArgs : [step.script];
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit',
    shell: false,
  });

  if (result.status !== 0) {
    throw new Error(`${step.name} 실패: ${step.script}`);
  }

  console.log(`done: ${step.name}`);
}

main();
