import { strToU8, zipSync } from './fflate.js';

const sheetNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRelationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
const xml = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uFFFE\uFFFF]/g, '')
  .replace(/[&<>"']/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'})[character]);
const textCell = (ref, value, style = 0) =>
  `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
const numberCell = (ref, value, style) => `<c r="${ref}" s="${style}"><v>${value}</v></c>`;

function columnLetter(index) {
  if (index < 26) return String.fromCharCode(65 + index);
  return columnLetter(Math.floor(index / 26) - 1) + columnLetter(index % 26);
}

function sheetCell(ref, value, date) {
  if (value == null || value === '') return '';
  if (date) {
    const timestamp = Date.parse(value + 'T00:00:00Z');
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return '';
    const serial = timestamp / 86400000 + (value < '1900-03-01' ? 25568 : 25569);
    return numberCell(ref, serial, 2);
  }
  return typeof value === 'number' ? numberCell(ref, value, 3) : textCell(ref, value, 3);
}

function worksheetXml({columns, rows}) {
  const header = columns.map(([label], index) => textCell(columnLetter(index) + '1', label, 1)).join('');
  const widths = columns.map(([, width], index) =>
    `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('');
  const body = rows.map((values, index) => {
    const row = index + 2;
    const cells = columns.map(([, , date], column) => sheetCell(columnLetter(column) + row, values[column], date));
    const lines = Math.max(1, ...columns.map(([, width, date], column) =>
      date ? 1 : String(values[column] ?? '').split(/\r\n|\r|\n/).reduce((total, line) =>
        total + Math.max(1, Math.ceil(line.length / (width * .9))), 0)));
    return `<row r="${row}" ht="${Math.min(408, 4 + lines * 15)}" customHeight="1">${cells.join('')}</row>`;
  }).join('');
  return `<worksheet xmlns="${sheetNs}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <cols>${widths}</cols><sheetData><row r="1" ht="23" customHeight="1">${header}</row>${body}</sheetData>
    <autoFilter ref="A1:${columnLetter(columns.length - 1)}${rows.length + 1}"/></worksheet>`;
}

export function buildWorkbook(sheets) {
  const styles = `<styleSheet xmlns="${sheetNs}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
    <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
    <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF193465"/><bgColor indexed="64"/></patternFill></fill></fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const worksheetEntries = sheets.map((sheet, index) => ({
    sheet, id:index + 1, path:`worksheets/sheet${index + 1}.xml`
  }));
  const parts = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${worksheetEntries.map(({path}) => `<Override PartName="/xl/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${officeRelationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheetNs}" xmlns:r="${officeRelationships}"><sheets>${worksheetEntries.map(({sheet,id}) =>
      `<sheet name="${xml(sheet.name)}" sheetId="${id}" r:id="rId${id}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelationships}">${worksheetEntries.map(({id,path}) =>
      `<Relationship Id="rId${id}" Type="${officeRelationships}/worksheet" Target="${path}"/>`).join('')}
      <Relationship Id="rId${sheets.length + 1}" Type="${officeRelationships}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': styles,
  };
  for (const {sheet, path} of worksheetEntries) parts[`xl/${path}`] = worksheetXml(sheet);
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, content]) => [name, strToU8(content)])));
}

export function buildMinutesWorkbook(period, entries) {
  return buildWorkbook([{
    name:`Minutas ${period}`,
    columns:[['CORRELATIVO',15], ['Fecha',15,true], ['MINUTA',27], ['TEMA',85], ['PERSONA',31]],
    rows:entries.map(entry => [entry.number, entry.date, entry.identifier, entry.topic, entry.person])
  }]);
}

export function downloadWorkbook(filename, contents) {
  const url = URL.createObjectURL(new Blob([contents], {
    type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

export async function readExcel(file) {
  if (!/\.xlsx$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
    throw new Error('Selecciona un archivo .xlsx de hasta 10 MB.');
  }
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
  const sheets = [];
  for (const [name, bytes] of Object.entries(parts)) {
    if (!name.startsWith('xl/worksheets/')) continue;
    const sheet = [];
    for (const row of elements(parse(bytes), 'row')) {
      const cells = Object.fromEntries(elements(row, 'c').map(cell => [cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0], readCell(cell).trim()]));
      sheet.push({index:Number(row.getAttribute('r')),cells});
    }
    sheets.push(sheet);
  }
  return {sheets,readDate};
}

export async function readMinutesBaseline(file, period) {
  const year = Number(period.slice(0, 4));
  const {sheets,readDate} = await readExcel(file);
  const rows = [];
  let last = null;
  let matched = false;
  for (const sheet of sheets) {
    let header;
    for (const {index,cells} of sheet) {
      const columns = Object.fromEntries(Object.entries(cells).map(([column, value]) => [value.toUpperCase(), column]));
      if (columns.CORRELATIVO && columns.FECHA && columns.MINUTA && columns.TEMA && (columns.PERSONA || columns.ANALISTA)) {
        header = columns;
        matched = true;
        continue;
      }
      if (!header) continue;
      const code = /^DRIGCT-RT-(\d{1,9})-(\d{4})$/i.exec(cells[header.MINUTA] ?? '');
      if (!code) {
        if (cells[header.CORRELATIVO] && cells[header.TEMA]) throw new Error('Código de minuta inválido en la fila ' + index + '.');
        continue;
      }
      const number = Number(code[1]);
      const date = readDate(cells[header.FECHA] ?? '');
      if (!number || Number(cells[header.CORRELATIVO]) !== number || !date.startsWith(code[2] + '-')) {
        throw new Error('Una minuta del año tiene una fecha o un correlativo que no coincide. Revisa la fila ' + index + '.');
      }
      if (date >= period + '-01') {
        throw new Error('El Excel incluye minutas del mes de inicio o de un mes posterior. Usa el historial hasta el mes anterior para evitar duplicados.');
      }
      const topic = cells[header.TEMA] ?? '';
      const person = cells[header.PERSONA || header.ANALISTA] ?? '';
      if (!topic || !person || topic.length > 500 || person.length > 150) {
        throw new Error('Revisa el tema y la persona de la fila ' + index + '.');
      }
      rows.push({meeting_date: date, number, topic, person});
      if (Number(code[2]) === year && (!last || number > last.number)) last = {number, date, identifier: code[0]};
    }
  }
  if (!matched || !rows.length) throw new Error('No encontré filas con las columnas CORRELATIVO, Fecha, MINUTA, TEMA y PERSONA o ANALISTA.');
  if (last?.number >= 999999999) throw new Error('El último correlativo está fuera del rango que puede continuar la app.');
  return {last, rows};
}
