import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as iconv from 'iconv-lite';
import { DataSource } from 'typeorm';
import { GeoJsonGeometry, RegionBoundary } from '../region/entities/region-boundary.entity';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { Region } from '../region/entities/region.entity';

interface DbfField {
  name: string;
  length: number;
  offset: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
}

interface Wgs84Point {
  lat: number;
  lng: number;
}

interface BoundarySeedRow {
  regionCode: string;
  geometry: GeoJsonGeometry;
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
  entities: [Region, RegionMapping, RegionBoundary],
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

function parseShapefileGeometries(filePath: string): GeoJsonGeometry[] {
  const buffer = fs.readFileSync(filePath);
  const geometries: GeoJsonGeometry[] = [];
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

    geometries.push(parsePolygonGeometry(buffer, contentOffset));
    offset = contentOffset + contentLength;
  }

  return geometries;
}

function parsePolygonGeometry(buffer: Buffer, contentOffset: number): GeoJsonGeometry {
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

  const rings = parts.map((start, partIndex) => {
    const end = parts[partIndex + 1] ?? points.length;

    return closeRing(points.slice(start, end).map((point) => toCoordinate(toWgs84(point))));
  });

  if (rings.length === 1) {
    return {
      type: 'Polygon',
      coordinates: rings,
    };
  }

  return {
    type: 'MultiPolygon',
    coordinates: rings.map((ring) => [ring]),
  };
}

function closeRing(ring: number[][]): number[][] {
  const first = ring[0];
  const last = ring[ring.length - 1];

  if (!first || !last) {
    return ring;
  }

  if (first[0] === last[0] && first[1] === last[1]) {
    return ring;
  }

  return [...ring, first];
}

function toCoordinate(point: Wgs84Point): number[] {
  return [Number(point.lng.toFixed(7)), Number(point.lat.toFixed(7))];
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

function loadLegalDongBoundaries(): BoundarySeedRow[] {
  const dbfPath = path.join(SEOUL_LEGAL_DONG_DIR, `${SEOUL_LEGAL_DONG_BASENAME}.dbf`);
  const shpPath = path.join(SEOUL_LEGAL_DONG_DIR, `${SEOUL_LEGAL_DONG_BASENAME}.shp`);
  const regionCodes = parseDbfLegalDongCodes(dbfPath);
  const geometries = parseShapefileGeometries(shpPath);

  if (regionCodes.length !== geometries.length) {
    throw new Error(`DBF/SHP 레코드 수가 다릅니다: ${regionCodes.length}/${geometries.length}`);
  }

  return regionCodes.map((regionCode, index) => ({
    regionCode,
    geometry: geometries[index],
  }));
}

async function seed() {
  await AppDataSource.initialize();
  console.log('DB 연결 완료');

  const boundaryRepository = AppDataSource.getRepository(RegionBoundary);
  const boundaries = loadLegalDongBoundaries();
  const CHUNK = 100;

  for (let index = 0; index < boundaries.length; index += CHUNK) {
    await boundaryRepository.upsert(boundaries.slice(index, index + CHUNK), ['regionCode']);
    process.stdout.write(
      `\r법정동 경계 적재: ${Math.min(index + CHUNK, boundaries.length)}/${boundaries.length}`,
    );
  }

  console.log('\n법정동 경계 적재 완료');
  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
