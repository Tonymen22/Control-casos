import {
  clean,
  readPlan,
  prepareImport,
  evaluate,
  candidates,
  suggestions,
  labels,
  windows,
  phases,
} from './plan-data.js?v=32';

const terms = ['Primer cuatrimestre', 'Segundo cuatrimestre', 'Tercer cuatrimestre'];
const termDates = ['Ene – Abr', 'May – Ago', 'Sep – Dic'];
const ratio = (n, total) => (total ? Math.round((100 * n) / total) : 0);
const date = (d) => (d ? d.split('-').reverse().join('/') : 'Sin fecha');
const defaults = (year, term) => windows[term - 1].map((d) => year + '-' + d);
const termOf = (d) => Math.ceil(Number(d.slice(5, 7)) / 4);
const filters = {
  all: 'Todas',
  missing: 'Por vincular',
  waiting: 'Sin iniciar',
  active: 'En curso',
  done: 'Finalizadas',
  late: 'Plazo vencido',
  issues: 'Revisar datos',
  originalWaiting: 'Excel · No iniciado',
  originalActive: 'Excel · En seguimiento',
  originalDone: 'Excel · Entregado',
};
const matches = (x, k) =>
  k === 'all' ||
  x.state === k ||
  (k === 'late' && x.late) ||
  (k.startsWith('original') && clean(x.row.source?.status) === clean(filters[k].split(' · ')[1])) ||
  (k === 'issues' &&
    (x.duplicate ||
      x.state === 'outside' ||
      x.state === 'unknown' ||
      !x.row.due ||
      (x.row.source?.warnings.length && !x.row.checked)));

