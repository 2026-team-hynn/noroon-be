import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as iconv from 'iconv-lite';
import { parse } from 'csv-parse/sync';
import { DataSource } from 'typeorm';
import { Station } from '../stations/entities/station.entity';

interface StationSeedRow {
  stationId: string;
  stationName: string;
  lines: string[];
  lat: string | null;
  lng: string | null;
}

interface StationMasterRow {
  stationId: string;
  stationName: string;
  line: string;
  lat: string;
  lng: string;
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
  const rows: StationMasterRow[] = parse(content, {
    columns: ['stationId', 'stationName', 'line', 'lat', 'lng'],
    from_line: 2,
    skip_empty_lines: true,
    trim: true,
  });

  const stationMap = new Map<string, StationMasterRow[]>();

  for (const row of rows) {
    const stationName = normalizeStationName(String(row.stationName ?? ''));
    const line = String(row.line ?? '');

    if (!stationName || !line) {
      continue;
    }

    const stationRows = stationMap.get(stationName) ?? [];
    stationRows.push(row);
    stationMap.set(stationName, stationRows);
  }

  return Array.from(stationMap.entries()).map(([stationName, stationRows]) => {
    const sortedRows = [...stationRows].sort((a, b) => a.stationId.localeCompare(b.stationId));
    const representative = sortedRows[0];
    const lines = Array.from(new Set(sortedRows.map((row) => row.line))).sort();

    return {
      stationId: `station_${representative.stationId}`,
      stationName,
      lines,
      lat: representative.lat || null,
      lng: representative.lng || null,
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
