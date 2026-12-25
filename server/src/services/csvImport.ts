import type { CaseItem, CaseOutcome, GlucosePoint, ShapReason, Version } from '../types';

/**
 * Simple RFC-4180 CSV line parser supporting quoted commas and escaped quotes.
 */
export function parseCsv(csvText: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((cell) => cell.length > 0));
  if (nonEmpty.length < 2) return [];

  const headers = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((vals) => {
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = vals[idx] ?? '';
    });
    return record;
  });
}

function parseReasons(raw: string): ShapReason[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, 3).map((item) => ({
        direction: item.direction === 'down' ? 'down' : 'up',
        text: String(item.text ?? item),
      }));
    }
  } catch {
    // Fallback to pipe/semicolon-separated format e.g. "↑ Rising fast|↓ Current level low"
  }
  return raw
    .split(/[|;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((part) => {
      const isDown = part.startsWith('↓') || part.startsWith('-') || part.toLowerCase().startsWith('down:');
      const text = part.replace(/^[↑↓+-]\s*/, '').replace(/^(up|down):\s*/i, '').trim();
      return { direction: isDown ? 'down' : 'up', text };
    });
}

function parseGlucoseHistory(raw: string): GlucosePoint[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((pt) => ({
        time: String(pt.time),
        glucose: Number(pt.glucose),
      }));
    }
  } catch {
    // Fallback to "15:50=45|15:55=47"
  }
  return raw
    .split(/[|;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [time, val] = pair.split('=');
      return { time: (time ?? '').trim(), glucose: Number(val) };
    })
    .filter((pt) => pt.time && !Number.isNaN(pt.glucose));
}

function normalizeOutcome(raw: string): CaseOutcome {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, '_');
  if (clean.includes('missed')) return 'missed_spike';
  if (clean.includes('false')) return 'false_alarm';
  return 'right_alert';
}

/**
 * Parses a prepared study cases CSV (combining alerts.csv, shap_reasons.csv,
 * day_flags.csv, patient_reliability.csv, data_completeness.csv, and HUPA-UCM history).
 */
export function parseCasesCsv(csvText: string): { cases: CaseItem[]; errors: string[] } {
  const rows = parseCsv(csvText);
  const cases: CaseItem[] = [];
  const errors: string[] = [];

  if (rows.length === 0) {
    return { cases: [], errors: ['CSV has no data rows.'] };
  }

  rows.forEach((row, index) => {
    const rowNum = index + 2;
    const caseId = row.case_id || row.caseId;
    const patientLabel = row.patient_label || row.patientLabel;
    const alertTime = row.alert_time || row.alertTime;
    const riskDisplay = row.risk_display || row.riskDisplay;
    const glucoseHistory = parseGlucoseHistory(row.glucose_history || row.glucoseHistory || '');

    if (!caseId || !patientLabel || !alertTime || !riskDisplay) {
      errors.push(`Row ${rowNum}: missing required case_id, patient_label, alert_time, or risk_display.`);
      return;
    }
    if (glucoseHistory.length < 2) {
      errors.push(`Row ${rowNum} (${caseId}): glucose_history must contain at least 2 points.`);
      return;
    }

    const isPracticeRaw = (row.is_practice || row.isPractice || '').toLowerCase();
    const isPractice = isPracticeRaw === 'true' || isPracticeRaw === '1' || isPracticeRaw === 'yes';
    const orderIndex = Number(row.order_index || row.orderIndex || index + 1);
    const practiceVersionRaw = (row.practice_version || row.practiceVersion || '').toUpperCase();
    const practiceVersion: Version | undefined = ['A', 'B', 'C'].includes(practiceVersionRaw)
      ? (practiceVersionRaw as Version)
      : undefined;

    const usualRaw = row.usual_days || row.usualDays || '';
    const usualDays = usualRaw
      .split(/[|;]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const fairRaw = (row.fair_study_case || row.fairStudyCase || 'true').toLowerCase();
    const fairStudyCase = fairRaw !== 'false' && fairRaw !== '0' && fairRaw !== 'no';

    cases.push({
      caseId,
      isPractice,
      orderIndex: Number.isNaN(orderIndex) ? index + 1 : orderIndex,
      practiceVersion,
      patientLabel,
      alertTime,
      riskDisplay,
      glucoseHistory,
      topReasons: parseReasons(row.top_reasons || row.topReasons || ''),
      usualDays,
      trackRecord: row.badge_text || row.track_record || row.trackRecord || '',
      cannotConclude: row.cannot_conclude || row.cannotConclude || '',
      outcome: normalizeOutcome(row.outcome || 'false_alarm'),
      maxFutureGlucose: Number(row.max_future_glucose || row.maxFutureGlucose || 0),
      fairStudyCase,
      researcherNote: row.researcher_note || row.researcherNote || undefined,
    });
  });

  return { cases, errors };
}
