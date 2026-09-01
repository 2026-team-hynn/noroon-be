import { spawnSync } from 'child_process';

interface BootstrapStep {
  name: string;
  script: string;
  optional?: boolean;
}

const skipSnapshots =
  process.argv.includes('--skip-snapshots') || process.env.SKIP_REGION_SNAPSHOTS === 'true';
const packageManager = process.platform === 'win32' ? 'yarn.cmd' : 'yarn';
const steps: BootstrapStep[] = [
  { name: '마이그레이션 실행', script: 'migration:run' },
  { name: '지역 기본 데이터 적재', script: 'seed:region' },
  { name: '지역 중심점 적재', script: 'seed:region-centers' },
  { name: '지역 경계 적재', script: 'seed:region-boundaries' },
  { name: '지하철역 적재', script: 'seed:station' },
  { name: '지역-역 매핑 적재', script: 'seed:station-region-mapping' },
  { name: 'AI/ML 지역 스냅샷 적재', script: 'seed:region-snapshots', optional: skipSnapshots },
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

  const result = spawnSync(packageManager, [step.script], {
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