export function createPlan({
  main,
  dialog,
  getData,
  save,
  visible,
  today,
  icon,
  escape: e,
  notify,
  caseThreads,
  person,
  reference,
  isFollowup,
  followupDate,
}) {
  let year,
    term,
    filter,
    query,
    who,
    context,
    version = 0;
  const all = () => getData().workPlan || [];
  const resetFilters = () => {
    term = 0;
    filter = 'all';
    query = who = '';
  };
  function reset() {
    version++;
    year = 0;
    context = null;
    resetFilters();
  }
  reset();
  const button = (key, title, symbol, cls = '') =>
    `<button type="button" class="action ${cls}" data-plan="${key}">${symbol ? icon(symbol) : ''}${title}</button>`;
  const option = (v, t, selected) =>
    `<option value="${e(v)}" ${String(selected) === String(v) ? 'selected' : ''}>${e(t)}</option>`;
  function render() {
    const current = Number(today().slice(0, 4));
    const years = [
      ...new Set([current - 1, current, current + 1, ...all().map((r) => r.year), ...(year ? [year] : [])]),
    ].sort();
    if (!year)
      year = all().some((r) => r.year === current)
        ? current
        : all()
            .map((r) => r.year)
            .sort()
            .at(-1) || current;
    const options = candidates(caseThreads(), person, reference, isFollowup);
    const rows = all().filter((r) => r.year === year);
    const evaluated = evaluate(rows, options, today());
    const used = new Set(evaluated.filter((x) => x.c).map((x) => x.c.id));
    const outside = options.filter(
      (c) =>
        !used.has(c.id) &&
        !isFollowup(c.record) &&
        c.record.closed &&
        c.record.closedAt &&
        (c.followups.length === 0 || c.followups.some((f) => !f.closed || f.closedAt?.startsWith(year + '-'))),
    );
    context = { options, rows, evaluated, outside };
    const scoped = evaluated.filter((x) => !term || x.row.term === term);
    const done = scoped.filter((x) => x.state === 'done');
    const need = scoped.filter((x) => x.state === 'missing').length;
    const pct = ratio(done.length, scoped.length);
    const risks = scoped.reduce((n, x) => n + (x.row.risks || 0), 0);
    const unknown = scoped.filter((x) => x.row.risks == null).length;
    const analysts = [...new Set(scoped.map((x) => x.row.person).filter(Boolean))].sort();
    if (!analysts.includes(who)) who = '';
    const counts = Object.fromEntries(
      Object.keys(filters).map((k) => [k, scoped.filter((x) => matches(x, k)).length]),
    );
    return `<header class="plan-header"><div><h1 tabindex="-1">Plan de trabajo</h1><p>Seguimientos de matrices · Corte al ${date(today())}</p></div>
   <div class="header-actions">${button('import', 'Importar', 'upload')}${rows.length ? button('export', 'Excel', 'download') : ''}${button('new', 'Añadir al plan', 'plus', 'primary')}</div></header>
   <section class="plan">
    <div class="plan-period"><label>Plan anual<select id="plan-year">${years.map((y) => option(y, y, year)).join('')}${option('new', 'Otro año…')}</select></label>
    <div class="plan-windows" role="group" aria-label="Período">${['Todo el año', ...termDates].map((name, i) => `<button type="button" data-period="${i}" aria-pressed="${term === i}">${name}</button>`).join('')}</div>
    ${button('generate', 'Matrices fuera del plan · ' + outside.length, 'layers')}</div>
   ${
     !rows.length
       ? `<section class="card plan-empty">${icon('plan')}<h2>Organiza los seguimientos de ${year}</h2>
   <p>Importa los Excel por cuatrimestre o el paquete inicial. También puedes generar el plan a partir de las matrices del sistema.</p>
   <div class="buttons">${button('import', 'Importar plan', 'upload', 'primary')}${button('generate', 'Generar desde casos', 'layers')}</div></section>`
       : `<div class="plan-summary"><section class="card plan-overview"><div class="plan-ring" style="--progress:${pct}%"><b>${scoped.length ? pct + '%' : '—'}</b></div>
   <div><h2>Cumplimiento confirmado</h2><strong>${done.length} de ${scoped.length} seguimientos</strong>
   <p>${done.filter((x) => x.onTime).length} en plazo · ${need} por vincular</p></div></section>
   <section class="card plan-terms"><h2>Avance por cuatrimestre</h2>
   ${terms
     .map((name, i) => {
       const group = evaluated.filter((x) => x.row.term === i + 1),
         n = group.filter((x) => x.state === 'done').length;
       return `<button data-period="${i + 1}" title="${name}" aria-pressed="${term === i + 1}"><span>${termDates[i]}</span><span class="plan-track"><i style="width:${ratio(n, group.length)}%"></i></span><b>${n} / ${group.length}</b></button>`;
     })
     .join('')}</section></div>
   <div class="plan-stats">${[
     ['waiting', 'pending'],
     ['active', 'inbox'],
     ['done', 'closed'],
     ['missing', 'link'],
     ['late', 'overdue'],
   ]
     .map(
       ([k, s]) =>
         `<button class="plan-${k}" data-plan-filter="${k}" aria-pressed="${filter === k}">${icon(s)}<span>${filters[k]}</span><b>${counts[k]}</b></button>`,
     )
     .join('')}</div>
   <section class="card plan-detail"><div class="row"><h2>${term ? terms[term - 1] : 'Seguimientos del año'}</h2><small>${risks} riesgos registrados${unknown ? ' · ' + unknown + ' sin cantidad' : ''}</small></div>
   <div class="plan-controls"><label class="plan-search">${icon('search')}<input type="search" id="plan-query" aria-label="Buscar en el plan" placeholder="Buscar matriz, caso u oficio" value="${e(query)}"></label>
   <select id="plan-who" aria-label="Responsable previsto">${option('', 'Todos los responsables')}${analysts.map((n) => option(n, n, who)).join('')}</select>
   <select id="plan-status" aria-label="Estado del plan">${Object.entries(filters)
     .map(([k, v]) => option(k, v + ' (' + counts[k] + ')', filter))
     .join('')}</select></div>
   <div id="plan-list">${list()}</div></section>
   <details class="plan-help"><summary>Cómo se mide el cumplimiento</summary>
   <p>Cierres de seguimiento confirmados en ${year}, divididos entre todas las matrices del período elegido, incluidas las que faltan por vincular. El período corresponde al plan, aunque el cierre ocurra después. El cierre de la matriz y las fórmulas del Excel no acreditan una entrega.</p>
   <p>Sin iniciar significa que hay un vínculo pero aún no hay seguimiento. Plazo vencido incluye toda meta sin cierre confirmado cuya fecha ya pasó. La búsqueda y los filtros de la lista no cambian los indicadores.</p></details>`
   }
   </section>`;
  }
  function list() {
    const q = clean(query);
    const items = context.evaluated
      .filter(
        (x) =>
          (!term || x.row.term === term) &&
          matches(x, filter) &&
          (!who || who === x.row.person) &&
          (!q ||
            [
              clean([x.row.title, x.row.department, x.row.person, x.row.source?.hint].join(' ')),
              x.c?.search || '',
            ].some((s) => s.includes(q))),
      )
      .sort((a, b) => a.row.term - b.row.term || (a.row.due || '9999').localeCompare(b.row.due || '9999'));
    if (!items.length)
      return '<div class="plan-list-info"><span role="status">No hay matrices para esta selección.</span><button data-plan="clear">Limpiar filtros</button></div>';
    return (
      `<div class="plan-list-info"><span role="status">${items.length} ${items.length === 1 ? 'matriz' : 'matrices'}</span>${filter !== 'all' || query || who ? '<button data-plan="clear">Limpiar filtros</button>' : ''}</div>` +
      items
        .map(({ row: r, c, state, follow, duplicate, late, onTime }) => {
          const warning = r.source?.warnings.length && !r.checked;
          return `<article class="plan-row"><div><small>${termDates[r.term - 1]} · ${r.risks == null ? 'Sin cantidad de riesgos' : r.risks + ' riesgos'}${warning ? ' · Revisar datos' : ''}</small>
       <h3>${e(r.title)}</h3>
       ${c ? `<button class="plan-anchor" data-case-timeline="${e(c.id)}">${icon('link')}${e(c.ref)}${follow && follow !== c.record ? ' · ' + e(reference(follow)) : ''}</button>` : `<small>${r.caseId ? 'El caso vinculado ya no existe' : r.source?.status ? 'Excel · ' + e(r.source.status) : 'Sin caso confirmado'}</small>`}</div>
       <div><b>${e(r.person || 'Sin responsable')}</b><small>${e(r.department || 'Sin dependencia')}</small></div>
       <div><span class="plan-label ${state}">${duplicate ? 'Vínculo duplicado' : labels[state]}</span>
       <small class="${late ? 'over-limit' : ''}">${state === 'done' ? (r.due ? (onTime ? 'En plazo' : 'Fuera de plazo') : 'Cierre') + ' · ' + date(follow.closedAt) : (late ? 'Venció · ' : r.due ? 'Meta · ' : '') + date(r.due)}</small>
       ${state === 'waiting' && c.record.closed ? `<button class="plan-anchor" data-start-followup="${e(c.id)}">${icon('plus')}Crear seguimiento</button>` : ''}</div>
       <button class="action" data-plan-edit="${e(r.id)}">${icon(state === 'missing' ? 'link' : 'edit')}${state === 'missing' ? 'Vincular' : 'Revisar'}</button>
      </article>`;
        })
        .join('')
    );
  }

  function modal(title, body, submit, onSave, wide = false) {
    dialog.innerHTML = `<section class="plan-modal ${wide ? 'wide' : ''}"><div class="row"><h2 id="dialog-title">${e(title)}</h2><button type="button" class="action" data-cancel aria-label="Cerrar">${icon('close')}</button></div>
   <form>${body}<div class="error" role="alert"></div><div class="buttons"><button type="button" data-cancel class="action">Cancelar</button><button type="submit" class="action primary">${submit}</button></div></form></section>`;
    const form = dialog.querySelector('form');
    const start = getData(),
      stamp = version;
    form.onsubmit = async (event) => {
      event.preventDefault();
      const err = form.querySelector('.error'),
        btn = form.querySelector('[type=submit]');
      if (btn.disabled) return;
      const fields = new FormData(form);
      btn.disabled = true;
      err.textContent = '';
      try {
        if (!visible() || start !== getData() || stamp !== version)
          throw Error('Actualiza el plan y vuelve a intentarlo.');
        await onSave(
          form,
          fields,
          () => visible() && stamp === version && form.isConnected && dialog.open && start === getData(),
        );
      } catch (error) {
        err.textContent = error.message;
        err.scrollIntoView({ block: 'nearest' });
      } finally {
        btn.disabled = false;
      }
    };
    if (!dialog.open) dialog.showModal();
    dialog.setAttribute('aria-labelledby', 'dialog-title');
    dialog.scrollTop = 0;
    return form;
  }
  function persist(next, message, reset = true) {
    if (reset) resetFilters();
    return save({ ...getData(), workPlan: next }, message);
  }
  function startImport() {
    modal(
      'Importar plan de trabajo',
      `<p>Selecciona uno o varios Excel originales por cuatrimestre o el paquete inicial de ambos años. Se leerán en este dispositivo.</p>
  <label>Archivos del plan<input name="files" type="file" accept=".xlsx,.json" multiple required></label>
  <p>Solo se guardarán los datos que confirmes. No se subirán los archivos originales ni las rutas internas.</p>`,
      'Revisar importación',
      async (form, fields, current) => {
        const sources = fields.getAll('files');
        if (sources.length > 10) throw Error('Selecciona hasta 10 archivos por importación.');
        const rows = [];
        for (const file of sources) rows.push(...(await readPlan(file)));
        if (!current()) return;
        const additions = prepareImport(rows, all(), context.options);
        if (!additions.length) throw Error('Todos los títulos ya figuran en esos años. No se modificó el plan.');
        const years = [...new Set(additions.map((m) => m.row.year))].sort();
        const exact = additions.filter((m) => m.auto).length;
        const flagged = additions.filter((m) => m.row.source.warnings.length).length;
        modal(
          'Revisar importación',
          `<p><strong>${years.map((y) => y + ' · ' + additions.filter((a) => a.row.year === y).length + ' matrices').join(' &nbsp; / &nbsp; ')}</strong></p>
    <p>${exact} coincidencias exactas únicas · ${additions.length - exact} por vincular · ${rows.length - additions.length} títulos repetidos omitidos. Se conservan las filas ya importadas.</p>
    ${flagged ? `<p class="plan-warning">${flagged} filas con avisos. Las fechas de otro año se proyectan al año del título. Las fechas inválidas quedan sin definir. Revisa los datos desde cada matriz.</p>` : ''}
    <p>El estado de Excel se conserva solo como referencia. Las sugerencias requieren confirmación individual después de importar.</p>
    <div class="plan-preview">${additions
      .map(
        (
          { row: r, auto, best },
          i,
        ) => `<label><input type="checkbox" name="include" value="${i}" checked><span><small>${r.year} · ${termDates[r.term - 1]} · Fila ${r.source.index}${r.source.warnings.length ? ' · Revisar datos' : ''}</small><b>${e(r.title)}</b>
    <small>${auto ? 'Exacta · ' + e(auto.ref) + ' · ' + e(auto.record.topic) : best ? 'Sugerencia · ' + e(best.ref) + ' · ' + e(best.record.topic) : 'Sin coincidencia'}</small></span></label>`,
      )
      .join('')}</div>
    ${exact ? '<label class="plan-check"><input type="checkbox" name="auto" checked> Vincular las coincidencias exactas únicas</label>' : ''}`,
          'Confirmar importación',
          (_, values) => {
            const selected = values.getAll('include').map((i) => additions[i]);
            if (!selected.length) throw Error('Selecciona al menos una matriz.');
            const created = selected.map(({ row, auto }) => ({
              ...row,
              id: crypto.randomUUID(),
              caseId: values.has('auto') ? auto?.id || '' : '',
              source: { ...row.source, originalTitle: row.title },
            }));
            year = Math.min(...created.map((r) => r.year));
            return persist([...all(), ...created], created.length + ' matrices incorporadas al plan.');
          },
          true,
        );
      },
    );
  }

  function editor(row) {
    const existing = !!row;
    const t = term || (today().startsWith(year + '-') ? termOf(today()) : 1);
    const [first, last] = defaults(year, t);
    const r = row || { title: '', person: '', department: '', start: first, due: last, term: t, caseId: '', year };
    const src = r.source;
    const used = new Set(context.evaluated.filter((x) => x.row.id !== r.id && x.c).map((x) => x.c.id));
    const pool = context.options.filter((c) => !used.has(c.id));
    let picked = pool.find((c) => c.stages.some((s) => s.id === r.caseId));
    const snapshot = getData();
    const form = modal(
      existing ? 'Revisar matriz del plan' : 'Añadir al plan de ' + year,
      `
   <label>Título previsto<input name="title" maxlength="500" required value="${e(r.title)}" placeholder="Escribe el título o selecciona un caso"></label>
   <section class="plan-linker"><h3>Vínculo con Casos</h3><div id="plan-choice"></div>
    <label class="plan-search">${icon('search')}<input type="search" aria-label="Buscar en Casos" placeholder="Título, número, correlativo u oficio" id="plan-lookup"></label>
    <div id="plan-suggestions"></div></section>
    <div class="fields"><label>Cuatrimestre<select name="term">${terms.map((n, i) => option(i + 1, n, r.term)).join('')}</select></label>
    <label>Riesgos identificados<input type="number" name="risks" min="0" max="99999" value="${r.risks ?? ''}"></label>
    <label>Inicio previsto<input name="start" type="date" value="${r.start}" min="${year}-01-01" max="${year}-12-31"></label>
    <label>Fecha meta<input name="due" type="date" value="${r.due}" min="${year}-01-01" max="${year}-12-31"></label></div>
    <label>Responsable previsto<input list="plan-people" name="person" maxlength="180" value="${e(r.person)}"></label>
    <datalist id="plan-people">${getData()
      .people.map((p) => option(p.name, p.name))
      .join('')}</datalist>
    <label>Dependencia<input name="department" maxlength="250" value="${e(r.department)}" list="plan-departments"></label>
    <datalist id="plan-departments">${getData()
      .departments.map((p) => option(p.name, p.name))
      .join('')}</datalist>
    ${
      src
        ? `<details class="plan-source" ${src.warnings.length && !r.checked ? 'open' : ''}><summary>Excel original · Fila ${src.index} · N.º ${src.number}</summary>
      <p>${e(src.originalTitle)} · ${e(src.status || 'Sin estado')}${src.hint ? ' · Posible caso ' + e(src.hint) : ''}</p>
      ${src.warnings.length ? `<p class="plan-warning">${e(src.warnings.join(' '))}</p>` : ''}
      ${src.times.map(([a, b], i) => `<div><b>${i ? phases[i - 1] : 'Período'}</b><span>${e(a || '—')} → ${e(b || '—')}</span></div>`).join('')}
     </details>${src.warnings.length ? `<label class="plan-check"><input type="checkbox" name="checked" ${r.checked ? 'checked' : ''}> Revisé las diferencias del Excel</label>` : ''}`
        : ''
    }
    <label>Observaciones<textarea name="notes" maxlength="1500" rows="2" placeholder="Motivo de la reprogramación o del atraso">${e(r.notes)}</textarea></label>
    ${existing ? '<button type="button" class="action danger" id="plan-remove">Retirar del plan</button>' : ''}`,
      'Guardar',
      (_, fields) => {
        const v = Object.fromEntries(fields);
        if (!clean(v.title)) throw Error('Escribe el título de la matriz.');
        if (v.due && v.start && v.due < v.start)
          throw Error('La fecha meta debe ser igual o posterior al inicio.');
        if (context.rows.some((x) => x.id !== r.id && clean(x.title) === clean(v.title)))
          throw Error('Ya existe una matriz con ese título en el plan.');
        const entry = {
          ...r,
          id: r.id || crypto.randomUUID(),
          term: Number(v.term),
          start: v.start,
          due: v.due,
          title: v.title.trim(),
          person: v.person.trim(),
          department: v.department.trim(),
          risks: v.risks === '' ? null : Number(v.risks),
          notes: v.notes.trim(),
          checked: !!v.checked,
          caseId: picked?.id || '',
        };
        return persist(
          existing ? all().map((x) => (x.id === entry.id ? entry : x)) : [...all(), entry],
          'Plan actualizado.',
          !existing,
        );
      },
    );
    const lookup = form.querySelector('#plan-lookup'),
      fields = form.elements;
    function choices() {
      form.querySelector('#plan-choice').innerHTML = picked
        ? `<div><b>${e(picked.ref)} · ${e(picked.record.topic)}</b>
      <small>${e(picked.person)} · ${e(picked.record.office)} · ${e(picked.record.number)}</small></div><button type="button" class="action" data-unpick>Quitar vínculo</button>`
        : `<small>Sin vínculo. ${src?.hint ? 'Posible número de caso ' + e(src.hint) + '. ' : ''}Puedes guardar y vincular después.</small>`;
      const q = clean(lookup.value);
      const options = q
        ? pool.filter((c) => q.split(' ').every((w) => c.search.includes(w))).map((c) => ({ c }))
        : suggestions({ ...r, title: fields.title.value }, pool);
      form.querySelector('#plan-suggestions').innerHTML =
        options
          .filter((m) => m.c !== picked)
          .slice(0, q ? 40 : 4)
          .map(
            ({ c, number, exact }) =>
              `<button type="button" data-pick="${e(c.id)}"><span><small>${number ? 'Número sugerido · ' : exact ? 'Título exacto · ' : ''}${e(c.ref)} · ${e(c.person)} · ${e(c.record.number || c.record.office)}</small>
      <b>${e(c.record.topic)}</b><small>${c.followups.length ? c.followups.map((s) => e(reference(s)) + ' · ' + (s.closed ? 'Cierre ' + date(s.closedAt) : 'En curso')).join(' / ') : 'Sin seguimiento'}</small></span>${icon('link')}</button>`,
          )
          .join('') ||
        (!picked || q ? '<small>Sin coincidencias disponibles. Busca por otra palabra o número.</small>' : '');
    }
    lookup.oninput = fields.title.oninput = choices;
    lookup.onkeydown = (event) => {
      if (event.key === 'Enter') event.preventDefault();
    };
    fields.term.onchange = () => {
      [fields.start.value, fields.due.value] = defaults(year, Number(fields.term.value));
    };
    form.onclick = (event) => {
      const b = event.target.closest('button');
      if (!b) return;
      if (b.dataset.pick) {
        picked = pool.find((c) => c.id === b.dataset.pick);
        if (!existing) {
          fields.title.value = picked.record.topic || '';
          fields.person.value = picked.person;
          fields.department.value =
            getData().departments.find((d) => d.id === picked.record.department)?.name || '';
        }
        lookup.value = '';
        choices();
      }
      if (b.hasAttribute('data-unpick')) {
        picked = null;
        choices();
      }
      if (
        b.id === 'plan-remove' &&
        visible() &&
        getData() === snapshot &&
        confirm('¿Retirar esta matriz del plan anual? Se conservarán los casos y sus documentos.')
      )
        void persist(
          all().filter((x) => x.id !== r.id),
          'Matriz retirada del plan.',
        );
    };
    choices();
  }
  function generate() {
    const others = context.outside
      .map((c) => {
        const planned = followupDate(c.record, true);
        const t = term || (planned?.startsWith(year + '-') ? termOf(planned) : 1);
        const prior = all()
          .filter((r) => c.stages.some((s) => s.id === r.caseId))
          .map((r) => r.year);
        return { c, planned, t, prior };
      })
      .sort((a, b) => a.planned.localeCompare(b.planned));
    const form = modal(
      'Matrices fuera del plan de ' + year,
      `
   <p>Matrices cerradas sin vínculo en este plan, con seguimiento abierto, cerrado en ${year} o aún sin crear. Comprueba primero los títulos por vincular para evitar duplicados.</p>
   <label class="plan-search">${icon('search')}<input type="search" id="plan-find" placeholder="Buscar en matrices" aria-label="Buscar en matrices"></label>
   <label>Cuatrimestre para las seleccionadas<select name="term">${option(0, 'Según la fecha sugerida', term)}${terms.map((n, i) => option(i + 1, n, term)).join('')}</select></label>
   <p>La propuesta usa el mes siguiente al cierre de la matriz. Para fechas de otros años se propone el primer cuatrimestre. Puedes cambiarlo antes de guardar.</p>
   <label class="plan-check"><input type="checkbox" id="plan-bulk">Seleccionar visibles</label>
   <div class="plan-preview">${
     others
       .map(
         ({ c, planned, t, prior }, i) => `<label><input type="checkbox" name="add" value="${i}">
    <span><b>${e(c.record.topic)}</b><small>${e(c.ref)} · ${e(c.person)} · ${c.followups.length ? 'Con seguimiento' : 'Sin seguimiento'}${prior.length ? ' · En plan ' + prior.join(', ') : ''}</small>
    <small>Fecha sugerida · ${date(planned)} · <span data-proposal>${terms[t - 1]}</span></small></span></label>`,
       )
       .join('') || '<p>No hay matrices elegibles fuera del plan.</p>'
   }</div>`,
      'Añadir seleccionadas',
      (_, values) => {
        const selected = values.getAll('add').map((i) => others[i]);
        if (!selected.length) throw Error('Selecciona alguna matriz.');
        const names = new Set(context.rows.map((r) => clean(r.title)));
        const entries = selected.map(({ c, planned }) => {
          const title = c.record.topic;
          if (!clean(title) || names.has(clean(title)))
            throw Error('Revisa este título repetido o vacío antes de añadirlo: ' + title);
          names.add(clean(title));
          const t = Number(values.get('term')) || (planned.startsWith(year + '-') ? termOf(planned) : 1);
          const [first, due] = defaults(year, t);
          return {
            id: crypto.randomUUID(),
            caseId: c.id,
            title,
            year,
            term: t,
            start: planned >= first && planned <= due ? planned : first,
            due,
            risks: null,
            person: c.record.person ? c.person : '',
            department: getData().departments.find((d) => d.id === c.record.department)?.name || '',
            notes: '',
          };
        });
        return persist([...all(), ...entries], entries.length + ' matrices añadidas.');
      },
      true,
    );
    const checks = [...form.querySelectorAll('[name=add]')];
    const bulk = form.querySelector('#plan-bulk');
    const count = () => {
      form.querySelector('[type=submit]').textContent =
        'Añadir seleccionadas (' + checks.filter((n) => n.checked).length + ')';
      bulk.checked =
        checks.some((n) => !n.parentElement.hidden) && checks.every((n) => n.checked || n.parentElement.hidden);
    };
    form.querySelector('#plan-find').oninput = (event) => {
      checks.forEach((n, i) => (n.parentElement.hidden = !others[i].c.search.includes(clean(event.target.value))));
      count();
    };
    bulk.onchange = () => {
      checks.forEach((n) => {
        if (!n.parentElement.hidden) n.checked = bulk.checked;
      });
      count();
    };
    form.onchange = () => {
      count();
      form.querySelectorAll('[data-proposal]').forEach((el, i) => {
        const planned = others[i].planned;
        el.textContent =
          terms[(Number(form.elements.term.value) || (planned.startsWith(year + '-') ? termOf(planned) : 1)) - 1];
      });
    };
    count();
  }
  async function download() {
    const items = context.evaluated.slice().sort((a, b) => a.row.term - b.row.term),
      y = year,
      stamp = version;
    const { buildWorkbook, downloadWorkbook } = await import('./minutas-excel.js?v=32');
    if (!visible() || version !== stamp) return;
    const summary = [...terms, 'Total anual'].map((n, i) => {
      const group = items.filter((x) => i === 3 || x.row.term === i + 1);
      const count = (k) => group.filter((x) => matches(x, k)).length;
      return [
        n,
        group.length,
        count('done'),
        group.length ? ratio(count('done'), group.length) + '%' : '—',
        count('missing'),
        count('waiting'),
        count('active'),
        count('late'),
        today(),
      ];
    });
    downloadWorkbook(
      'Plan_de_trabajo_' + y + '.xlsx',
      buildWorkbook([
        {
          name: 'Cumplimiento',
          columns: [
            ['Período', 28],
            ['Matrices', 15],
            ['Cierres', 14],
            ['Avance', 14],
            ['Por vincular', 18],
            ['Sin iniciar', 16],
            ['En curso', 16],
            ['Plazo vencido', 19],
            ['Corte', 16, true],
          ],
          rows: summary,
        },
        {
          name: 'Plan ' + y,
          columns: [
            ['Cuatrimestre', 25],
            ['Matriz', 58],
            ['Riesgos', 13],
            ['Responsable previsto', 32],
            ['Dependencia', 40],
            ['Inicio', 16, true],
            ['Meta', 16, true],
            ['Estado', 22],
            ['Plazo', 20],
            ['Correlativo', 22],
            ['Caso', 20],
            ['Seguimiento', 22],
            ['Cierre real', 17, true],
            ['Oficio de respuesta', 35],
            ['Observaciones', 46],
            ['Fila Excel', 14],
            ['Estado original', 22],
            ['Observaciones de origen', 48],
          ],
          rows: items.map(({ row: r, c, state, follow, onTime, late }) => [
            terms[r.term - 1],
            r.title,
            r.risks,
            r.person,
            r.department,
            r.start,
            r.due,
            labels[state],
            late ? 'Vencido' : state === 'done' && r.due ? (onTime ? 'En plazo' : 'Fuera de plazo') : '',
            c?.ref,
            c?.record.number,
            follow ? reference(follow) : '',
            follow?.closed ? follow.closedAt : '',
            follow?.responseOffice,
            r.notes,
            r.source?.index,
            r.source?.status,
            r.source?.warnings.join(' '),
          ]),
        },
      ]),
    );
  }

  main.addEventListener('click', (event) => {
    if (!visible()) return;
    const b = event.target.closest('button');
    if (!b) return;
    if ('period' in b.dataset) {
      resetFilters();
      term = Number(b.dataset.period);
      redraw();
      return;
    }
    if (b.dataset.planFilter) {
      filter = filter === b.dataset.planFilter ? 'all' : b.dataset.planFilter;
      redraw();
      return;
    }
    if (b.dataset.planEdit) {
      editor(context.rows.find((r) => r.id === b.dataset.planEdit));
      return;
    }
    switch (b.dataset.plan) {
      case 'import':
        startImport();
        break;
      case 'new':
        editor();
        break;
      case 'generate':
        generate();
        break;
      case 'export':
        void download().catch(() => notify('No se pudo generar el Excel.'));
        break;
      case 'clear':
        filter = 'all';
        query = who = '';
        redraw();
        break;
    }
  });
  function redraw() {
    main.innerHTML = render();
  }
  main.addEventListener('input', (event) => {
    if (!visible() || event.target.id !== 'plan-query') return;
    query = event.target.value;
    main.querySelector('#plan-list').innerHTML = list();
  });
  main.addEventListener('change', (event) => {
    if (!visible()) return;
    const { id, value } = event.target;
    if (id === 'plan-year') {
      if (value === 'new') {
        event.target.value = year;
        modal(
          'Elegir año del plan',
          `<label>Año<input type="number" min="1900" max="2100" required name="year" value="${Math.min(2100, year + 1)}"></label>`,
          'Abrir plan',
          (_, fields) => {
            year = Number(fields.get('year'));
            dialog.close();
            resetFilters();
            redraw();
          },
        );
        return;
      }
      year = Number(value);
      resetFilters();
    } else if (id === 'plan-who') who = value;
    else if (id === 'plan-status') filter = value;
    else return;
    redraw();
    main.querySelector('#' + id)?.focus({ preventScroll: true });
  });
  return { render, reset };
}
