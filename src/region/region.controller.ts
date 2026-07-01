import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RegionService } from './region.service';
import { RegionCodeParamDto, AdminCodeParamDto } from './dto/region-query.dto';

@ApiTags('region')
@Controller('region')
export class RegionController {
  constructor(private readonly regionService: RegionService) {}

  @ApiOperation({ summary: '전체 지역 목록 조회' })
  @Get()
  findAll() {
    return this.regionService.findAll();
  }

  @ApiOperation({ summary: '법정동 코드로 지역 조회 (행정동 매핑 포함)' })
  @Get('code/:regionCode')
  findByRegionCode(@Param() param: RegionCodeParamDto) {
    return this.regionService.findByRegionCode(param.regionCode);
  }

  @ApiOperation({ summary: '행정동 코드로 연결된 법정동 목록 조회' })
  @Get('admin/:adminCode')
  findByAdminCode(@Param() param: AdminCodeParamDto) {
    return this.regionService.findRegionsByAdminCode(param.adminCode);
  }

  @ApiOperation({ summary: '행정동 코드로 법정동 코드 목록만 조회 (점수 계산용)' })
  @Get('admin/:adminCode/region-codes')
  getRegionCodes(@Param() param: AdminCodeParamDto) {
    return this.regionService.getRegionCodesByAdminCode(param.adminCode);
  }
}
