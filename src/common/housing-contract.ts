import { BadRequestException } from '@nestjs/common';

export const CONTRACT_TYPES = ['jeonse', 'monthly'] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];

export interface HousingCost {
  contract_type: ContractType;
  value: number | null;
  unit: '억원' | '만원/월';
}

export interface HousingCostByHousingType {
  housing_type: 'villa' | 'officetel' | 'apartment';
  average_value: number | null;
  seoul_average_value: number | null;
}

export function resolveContractType(
  onboardingContractType?: ContractType | null,
  requestedContractType?: string | null,
): ContractType {
  if (
    requestedContractType !== null &&
    requestedContractType !== undefined &&
    !CONTRACT_TYPES.includes(requestedContractType as ContractType)
  ) {
    throw new BadRequestException({
      error: {
        code: 'INVALID_CONTRACT_TYPE',
        message: '유효하지 않은 계약 유형입니다.',
      },
    });
  }

  if (
    onboardingContractType &&
    requestedContractType &&
    onboardingContractType !== requestedContractType
  ) {
    throw new BadRequestException({
      error: {
        code: 'CONTRACT_TYPE_MISMATCH',
        message: '온보딩의 계약 유형과 요청한 계약 유형이 일치하지 않습니다.',
      },
    });
  }

  return onboardingContractType ?? (requestedContractType as ContractType | undefined) ?? 'monthly';
}

export function housingCost(
  contractType: ContractType,
  value: number | string | null | undefined,
): HousingCost {
  const numberValue = value === null || value === undefined ? null : Number(value);
  return {
    contract_type: contractType,
    value: numberValue !== null && Number.isFinite(numberValue) ? numberValue : null,
    unit: contractType === 'jeonse' ? '억원' : '만원/월',
  };
}

export function isValidHousingBudget(
  contractType: unknown,
  value: unknown,
): value is number | null {
  if (contractType !== 'monthly' && contractType !== 'jeonse') return false;
  if (value === null) return true;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return false;
  if (contractType === 'monthly') return Number.isInteger(value);
  return Math.abs(value * 10 - Math.round(value * 10)) < 1e-8;
}
