import { withoutHousingSummaries } from './region-housing-summary';

describe('withoutHousingSummaries', () => {
  it('removes both contract summaries without changing housing values or other categories', () => {
    const source = {
      traffic: { summary: { description: '교통 요약' } },
      housing: {
        monthly: {
          housing_cost: { value: 55, unit: '만원/월' },
          summary: { description: '월세 요약', mentioned_metrics: ['housing_monthly_rent'] },
        },
        jeonse: {
          housing_cost: { value: 2.5, unit: '억원' },
          summary: { description: '전세 요약', mentioned_metrics: ['housing_jeonse_deposit'] },
        },
      },
    };

    expect(withoutHousingSummaries(source)).toEqual({
      traffic: source.traffic,
      housing: {
        monthly: {
          housing_cost: source.housing.monthly.housing_cost,
          summary: { description: null, mentioned_metrics: [] },
        },
        jeonse: {
          housing_cost: source.housing.jeonse.housing_cost,
          summary: { description: null, mentioned_metrics: [] },
        },
      },
    });
    expect(source.housing.monthly.summary.description).toBe('월세 요약');
  });

  it('supports the earlier single-contract housing snapshot shape', () => {
    expect(
      withoutHousingSummaries({
        housing: { housing_cost: { value: 50 }, summary: { description: '기존 요약' } },
      }),
    ).toEqual({
      housing: {
        housing_cost: { value: 50 },
        summary: { description: null, mentioned_metrics: [] },
      },
    });
  });
});
