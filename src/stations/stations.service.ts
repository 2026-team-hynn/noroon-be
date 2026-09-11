import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Repository } from 'typeorm';
import { SearchStationsQueryDto } from './dto/search-stations-query.dto';
import { SearchStationsResponseDto, StationItemResponseDto } from './dto/station-response.dto';
import { Station } from './entities/station.entity';
import { toSupportedStationLines } from './station-line.util';

@Injectable()
export class StationsService {
  constructor(
    @InjectRepository(Station)
    private readonly stationsRepository: Repository<Station>,
  ) {}

  async searchStations(query: SearchStationsQueryDto): Promise<SearchStationsResponseDto> {
    const keyword = query.keyword?.trim();

    if (!keyword) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_KEYWORD',
          message: '검색어를 입력해주세요.',
        },
      });
    }

    const normalizedKeyword = this.normalizeKeyword(keyword);
    const stations = await this.stationsRepository.find({
      where: { stationName: Like(`%${normalizedKeyword}%`) },
      order: { stationName: 'ASC' },
      take: 20,
    });

    return {
      keyword,
      stations: stations.map((station) => this.toResponseDto(station, query)),
    };
  }

  private toResponseDto(station: Station, query: SearchStationsQueryDto): StationItemResponseDto {
    return {
      station_id: station.stationId,
      station_name: station.stationName,
      lines: toSupportedStationLines(station.lines),
      distance_km: this.calculateDistanceKm(station, query),
    };
  }

  private calculateDistanceKm(station: Station, query: SearchStationsQueryDto): number | null {
    if (
      query.lat === undefined ||
      query.lng === undefined ||
      station.lat === null ||
      station.lng === null
    ) {
      return null;
    }

    const stationLat = Number(station.lat);
    const stationLng = Number(station.lng);

    if (Number.isNaN(stationLat) || Number.isNaN(stationLng)) {
      return null;
    }

    const earthRadiusKm = 6371;
    const latDiff = this.toRadians(stationLat - query.lat);
    const lngDiff = this.toRadians(stationLng - query.lng);
    const originLat = this.toRadians(query.lat);
    const targetLat = this.toRadians(stationLat);

    const haversine =
      Math.sin(latDiff / 2) ** 2 +
      Math.cos(originLat) * Math.cos(targetLat) * Math.sin(lngDiff / 2) ** 2;

    const distance = 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));

    return Math.round(distance * 10) / 10;
  }

  private toRadians(value: number): number {
    return (value * Math.PI) / 180;
  }

  private normalizeKeyword(keyword: string): string {
    return keyword.endsWith('역') ? keyword.slice(0, -1) : keyword;
  }
}
