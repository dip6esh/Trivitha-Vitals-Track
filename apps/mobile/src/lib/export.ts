import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { SHEET_WIDTHS, buildXlsx, reportCsv, reportFileName, reportHtml, reportSheet, type Report } from '@trivitha/shared';

export type ExportKind = 'pdf' | 'xlsx' | 'csv';
const TYPES: Record<ExportKind, { mimeType: string; UTI: string }> = {
  pdf: { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' },
  xlsx: { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', UTI: 'org.openxmlformats.spreadsheetml.sheet' },
  csv: { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
};

/** Builds the file on the phone, then opens the share sheet so it can be saved, emailed or printed. */
export async function exportReport(kind: ExportKind, report: Report) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  let uri: string;
  if (kind === 'pdf') {
    uri = (await Print.printToFileAsync({ html: reportHtml(report, { mode: 'file' }), width: 595, height: 842 })).uri;
  } else {
    const file = new File(Paths.cache, reportFileName(report, kind));
    file.create({ overwrite: true });
    await file.write(kind === 'csv' ? reportCsv(report) : buildXlsx('Readings', reportSheet(report), SHEET_WIDTHS));
    uri = file.uri;
  }
  await Sharing.shareAsync(uri, { ...TYPES[kind], dialogTitle: 'Share health report' });
}
