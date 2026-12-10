const initialPeriod = '2026-12';
const validPeriod = /^\d{4}-(0[1-9]|1[0-2])$/;
const identifier = (number, date) => `DRIGCT-RT-${number}-${date.slice(0, 4)}`;
const personKey = person => JSON.stringify([person.group, person.id]);
const normalizedName = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLocaleLowerCase('es-GT').trim().replace(/\s+/g, ' ');

function suggestPerson(name, roster) {
  const alias = normalizedName(name);
  if (!alias) return '';
  const exact = roster.filter(person => normalizedName(person.name) === alias);
  if (exact.length === 1) return exact[0].name;
  const matches = roster.filter(person => normalizedName(person.name).startsWith(alias + ' '));
  return exact.length === 0 && matches.length === 1 ? matches[0].name : '';
}

export function createMinutesView({ main, dialog, getClient, getRoster, isAdmin, isVisible, redraw, openForm,
  notify, escape, formatDate, monthFormat, today }) {
  let period = initialPeriod;
  let snapshot;
  let request = 0;
  let session = 0;
  let saving = false;
  let failure = '';

  function reset() {
    request++;
    session++;
    period = initialPeriod;
    snapshot = null;
    saving = false;
    failure = '';
  }

  function render() {
    const selectedMonth = monthFormat.format(new Date(period + '-01T00:00:00Z'));
    const state = snapshot?.closedAt ? 'Cerrado' : snapshot?.open ? 'Correlativos provisionales' : 'Sin abrir';
    const control = snapshot?.open && snapshot.people.length && !saving
      ? '<button type="button" class="action primary" data-minute-action="add">Nueva minuta</button>' : '';
    const linkControl = isAdmin() && snapshot
      ? `<button type="button" class="action" data-minute-action="link" ${saving ? 'disabled' : ''}>Vincular analistas</button>` : '';
    const adminActions = isAdmin() && snapshot ? [
      snapshot.open && period === initialPeriod ? ['first', 'Ajustar correlativo inicial'] : null,
      snapshot.open && period === initialPeriod ? ['import', 'Importar Excel de minutas'] : null,
      snapshot.open ? ['close', 'Cerrar mes y generar Excel'] : null,
      snapshot.canOpen ? ['open', 'Abrir mes'] : null,
      snapshot.closedAt ? ['excel', 'Descargar Excel final'] : null,
    ].filter(Boolean).map(([key, label]) => `<button type="button" class="action" data-minute-action="${key}" ${saving ? 'disabled' : ''}>${label}</button>`).join('') : '';
    const status = failure
      ? `<p class="error" role="alert">${escape(failure)}</p>`
      : !snapshot ? '<p role="status">Cargando vista previa…</p>' : '';
    return `<section class="card">
      <div class="toolbar minutes-toolbar">
        <label>Mes<input type="month" id="minutes-period" min="1900-01" value="${period}" required ${saving ? 'disabled' : ''}></label>
        <div class="buttons"><button type="button" class="action" data-minute-action="refresh" ${saving ? 'disabled' : ''}>Actualizar vista</button>${linkControl}${control}</div>
      </div>
      ${status}
      ${snapshot ? `<div class="minutes-heading">
        <div><h2>${escape(selectedMonth)}</h2><p>${snapshot.minutes.length} ${snapshot.minutes.length === 1 ? 'minuta' : 'minutas'}${snapshot.open ? ' · Inicio en ' + snapshot.firstNumber : ''}</p></div>
        <span class="pill ${snapshot.closedAt ? 'done' : ''}">${state}</span>
      </div>
      ${snapshot.open && !snapshot.people.length ? '<p>Tu cuenta necesita un analista activo en Catálogos para registrar minutas.</p>' : ''}
      ${snapshot.minutes.length ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Vista previa de minutas">
        <table class="minutes-table"><thead><tr><th scope="col">Correlativo</th><th scope="col">Fecha</th><th scope="col">Minuta</th>
        <th scope="col">Tema</th><th scope="col">Persona</th>${snapshot.open ? '<th scope="col"><span class="visually-hidden">Acciones</span></th>' : ''}</tr></thead>
        <tbody>${snapshot.minutes.map(entry => `<tr><td>${entry.number}</td><td><time datetime="${escape(entry.date)}">${escape(formatDate(entry.date))}</time></td>
          <td>${escape(identifier(entry.number, entry.date))}</td><td>${escape(entry.topic)}</td><td>${escape(entry.person)}</td>
          ${snapshot.open ? `<td>${entry.editable ? `<button type="button" class="action" data-minute-action="edit" data-minute-id="${escape(entry.id)}" aria-label="Editar minuta ${entry.number}">Editar</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody>
        </table></div>` : `<p class="empty">${snapshot.open ? 'Todavía no hay minutas en este mes.' : snapshot.closedAt ? 'Este mes se cerró sin minutas.' : 'El administrador puede abrir este mes después de cerrar el anterior.'}</p>`}
        ${adminActions ? `<div class="buttons minutes-actions">${adminActions}</div>` : ''}
      ` : ''}
    </section>`;
  }

  async function refresh() {
    if (!isVisible() || saving) return false;
    const token = ++request;
    try {
      const { data, error } = await getClient().rpc('risk_minutas_snapshot', {p_period: period + '-01'});
      if (token !== request || !isVisible()) return false;
      if (error) throw error;
      snapshot = data;
      failure = '';
      redraw();
      return true;
    } catch (error) {
      if (token !== request || !isVisible()) return false;
      failure = ['PGRST202', '42883'].includes(error?.code)
        ? 'Ejecuta minutas.sql en Supabase para habilitar esta sección.'
        : 'No se pudo actualizar la vista previa. Intenta de nuevo.';
      redraw();
      return false;
    }
  }

  async function download() {
    if (!snapshot?.closedAt || !isAdmin()) return;
    const filePeriod = period;
    const entries = snapshot.minutes.map(entry => ({...entry, identifier: identifier(entry.number, entry.date)}));
    const { buildMinutesWorkbook } = await import('./minutas-excel.js?v=24');
    const blobUrl = URL.createObjectURL(new Blob([buildMinutesWorkbook(filePeriod, entries)],
      {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `Minutas_DRIGCT_${filePeriod}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
  }

  async function write(action, args = {}, form = null) {
    if (saving) return;
    saving = true;
    const saveSession = session;
    const formButton = form?.querySelector('button[type="submit"]');
    if (formButton) formButton.disabled = true;
    if (!form) redraw();
    try {
      const { data, error } = action === 'link'
        ? await getClient().rpc('risk_minutas_link_analysts', {p_links: args.links})
        : action === 'import'
        ? await getClient().rpc('risk_minutas_import', {p_rows: args.rows, p_revision: snapshot.revision})
        : await getClient().rpc('risk_minutas_write', {
        p_action: action, p_period: period + '-01', p_revision: snapshot.revision, ...args
      });
      if (saveSession !== session || !isVisible()) return;
      if (error) throw error;
      if (form && dialog.contains(form) && dialog.open) dialog.close();
      saving = false;
      const refreshed = await refresh();
      if (action === 'close' && refreshed) {
        try { await download(); } catch { notify('El mes se cerró. Puedes volver a descargar el Excel final.'); return; }
      }
      notify(action === 'close' ? (refreshed ? 'Mes cerrado. Los correlativos ya son definitivos.'
        : 'Mes cerrado. Actualiza la vista para descargar el Excel final.')
        : action === 'open' ? 'Mes abierto para el ingreso de minutas.'
        : action === 'link' ? (data === 1 ? 'Se vinculó una minuta.' : `Se vincularon ${data} minutas.`)
        : 'Cambios guardados.');
    } catch (error) {
      if (saveSession !== session || !isVisible()) return;
      const message = ['22023','42501','40001'].includes(error?.code) ? error.message
        : action === 'link' && ['PGRST202', '42883'].includes(error?.code)
          ? 'Ejecuta minutas-vincular-analistas.sql en Supabase para habilitar esta herramienta.'
          : 'No se pudo completar la operación. Intenta de nuevo.';
      if (form && dialog.contains(form) && dialog.open) form.querySelector('.error').textContent = message;
      else notify(message);
      if (!form && error?.code === '40001') {
        saving = false;
        await refresh();
      }
    } finally {
      if (saveSession === session) {
        saving = false;
        if (formButton) formButton.disabled = false;
        if (isVisible()) redraw();
      }
    }
  }

  async function openAnalystLinker() {
    const roster = getRoster();
    let pending = [];
    const selected = () => [...form.querySelectorAll('[data-minute-alias]')].flatMap(group => {
      const person = roster.find(item => personKey(item) === group.querySelector('select').value);
      if (!person) return [];
      return [...group.querySelectorAll('input:checked')].map(input => ({
        id: input.value, person_group: person.group, person_id: person.id
      }));
    });
    openForm('Vincular analistas de minutas', `
      <p>Elige a la persona del catálogo para cada nombre importado. Abre el detalle para excluir minutas si el mismo nombre corresponde a más de una persona.</p>
      <label>Alcance<select name="scope" disabled><option value="all">Todo el historial</option>
        <option value="month">Mes seleccionado</option></select></label>
      <div data-minute-alias-list class="minutes-link-list"></div>
      <p data-minute-link-status role="status">Consultando minutas pendientes…</p>`, () => {
      const links = selected();
      if (links.length) void write('link', {links}, form);
    });
    const form = dialog.querySelector('form');
    const scope = form.elements.scope;
    const list = form.querySelector('[data-minute-alias-list]');
    const status = form.querySelector('[data-minute-link-status]');
    const submit = form.querySelector('[type="submit"]');
    submit.textContent = 'Vincular seleccionadas';
    submit.disabled = true;

    const updateCount = () => {
      const total = selected().length;
      status.textContent = total ? `${total} ${total === 1 ? 'minuta se vinculará' : 'minutas se vincularán'}.` : 'Elige un analista para comenzar.';
      submit.disabled = saving || !total;
    };
    const showNames = () => {
      const grouped = new Map();
      for (const entry of pending) {
        if (scope.value === 'month' && !entry.date.startsWith(period + '-')) continue;
        const entries = grouped.get(entry.person) ?? [];
        entries.push(entry);
        grouped.set(entry.person, entries);
      }
      list.innerHTML = [...grouped].sort(([a], [b]) => a.localeCompare(b, 'es-GT')).map(([name, entries]) => {
        const suggestion = suggestPerson(name, roster);
        return `<fieldset class="minutes-link-group" data-minute-alias>
          <legend>${escape(name)} · ${entries.length} ${entries.length === 1 ? 'minuta' : 'minutas'}</legend>
          <label>Analista para ${escape(name)}<select>
            <option value="">Dejar pendiente</option>
            ${roster.map(person => `<option value="${escape(personKey(person))}">${escape(person.name)}
              · ${person.group === 'people' ? 'Riesgos' : 'Investigación'}${person.active === false ? ' (inactivo)' : ''}</option>`).join('')}
          </select></label>
          ${suggestion ? `<p class="minutes-link-suggestion">Sugerencia: ${escape(suggestion)}</p>` : ''}
          <details><summary>Revisar minutas</summary>
            ${entries.map(entry => `<label class="minutes-link-entry"><input type="checkbox" value="${escape(entry.id)}" checked>
              <span><strong>${escape(identifier(entry.number, entry.date))}</strong> · ${escape(formatDate(entry.date))}
                <span>${escape(entry.topic)}</span></span></label>`).join('')}
          </details></fieldset>`;
      }).join('');
      updateCount();
      if (!grouped.size) status.textContent = 'No hay minutas pendientes de vincular en este alcance.';
    };

    if (!roster.length) {
      status.textContent = 'Agrega un analista en Catálogos para vincular las minutas.';
      return;
    }
    try {
      const {data, error} = await getClient().rpc('risk_minutas_unlinked');
      if (!dialog.open || !dialog.contains(form)) return;
      if (error) throw error;
      pending = data;
      scope.disabled = false;
      scope.addEventListener('change', showNames);
      list.addEventListener('change', updateCount);
      showNames();
    } catch (error) {
      if (!dialog.open || !dialog.contains(form)) return;
      status.textContent = '';
      form.querySelector('.error').textContent = ['PGRST202', '42883'].includes(error?.code)
        ? 'Ejecuta minutas-vincular-analistas.sql en Supabase para habilitar esta herramienta.'
        : 'No se pudieron consultar las minutas pendientes. Cierra la herramienta y vuelve a abrirla.';
    }
  }

  function minuteEditor(entry = null) {
    if (!snapshot?.open || (!entry && !snapshot.people.length)) return;
    const roster = [...snapshot.people];
    if (entry && !roster.some(person => person.group === entry.personGroup && person.id === entry.personId)) {
      roster.push({group: entry.personGroup, id: entry.personId, name: entry.person});
    }
    const selected = entry ? personKey({group: entry.personGroup, id: entry.personId}) : !isAdmin() ? personKey(roster[0]) : '';
    const min = period + '-01';
    const limit = new Date(min + 'T00:00:00Z');
    limit.setUTCMonth(limit.getUTCMonth() + 1, 0);
    const date = entry?.date ?? (today().startsWith(period) ? today() : min);
    const id = entry?.id ?? crypto.randomUUID();
    openForm(entry ? 'Editar minuta' : 'Registrar minuta', `
      <label>Fecha de la reunión<input type="date" name="date" value="${escape(date)}" min="${min}" max="${limit.toISOString().slice(0, 10)}" required></label>
      <label>Tema<input name="topic" value="${escape(entry?.topic)}" maxlength="500" required></label>
      <label>Analista<select name="person" required ${isAdmin() ? '' : 'disabled'}>
        <option value="">Selecciona un analista</option>
        ${roster.map(person => `<option value="${escape(personKey(person))}" ${personKey(person) === selected ? 'selected' : ''}>${escape(person.name)}${isAdmin() ? (person.group === 'people' ? ' · Riesgos' : ' · Investigación') : ''}</option>`).join('')}
      </select></label>`, (form, values) => {
        const person = roster.find(person => personKey(person) === (isAdmin() ? values.person : selected));
        if (!person || !values.topic.trim()) {
          form.querySelector('.error').textContent = 'Selecciona el analista y escribe el tema.';
          return;
        }
        void write(entry ? 'edit' : 'add', {p_id: id, p_date: values.date, p_topic: values.topic,
          p_person_group: person.group, p_person_id: person.id}, form);
      }, entry?.editable ? '<button type="button" class="action danger" data-minute-delete>Eliminar minuta</button>' : '');
    dialog.querySelector('[data-minute-delete]')?.addEventListener('click', event => {
      if (confirm('¿Eliminar esta minuta? Se actualizarán los correlativos provisionales.')) {
        void write('delete', {p_id: entry.id}, event.currentTarget.form);
      }
    });
  }

  function openBaselineImport() {
    let candidate;
    openForm('Importar Excel de minutas', `
      <p>Selecciona el historial hasta noviembre de 2026. Se guardarán las minutas anteriores con su numeración original.</p>
      <label>Archivo Excel<input type="file" name="workbook" accept=".xlsx" required></label>
      <p id="minutes-import-result" role="status"></p>`, (form) => {
        if (candidate) void write('import', {rows: candidate.rows}, form);
      });
    const form = dialog.querySelector('form');
    const fileInput = form.elements.workbook;
    const submit = form.querySelector('[type="submit"]');
    const result = form.querySelector('#minutes-import-result');
    submit.textContent = 'Importar minutas';
    submit.disabled = true;
    let selection = 0;
    fileInput.addEventListener('change', async () => {
      const check = ++selection;
      const file = fileInput.files[0];
      candidate = null;
      submit.disabled = true;
      result.textContent = file ? 'Leyendo el Excel…' : '';
      form.querySelector('.error').textContent = '';
      if (!file) return;
      try {
        const {readMinutesBaseline} = await import('./minutas-excel.js?v=24');
        const last = await readMinutesBaseline(file, period);
        if (check !== selection || !dialog.open || !dialog.contains(form)) return;
        candidate = last;
        result.textContent = `${last.rows.length} filas listas para importar.` + (last.last
          ? ` Último correlativo de 2026 en el archivo: ${last.last.identifier}. Inicio propuesto: ${last.last.number + 1}.` : '');
        submit.disabled = false;
      } catch (error) {
        if (check !== selection || !dialog.open || !dialog.contains(form)) return;
        result.textContent = '';
        form.querySelector('.error').textContent = error.message || 'No se pudo leer el Excel.';
      }
    });
  }

  main.addEventListener('change', event => {
    if (event.target.id !== 'minutes-period' || saving) return;
    const requestedPeriod = event.target.value;
    if (!validPeriod.test(requestedPeriod) || requestedPeriod < '1900-01') {
      event.target.value = period;
      notify('Selecciona un mes válido.');
      return;
    }
    period = requestedPeriod;
    snapshot = null;
    failure = '';
    redraw();
    void refresh();
  });
  main.addEventListener('click', event => {
    const button = event.target.closest('button[data-minute-action]');
    if (!button || saving || !isVisible()) return;
    const action = button.dataset.minuteAction;
    if (action === 'refresh') { void refresh(); return; }
    if (!snapshot) return;
    if (action === 'add') minuteEditor();
    if (action === 'edit') {
      const entry = snapshot.minutes.find(entry => entry.id === button.dataset.minuteId && entry.editable);
      if (entry) minuteEditor(entry);
    }
    if (!isAdmin()) return;
    if (action === 'link') void openAnalystLinker();
    if (action === 'import' && snapshot.open && period === initialPeriod) openBaselineImport();
    if (action === 'first' && snapshot.open) {
      openForm('Correlativo inicial de diciembre', `<label>Primer número<input type="number" name="first"
        min="1" max="999999999" step="1" value="${snapshot.firstNumber}" required></label>`, (form, values) => {
        void write('first', {p_first: Number(values.first)}, form);
      });
    }
    if (action === 'close' && snapshot.open && confirm('¿Cerrar este mes? Los correlativos quedarán definitivos y el ingreso de minutas se cerrará.')) {
      void write('close');
    }
    if (action === 'open' && snapshot.canOpen) void write('open');
    if (action === 'excel') void download().catch(() => notify('No se pudo generar el Excel. Intenta de nuevo.'));
  });

  return { reset, render, refresh };
}
