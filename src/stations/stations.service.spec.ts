import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Station } from './entities/station.entity';
import { StationsService } from './stations.service';

describe('StationsService', () => {
  let service: StationsService;
  let stationsRepository: jest.Mocked<Pick<Repository<Station>, 'find'>>;

  beforeEach(() => {
    stationsRepository = {
      find: jest.fn(),
    };

    service = new StationsService(stationsRepository as unknown as Repository<Station>);
  });

  it('searches stations by keyword', async () => {
    stationsRepository.find.mockResolvedValue([
      {
        stationId: 'station_001',
        stationName: '서울역',
        lines: ['1', '4', '경의중앙', '공항철도'],
        lat: '37.5546480',
        lng: '126.9725590',
      } as Station,
    ]);

    await expect(
      service.searchStations({
        keyword: '서울',
        lat: 37.5665,
        lng: 126.978,
      }),
    ).resolves.toEqual({
      keyword: '서울',
      stations: [
        {
          station_id: 'station_001',
          station_name: '서울역',
          lines: ['1', '4', '경의중앙', '공항철도'],
          distance_km: 1.4,
        },
      ],
    });
  });

  it('throws INVALID_KEYWORD when keyword is empty', async () => {
    await expect(
      service.searchStations({
        keyword: '   ',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns null distance when current location is missing', async () => {
    stationsRepository.find.mockResolvedValue([
      {
        stationId: 'station_001',
        stationName: '서울역',
        lines: ['1', '4'],
        lat: '37.5546480',
        lng: '126.9725590',
      } as Station,
    ]);

    await expect(
      service.searchStations({
        keyword: '서울',
      }),
    ).resolves.toEqual({
      keyword: '서울',
      stations: [
        {
          station_id: 'station_001',
          station_name: '서울역',
          lines: ['1', '4'],
          distance_km: null,
        },
      ],
    });
  });
});
