import { buildPopulationSnapshot } from './region-population-snapshot';

describe('buildPopulationSnapshot', () => {
  const population = {
    region_code: '1168010100',
    total: 70282,
    domestic: 69404,
    foreign: 878,
    domestic_ratio: 98.75,
    foreign_ratio: 1.25,
  };
  const metricKeys = [
    'population_age_under_20_ratio',
    'population_age_20_39_ratio',
    'population_age_40_59_ratio',
    'population_age_60_79_ratio',
    'population_age_80_plus_ratio',
  ];

  it('keeps domestic and foreign ratios and adds five ordered age groups', () => {
    const percentile = {
      metrics: metricKeys.map((metric_key, index) => ({
        category_key: 'population',
        metric_key,
        display_value: [13.4857, 34.6419, 35.524, 13.5511, 2.7973][index],
      })),
    };

    expect(buildPopulationSnapshot(population, percentile)).toMatchObject({
      domestic_ratio: 98.75,
      foreign_ratio: 1.25,
      age_groups: [
        { label: '10대 이하', ratio: 13.4857 },
        { label: '20·30대', ratio: 34.6419 },
        { label: '40·50대', ratio: 35.524 },
        { label: '60·70대', ratio: 13.5511 },
        { label: '80대 이상', ratio: 2.7973 },
      ],
    });
  });

  it('does not publish an incomplete age distribution', () => {
    expect(buildPopulationSnapshot(population, { metrics: [] })?.age_groups).toEqual([]);
    expect(buildPopulationSnapshot(null, { metrics: [] })).toBeNull();
  });
});
