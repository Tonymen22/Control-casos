// El libro es una referencia de planificación. Solo los seguimientos del sistema acreditan cierres.
export const clean = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
export const phases = [
  'Oficio de seguimiento',
  'Recepción de respuesta',
  'Elaboración de informe',
  'Reunión',
  'Traslado oficial',
];
export const windows = [
  ['01-01', '04-30'],
  ['05-01', '08-31'],
  ['09-01', '12-31'],
];
export const labels = {
  missing: 'Por vincular',
  waiting: 'Sin iniciar',
  active: 'En curso',
  done: 'Finalizado',
  outside: 'Cierre de otro año',
  unknown: 'Revisar cierre',
};
export const validDate = (d) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

function text(value, limit = 500) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > limit || /\\\\|file:\/\//i.test(value))
    throw Error('El plan contiene un texto inválido o demasiado largo.');
  return value.trim();
}
function normalizeSource(row) {
  const { year, term, number, index, risks } = row;
  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2100 ||
    ![1, 2, 3].includes(term) ||
    !Number.isInteger(index) ||
    index < 1 ||
    !Number.isInteger(number) ||
    number < 1 ||
    !text(row.title) ||
    !clean(row.title) ||
    (risks !== null && (!Number.isInteger(risks) || risks < 0 || risks > 99999))
  )
    throw Error('Revisa el año, número, título y riesgos en la fila ' + index + '.');
  const notes = [];
  const times = row.times.map((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error('Faltan fechas del plan.');
    return pair.map((v) => text(v, 40));
  });
  if (times.length !== 6) throw Error('Revisa las seis filas de la matriz ' + number + '.');
  const project = (d) => {
    if (!d || !validDate(d)) return '';
    const next = year + d.slice(4);
    return validDate(next) ? next : '';
  };
  const [start, due] = times[0].map(project);
  if (times.flat().some((d) => validDate(d) && Number(d.slice(0, 4)) !== year))
    notes.push('Fechas de otro año. Se propone el año del plan.');
  if (!start || !due || start > due) notes.push('Revisar el período previsto.');
  if (start && start.slice(5) < windows[term - 1][0]) notes.push('El inicio precede al cuatrimestre indicado.');
  if (
    times
      .slice(1)
      .flat()
      .some((d) => d && !validDate(d))
  )
    notes.push('Hay texto en una fecha de actividad.');
  if (
    times[5][1] &&
    validDate(times[5][1]) &&
    times
      .slice(1, 5)
      .flat()
      .some((d) => validDate(d) && d > times[5][1])
  )
    notes.push('Traslado anterior a otras actividades.');
  const hint = /^\d{11}$/.test(row.hint) ? String(row.hint) : '';
  const status = text(row.status, 70);
  return {
    year,
    term,
    title: text(row.title),
    risks,
    person: text(row.person, 180),
    department: text(row.department, 250),
    start,
    due: due >= start ? due : '',
    caseId: '',
    notes: '',
    source: { number, index, times, hint, status, warnings: notes },
  };
}

