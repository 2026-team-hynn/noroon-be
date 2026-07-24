import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as iconv from 'iconv-lite';
import { parse } from 'csv-parse/sync';
import { DataSource } from 'typeorm';
import { Station } from '../stations/entities/station.entity';

interface StationCsvRow {
  역사_ID: string;
  역사명: string;
  호선: string;
  위도: string;
  경도: string;
}

interface StationSeedRow {
  stationId: string;
  stationName: string;
  lines: string[];
  lat: string | null;
  lng: string | null;
}

dotenv.config();

const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [Station],
  synchronize: false,
});

function parseStations(): StationSeedRow[] {
  const filePath = path.join(process.cwd(), 'data', '서울시_역사마스터_정보.csv');
  const buffer = fs.readFileSync(filePath);
  const content = iconv.decode(buffer, 'cp949');
  const rows = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as StationCsvRow[];

  const stationMap = new Map<string, StationCsvRow[]>();

  for (const row of rows) {
    const stationName = normalizeStationName(row.역사명);

    if (!stationName || !row.호선) {
      continue;
    }

    const stationRows = stationMap.get(stationName) ?? [];
    stationRows.push(row);
    stationMap.set(stationName, stationRows);
  }

  return Array.from(stationMap.entries()).map(([stationName, stationRows]) => {
    const sortedRows = [...stationRows].sort((a, b) => a.역사_ID.localeCompare(b.역사_ID));
    const representative = sortedRows[0];
    const lines = Array.from(new Set(sortedRows.map((row) => row.호선))).sort();

    return {
      stationId: `station_${representative.역사_ID}`,
      stationName,
      lines,
      lat: representative.위도 || null,
      lng: representative.경도 || null,
    };
  });
}

function normalizeStationName(name: string): string {
  const trimmedName = name.trim().replace(/\([^)]*\)/g, '');

  if (!trimmedName) {
    return '';
  }

  return trimmedName.endsWith('역') ? trimmedName : `${trimmedName}역`;
}

async function seed() {
  await AppDataSource.initialize();
  console.log('DB 연결 완료');

  const stationRepository = AppDataSource.getRepository(Station);
  const stations = parseStations();

  const CHUNK = 500;
  for (let i = 0; i < stations.length; i += CHUNK) {
    await stationRepository.upsert(stations.slice(i, i + CHUNK), ['stationId']);
    process.stdout.write(
      `\rstation 적재: ${Math.min(i + CHUNK, stations.length)}/${stations.length}`,
    );
  }

  console.log('\nstation 적재 완료');
  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
