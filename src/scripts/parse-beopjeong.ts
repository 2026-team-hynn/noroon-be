import * as fs from 'fs';
import * as path from 'path';
import * as iconv from 'iconv-lite';

export interface BeopjeongRow {
  regionCode: string;
  regionName: string;
  sigunguCode: string;
  sigunguName: string;
  sidoCode: string;
  sidoName: string;
}

export function parseBeopjeong(): BeopjeongRow[] {
  const filePath = path.join(process.cwd(), 'data', '법정동코드_전체자료.txt');
  const buffer = fs.readFileSync(filePath);

  // EUC-KR 인코딩 대응
  const content = iconv.decode(buffer, 'euc-kr');
  const lines = content.split('\n').filter((l) => l.trim());

  // 헤더 제거
  const dataLines = lines.slice(1);

  const rows: BeopjeongRow[] = [];

  // 시도/시군구 캐시 (상위 행에서 추출)
  let currentSidoCode = '';
  let currentSidoName = '';
  let currentSigunguCode = '';
  let currentSigunguName = '';

  for (const line of dataLines) {
    const cols = line.split('\t').map((c) => c.trim());
    if (cols.length < 3) continue;

    const [code, name, status] = cols;
    if (status !== '존재') continue;

    // 코드 레벨 판별 (뒤 8자리가 0: 시도 / 뒤 5자리가 0: 시군구 / 나머지: 읍면동)
    const suffix8 = code.slice(2);
    const suffix5 = code.slice(5);

    if (suffix8 === '00000000') {
      // 시도 레벨
      currentSidoCode = code.slice(0, 2);
      currentSidoName = name;
      continue;
    }

    if (suffix5 === '00000') {
      // 시군구 레벨
      currentSigunguCode = code.slice(0, 5);
      currentSigunguName = name.split(' ').pop() ?? name;
      continue;
    }

    // 읍면동 레벨 (실제 저장 대상)
    rows.push({
      regionCode: code,
      regionName: name.split(' ').pop() ?? name,
      sigunguCode: currentSigunguCode,
      sigunguName: currentSigunguName,
      sidoCode: currentSidoCode,
      sidoName: currentSidoName,
    });
  }

  return rows;
}