// Los identificadores de carpeta solo orientan la búsqueda. Nunca se guardan rutas internas.
export async function readPlan(file) {
  if (file.size > 10 * 1024 * 1024) throw Error('El archivo supera los 10 MB.');
  let raw = [];
  if (/\.json$/i.test(file.name)) {
    const pack = JSON.parse(await file.text());
    if (pack.format !== 'riesgos-plan-1' || !Array.isArray(pack.rows))
      throw Error('El paquete no es un plan válido.');
    raw = pack.rows;
  } else {
    const { readExcel } = await import('./minutas-excel.js?v=32');
    const { sheets, readDate } = await readExcel(file);
    for (const sheet of sheets) {
      const heading = sheet.find((r) => clean(r.cells.B).includes('plan de trabajo'));
      if (!heading) continue;
      const year = Number(heading.cells.B.match(/\b(?:19|20|21)\d{2}\b/)?.[0]);
      const byIndex = new Map(sheet.map((r) => [r.index, r.cells]));
      let term = 0;
      for (const { index, cells: c } of sheet) {
        if (!/^\d+$/.test(c.B) && clean(c.C).includes('matriz de riesgos')) {
          term = ['primer', 'segundo', 'tercer'].findIndex((t) => clean(c.H).includes(t)) + 1;
          continue;
        }
        if (!c.C && !/^\d+$/.test(c.B)) continue;
        if (index <= heading.index) continue;
        if (!term || !c.C || !c.B) throw Error('Revisa el encabezado y la matriz de la fila ' + index + '.');
        const block = Array.from({ length: 6 }, (_, i) => byIndex.get(index + i));
        if (block.some((b, i) => !b?.F || (i && b.C)))
          throw Error('Se esperan seis actividades desde la fila ' + index + '.');
        raw.push({
          year,
          term,
          index,
          number: Number(c.B),
          title: c.C,
          person: c.E,
          department: c.G,
          risks: c.D ? Number(c.D) : null,
          hint: c.J?.match(/\b\d{11}\b/)?.[0] || '',
          status: block[1].J || '',
          times: block.map((r) => [r.H, r.I].map((d) => readDate(d || '') || d || '')),
        });
      }
    }
  }
  if (!raw.length || raw.length > 1000)
    throw Error('Selecciona el plan de trabajo por cuatrimestres con seis filas por matriz.');
  const rows = raw.map(normalizeSource);
  const counts = new Map();
  for (const r of rows) {
    const key = r.year + '-' + r.source.number;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  for (const r of rows)
    if (counts.get(r.year + '-' + r.source.number) > 1) r.source.warnings.push('Número repetido en el archivo.');
  return rows;
}

const common = new Set(
  'la las los el de del en por para con un una al y a se matriz riesgos seguimiento informe'.split(' '),
);
function tokens(title) {
  return new Set(
    clean(title)
      .split(' ')
      .filter((w) => w && !common.has(w)),
  );
}
function similarity(words, other) {
  const shared = [...words].filter((w) => other.has(w)).length;
  return (2 * shared) / Math.max(1, words.size + other.size);
}
export function candidates(threads, person, reference, isFollowup) {
  return threads.map(({ record, stages }) => {
    const names = stages.map((r) => ({ name: clean(r.topic), words: tokens(r.topic) }));
    return {
      id: record.id,
      record,
      stages,
      names,
      person: person(record.person),
      ref: reference(record),
      followups: stages.filter(isFollowup),
      search: clean(
        stages
          .flatMap((r) => [r.topic, r.number, r.office, r.responseOffice, reference(r), person(r.person)])
          .join(' '),
      ),
    };
  });
}
export function suggestions(row, options) {
  const title = clean(row.title),
    words = tokens(title),
    hint = row.source?.hint;
  return options
    .map((c) => {
      const exact = c.names.some((n) => n.name === title);
      const number = !!hint && c.stages.some((s) => String(s.number || '').replace(/\D/g, '') === hint);
      const score = exact ? 1 : Math.max(...c.names.map((n) => similarity(words, n.words)));
      return { c, exact, number, score: score + (number ? 0.25 : 0) };
    })
    .filter((m) => m.score >= 0.34 || m.number)
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score);
}
export function prepareImport(rows, previous, options) {
  const keys = new Set(
    previous.flatMap((r) =>
      [r.title, r.source?.originalTitle].filter(Boolean).map((t) => r.year + '|' + clean(t)),
    ),
  );
  const roots = new Map(options.flatMap((c) => c.stages.map((s) => [s.id, c.id])));
  const used = new Set(
    previous.filter((r) => r.caseId).map((r) => r.year + '|' + (roots.get(r.caseId) || r.caseId)),
  );
  const additions = [];
  for (const row of rows) {
    const key = row.year + '|' + clean(row.title);
    if (keys.has(key)) continue;
    keys.add(key);
    const matches = suggestions(row, options);
    const unique = matches.filter((m) => m.exact);
    const candidate = unique.length === 1 ? unique[0].c : null;
    const conflicting = row.source?.hint && matches.some((m) => m.number && m.c !== candidate);
    const auto = candidate && !conflicting && !used.has(row.year + '|' + candidate.id) ? candidate : null;
    if (auto) used.add(row.year + '|' + auto.id);
    additions.push({ row, auto, best: matches[0]?.c });
  }
  return additions;
}
export function evaluate(rows, options, today) {
  const links = new Map(options.flatMap((c) => c.stages.map((s) => [s.id, c])));
  const counts = new Map();
  for (const row of rows) {
    const c = links.get(row.caseId);
    if (c) counts.set(c.id, (counts.get(c.id) || 0) + 1);
  }
  return rows.map((row) => {
    const c = links.get(row.caseId);
    const duplicate = c && counts.get(c.id) > 1;
    const followups = c?.followups || [];
    const completed = followups
      .filter(
        (s) => s.closed && validDate(s.closedAt) && s.closedAt.startsWith(row.year + '-') && s.closedAt <= today,
      )
      .sort((a, b) => a.closedAt.localeCompare(b.closedAt))[0];
    const follow = completed || followups.find((s) => !s.closed) || followups[0];
    const state =
      !c || duplicate
        ? 'missing'
        : completed
          ? 'done'
          : !follow
            ? 'waiting'
            : !follow.closed
              ? 'active'
              : !validDate(follow.closedAt) || follow.closedAt > today
                ? 'unknown'
                : 'outside';
    const late = !!row.due && row.due < today && state !== 'done';
    const onTime = state === 'done' && !!row.due && completed.closedAt <= row.due;
    return { row, c, duplicate, follow, state, late, onTime };
  });
}
