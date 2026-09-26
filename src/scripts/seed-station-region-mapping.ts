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

interface StationPoint {
  stationId: string;
  point: Point;
}

const BOUNDARY_BUFFER_KM = 0.2;
const EMPTY_REGION_RADIUS_KM = 3;
const EMPTY_REGION_MAX_STATIONS = 3;
const KM_PER_LATITUDE_DEGREE = 110.574;
const KM_PER_LONGITUDE_DEGREE = 111.32;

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

function getPolygons(geometry: GeoJsonGeometry): number[][][][] {
  if (geometry.type === 'Polygon') {
    return [geometry.coordinates as number[][][]];
  }

  return geometry.coordinates as number[][][][];
}

function calculateDistanceKm(from: Point, to: Point): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const fromLat = toRadians(from.lat);
  const toLat = toRadians(to.lat);
  const haversine =
    Math.sin(dLat / 2) ** 2 + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function calculateBoundaryDistanceKm(geometry: GeoJsonGeometry, point: Point): number {
  let minDistanceKm = Number.POSITIVE_INFINITY;

  for (const polygon of getPolygons(geometry)) {
    for (const ring of polygon) {
      for (let index = 0; index < ring.length - 1; index += 1) {
        minDistanceKm = Math.min(
          minDistanceKm,
          calculateSegmentDistanceKm(point, ring[index], ring[index + 1]),
        );
      }
    }
  }

  return minDistanceKm;
}

function calculateSegmentDistanceKm(
  point: Point,
  startCoordinate: number[],
  endCoordinate: number[],
): number {
  const start = toLocalCoordinateKm(point, startCoordinate);
  const end = toLocalCoordinateKm(point, endCoordinate);
  const segmentX = end.x - start.x;
  const segmentY = end.y - start.y;
  const segmentLengthSquared = segmentX ** 2 + segmentY ** 2;

  if (segmentLengthSquared === 0) {
    return Math.sqrt(start.x ** 2 + start.y ** 2);
  }

  const projectionRatio = Math.max(
    0,
    Math.min(1, -(start.x * segmentX + start.y * segmentY) / segmentLengthSquared),
  );
  const closestX = start.x + projectionRatio * segmentX;
  const closestY = start.y + projectionRatio * segmentY;

  return Math.sqrt(closestX ** 2 + closestY ** 2);
}

function toLocalCoordinateKm(origin: Point, coordinate: number[]): { x: number; y: number } {
  const lng = coordinate[0];
  const lat = coordinate[1];

  return {
    x: (lng - origin.lng) * KM_PER_LONGITUDE_DEGREE * Math.cos(toRadians(origin.lat)),
    y: (lat - origin.lat) * KM_PER_LATITUDE_DEGREE,
  };
}

async function seed() {
  await AppDataSource.initialize();
  console.log('DB 연결 완료');

  const regionRepository = AppDataSource.getRepository(Region);
  const stationRepository = AppDataSource.getRepository(Station);
  const boundaryRepository = AppDataSource.getRepository(RegionBoundary);
  const mappingRepository = AppDataSource.getRepository(StationRegionMapping);
  const stations = await stationRepository.find();
  const regions = await regionRepository.find();
  const boundaries = await boundaryRepository.find();
  const regionMap = new Map(regions.map((region) => [region.regionCode, region]));
  const stationPoints: StationPoint[] = stations
    .filter((station) => station.lat !== null && station.lng !== null)
    .map((station) => ({
      stationId: station.stationId,
      point: {
        lat: Number(station.lat),
        lng: Number(station.lng),
      },
    }));
  const mappingKeySet = new Set<string>();
  const stationIdsByRegion = new Map<string, Set<string>>();
  let containedMappingCount = 0;
  let boundaryMappingCount = 0;
  let fallbackMappingCount = 0;
  let fallbackRegionCount = 0;

  const addMapping = (regionCode: string, stationId: string): boolean => {
    const key = `${regionCode}:${stationId}`;

    if (mappingKeySet.has(key)) {
      return false;
    }

    mappingKeySet.add(key);

    if (!stationIdsByRegion.has(regionCode)) {
      stationIdsByRegion.set(regionCode, new Set<string>());
    }

    stationIdsByRegion.get(regionCode)?.add(stationId);

    return true;
  };

  for (const station of stationPoints) {
    for (const boundary of boundaries) {
      if (containsPoint(boundary.geometry, station.point)) {
        containedMappingCount += addMapping(boundary.regionCode, station.stationId) ? 1 : 0;
      }
    }
  }

  for (const boundary of boundaries) {
    for (const station of stationPoints) {
      if (calculateBoundaryDistanceKm(boundary.geometry, station.point) <= BOUNDARY_BUFFER_KM) {
        boundaryMappingCount += addMapping(boundary.regionCode, station.stationId) ? 1 : 0;
      }
    }
  }

  for (const boundary of boundaries) {
    if ((stationIdsByRegion.get(boundary.regionCode)?.size ?? 0) > 0) {
      continue;
    }

    const region = regionMap.get(boundary.regionCode);

    if (!region?.centerLat || !region.centerLng) {
      continue;
    }

    const center = {
      lat: Number(region.centerLat),
      lng: Number(region.centerLng),
    };
    const fallbackStations = stationPoints
      .map((station) => ({
        stationId: station.stationId,
        distanceKm: calculateDistanceKm(center, station.point),
      }))
      .filter((station) => station.distanceKm <= EMPTY_REGION_RADIUS_KM)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, EMPTY_REGION_MAX_STATIONS);

    if (fallbackStations.length > 0) {
      fallbackRegionCount += 1;
    }

    for (const station of fallbackStations) {
      fallbackMappingCount += addMapping(boundary.regionCode, station.stationId) ? 1 : 0;
    }
  }

  const mappings = [...mappingKeySet].map((key) => {
    const [regionCode, stationId] = key.split(':');

    return {
      stationId,
      regionCode,
    };
  });

  await mappingRepository.clear();

  if (mappings.length > 0) {
    await mappingRepository.upsert(mappings, ['stationId', 'regionCode']);
  }

  console.log(`내부 포함 매핑: ${containedMappingCount}`);
  console.log(`경계 ${BOUNDARY_BUFFER_KM * 1000}m 근접 추가 매핑: ${boundaryMappingCount}`);
  console.log(
    `역 없는 법정동 fallback 추가 매핑: ${fallbackMappingCount} (${fallbackRegionCount}개 법정동)`,
  );
  console.log(`역-법정동 매핑 적재 완료: ${mappings.length}/${stationPoints.length}`);
  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
