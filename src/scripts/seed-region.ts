import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { Region } from '../region/entities/region.entity';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { parseBeopjeong } from './parse-beopjeong';
import { parseMapping } from './parse-mapping';

dotenv.config();

const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [Region, RegionMapping],
  synchronize: true, // 시드 실행 시에만 true — 테이블 자동 생성
});

async function seed() {
  await AppDataSource.initialize();
  console.log('DB 연결 완료');

  const regionRepo = AppDataSource.getRepository(Region);
  const mappingRepo = AppDataSource.getRepository(RegionMapping);

  // ── 1. region 테이블 적재 ──────────────────────────────
  console.log('법정동 파싱 중...');
  const beopjeongRows = parseBeopjeong();
  console.log(`파싱 완료: ${beopjeongRows.length}개`);

  const regions = beopjeongRows.map((r) =>
    regionRepo.create({
      regionCode: r.regionCode,
      regionName: r.regionName,
      sigunguCode: r.sigunguCode,
      sigunguName: r.sigunguName,
      sidoCode: r.sidoCode,
      sidoName: r.sidoName,
    }),
  );

  // 청크 단위로 upsert (중복 실행 안전)
  const CHUNK = 500;
  for (let i = 0; i < regions.length; i += CHUNK) {
    await regionRepo.upsert(regions.slice(i, i + CHUNK), ['regionCode']);
    process.stdout.write(
      `\rregion 적재: ${Math.min(i + CHUNK, regions.length)}/${regions.length}`,
    );
  }
  console.log('\nregion 적재 완료');

  // ── 2. region_mapping 테이블 적재 ─────────────────────
  console.log('매핑 파싱 중...');
  const mappingRows = parseMapping();
  console.log(`파싱 완료: ${mappingRows.length}개`);

  // region에 존재하는 코드만 필터 (FK 오류 방지)
  const validRegionCodes = new Set(regions.map((r) => r.regionCode));
  const validMappings = mappingRows.filter((m) =>
    validRegionCodes.has(m.regionCode),
  );
  console.log(
    `유효 매핑: ${validMappings.length}개 (제외: ${mappingRows.length - validMappings.length}개)`,
  );

  const mappings = validMappings.map((m) =>
    mappingRepo.create({
      regionCode: m.regionCode,
      adminCode: m.adminCode,
      adminName: m.adminName,
    }),
  );

  for (let i = 0; i < mappings.length; i += CHUNK) {
    await mappingRepo.upsert(mappings.slice(i, i + CHUNK), [
      'regionCode',
      'adminCode',
    ]);
    process.stdout.write(
      `\rmapping 적재: ${Math.min(i + CHUNK, mappings.length)}/${mappings.length}`,
    );
  }
  console.log('\nmapping 적재 완료');

  await AppDataSource.destroy();
  console.log('완료!');
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
