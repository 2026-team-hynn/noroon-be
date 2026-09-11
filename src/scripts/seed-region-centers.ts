import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as iconv from 'iconv-lite';
import { DataSource } from 'typeorm';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { Region } from '../region/entities/region.entity';

interface DbfField {
  name: string;
  length: number;
  offset: number;
}

interface LegalDongRecord {
  regionCode: string;
  centerLat: string;
  centerLng: string;
}

interface ProjectedPoint {
  x: number;
  y: number;
}

interface Wgs84Point {
  lat: number;
  lng: number;
}

dotenv.config();

const SEOUL_LEGAL_DONG_DIR = path.join(process.cwd(), 'data', 'LSMD_ADM_SECT_UMD_서울');
const SEOUL_LEGAL_DONG_BASENAME = 'LSMD_ADM_SECT_UMD_11_202607';

const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [Region, RegionMapping],
  synchronize: false,
});

function parseDbfLegalDongCodes(filePath: string): string[] {
  const buffer = fs.readFileSync(filePath);
  const recordCount = buffer.readUInt32LE(4);
  const headerLength = buffer.readUInt16LE(8);
  const recordLength = buffer.readUInt16LE(10);
  const fields: DbfField[] = [];

  let descriptorOffset = 32;
  let fieldValueOffset = 0;

  while (buffer[descriptorOffset] !== 0x0d) {
    const name = iconv
      .decode(buffer.subarray(descriptorOffset, descriptorOffset + 11), 'ascii')
      .replace(/\0.*$/g, '')
      .trim();
    const length = buffer[descriptorOffset + 16];

    fields.push({ name, length, offset: fieldValueOffset });
    fieldValueOffset += length;
    descriptorOffset += 32;
  }

  const emdCodeField = fields.find((field) => field.name === 'EMD_CD');

  if (!emdCodeField) {
    throw new Error('EMD_CD 컬럼을 찾을 수 없습니다.');
  }

  const codes: string[] = [];

  for (let index = 0; index < recordCount; index += 1) {
    const recordOffset = headerLength + index * recordLength;

    if (buffer[recordOffset] === 0x2a) {
      continue;
    }

    const valueOffset = recordOffset + 1 + emdCodeField.offset;
    const emdCode = iconv
      .decode(buffer.subarray(valueOffset, valueOffset + emdCodeField.length), 'cp949')
      .trim();

    codes.push(`${emdCode}00`);
  }

  return codes;
}

function parseShapefileCenters(filePath: string): Wgs84Point[] {
  const buffer = fs.readFileSync(filePath);
  const centers: Wgs84Point[] = [];
  let offset = 100;

  while (offset < buffer.length) {
    const contentLength = buffer.readInt32BE(offset + 4) * 2;
    const contentOffset = offset + 8;
    const shapeType = buffer.readInt32LE(contentOffset);

    if (shapeType === 0) {
      offset = contentOffset + contentLength;
      continue;
    }

    if (![5, 15, 25].includes(shapeType)) {
      throw new Error(`지원하지 않는 SHP 타입입니다: ${shapeType}`);
    }

    const numParts = buffer.readInt32LE(contentOffset + 36);
    const numPoints = buffer.readInt32LE(contentOffset + 40);
    const partsOffset = contentOffset + 44;
    const pointsOffset = partsOffset + numParts * 4;
    const parts: number[] = [];

    for (let partIndex = 0; partIndex < numParts; partIndex += 1) {
      parts.push(buffer.readInt32LE(partsOffset + partIndex * 4));
    }

    const points: ProjectedPoint[] = [];

    for (let pointIndex = 0; pointIndex < numPoints; pointIndex += 1) {
      const pointOffset = pointsOffset + pointIndex * 16;

      points.push({
        x: buffer.readDoubleLE(pointOffset),
        y: buffer.readDoubleLE(pointOffset + 8),
      });
    }

    centers.push(toWgs84(calculatePolygonCentroid(points, parts)));
    offset = contentOffset + contentLength;
  }

  return centers;
}

function calculatePolygonCentroid(points: ProjectedPoint[], parts: number[]): ProjectedPoint {
  let weightedArea = 0;
  let weightedX = 0;
  let weightedY = 0;

  for (let partIndex = 0; partIndex < parts.length; partIndex += 1) {
    const start = parts[partIndex];
    const end = parts[partIndex + 1] ?? points.length;
    const ring = points.slice(start, end);

    if (ring.length < 3) {
      continue;
    }

    const centroid = calculateRingCentroid(ring);
    weightedArea += centroid.area;
    weightedX += centroid.x * centroid.area;
    weightedY += centroid.y * centroid.area;
  }

  if (Math.abs(weightedArea) < Number.EPSILON) {
    return calculateAveragePoint(points);
  }

  return {
    x: weightedX / weightedArea,
    y: weightedY / weightedArea,
  };
}

