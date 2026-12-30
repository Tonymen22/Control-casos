const MiB = 1024 * 1024;
const maxFileMB = 25;
const chunkSize = 6 * MiB;
const sizeError = `Cada archivo debe pesar entre 1 byte y ${maxFileMB} MB.`;

const maxNameLength = 255;
function fileProblem(file, selected) {
  if (selected.length >= 5) return 'Solo puedes adjuntar 5 archivos por envío.';
  if (!/^.+[.]docx$/i.test(file.name)) return 'Selecciona un documento de Word con extensión .docx.';
  if (/[\/\\\x00-\x1f\x7f-\x9f]/.test(file.name)) return 'El nombre contiene caracteres no admitidos.';
  const length = Array.from(file.name).length;
  if (length > maxNameLength)
    return `El nombre tiene ${length} caracteres. Acórtalo a ${maxNameLength} como máximo, incluida la extensión.`;
  if (!file.size || file.size > maxFileMB * MiB) return sizeError;
  if (selected.some((other) => other.name === file.name)) return 'Este nombre ya está en la lista.';
  return '';
}

const bucket = 'risk-reviews';
const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const sizeText = (n) => (n < 1048576 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
const dateTime = new Intl.DateTimeFormat('es-GT', {
  timeZone: 'America/Guatemala',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

// Inspect only the package manifest, never render Word content in the browser.
async function checkDocx(file) {
  if (!file.size || file.size > maxFileMB * MiB) throw Error(sizeError);
  const { unzipSync } = await import('./fflate.js');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 22 || bytes[0] !== 80 || bytes[1] !== 75) throw Error();
    let document = false;
    const parts = unzipSync(bytes, {
      filter({ name, originalSize }) {
        if (/vbaProject[.]bin$/i.test(name)) throw Error();
        if (name === 'word/document.xml' && originalSize) document = true;
        return name === '[Content_Types].xml' && originalSize < 262144;
      },
    });
    const manifest = new TextDecoder().decode(parts['[Content_Types].xml']);
    if (!document || !manifest.includes('wordprocessingml.document.main+xml')) throw Error();
  } catch {
    throw Error('El archivo no es un DOCX de Word válido. Usa un documento sin macros ni contraseña.');
  }
}

export function createReviews({
  main,
  dialog,
  getClient,
  getProjectUrl,
  admin,
  records,
  recordById,
  person,
  stage,
  reference,
  escape: e,
  formatDate,
  today,
  daysLeft,
  icon,
  notify,
  refresh,
  edit,
  validOffice,
}) {
  let inbox = new Map();
  let cancelTransfer;
  let available = false;
  let cleanupFailed = false;
  let selected = '';
  let query = '';
  let kind = '';
  const pageSize = 50;
  let page = 0;
  let session = 0;
  const get = (record) => record && !record.closed && inbox.get(record.id);
  const category = (record) =>
    record.closed
      ? 'closed'
      : record.closureReview
        ? 'review'
        : get(record)?.state || (record.closureRejection ? 'changes' : 'draft');
  const statuses = () => ({
    draft: [admin() ? 'En elaboración' : 'Por preparar', 'assigned'],
    review: [admin() ? 'Por revisar' : 'En revisión', 'inbox'],
    changes: [admin() ? 'Devueltos' : 'Por corregir', 'edit'],
    closed: ['Finalizados', 'closed'],
  });
  function reset() {
    session++;
    cancelTransfer?.();
    cancelTransfer = undefined;
    available = cleanupFailed = false;
    inbox.clear();
    selected = kind = query = '';
    page = 0;
  }
  async function clean(client, current) {
    // Retired paths are immutable. A lost response can safely be retried on the next refresh.
    for (let i = 0; i < 10; i++) {
      const { data: paths, error } = await client.rpc('risk_doc_cleanup');
      if (error || !Array.isArray(paths)) throw Error();
      if (!paths.length || current !== session) return;
      const result = await client.storage.from(bucket).remove(paths);
      if (result.error || !result.data?.length) throw Error();
    }
    throw Error();
  }
  async function fetchInbox(isAdmin) {
    const client = getClient();
    const current = session;
    let result;
    try {
      result = await client.rpc('risk_doc_inbox');
    } catch {
      return null;
    }
    if (current !== session || result?.data?.version !== 1 || !Array.isArray(result.data.items)) return null;
    let failed = false;
    // Los servidores anteriores no anuncian si hay lotes retirados.
    if (isAdmin && result.data.cleanupNeeded !== false) {
      try {
        await clean(client, current);
      } catch {
        failed = true;
      }
    }
    return { items: result.data.items, failed };
  }
  function applyInbox(snapshot) {
    available = Boolean(snapshot);
    cleanupFailed = snapshot?.failed ?? false;
    inbox = new Map(snapshot?.items.map((item) => [item.caseId, item]) ?? []);
  }
  async function uploadDocument(client, file, path, current, showProgress) {
    if (file.size <= chunkSize) {
      const result = await client.storage.from(bucket).upload(path, file.slice(0, file.size, mime), {
        contentType: mime,
        cacheControl: '0',
        upsert: false,
      });
      if (result.error) throw result.error;
      return;
    }
    // TUS reintenta desde el último bloque confirmado, sin guardar rutas ni nombres en el dispositivo.
    const { Upload } = await import('./vendor/tus.js');
    const storage = new URL(getProjectUrl());
    const projectOrigin = storage.origin;
    storage.hostname = storage.hostname.replace(/^([a-z0-9-]+)\.supabase\.co$/, '$1.storage.supabase.co');
    const endpoint = new URL('/storage/v1/upload/resumable', storage);
    if (current !== session) throw Error();
    try {
      await new Promise((resolve, reject) => {
        const transfer = new Upload(file, {
          endpoint: endpoint.href,
          chunkSize,
          uploadDataDuringCreation: true,
          storeFingerprintForResuming: false,
          retryDelays: [1000, 3000, 6000],
          metadata: { bucketName: bucket, objectName: path, contentType: mime, cacheControl: '0' },
          async onBeforeRequest(request) {
            const url = new URL(request.getURL());
            if (![endpoint.origin, projectOrigin].includes(url.origin) || current !== session) throw Error();
            const { data, error } = await client.auth.getSession();
            if (error || !data.session?.access_token || current !== session) throw Error();
            request.setHeader('authorization', 'Bearer ' + data.session.access_token);
          },
          onProgress(sent, total) {
            showProgress(Math.floor((sent * 100) / total));
          },
          onSuccess: resolve,
          onError: reject,
        });
        cancelTransfer = () => {
          void transfer.abort();
          reject(new Error('Carga interrumpida'));
        };
        transfer.start();
      });
    } finally {
      if (current === session) cancelTransfer = undefined;
    }
  }
  const actionable = (record) => (admin() ? category(record) === 'review' : category(record) === 'changes');
  function deadline(record) {
    if (record.closed) return 'Cierre · ' + formatDate(record.closedAt);
    if (!record.due) return 'Sin fecha límite';
    const days = daysLeft(record.due);
    if (days < 0) return 'Venció el ' + formatDate(record.due);
    if (days === 0) return 'Vence hoy';
    if (days === 1) return 'Vence mañana';
    return 'Vence el ' + formatDate(record.due);
  }
  function action(record) {
    if (record.closed) return 'Consultar';
    if (record.closureReview) return admin() ? 'Revisar cierre' : 'Ver solicitud';
    if (!available) return 'Abrir caso';
    if (admin())
      return get(record)?.state === 'review' ? 'Revisar' : get(record) ? 'Ver devolución' : 'Abrir caso';
    return get(record)?.state === 'review'
      ? 'Ver envío'
      : category(record) === 'changes'
        ? 'Corregir'
        : 'Preparar envío';
  }
  function entry(record) {
    if (!record || record.closed || record.closureReview || !available || (admin() && !get(record))) return '';
    return `<button type="button" class="action doc-entry" data-review-id="${e(record.id)}">${icon('inbox')}${action(record)} · Documentos</button>`;
  }
  function storageInfo() {
    if (!admin() || !available) return '';
    const files = [...inbox.values()].flatMap((item) => item.files);
    const size = files.reduce((total, f) => total + f.size, 0);
    return `<div class="inbox-usage">${icon('minutes')}<span><b>${files.length} ${files.length === 1 ? 'documento activo' : 'documentos activos'} · ${sizeText(size)}</b> Los archivos se eliminan al finalizar o cancelar la revisión.</span></div>`;
  }
  function render() {
    const counts = statuses();
    const totals = { review: 0, changes: 0, draft: 0, closed: 0 };
    for (const r of records()) totals[category(r)]++;
    const order = admin() ? ['review', 'changes', 'draft', 'closed'] : ['draft', 'changes', 'review', 'closed'];
    if (!selected) selected = !admin() && totals.changes ? 'changes' : order[0];
    return `<header class="inbox-header">
      <div><h1 tabindex="-1">${admin() ? 'Bandeja de revisión' : 'Mi bandeja'}</h1>
      <p>${admin() ? 'Revisa documentos, devuelve ajustes o confirma el cierre.' : 'Prepara tus documentos y consulta las correcciones de cada caso.'}</p></div>
      <button class="action" data-reload>${icon('reload')} Actualizar</button>
    </header>
    ${!available ? `<p class="inbox-warning" role="status">Revisión documental no disponible. ${admin() ? 'Comprueba la conexión y la instalación de revisiones.sql en Supabase.' : 'Consulta con tu administrador.'} Puedes seguir consultando tus casos.</p>` : ''}
    ${cleanupFailed ? '<p class="inbox-warning" role="alert">Quedan archivos por eliminar de Storage. Pulsa Actualizar para reintentar la limpieza.</p>' : ''}
    <div class="inbox-stats" role="group" aria-label="Estado de los casos">
      ${order
        .map(
          (key) => `<button class="inbox-${key}" data-inbox-tab="${key}" aria-pressed="${key === selected}">
        <span>${icon(counts[key][1])}</span><span>${counts[key][0]}<strong>${totals[key]}</strong></span>
      </button>`,
        )
        .join('')}
    </div>
    <section class="inbox-card">
      <div class="inbox-tools"><h2>${counts[selected][0]}</h2>
        <label>${icon('search')}<input type="search" aria-label="Buscar en la bandeja" placeholder="Buscar caso o archivo" id="inbox-search" value="${e(query)}"></label>
        <select aria-label="Tipo de etapa" id="inbox-kind"><option value="">Todas</option>
          ${['Matriz de riesgos', 'Matriz con investigación', 'Seguimiento'].map((type) => `<option ${kind === type ? 'selected' : ''}>${type}</option>`).join('')}
        </select></div>
      <div id="inbox-results">${rows()}</div>
    </section>${storageInfo()}`;
  }
  const normalize = (text) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  function rows() {
    const term = normalize(query.trim());
    const list = records().filter(
      (r) =>
        category(r) === selected &&
        (!kind || stage(r) === kind) &&
        (!term ||
          normalize(
            [
              r.topic,
              r.number,
              reference(r),
              r.office,
              person(r.person),
              ...(get(r)?.files || []).map((f) => f.name),
            ].join(' '),
          ).includes(term)),
    );
    list.sort((a, b) =>
      selected === 'closed'
        ? (b.closedAt || '').localeCompare(a.closedAt || '')
        : (a.due || '9999').localeCompare(b.due || '9999') ||
          (get(a)?.updated || '').localeCompare(get(b)?.updated || ''),
    );
    if (!list.length)
      return `<div class="inbox-empty">${icon(query || kind ? 'search' : 'inbox')}
      <h3>${query || kind ? 'Sin coincidencias' : 'No hay casos en esta bandeja'}</h3>
      <p>${query || kind ? 'Prueba con otro filtro o término de búsqueda.' : 'Selecciona otra categoría para consultar el resto de los casos.'}</p></div>`;
    const pages = Math.ceil(list.length / pageSize);
    page = Math.min(page, pages - 1);
    const start = page * pageSize;
    const pager =
      pages > 1
        ? `<div class="inbox-pager">
      <button type="button" class="action" data-inbox-page="-1" ${page === 0 ? 'disabled' : ''}>Anterior</button>
      <span role="status">${start + 1}–${Math.min(start + pageSize, list.length)} de ${list.length}</span>
      <button type="button" class="action" data-inbox-page="1" ${page === pages - 1 ? 'disabled' : ''}>Siguiente</button>
    </div>`
        : '';
    return `<div class="inbox-row inbox-labels"><span>Caso y etapa</span><span>${admin() ? 'Analista' : 'Plazo'}</span><span>Documentos</span><span>Acción</span></div>
      ${list
        .slice(start, start + pageSize)
        .map((r) => {
          const item = get(r);
          const late = !r.closed && r.due && daysLeft(r.due) < 0;
          return `<button class="inbox-row" data-review-id="${e(r.id)}">
          <span class="inbox-case"><span><b>${e(reference(r))}</b><small>${stage(r)}</small></span>
          <strong>${e(r.topic)}</strong></span>
          <span class="inbox-dates">${admin() ? e(person(r.person)) : ''}<span class="${late ? 'over-limit' : ''}">${deadline(r)}</span></span>
          <span class="inbox-files">${
            item
              ? `${icon('minutes')}${item.files.length} DOCX · Ronda ${item.round}<small>${dateTime.format(new Date(item.updated))}</small>`
              : r.closed
                ? 'Caso finalizado'
                : r.closureReview
                  ? 'Solicitud de cierre'
                  : r.closureRejection
                    ? 'Cierre devuelto'
                    : 'Sin envío'
          }</span>
          <span class="inbox-cta">${action(r)} ${icon('next')}</span>
        </button>`;
        })
        .join('')}${pager}`;
  }
  main.addEventListener('click', (event) => {
    const button = event.target.closest('[data-inbox-page]');
    if (!button) return;
    page += Number(button.dataset.inboxPage);
    const results = main.querySelector('#inbox-results');
    results.innerHTML = rows();
    results.querySelector('button.inbox-row')?.focus({ preventScroll: true });
    main.querySelector('.inbox-card').scrollIntoView({ block: 'start' });
  });
  main.addEventListener('input', (event) => {
    if (event.target.id === 'inbox-search') query = event.target.value;
    else if (event.target.id === 'inbox-kind') kind = event.target.value;
    else return;
    page = 0;
    main.querySelector('#inbox-results').innerHTML = rows();
  });
  function open(record) {
    const item = get(record);
    if (!available || record.closed || record.closureReview || (admin() && !item)) return edit(record.id);
    const deciding = admin() && item?.state === 'review';
    const sending = !admin() && item?.state !== 'review';
    const proposed = item?.date ?? '';
    const fileLabel = (file) =>
      `<span class="doc-info"><bdi>${e(file.name)}</bdi><small>DOCX · ${sizeText(file.size)}</small></span>`;
    const fieldset = `<div class="doc-dates">
      <label>Fecha de cierre<input type="date" name="date" value="${e(proposed || (deciding ? today() : ''))}" min="${e(record.assigned)}" max="${today()}"></label>
      <label>Oficio de respuesta<input name="office" placeholder="ST/DIPT/DRIGCT No. 123" maxlength="100" value="${e(item?.office)}"></label></div>`;
    dialog.innerHTML = `<div class="doc-dialog">
      <div class="row"><span class="doc-kicker">${icon('inbox')}${stage(record)} · ${e(reference(record))}</span>
        <button type="button" class="doc-close" data-cancel aria-label="Cerrar">×</button></div>
      <h2 id="dialog-title">${e(record.topic)}</h2>
      <p class="doc-meta">${e(person(record.person))} · ${deadline(record)} · Caso ${e(record.number || 'sin número')}</p>
      <form id="doc-form">
        ${
          item
            ? `<section class="doc-current"><div class="row"><h3>${item.state === 'changes' ? 'Correcciones solicitadas' : 'Documentos en revisión'}</h3><small>Ronda ${item.round}</small></div>
          ${item.message ? `<p class="doc-message">${e(item.message)}</p>` : ''}
          ${item.files
            .map(
              (
                file,
                i,
              ) => `<button class="doc-file" type="button" aria-label="Descargar ${e(file.name)}" data-doc-download="${i}">
            ${icon('minutes')}${fileLabel(file)}${icon('download')}</button>`,
            )
            .join('')}
          <p>${dateTime.format(new Date(item.updated))}${item.office ? ' · ' + e(item.office) : ''}${item.date ? ' · Cierre propuesto ' + formatDate(item.date) : ''}</p>
        </section>`
            : ''
        }
        <div class="doc-task">
        ${
          deciding
            ? `<div class="doc-choice" role="radiogroup" aria-label="Acción de revisión">
          <label><input type="radio" name="decision" value="return" checked>Devolver con ajustes</label>
          <label><input type="radio" name="decision" value="close">Finalizar caso</label>
        </div>`
            : ''
        }
        ${
          sending || deciding
            ? `<fieldset class="doc-send">
          <div class="doc-capacity" role="status" aria-atomic="true">0 de 5 archivos</div>
          <label class="doc-drop">${icon('upload')}<b>${sending ? 'Adjuntar documentos' : 'Adjuntar correcciones (opcional)'}</b>
          <span id="doc-limits">DOCX · Hasta ${maxFileMB} MB por archivo<br>Nombres de hasta ${maxNameLength} caracteres, incluida la extensión</span>
          <input name="documents" type="file" multiple accept=".docx,${mime}" aria-label="Seleccionar documentos" aria-describedby="doc-limits doc-rejected"></label>
          <p id="doc-rejected" role="alert"></p>
          <div class="doc-selected"></div>
          ${item ? '<p>Si adjuntas archivos, reemplazarán el conjunto completo. Incluye todos los que deban conservarse.</p>' : ''}
          <label>${deciding ? 'Indica qué debe corregir el analista' : 'Mensaje para revisión (opcional)'}
            <textarea rows="2" name="message" maxlength="1500"></textarea></label>
          ${sending ? `<details ${item?.date || item?.office ? 'open' : ''}><summary>Proponer fecha y oficio (opcional)</summary>${fieldset}</details>` : ''}
        </fieldset>`
            : ''
        }
        ${
          deciding
            ? `<fieldset hidden disabled class="doc-final">${fieldset}
          <p>El cierre eliminará los documentos de esta revisión. Descarga antes la copia que necesites conservar.</p></fieldset>`
            : ''
        }
        ${!sending && !deciding ? `<p>${admin() ? 'El analista debe enviar una nueva versión.' : 'El administrador tiene el turno de revisión.'}</p>` : ''}
        </div>
        <p class="error" role="alert" tabindex="-1"></p><p class="doc-progress" role="status"></p>
        <div class="doc-buttons">
          ${admin() ? '<button type="button" class="doc-discard">Cancelar revisión</button>' : ''}
          <button type="button" class="action" data-cancel>Volver</button>
          ${sending || deciding ? `<button class="action primary" type="submit">${deciding ? 'Devolver al analista' : item ? 'Reenviar a revisión' : 'Enviar a revisión'}</button>` : ''}
        </div>
      </form></div>`;
    dialog.setAttribute('aria-labelledby', 'dialog-title');
    if (!dialog.open) dialog.showModal();
    const form = dialog.querySelector('form');
    dialog.scrollTop = 0;
    const error = form.querySelector('.error');
    const progress = form.querySelector('.doc-progress');
    const client = getClient();
    const current = session;
    const files = [];
    const rejected = form.querySelector('#doc-rejected');
    const showFiles = () => {
      const total = files.reduce((sum, file) => sum + file.size, 0);
      form.querySelector('.doc-capacity').textContent =
        `${files.length} de 5 archivos${total ? ' · ' + sizeText(total) : ''}`;
      form.querySelector('.doc-selected').innerHTML = files
        .map(
          (f, i) => `<div>${icon('minutes')}${fileLabel(f)}
        <button type="button" data-remove-file="${i}" aria-label="Quitar ${e(f.name)}">×</button></div>`,
        )
        .join('');
    };
    form.addEventListener('change', (event) => {
      error.textContent = '';
      const input = event.target;
      if (input.name === 'decision') {
        const close = input.value === 'close';
        for (const group of form.querySelectorAll('fieldset')) {
          group.disabled = group.hidden = close === group.classList.contains('doc-send');
        }
        form.querySelector('[type=submit]').textContent = close ? 'Confirmar cierre' : 'Devolver al analista';
      }
      if (input.name === 'documents') {
        const problems = [];
        for (const file of input.files) {
          const reason = fileProblem(file, files);
          if (reason) problems.push(`${file.name} — ${reason}`);
          else files.push(file);
        }
        rejected.textContent = problems.join('\n');
        input.value = '';
        showFiles();
      }
    });
    form.addEventListener('click', async (event) => {
      const btn = event.target.closest('button');
      if (!btn) return;
      if ('removeFile' in btn.dataset) {
        const index = Number(btn.dataset.removeFile);
        files.splice(index, 1);
        rejected.textContent = error.textContent = '';
        showFiles();
        const remaining = form.querySelectorAll('[data-remove-file]');
        (remaining[index] || remaining[index - 1] || form.elements.documents).focus();
      }
      if ('docDownload' in btn.dataset) {
        btn.disabled = true;
        error.textContent = '';
        try {
          const file = item.files[btn.dataset.docDownload];
          const result = await client.storage.from(bucket).download(file.path);
          if (result.error) throw result.error;
          await checkDocx(result.data);
          if (current !== session || !form.isConnected) return;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(result.data);
          a.download = file.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        } catch {
          error.textContent = 'No se pudo descargar un DOCX válido. Actualiza la bandeja y vuelve a intentarlo.';
        } finally {
          btn.disabled = false;
        }
      }
    });
    async function commit(action) {
      if (form.hasAttribute('aria-busy')) return;
      const values = new FormData(form);
      const input = {
        message: values.get('message')?.trim(),
        date: values.get('date') || null,
        office: values.get('office')?.trim() || null,
      };
      if (action === 'send' && !files.length) {
        rejected.textContent = 'Adjunta al menos un documento Word.';
        form.elements.documents.focus();
        return;
      }
      if (action === 'return' && !input.message) {
        error.textContent = 'Escribe las correcciones que debe realizar el analista.';
        return;
      }
      if (
        action !== 'cancel' &&
        ((action === 'close' && (!input.date || !input.office)) ||
          (input.office && (!validOffice(input.office) || !/\d/.test(input.office))))
      ) {
        error.textContent = 'Revisa la fecha y el número de oficio.';
        return;
      }
      if (action === 'close' && !confirm('¿Finalizar el caso y eliminar todos los documentos temporales?')) return;
      if (
        action === 'cancel' &&
        !confirm('¿Eliminar los documentos y cancelar la revisión? El caso volverá a elaboración.')
      )
        return;
      const rpc = async (p_action, p_input) => {
        if (current !== session) throw Error();
        const result = await client.rpc('risk_doc_action', {
          p_id: record.id,
          p_token: item?.token || null,
          p_action,
          p_input,
        });
        if (result.error) throw result.error;
        return result.data;
      };
      const block = (event) => event.preventDefault();
      dialog.addEventListener('cancel', block);
      const controls = [...dialog.querySelectorAll('button,input,textarea')].filter((el) => !el.disabled);
      controls.forEach((el) => (el.disabled = true));
      form.setAttribute('aria-busy', 'true');
      error.textContent = '';
      let committed = false;
      try {
        if (['send', 'return'].includes(action) && files.length) {
          progress.textContent = 'Verificando documentos…';
          for (const file of files) await checkDocx(file);
          const ready = await rpc('prepare', { files: files.map(({ name, size }) => ({ name, size })) });
          for (const [i, file] of files.entries()) {
            if (session !== current) return;
            const label = `Subiendo documento ${i + 1} de ${files.length}`;
            progress.textContent = label + '…';
            await uploadDocument(client, file, ready.files[i].path, current, (percent) => {
              progress.textContent = `${label} · ${percent}%`;
            });
          }
          input.batch = ready.batch;
        }
        progress.textContent = 'Guardando cambios…';
        await rpc(action, action === 'cancel' ? {} : input);
        if (current !== session) return;
        committed = true;
        dialog.close();
        await refresh();
        if (current !== session) return;
        if (!available) {
          notify('Cambio guardado. Actualiza para comprobar la bandeja.');
          return;
        }
        notify(
          cleanupFailed
            ? 'Cambio guardado. Pulsa Actualizar para reintentar la limpieza.'
            : {
                close: 'Caso finalizado.',
                cancel: 'Revisión cancelada.',
                send: 'Documentos enviados a revisión.',
                return: 'Correcciones enviadas al analista.',
              }[action],
        );
      } catch (err) {
        if (session !== current) return;
        error.textContent =
          err.message === 'Documento inválido' &&
          files.some((file) => file.size > 5 * MiB || Array.from(file.name).length > 160)
            ? 'El servidor aún usa los límites anteriores. Pide al administrador que actualice revisiones.sql en Supabase.'
            : Number(err.statusCode ?? err.originalResponse?.getStatus()) === 413
              ? 'Storage rechazó el tamaño. Comprueba el límite global de Supabase y el del bucket risk-reviews.'
              : err.code === '40001' || err.code === '42501'
                ? 'El turno o la asignación cambió. Vuelve a la bandeja y actualiza.'
                : err.code === 'P0001' || err.message?.startsWith('El archivo')
                  ? err.message
                  : 'No se pudo confirmar el envío. Actualiza la bandeja y comprueba la conexión y el espacio disponible.';
      } finally {
        dialog.removeEventListener('cancel', block);
        if (!committed) {
          progress.textContent = '';
          form.removeAttribute('aria-busy');
          controls.forEach((el) => (el.disabled = false));
          if (error.textContent) error.focus();
        }
      }
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void commit(sending ? 'send' : form.elements.decision.value);
    });
    form.querySelector('.doc-discard')?.addEventListener('click', () => void commit('cancel'));
  }
  function select(key) {
    page = 0;
    selected = key;
    query = kind = '';
  }
  return {
    render,
    fetchInbox,
    applyInbox,
    reset,
    get,
    category,
    entry,
    select,
    available: () => available,
    count: () => records().filter(actionable).length,
    open: (id) => {
      const record = recordById(id);
      if (record) open(record);
    },
  };
}
