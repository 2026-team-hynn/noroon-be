import {
  AI_SUMMARY_CATEGORIES,
  applyCategorySummaries,
  hasRefreshedCategorySummaries,
} from './region-category-summary';

describe('applyCategorySummaries', () => {
  const analysis = {
    housing: {
      monthly: { housing_cost: { value: 75 }, summary: { description: null } },
      jeonse: { housing_cost: { value: 3 }, summary: { description: null } },
    },
    ...Object.fromEntries(
      AI_SUMMARY_CATEGORIES.map((category) => [
        category,
        { score: 50, summary: { description: 'old', mentioned_metrics: [] } },
      ]),
    ),
  };
  const response = {
    region_code: '1141010300',
    summary_version: 'summary-rules-v1',
    data_version: '2026.10-percentile-v3',
    summaries: Object.fromEntries(
      AI_SUMMARY_CATEGORIES.map((category) => [
        category,
        {
          summary: `${category} new`,
          mentioned_metrics: [`${category}_metric`],
          data_warning: false,
        },
      ]),
    ),
  };

  it('replaces only the five non-housing summaries and records a resumable marker', () => {
    const updated = applyCategorySummaries(
      analysis,
      response,
      '1141010300',
      'summary-rules-v1',
      '2026.10-percentile-v3',
    );

    expect(updated?.housing).toEqual(analysis.housing);
    expect(updated?.traffic).toEqual({
      score: 50,
      summary: {
        description: 'traffic new',
        mentioned_metrics: ['traffic_metric'],
        data_warning: false,
      },
    });
    expect(
      hasRefreshedCategorySummaries(updated, 'summary-rules-v1', '2026.10-percentile-v3'),
    ).toBe(true);
    expect(
      hasRefreshedCategorySummaries(updated, 'summary-rules-v1', '2026.10-percentile-v4'),
    ).toBe(false);
    expect(analysis.traffic).toEqual({
      score: 50,
      summary: { description: 'old', mentioned_metrics: [] },
    });
  });

  it('rejects missing categories or a different AI data version', () => {
    expect(
      applyCategorySummaries(
        analysis,
        { ...response, summaries: { traffic: response.summaries.traffic } },
        '1141010300',
        'v2',
        '2026.10-percentile-v3',
      ),
    ).toBeNull();
    expect(
      applyCategorySummaries(analysis, response, '1141010300', 'v2', 'older-version'),
    ).toBeNull();
  });

  it('rejects a different summary rule version or contract type', () => {
    expect(
      applyCategorySummaries(
        analysis,
        { ...response, summary_version: 'old-rules' },
        '1141010300',
        'summary-rules-v1',
        '2026.10-percentile-v3',
      ),
    ).toBeNull();
    expect(
      applyCategorySummaries(
        analysis,
        { ...response, contract_type: 'jeonse' },
        '1141010300',
        'summary-rules-v1',
        '2026.10-percentile-v3',
      ),
    ).toBeNull();
  });
});