function calculateRingCentroid(ring: ProjectedPoint[]): ProjectedPoint & { area: number } {
  let doubleArea = 0;
  let centroidX = 0;
  let centroidY = 0;

  for (let index = 0; index < ring.length; index += 1) {
    const current = ring[index];
    const next = ring[(index + 1) % ring.length];
    const cross = current.x * next.y - next.x * current.y;

    doubleArea += cross;
    centroidX += (current.x + next.x) * cross;
    centroidY += (current.y + next.y) * cross;
  }

  const area = doubleArea / 2;

  if (Math.abs(area) < Number.EPSILON) {
    const average = calculateAveragePoint(ring);

    return { ...average, area: 0 };
  }

  return {
    x: centroidX / (3 * doubleArea),
    y: centroidY / (3 * doubleArea),
    area,
  };
}

function calculateAveragePoint(points: ProjectedPoint[]): ProjectedPoint {
  const sum = points.reduce(
    (accumulator, point) => ({
      x: accumulator.x + point.x,
      y: accumulator.y + point.y,
    }),
    { x: 0, y: 0 },
  );

  return {
    x: sum.x / points.length,
    y: sum.y / points.length,
  };
}

function toWgs84(point: ProjectedPoint): Wgs84Point {
  const a = 6378137;
  const inverseFlattening = 298.257222101;
  const f = 1 / inverseFlattening;
  const e2 = f * (2 - f);
  const ep2 = e2 / (1 - e2);
  const latitudeOfOrigin = toRadians(38);
  const centralMeridian = toRadians(127);
  const falseEasting = 200000;
  const falseNorthing = 600000;
  const scaleFactor = 1;

  const meridionalOrigin = meridionalArc(latitudeOfOrigin, a, e2);
  const meridional = meridionalOrigin + (point.y - falseNorthing) / scaleFactor;
  const mu = meridional / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const footprintLatitude =
    mu +
    ((3 * e1) / 2) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);

  const sinFootprint = Math.sin(footprintLatitude);
  const cosFootprint = Math.cos(footprintLatitude);
  const tanFootprint = Math.tan(footprintLatitude);
  const n1 = a / Math.sqrt(1 - e2 * sinFootprint ** 2);
  const r1 = (n1 * (1 - e2)) / (1 - e2 * sinFootprint ** 2);
  const t1 = tanFootprint ** 2;
  const c1 = ep2 * cosFootprint ** 2;
  const d = (point.x - falseEasting) / (n1 * scaleFactor);

  const latitude =
    footprintLatitude -
    ((n1 * tanFootprint) / r1) *
      (d ** 2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * ep2) * d ** 4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * ep2 - 3 * c1 ** 2) * d ** 6) / 720);

  const longitude =
    centralMeridian +
    (d -
      ((1 + 2 * t1 + c1) * d ** 3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 ** 2 + 8 * ep2 + 24 * t1 ** 2) * d ** 5) / 120) /
      cosFootprint;

  return {
    lat: toDegrees(latitude),
    lng: toDegrees(longitude),
  };
}

function meridionalArc(latitude: number, a: number, e2: number): number {
  return (
    a *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * latitude -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * latitude) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * latitude) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * latitude))
  );
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function loadLegalDongCenters(): LegalDongRecord[] {
  const dbfPath = path.join(SEOUL_LEGAL_DONG_DIR, `${SEOUL_LEGAL_DONG_BASENAME}.dbf`);
  const shpPath = path.join(SEOUL_LEGAL_DONG_DIR, `${SEOUL_LEGAL_DONG_BASENAME}.shp`);
  const regionCodes = parseDbfLegalDongCodes(dbfPath);
  const centers = parseShapefileCenters(shpPath);

  if (regionCodes.length !== centers.length) {
    throw new Error(`DBF/SHP 레코드 수가 다릅니다: ${regionCodes.length}/${centers.length}`);
  }

  return regionCodes.map((regionCode, index) => ({
    regionCode,
    centerLat: centers[index].lat.toFixed(7),
    centerLng: centers[index].lng.toFixed(7),
  }));
}

async function seed() {
  await AppDataSource.initialize();
  console.log('DB 연결 완료');

  const regionRepository = AppDataSource.getRepository(Region);
  const records = loadLegalDongCenters();
  let updatedCount = 0;

  for (const record of records) {
    const result = await regionRepository.update(
      { regionCode: record.regionCode },
      {
        centerLat: record.centerLat,
        centerLng: record.centerLng,
      },
    );

    updatedCount += result.affected ?? 0;
  }

  console.log(`법정동 중심좌표 적재 완료: ${updatedCount}/${records.length}`);
  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
