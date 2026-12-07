export type ExportFormat = 'xlsx' | 'pdf';
export type ExportCell = string | number | null | undefined;

export async function downloadListExport(
  format: ExportFormat,
  title: string,
  fileName: string,
  headers: string[],
  rows: ExportCell[][],
  canDownload: () => boolean,
): Promise<void> {
  if (format === 'xlsx') {
    const { utils, writeFile } = await import('xlsx');
    if (!canDownload()) return;

    const workbook = utils.book_new();
    utils.book_append_sheet(workbook, utils.aoa_to_sheet([headers, ...rows]), 'Export');
    writeFile(workbook, `${fileName}.xlsx`);
    return;
  }

  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  if (!canDownload()) return;

  const document = new jsPDF({ orientation: 'landscape', compress: true });
  document.setProperties({ title });
  document.setFontSize(15);
  document.text(title, 10, 12);
  autoTable(document, {
    startY: 17,
    margin: 10,
    head: [headers],
    body: rows.map(row => row.map(value => value ?? '')),
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [32, 63, 96] },
    showHead: 'everyPage',
  });
  document.save(`${fileName}.pdf`);
}
