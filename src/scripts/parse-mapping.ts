import * as path from 'path';
import * as XLSX from 'xlsx';

export interface MappingRow {
  regionCode: string;
  adminCode: string;
  adminName: string;
}

export function parseMapping(): MappingRow[] {
  const filePath = path.join(process.cwd(), 'data', 'KIKmix_20260325.xlsx');
  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows: Record<string, string>[] = XLSX.utils.sheet_to_json(sheet, {
    defval: '',
  });

  const rows: MappingRow[] = [];
  const seen = new Set<string>();

  for (const row of rawRows) {
    const adminCode = String(row['행정동코드'] ?? '').trim();
    const adminName = String(row['읍면동명'] ?? '').trim();
    const regionCode = String(row['법정동코드'] ?? '').trim();

    // 읍면동명이 비어있는 행 = 시도/시군구 레벨 행 → 스킵
    if (!adminCode || !regionCode || !adminName) continue;
    if (adminCode.length !== 10 || regionCode.length !== 10) continue;

    // 말소일자가 있는 행 = 폐지된 매핑 → 스킵
    const endDate = String(row['말소일자'] ?? '').trim();
    if (endDate) continue;

    const key = `${regionCode}_${adminCode}`;
    if (seen.has(key)) continue;
    seen.add(key);

    rows.push({ regionCode, adminCode, adminName });
  }

  return rows;
}
