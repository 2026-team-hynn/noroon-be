import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Region } from './entities/region.entity';
import { RegionMapping } from './entities/region-mapping.entity';

@Injectable()
export class RegionService {
  constructor(
    @InjectRepository(Region)
    private readonly regionRepository: Repository<Region>,

    @InjectRepository(RegionMapping)
    private readonly regionMappingRepository: Repository<RegionMapping>,
  ) {}

  // 법정동 코드 → 지역 상세 (매핑 포함)
  async findByRegionCode(regionCode: string): Promise<Region> {
    const region = await this.regionRepository.findOne({
      where: { regionCode },
      relations: ['mappings'],
    });

    if (!region) {
      throw new NotFoundException({
        error: {
          code: 'REGION_NOT_FOUND',
          message: '해당 지역을 찾을 수 없습니다',
        },
      });
    }

    return region;
  }

  // 행정동 코드 → 연결된 법정동 목록
  async findRegionsByAdminCode(adminCode: string): Promise<RegionMapping[]> {
    return this.regionMappingRepository.find({
      where: { adminCode },
      relations: ['region'],
    });
  }

  // 행정동 코드 → 법정동 코드 목록 (점수 계산용)
  async getRegionCodesByAdminCode(adminCode: string): Promise<string[]> {
    const mappings = await this.regionMappingRepository.find({
      where: { adminCode },
      select: ['regionCode'],
    });

    return mappings.map((m) => m.regionCode);
  }

  // 전체 지역 목록
  async findAll(): Promise<Region[]> {
    return this.regionRepository.find({ relations: ['mappings'] });
  }
}
