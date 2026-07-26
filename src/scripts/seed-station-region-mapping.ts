import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { GeoJsonGeometry, RegionBoundary } from '../region/entities/region-boundary.entity';
import { RegionMapping } from '../region/entities/region-mapping.entity';
import { StationRegionMapping } from '../region/entities/station-region-mapping.entity';
import { Region } from '../region/entities/region.entity';
import { Station } from '../stations/entities/station.entity';

interface Point {
  lat: number;
  lng: number;
}

dotenv.config();

const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [Region, RegionMapping, RegionBoundary, Station, StationRegionMapping],
  synchronize: false,
});

function containsPoint(geometry: GeoJsonGeometry, point: Point): boolean {
  if (geometry.type === 'Polygon') {
    return isPointInPolygon(point, geometry.coordinates as number[][][]);
  }

  return (geometry.coordinates as number[][][][]).some((polygon) =>
    isPointInPolygon(point, polygon),
  );
}

function isPointInPolygon(point: Point, rings: number[][][]): boolean {
  const outerRing = rings[0];

  if (!outerRing || !isPointInRing(point, outerRing)) {
    return false;
  }

  return rings.slice(1).every((hole) => !isPointInRing(point, hole));
}

function isPointInRing(point: Point, ring: number[][]): boolean {
  let inside = false;

  for (
    let currentIndex = 0, previousIndex = ring.length - 1;
    currentIndex < ring.length;
    currentIndex += 1
  ) {
    const current = ring[currentIndex];
    const previous = ring[previousIndex];
    const currentLng = current[0];
    const currentLat = current[1];
    const previousLng = previous[0];
    const previousLat = previous[1];
    const intersects =
      currentLat > point.lat !== previousLat > point.lat &&
      point.lng <
        ((previousLng - currentLng) * (point.lat - currentLat)) / (previousLat - currentLat) +
          currentLng;

    if (intersects) {
      inside = !inside;
    }

    previousIndex = currentIndex;
  }

  return inside;
}

async function seed() {
  await AppDataSource.initialize();
  console.log('DB 연결 완료');

  const stationRepository = AppDataSource.getRepository(Station);
  const boundaryRepository = AppDataSource.getRepository(RegionBoundary);
  const mappingRepository = AppDataSource.getRepository(StationRegionMapping);
  const stations = await stationRepository.find();
  const boundaries = await boundaryRepository.find();
  const mappings: Pick<StationRegionMapping, 'stationId' | 'regionCode'>[] = [];

  for (const station of stations) {
    if (station.lat === null || station.lng === null) {
      continue;
    }

    const point = {
      lat: Number(station.lat),
      lng: Number(station.lng),
    };
    const matchedBoundary = boundaries.find((boundary) => containsPoint(boundary.geometry, point));

    if (matchedBoundary) {
      mappings.push({
        stationId: station.stationId,
        regionCode: matchedBoundary.regionCode,
      });
    }
  }

  await mappingRepository.clear();

  if (mappings.length > 0) {
    await mappingRepository.upsert(mappings, ['stationId', 'regionCode']);
  }

  console.log(`역-법정동 매핑 적재 완료: ${mappings.length}/${stations.length}`);
  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
