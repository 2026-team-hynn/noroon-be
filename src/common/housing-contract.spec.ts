import { BadRequestException } from '@nestjs/common';
import { housingCost, isValidHousingBudget, resolveContractType } from './housing-contract';
import { averageHousingValue, selectContractSnapshot } from './contract-snapshot';

describe('contract-specific housing v2', () => {
  it('uses onboarding preference and rejects an explicit mismatch', () => {
    expect(resolveContractType('jeonse')).toBe('jeonse');
    expect(() => resolveContractType('jeonse', 'monthly')).toThrow(BadRequestException);
    expect(resolveContractType(null, 'monthly')).toBe('monthly');
    expect(resolveContractType()).toBe('monthly');
  });

  it('rejects an invalid explicit type instead of silently defaulting', () => {
    expect(() => resolveContractType(null, 'rent')).toThrow(BadRequestException);
    expect(() => resolveContractType(null, '')).toThrow(BadRequestException);
  });

  it('validates input precision for each contract', () => {
    expect(isValidHousingBudget('jeonse', 3.5)).toBe(true);
    expect(isValidHousingBudget('jeonse', 3.42)).toBe(false);
    expect(isValidHousingBudget('monthly', 80)).toBe(true);
    expect(isValidHousingBudget('monthly', 80.5)).toBe(false);
    expect(isValidHousingBudget('jeonse', null)).toBe(true);
    expect(isValidHousingBudget('monthly', null)).toBe(true);
    expect(isValidHousingBudget('monthly', undefined)).toBe(false);
  });

  it('preserves null instead of fabricating an amount', () => {
    expect(housingCost('jeonse', null)).toEqual({
      contract_type: 'jeonse',
      value: null,
      unit: '억원',
    });
    expect(housingCost('monthly', 80)).toEqual({
      contract_type: 'monthly',
      value: 80,
      unit: '만원/월',
    });
  });

  it('never serves a legacy monthly-only snapshot as jeonse data', () => {
    const legacy = { housing: { rowhouse: { count: 1, value: 80 } } };
    expect(selectContractSnapshot(legacy, 'monthly')).toEqual(legacy);
    expect(selectContractSnapshot(legacy, 'jeonse')).toBeNull();
  });

  it('selects each contract-specific snapshot and keeps its raw precision', () => {
    const paired = {
      jeonse: { housing: { rowhouse: { count: 1, value: 3.42 } } },
      monthly: { housing: { rowhouse: { count: 1, value: 80 } } },
    };
    expect(averageHousingValue(selectContractSnapshot(paired, 'jeonse'))).toBe(3.42);
    expect(averageHousingValue(selectContractSnapshot(paired, 'monthly'))).toBe(80);
  });
});
