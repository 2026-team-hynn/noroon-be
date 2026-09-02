const STATION_LINE_LABEL_MAP: Record<string, string> = {
  '1': '1',
  '1호선': '1',
  '2': '2',
  '2호선': '2',
  '3': '3',
  '3호선': '3',
  '4': '4',
  '4호선': '4',
  '5': '5',
  '5호선': '5',
  '6': '6',
  '6호선': '6',
  '7': '7',
  '7호선': '7',
  '7호선(인천)': '7',
  '8': '8',
  '8호선': '8',
  '9': '9',
  '9호선': '9',
  '9호선(연장)': '9',
  GTX_A: 'GTX-A',
  'GTX-A': 'GTX-A',
  경부선: '1',
  경원선: '1',
  경인선: '1',
  경강: '경강',
  경강선: '경강',
  경의중앙: '경의중앙',
  경의중앙선: '경의중앙',
  경춘: '경춘',
  경춘선: '경춘',
  과천선: '4',
  공항철도: '공항철도',
  공항철도1호선: '공항철도',
  김포: '김포',
  김포골드라인: '김포',
  별내선: '8',
  분당선: '수인분당',
  서해: '서해',
  서해선: '서해',
  수도권광역급행철도: 'GTX-A',
  '수도권 광역급행철도': 'GTX-A',
  수인분당: '수인분당',
  수인분당선: '수인분당',
  수인선: '수인분당',
  신림: '신림',
  신림선: '신림',
  신분당: '신분당',
  신분당선: '신분당',
  '신분당선(연장)': '신분당',
  '신분당선(연장2)': '신분당',
  안산선: '4',
  에버라인선: '용인에버',
  용인에버: '용인에버',
  우이신설: '우이신설',
  우이신설선: '우이신설',
  의정부: '의정부',
  의정부선: '의정부',
  인천1: '인천 1',
  '인천 1': '인천 1',
  인천1호선: '인천 1',
  인천2: '인천 2',
  '인천 2': '인천 2',
  인천2호선: '인천 2',
  일산선: '3',
  장항선: '1',
  중앙선: '경의중앙',
  진접선: '4',
};

export function toSupportedStationLine(line?: string | null): string | null {
  if (!line) {
    return null;
  }

  const compactLine = line.trim().replace(/\s+/g, '');

  return STATION_LINE_LABEL_MAP[line.trim()] ?? STATION_LINE_LABEL_MAP[compactLine] ?? null;
}

export function toSupportedStationLines(lines: string[]): string[] {
  return [
    ...new Set(
      lines
        .map((line) => toSupportedStationLine(line))
        .filter((line): line is string => line !== null),
    ),
  ];
}
