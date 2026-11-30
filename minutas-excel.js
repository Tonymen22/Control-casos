import { strToU8, zipSync } from './fflate.js';

const sheetNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRelationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
const xml = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uFFFE\uFFFF]/g, '')
  .replace(/[&<>"']/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'})[character]);
const textCell = (ref, value, style = 0) =>
  `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
const numberCell = (ref, value, style) => `<c r="${ref}" s="${style}"><v>${value}</v></c>`;

export function buildMinutesWorkbook(period, entries) {
  const headings = ['CORRELATIVO', 'Fecha', 'MINUTA', 'TEMA', 'PERSONA'];
  const header = `<row r="1" ht="23" customHeight="1">${headings.map((name, index) => textCell('ABCDE'[index] + 1, name, 1)).join('')}</row>`;
  const rows = entries.map((entry, index) => {
    const row = index + 2;
    const excelDate = Math.round(Date.parse(entry.date + 'T00:00:00Z') / 86400000) + 25569;
    const topicLines = Math.max(2, Math.min(9, Math.ceil(entry.topic.length / 72)));
    return `<row r="${row}" ht="${topicLines * 15}" customHeight="1">${numberCell('A' + row, entry.number, 3)}${numberCell('B' + row, excelDate, 2)}${textCell('C' + row, entry.identifier, 3)}${textCell('D' + row, entry.topic, 3)}${textCell('E' + row, entry.person, 3)}</row>`;
  }).join('');
  const worksheet = `<worksheet xmlns="${sheetNs}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <cols><col min="1" max="2" width="15" customWidth="1"/><col min="3" max="3" width="27" customWidth="1"/>
    <col min="4" max="4" width="85" customWidth="1"/><col min="5" max="5" width="31" customWidth="1"/></cols>
    <sheetData>${header}${rows}</sheetData><autoFilter ref="A1:E${Math.max(1, entries.length + 1)}"/></worksheet>`;
  const styles = `<styleSheet xmlns="${sheetNs}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
    <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
    <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF193465"/><bgColor indexed="64"/></patternFill></fill></fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const parts = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${officeRelationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheetNs}" xmlns:r="${officeRelationships}"><sheets><sheet name="Minutas ${xml(period)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${officeRelationships}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${officeRelationships}/styles" Target="styles.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': worksheet,
    'xl/styles.xml': styles,
  };
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, content]) => [name, strToU8(content)])));
}

export async function readMinutesBaseline(file, period) {
  if (!/\.xlsx$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
    throw new Error('Selecciona un archivo .xlsx de hasta 10 MB.');
  }
  const year = Number(period.slice(0, 4));
  const { unzipSync, strFromU8 } = await import('./fflate.js');
  let uncompressed = 0;
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()), {filter: entry => {
    if (!/^xl\/(sharedStrings\.xml|workbook\.xml|worksheets\/sheet\d+\.xml)$/.test(entry.name)) return false;
    uncompressed += entry.originalSize;
    if (uncompressed > 32 * 1024 * 1024) throw new Error('El contenido del Excel es demasiado grande.');
    return true;
  }});
  function parse(bytes) {
    const doc = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('El Excel contiene una hoja que no se pudo leer.');
    return doc;
  }
  const elements = (node, name) => [...node.getElementsByTagNameNS('*', name)];
  const strings = parts['xl/sharedStrings.xml']
    ? elements(parse(parts['xl/sharedStrings.xml']), 'si').map(item => elements(item, 't').map(t => t.textContent).join('')) : [];
  const workbook = parts['xl/workbook.xml'] && parse(parts['xl/workbook.xml']);
  const uses1904 = ['true', '1'].includes(workbook?.getElementsByTagNameNS('*', 'workbookPr')[0]?.getAttribute('date1904'));
  function readCell(cell) {
    const type = cell.getAttribute('t');
    const value = elements(cell, 'v')[0]?.textContent ?? '';
    if (type === 's') return strings[Number(value)] ?? '';
    if (type === 'inlineStr') return elements(cell, 't').map(t => t.textContent).join('');
    return value;
  }
  function readDate(value) {
    if (/^\d{1,6}(?:\.\d+)?$/.test(value)) {
      return new Date((Number(value) - (uses1904 ? 24107 : 25569)) * 86400000).toISOString().slice(0, 10);
    }
    const local = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
    const date = local ? local[3] + '-' + local[2].padStart(2, '0') + '-' + local[1].padStart(2, '0')
      : (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) ? value.slice(0, 10) : '');
    const parsed = Date.parse(date + 'T00:00:00Z');
    return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === date ? date : '';
  }
  const rows = [];
  let last = null;
  let matched = false;
  for (const [name, bytes] of Object.entries(parts)) {
    if (!name.startsWith('xl/worksheets/')) continue;
    let header;
    for (const row of elements(parse(bytes), 'row')) {
      const cells = Object.fromEntries(elements(row, 'c').map(cell => [cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0], readCell(cell).trim()]));
      const columns = Object.fromEntries(Object.entries(cells).map(([column, value]) => [value.toUpperCase(), column]));
      if (columns.CORRELATIVO && columns.FECHA && columns.MINUTA && columns.TEMA && (columns.PERSONA || columns.ANALISTA)) {
        header = columns;
        matched = true;
        continue;
      }
      if (!header) continue;
      const code = /^DRIGCT-RT-(\d{1,9})-(\d{4})$/i.exec(cells[header.MINUTA] ?? '');
      if (!code) {
        if (cells[header.CORRELATIVO] && cells[header.TEMA]) throw new Error('Código de minuta inválido en la fila ' + row.getAttribute('r') + '.');
        continue;
      }
      const number = Number(code[1]);
      const date = readDate(cells[header.FECHA] ?? '');
      if (!number || Number(cells[header.CORRELATIVO]) !== number || !date.startsWith(code[2] + '-')) {
        throw new Error('Una minuta del año tiene una fecha o un correlativo que no coincide. Revisa la fila ' + row.getAttribute('r') + '.');
      }
      if (date >= period + '-01') {
        throw new Error('El Excel incluye minutas del mes de inicio o de un mes posterior. Usa el historial hasta el mes anterior para evitar duplicados.');
      }
      const topic = cells[header.TEMA] ?? '';
      const person = cells[header.PERSONA || header.ANALISTA] ?? '';
      if (!topic || !person || topic.length > 500 || person.length > 150) {
        throw new Error('Revisa el tema y la persona de la fila ' + row.getAttribute('r') + '.');
      }
      rows.push({meeting_date: date, number, topic, person});
      if (Number(code[2]) === year && (!last || number > last.number)) last = {number, date, identifier: code[0]};
    }
  }
  if (!matched || !rows.length) throw new Error('No encontré filas con las columnas CORRELATIVO, Fecha, MINUTA, TEMA y PERSONA o ANALISTA.');
  if (last?.number >= 999999999) throw new Error('El último correlativo está fuera del rango que puede continuar la app.');
  return {last, rows};
}
