import { createAccess } from './acceso.js?v=35';
import {createPlan} from './plan.js?v=32';
import { createReviews } from './revisiones.js?v=31';
import { createMinutesView } from './minutas.js?v=32';
'use strict';
const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const storageKey = 'gestion-riesgos-v1';
const catalogLabels = {
  people: 'Analistas de riesgos',
  researchers: 'Analistas de investigación',
  departments: 'Dependencias solicitantes',
  types: 'Tipos de caso'
};
const typeDetails = {
  matrix: 'Matriz',
  research: 'Investigación',
  followup: 'Seguimiento'
};
const initial = {
  people: ['Luis Menendez', 'Julio Hernández', 'Renato Escobar', 'Roger González', 'Andrés López']
    .map((name, index) => ({ id: String(index + 1), name, active: true })),
  researchers: [
    { id: 'william', name: 'William Espinoza', active: true },
    { id: 'victor', name: 'Victor de León', active: true }
  ],
  departments: [
    { id: 'dit', name: 'Departamento de Infraestructura Tecnológica', active: true },
    { id: 'dgpt', name: 'Departamento de Gestión de Proyectos Tecnológicos', active: true }
  ],
  types: [
    { id: 'matrix', name: 'Matriz de Riesgos', mode: 'matrix', active: true },
    { id: 'research', name: 'Investigación con Matriz de Riesgos', mode: 'research', active: true },
    { id: 'followup', name: 'Seguimiento de Matriz de Riesgos', mode: 'followup', active: true }
  ],
  cases: []
};
let data = initial;
let localData;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && Array.isArray(saved.cases) && Array.isArray(saved.people)) localData = { ...initial, ...saved };
} catch {
  // A local backup is optional.
}
let client;
let account;
let role;
let analystCatalogId;
let globalDashboard;
const canManage = () => role === 'admin';
let revision;
let ready = false;
let busy = false;
let generation = 0;
let freshUntil = 0;
let projectUrl;
const refreshInterval = 10_000;
const shell = document.querySelector('aside');
const sessionBar = document.querySelector('#session');
const iconPaths = {
  key:'M10 10a6 6 0 1 1 4 4L11 17H8v3H3v-4z M17 7h.01',
  plan:'M8 5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M8 3h8v4H8z M7 12l2 2 4-4m-6 8h10',
  logo:'M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6z M7.8 11.5l2.9 3 5.8-6',
  more:'M5 12h.5m6.5 0h.5m6.5 0h.5M5 11.5v1m7-1v1m7-1v1',
  plus:'M5 12h14M12 5v14',
  close:'M6 6l12 12M18 6 6 18',
  team:'M14 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 5 5v1',
  building:'M2 21h20M5 21V3h10v18M15 9h5v12M9 7h2m-2 4h2m-2 4h2',
  layers:'M12 3 2 8l10 5 10-5z M2 12l10 5 10-5M2 16l10 5 10-5',
  link:'M10 14l4-4M8 10l-3 3a4 4 0 0 0 6 6l3-3m2-2 3-3a4 4 0 0 0-6-6l-3 3',
  inbox:'M3 13l3-9h12l3 9v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M3 13h5l2 3h4l2-3h5',
  edit:'M4 16L16 4l4 4L8 20H4z M13 7l4 4M12 20h9',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  next:'M9 6l6 6-6 6',
  dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  cases:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 10h18',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 3v4m10-4v4M3 10h18',
  minutes:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6M8 12h8m-8 4h6',
  reports:'M4 3v17h17M9 15v-4m5 4V5m5 10V8',
  people:'M3 5a2 2 0 0 1 2-2h5v18H5a2 2 0 0 1-2-2z M10 3h9a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-9M14 7h3m-3 4h3',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  assigned:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M19 8v6m-3-3h6',
  closed:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  pending:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  overdue:'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3z M12 9v4m0 3.5v.1',
  expand:'M6 9l6 6 6-6',
  reload:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
  logout:'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5'
};
const icon = name => `<svg aria-hidden="true" class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`;
shell.querySelector('.logo').innerHTML = icon('logo');
shell.querySelector('[data-more] b').innerHTML = icon('more');
for (const button of shell.querySelectorAll('nav [data-view]')) {
  button.querySelector('b').innerHTML = icon(button.dataset.view);
}
sessionBar.querySelector('[data-password]').innerHTML = icon('key');
sessionBar.querySelector('[data-reload]').insertAdjacentHTML('afterbegin', icon('reload'));
sessionBar.querySelector('[data-logout]').insertAdjacentHTML('afterbegin', icon('logout'));

const views = {
  plan:['Plan de trabajo','Seguimientos de matrices'],
  inbox: ['Bandeja','Revisión de documentos'],
  dashboard: ['Dashboard', 'Consulta la carga de trabajo y los próximos vencimientos.'],
  cases: ['Casos', 'Registra, asigna y actualiza los casos de riesgos.'],
  linkage: ['Vincular seguimientos', 'Revisa la matriz de origen y los datos de cada etapa antes de confirmar el vínculo.'],
  calendar: ['Agenda', 'Consulta lo que requiere atención y las fechas del equipo.'],
  minutes: ['Minutas', 'Registra las reuniones y consulta el orden cronológico del mes.'],
  reports: ['Reportes', 'Consulta la actividad del equipo y exporta el informe.'],
  people: ['Catálogos', 'Administra los tipos de caso, responsables y dependencias solicitantes.']
};
let view = 'dashboard';
let agendaView = 'pending';
let agendaPerson = '';
const localDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit'
});
let cachedDay;
let cachedSecond;
function today() {
  const second = Math.floor(Date.now() / 1000);
  if (second !== cachedSecond) {
    const parts = localDay.formatToParts(second * 1000);
    cachedDay = ['year', 'month', 'day'].map(key => parts.find(part => part.type === key).value).join('-');
    cachedSecond = second;
  }
  return cachedDay;
}
let selected = today();
let month = selected.slice(0, 7);
let query = '';
let filter = '';
let drillFilter = null;
let caseTab = '';
let pendingFilter = '';
let caseSort = 'correlativo';
function defaultReport() {
  const end = today();
  const month = end.slice(0,7);
  return {mode:'monthly',month,start:month + '-01',end,person:'',department:'',type:'',deliveryTypes:[],detailFilter:'all',panel:'detail',details:true,notes:false};
}
let reportSettings = defaultReport();
let reportMinutes = null;
let noticeTimer;
const dateFormat = new Intl.DateTimeFormat('es-GT', { dateStyle: 'medium', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('es-GT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const formatDate = value => value ? dateFormat.format(new Date(value + 'T00:00:00Z')) : 'Sin fecha';
const entryOf = (group, id) => data[group].find(entry => entry.id === id);
const nameOf = id => entryOf('people', id)?.name ?? 'Sin analista';
const typeOf = record => entryOf('types', record.type ?? 'matrix');
const caseMode = record => typeOf(record)?.mode ?? 'matrix';
const caseCategories = {
  matrix: 'Matrices',
  research: 'Investigaciones con matriz',
  followup: 'Seguimientos'
};
function correlate(value) {
  const match = /^(MRT|SEG)-(\d{1,9})-(\d{4})$/i.exec((value ?? '').trim());
  if (!match || Number(match[2]) < 1) return null;
  const prefix = match[1].toUpperCase();
  const sequence = Number(match[2]);
  return {prefix, sequence, year: match[3], key: prefix + '-' + match[3]};
}
function sequenceMarks(...snapshots) {
  const marks = {};
  for (const snapshot of snapshots) {
    for (const [key, value] of Object.entries(snapshot.sequenceMarks ?? {})) {
      if (/^(MRT|SEG)-\d{4}$/.test(key) && Number.isSafeInteger(value)) marks[key] = Math.max(marks[key] ?? 0,value);
    }
    for (const record of snapshot.cases) {
      for (const value of [record.matrix,record.followupNumber]) {
        const parsed = correlate(value);
        if (parsed) marks[parsed.key] = Math.max(marks[parsed.key] ?? 0,parsed.sequence);
      }
    }
  }
  return marks;
}
const formatSequence = (prefix, sequence, year) => `${prefix}-${String(sequence).padStart(2,'0')}-${year}`;
const caseIdentifier = record => caseMode(record) === 'followup' ? record.followupNumber : record.matrix;
const compareNames = new Intl.Collator('es-GT', {sensitivity:'base', numeric:true}).compare;
const sortedCatalog = group => [...data[group]].sort((a,b) => compareNames(a.name,b.name));
const catalogOptions = (group, selected) => sortedCatalog(group)
  .filter(entry => entry.active || entry.id === selected)
  .map(entry => `<option value="${escape(entry.id)}" ${entry.id === selected ? 'selected' : ''}>${escape(entry.name)}${entry.active ? '' : ' (inactivo)'}</option>`).join('');
const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const sortDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.number ?? '').localeCompare(b.number ?? '');
const minutesView = createMinutesView({
  main, dialog, getClient: () => client, isAdmin: canManage, isVisible: () => ready && view === 'minutes',
  getRoster: () => ['people', 'researchers'].flatMap(group => sortedCatalog(group).map(person => ({...person, group}))),
  redraw: render, openForm, notify, escape, formatDate, monthFormat, today,
});
const reviews = createReviews({
  main,dialog,getClient:()=>client, getProjectUrl:()=>projectUrl, admin:canManage, records:()=>data.cases,recordById:id=>recordById(id),
  person:nameOf,stage:r=>stageName(r),reference:r=>stageReference(r),escape,formatDate,today,daysLeft,
  icon,notify,refresh:()=>loadWorkspace(),edit:caseEditor,validOffice:value=>actualOffice(value)
});
const planView=createPlan({
  main,dialog,getData:()=>data,save,visible:()=>ready&&canManage()&&view==='plan',
  today,icon,escape,notify,caseThreads,person:nameOf,reference:r=>stageReference(r),
  isFollowup:r=>isFollowupStage(r),followupDate
});
function daysLeft(due) {
  return (Date.parse(due) - Date.parse(today())) / 86400000;
}
function status(record) {
  if (record.closed) return ['Finalizado', 'done'];
  if (record.closureReview) return ['Cierre en revisión', 'in-review'];
  const phase = reviews.category(record);
  if (phase === 'review') return ['En revisión documental', 'in-review'];
  if (phase === 'changes') return ['Requiere ajustes', 'soon'];
  if (!record.due) return ['Sin plazo', ''];
  const days = daysLeft(record.due);
  if (days < 0) return ['Vencido', 'late'];
  if (days === 0) return ['Vence hoy', 'soon'];
  if (days === 1) return ['Vence mañana', 'soon'];
  if (days <= 7) return ['Vence en ' + days + ' días', 'soon'];
  return ['En elaboración', ''];
}
function notify(message) {
  const notice = document.querySelector('#notice');
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 4200);
}
const access = createAccess({main, shell, sessionBar, icon, escape, getClient:()=>client, activate:activateSession});
const showGate = access.panel;
async function loadWorkspace({ quiet = false } = {}) {
  if (!account || busy || dialog.open) return;
  busy = true;
  const reload = main.querySelector('.inbox-header [data-reload]');
  if (reload) {
    reload.disabled = true;
    reload.textContent = 'Actualizando…';
  }
  const request = generation;
  try {
    const membership = await client.from('risk_access').select('role, catalog_id').eq('user_id', account.id).maybeSingle();
    if (request !== generation) return;
    if (membership.error) throw membership.error;
    const nextRole = membership.data?.role;
    if (!nextRole) {
      ready = false;
      role = undefined;
      data = initial;
      access.pending(account);
      return;
    }
    const admin = nextRole === 'admin';
    // Consultas independientes. Publicar los datos juntos solo si sigue activa la misma sesión.
    const [result, summary, documents] = await Promise.all([
      admin ? client.from('risk_workspace').select('payload, revision').eq('owner_id', account.id).maybeSingle()
        : client.rpc('risk_my_cases'),
      admin ? null : client.rpc('risk_global_dashboard'),
      reviews.fetchInbox(admin)
    ]);
    if (request !== generation) return;
    if (result.error) throw result.error;
    if (!admin && !result.data) {
      ready = false;
      role = undefined;
      data = initial;
      showGate('Acceso pendiente', 'Pide al administrador que revise la vinculación de esta cuenta.',
        '<div class="buttons gate-actions"><button class="action" data-logout>Cerrar sesión</button><button class="action primary" data-reload>Reintentar</button></div>');
      return;
    }
    if (summary?.error || (summary && !summary.data)) throw new Error('Dashboard no disponible');
    reviews.applyInbox(documents);
    freshUntil = reviews.available() ? Date.now() + refreshInterval : 0;
    globalDashboard = summary?.data;
    if (role !== nextRole) {
      view = admin ? 'dashboard' : reviews.available() ? 'inbox' : 'cases';
      filter = '';
      drillFilter = null;
      caseTab = '';
      pendingFilter = '';
      query = '';
    }
    role = nextRole;
    analystCatalogId = membership.data.catalog_id;
    data = (admin ? result.data?.payload : result.data) ?? initial;
    if (!admin && globalDashboard.departments.length) data = { ...data, departments: globalDashboard.departments };
    revision = admin ? result.data?.revision ?? null : null;
    ready = true;
    const search = view === 'inbox' && document.activeElement?.id === 'inbox-search'
      ? document.activeElement : null;
    render();
    if (search) {
      const field = main.querySelector('#inbox-search');
      field.focus({preventScroll:true});
      field.setSelectionRange(search.selectionStart, search.selectionEnd);
    }
    if (view === 'minutes') void minutesView.refresh();
    if (view === 'reports') void refreshReportMinutes(true);
  } catch {
    if (request !== generation) return;
    freshUntil = 0;
    if (ready) {
      if (!quiet) notify('No se pudo actualizar. Intenta de nuevo.');
    } else {
      showGate('No se pudieron cargar los casos', 'Verifica la conexión y que el esquema esté instalado en Supabase.',
        '<div class="buttons gate-actions"><button class="action" data-logout>Cerrar sesión</button><button class="action primary" data-reload>Reintentar</button></div>');
    }
  } finally {
    if (reload?.isConnected) {
      reload.disabled = false;
      reload.innerHTML = icon('reload') + ' Actualizar';
    }
    if (request === generation) busy = false;
  }
}
function activateSession(session) {
  const user = session?.user;
  if (user?.id === account?.id && ready) return;
  generation++;
  followupIndex = undefined;
  freshUntil = 0;
  reviews.reset();
  planView.reset();
  account = user;
  role = undefined;
  analystCatalogId = undefined;
  globalDashboard = undefined;
  ready = false;
  busy = false;
  data = initial;
  revision = null;
  view = 'dashboard';
  query = '';
  filter = '';
  drillFilter = null;
  caseTab = '';
  pendingFilter = '';
  agendaView = 'pending';
  agendaPerson = '';
  reportSettings = defaultReport();
  reportMinutes = null;
  minutesView.reset();
  if (dialog.open) dialog.close();
  document.querySelector('#notice').textContent = '';
  if (!account) {
    access.login();
    return;
  }
  showGate('Cargando casos', 'Preparando tu espacio de trabajo…');
  void loadWorkspace();
}
function showSaveError(message) {
  const error = dialog.open && dialog.querySelector('.error');
  if (error) error.textContent = message;
  else notify(message);
}
async function save(next, message) {
  if (!ready || !account || !canManage() || busy) {
    showSaveError('Hay una operación en curso. Intenta de nuevo.');
    return;
  }
  busy = true;
  const request = generation;
  const version = revision;
  const owner = account.id;
  next = { ...next, sequenceMarks: sequenceMarks(data,next) };
  let conflict = false;
  try {
    const table = client.from('risk_workspace');
    const write = version === null
      ? table.insert({ owner_id: owner, payload: next })
      : table.update({ payload: next, revision: version + 1 }).eq('owner_id', owner).eq('revision', version);
    const { data: row, error } = await write.select('revision').maybeSingle();
    if (request !== generation) return;
    if (error && error.code !== '23505') throw error;
    if (!row) {
      conflict = true;
      if (dialog.open) dialog.close();
      return;
    }
    revision = row.revision;
    if (reviews.available()) {
      const documents = await reviews.fetchInbox(true);
      if (request !== generation) return;
      reviews.applyInbox(documents);
    }
    data = next;
    if (dialog.open) dialog.close();
    render();
    notify(message);
  } catch {
    if (request === generation) showSaveError('No se pudo guardar en Supabase. Revisa tu conexión e intenta de nuevo.');
  } finally {
    if (request === generation) {
      busy = false;
      if (conflict) {
        await loadWorkspace();
        notify('Los datos cambiaron en otro dispositivo. Revisa la versión actual antes de volver a editar.');
      }
    }
  }
}
function caseRows(records, empty) {
  if (!records.length) return '<p class="empty">' + escape(empty) + '</p>';
  return records.map(record => {
    const [label, tone] = status(record);
    const mode = caseMode(record);
    const identifier = caseIdentifier(record);
    const deadlineTone = !record.due ? 'neutral' : !record.closed && tone === 'late' ? 'late'
      : !record.closed && tone === 'soon' ? 'soon' : 'dated';
    const badge = (caption, value, color) => `<span class="case-badge badge-${color}">
      <span>${caption}</span><b>${escape(value)}</b></span>`;
    return `<article class="case case-card case-kind-${mode}"><button type="button" class="case-card-open" data-edit-case="${escape(record.id)}">
      <span class="case-card-heading">
        <span class="case-identity"><strong class="case-code">${escape(identifier || 'Sin correlativo')}</strong>
          <span class="case-type">${escape(typeOf(record)?.name ?? 'Matriz de Riesgos')}</span></span>
        <span class="pill ${tone}">${label}</span>
      </span>
      <strong class="case-title">${escape(record.topic)}</strong>
      <span class="case-badges">
        ${badge('Analista', nameOf(record.person), 'person')}
        ${badge('Dependencia', entryOf('departments', record.department)?.name ?? 'Sin asignar', 'department')}
        ${badge('Plazo', formatDate(record.due), deadlineTone)}
        ${record.closedAt ? badge('Cierre', formatDate(record.closedAt), 'closed') : ''}
      </span>
      <span class="case-badges case-document-badges">
        ${record.number ? badge('Caso', record.number, 'neutral') : ''}
        ${record.office ? badge('Oficio', record.office, 'neutral') : ''}
        ${mode === 'followup' && record.matrix ? badge('Matriz de origen', record.matrix, 'neutral') : ''}
        ${record.researcher ? badge('Investigación', entryOf('researchers', record.researcher)?.name ?? 'Sin asignar', 'department') : ''}
        ${record.origin ? badge('Oficio de la matriz enviada', record.origin, 'neutral') : ''}
      </span></button></article>`;

  }).join('');
}
const isMatrixStage = record => ['matrix','research'].includes(caseMode(record));
const isFollowupStage = record => caseMode(record) === 'followup';
const stageName = record => isFollowupStage(record) ? 'Seguimiento'
  : caseMode(record) === 'research' ? 'Matriz con investigación' : 'Matriz de riesgos';
const stageReference = record => caseIdentifier(record) || record.number || 'Sin correlativo';
const recordById = id => data.cases.find(record => record.id === id);
const linkedStages = id => data.cases.filter(record => isFollowupStage(record) && record.sourceMatrixId === id);
const threadPhase = ({record,stages}) => isFollowupStage(record) ? 'Seguimiento sin vincular'
  : stages.length > 1 ? 'Matriz y seguimiento' : 'Matriz';
function caseThreads() {
  const matrices = new Map(data.cases.filter(isMatrixStage).map(record => [record.id,{record, stages:[record]}]));
  const threads = [...matrices.values()];
  for (const record of data.cases.filter(isFollowupStage)) {
    const parent = matrices.get(record.sourceMatrixId);
    if (parent) parent.stages.push(record);
    else threads.push({record,stages:[record]});
  }
  return threads.map(thread => {
    const [first,...rest] = thread.stages;
    rest.sort((a,b) => (a.assigned ?? '').localeCompare(b.assigned ?? '') || byCorrelative(a,b));
    const stages = [first,...rest];
    const current = stages.find(stage => !stage.closed) ?? stages.at(-1);
    return {...thread, stages, current};
  });
}
function threadRows(threads) {
  if (!threads.length) return '<p class="empty">No hay casos que coincidan.</p>';
  return threads.map(({record,stages,current}) => {
    const [label,tone] = status(current);
    const stageText = stages.map(stage => stageName(stage) + ' · ' + nameOf(stage.person)).join(' / ');
    return `<article class="case case-card case-kind-${caseMode(record)}"><button type="button" class="case-card-open" data-case-timeline="${escape(record.id)}">
      <span class="case-card-heading"><span class="case-identity"><strong class="case-code">${escape(stageReference(record))}</strong>
      <span class="case-type">${stages.length > 1 ? 'Matriz y seguimiento' : isFollowupStage(record) && canManage() ? 'Seguimiento sin matriz vinculada' : stageName(record)}</span></span>
      <span class="thread-action"><span class="pill ${tone}">${label}</span>${icon('next')}</span></span>
      <strong class="case-title">${escape(record.topic)}</strong><span class="case-badges">${escape(stageText)}
        ${!current.closed && isCalendarDate(current.due) ? ` · Plazo ${escape(formatDate(current.due))}` : ''}</span>
      </button></article>`;
  }).join('');
}

function stageFacts(record) {
  const date = value => isCalendarDate(value) ? formatDate(value) : 'Sin fecha válida';
  const fields = [
    ['Analista', nameOf(record.person)], ['Número de caso', record.number], ['Oficio de ingreso', record.office],
    ['Asignación', date(record.assigned)], ['Plazo', record.due ? date(record.due) : 'Sin plazo'],
    ['Cierre', record.closedAt ? date(record.closedAt) : 'Sin cierre'], ['Oficio de respuesta', record.responseOffice]
  ];
  if (isFollowupStage(record)) fields.push(['Matriz registrada',record.matrix],['Oficio de la matriz enviada',record.origin]);
  return `<dl class="stage-facts">${fields.map(([key,value]) =>
    `<div><dt>${key}</dt><dd>${escape(value || 'Sin registrar')}</dd></div>`).join('')}</dl>`;
}
function openTimeline(id) {
  const thread = caseThreads().find(item => item.stages.some(stage => stage.id === id));
  if (!thread) return;
  const {record,stages} = thread;
  const pending = canManage() && stages.length === 1 && (isFollowupStage(record)
    ? record : isFinalizedMatrix(record) && suggestedFollowup(record));
  const next = pending ? `<button type="button" class="action" data-go-link-review="${escape(pending.id)}">Revisar vínculo</button>` :
    canManage() && isFinalizedMatrix(record) && !existingFollowup(record)
      ? `<button type="button" class="action primary" data-start-followup="${escape(record.id)}">Crear seguimiento</button>` : '';
  dialog.innerHTML = `<div class="row"><h2 id="dialog-title">${escape(record.topic)}</h2>
    <button type="button" class="action" data-cancel aria-label="Cerrar">${icon('close')}</button></div>
    <ol class="case-timeline">${stages.map(stage => {
      const [label,tone] = status(stage);
      return `<li><div class="row"><div><h3>${stageName(stage)}</h3><p>${escape(stageReference(stage))}</p></div>
        <span class="pill ${tone}">${label}</span></div>
        ${stage.topic !== record.topic ? `<p>${escape(stage.topic)}</p>` : ''}
        ${stageFacts(stage)}${reviews.entry(stage)}<button type="button" class="action" data-edit-case="${escape(stage.id)}">Abrir etapa</button></li>`;
    }).join('')}</ol><div class="buttons">${next}</div>`;
  dialog.setAttribute('aria-labelledby','dialog-title');
  if (!dialog.open) dialog.showModal();
}
const caseGroupLabel = (kind, record) => {
  if (kind === 'people') return nameOf(record.person);
  if (kind === 'types') return typeOf(record)?.name ?? 'Sin tipo';
  return entryOf('departments', record.department)?.name ?? 'Sin dependencia registrada';
};
function byCorrelative(a,b) {
  const first = correlate(caseIdentifier(a)), second = correlate(caseIdentifier(b));
  if (first && second) return Number(second.year) - Number(first.year) ||
    second.sequence - first.sequence || compareNames(first.prefix,second.prefix) || compareNames(a.topic ?? '',b.topic ?? '');
  if (first || second) return first ? -1 : 1;
  return compareNames(a.topic ?? '',b.topic ?? '');
}
const caseOrders = {
  correlativo: ['Correlativo ↓', byCorrelative],
  ascendente: ['Correlativo ↑', (a,b) =>
    Boolean(correlate(caseIdentifier(a))) !== Boolean(correlate(caseIdentifier(b))) ? byCorrelative(a,b) : byCorrelative(b,a)],
  analista: ['Analista A–Z', (a,b) => compareNames(nameOf(a.person),nameOf(b.person)) || byCorrelative(a,b)],
  tema: ['Tema A–Z', (a,b) => compareNames(a.topic ?? '',b.topic ?? '') || byCorrelative(a,b)],
  plazo: ['Plazo más próximo', sortDue],
  asignacion: ['Asignación más reciente', (a,b) => (b.assigned ?? '').localeCompare(a.assigned ?? '') || byCorrelative(a,b)]
};


const pendingCategories = {
  review: ['Por revisar', record => reviews.category(record)==='review'],
  overdue: ['Vencidos', (record,date) => !record.closed && Boolean(record.due) && record.due < date],
  upcoming: ['Vencen en los próximos 7 días', (record,date) => {
    if (record.closed || !record.due) return false;
    const days = (Date.parse(record.due) - Date.parse(date)) / 86400000;
    return days >= 0 && days <= 7;
  }],
  undated: ['Sin plazo', record => !record.closed && !record.due],
  followups: ['Seguimientos por iniciar', record => Boolean(followupDate(record))]
};
function pendingTray() {
  const date = today();
  return `<section class="card pending-tray"><h2>${canManage() ? 'Actividad del equipo' : 'Mi actividad'}</h2>
    <div class="pending-grid">${Object.entries(pendingCategories)
      .filter(([key]) => key !== 'followups' || canManage())
      .map(([key,[label,match]]) => `<button type="button" class="pending-option pending-${key}" data-pending="${key}">
        <span>${icon(({review:'inbox',overdue:'overdue',upcoming:'calendar',undated:'pending',followups:'link'})[key])}
          ${key === 'review' && !canManage() ? 'En revisión' : label}</span><strong>${data.cases.filter(record => match(record,date)).length}</strong>
        ${icon('next')}</button>`).join('')}</div></section>`;
}
function dashboard() {
  const threads = canManage() ? caseThreads() : [];
  const phases = new Map(threads.map(thread => [thread.current.id,threadPhase(thread)]));
  const open = data.cases.filter(record => !record.closed);
  const closed = data.cases.filter(record => record.closed);
  const remaining = open.filter(record => record.due);
  const todayDate = today();
  const currentMonth = todayDate.slice(0,7);
  const upcoming = remaining.filter(record => daysLeft(record.due) >= 0 && daysLeft(record.due) <= 7);
  const overdue = remaining.filter(record => record.due < todayDate);
  const measurable = closed.filter(record => record.due && record.closedAt);
  const onTime = measurable.filter(record => record.closedAt <= record.due).length;
  const elapsed = closed.filter(record => record.closedAt && record.assigned && record.closedAt >= record.assigned)
    .map(record => (Date.parse(record.closedAt) - Date.parse(record.assigned)) / 86400000);
  const metrics = globalDashboard?.metrics ?? {
    total: data.cases.length, opened: open.length, closed: closed.length, upcoming: upcoming.length, overdue: overdue.length,
    undated: open.length - remaining.length, closed_month: closed.filter(record => record.closedAt?.startsWith(currentMonth)).length,
    measurable: measurable.length, on_time: onTime, average_days: elapsed.length ? elapsed.reduce((a,b) => a+b,0) / elapsed.length : null
  };
  const counts = [
    ...(canManage() ? [
      ['Casos registrados',threads.length], ['Casos abiertos',threads.filter(thread => !thread.current.closed).length],
      ['Casos cerrados',threads.filter(thread => thread.current.closed).length]
    ] : [['Etapas del equipo',metrics.total],['Etapas abiertas',metrics.opened],['Etapas cerradas',metrics.closed]]),
    ['Vencen en los próximos 7 días', metrics.upcoming], ['Vencidos', metrics.overdue], ['Abiertos sin plazo', metrics.undated],
    ['Etapas cerradas este mes', metrics.closed_month],
    ['Cerrados a tiempo', metrics.measurable ? metrics.on_time + ' / ' + metrics.measurable : '—'],
    ['Promedio de cierre (días calendario)', metrics.average_days == null ? '—' :
      new Intl.NumberFormat('es-GT', {maximumFractionDigits:1}).format(metrics.average_days)]
  ];
  const breakdown = (title, column, kind, labelOf) => {
    const groups = new Map();
    if (globalDashboard) {
      for (const row of globalDashboard.groups.filter(row => row.kind === kind)) {
        groups.set(row.label, [row.opened, row.closed, row.overdue]);
      }
    } else {
      for (const record of (kind === 'threads' ? threads.map(thread => thread.current) : data.cases)) {
        const label = labelOf(record);
        const values = groups.get(label) ?? [0,0,0];
        values[record.closed ? 1 : 0]++;
        if (!record.closed && record.due && record.due < todayDate) values[2]++;
        groups.set(label, values);
      }
    }
    const totalOf = ([opened, closed]) => Number(opened) + Number(closed);
    const rows = [...groups].sort(([a, av], [b, bv]) => totalOf(bv) - totalOf(av) || compareNames(a,b));
    const drillAttrs = label => {
      const allowed = kind === 'threads' || kind === 'types' || kind === 'departments' || (kind === 'people' && (canManage() ||
        (role === 'risk' && analystCatalogId && nameOf(analystCatalogId) === label)));
      return allowed ? `data-drill-kind="${kind}" data-drill-label="${escape(label)}"
        aria-label="Ver casos de ${escape(label)}"` : '';
    };
    const maximum = rows.length ? Math.max(1, totalOf(rows[0][1])) : 1;
    return `<section class="card dashboard-table"><h2>${title}</h2>${rows.length ? `
      <div class="chart-legend"><span>Abiertos</span><span>Cerrados</span></div>
      <div class="dashboard-chart">${rows.slice(0,6).map(([label, values]) => {
        const [opened, closed] = values;
        const attrs = drillAttrs(label);
        const tag = attrs ? 'button' : 'div';
        return `<${tag} class="chart-row ${attrs ? 'dashboard-action dashboard-chart-action' : ''}" ${attrs}><span class="chart-caption"><span>${escape(label)}</span><span class="chart-end"><strong>${totalOf(values)}</strong>${attrs ? '<span class="dashboard-chevron" aria-hidden="true">›</span>' : ''}</span></span>
          <span class="chart-track" title="${opened} abiertos · ${closed} cerrados"><span style="width:${100 * opened / maximum}%"></span><span style="width:${100 * closed / maximum}%"></span></span></${tag}>`;
      }).join('')}</div>
      ${rows.length > 6 ? '<p class="chart-note">Gráfica de los seis grupos con más casos.</p>' : ''}
      <details class="dashboard-detail"><summary>Ver tabla completa (${rows.length})</summary>
      <div class="table-scroll" tabindex="0"><table aria-label="${title}, de mayor a menor por total">
      <thead><tr><th>${column}</th><th aria-sort="descending">Total</th><th>Abiertos</th><th>Cerrados</th><th>Vencidos</th></tr></thead><tbody>
      ${rows.map(([label, values]) => {
        const attrs = drillAttrs(label);
        return `<tr><th scope="row">${attrs ? `<button type="button" class="dashboard-action dashboard-table-action" ${attrs}><span>${escape(label)}</span><span class="dashboard-chevron" aria-hidden="true">›</span></button>` : escape(label)}</th><td><strong>${totalOf(values)}</strong></td>${values.map(value => `<td>${value}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></details>` :
      '<p class="empty">Sin casos registrados.</p>'}</section>`;

  };
  const overview = counts.slice(0,3).map(([label,value],i) => {
    const symbol = ['cases','pending','closed'][i];
    return `<div class="metric-${symbol}"><dt>${icon(symbol)}${label}</dt><dd>${value}</dd></div>`;
  }).join('');
  // El administrador ya tiene las tres métricas de plazo en su bandeja de actividad.
  const additional = counts.slice(canManage() ? 6 : 3);
  return `<section class="dashboard-overview" aria-label="Resumen del equipo">
    <dl class="report-stats">${overview}</dl>
    <dl class="report-secondary">${additional.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
    </section>${pendingTray()}
    <div class="dashboard-grid">
    ${breakdown('Carga por analista', 'Analista', 'people', record => caseGroupLabel('people', record))}
    ${canManage() ? breakdown('Casos por etapas registradas', 'Etapas del caso', 'threads', record => phases.get(record.id))
      : breakdown('Etapas globales por tipo', 'Etapa', 'types', record => caseGroupLabel('types', record))}
    ${breakdown('Casos por dependencia', 'Dependencia', 'departments', record => caseGroupLabel('departments', record))}
    </div>
    ${canManage() ? `<section class="card followup-reminders"><h2 class="section-title">Seguimientos por iniciar</h2>
      ${data.cases.map(record => ({record, date: followupDate(record)})).filter(item => item.date)
        .sort((a,b) => a.date.localeCompare(b.date)).slice(0,8).map(({record,date}) =>
          `<button class="event event-reminder" data-start-followup="${escape(record.id)}">
          <strong>${escape(record.topic)}</strong><span>${date < todayDate ? 'Vencido desde' : 'Programado para'} ${formatDate(date)} · ${escape(nameOf(record.person))}</span></button>`).join('')
        || '<p class="empty">Sin seguimientos pendientes.</p>'}</section>` : ''}
    <section class="card"><h2 class="section-title">${canManage() ? 'Plazos del equipo' : 'Mis plazos'}</h2>${caseRows(remaining.sort(sortDue).slice(0, 8), 'Aquí aparecerán los plazos de los casos abiertos.')}</section>`;
}
function filteredCases() {
  const date = today();
  const pendingMatch = pendingCategories[pendingFilter]?.[1];
  const term = normalize(query.trim());
  const matches = record => (!filter || record.person === filter) && (!caseTab || caseMode(record) === caseTab) &&
    (!pendingMatch || pendingMatch(record,date)) &&
    (!drillFilter || drillFilter.kind === 'threads' || caseGroupLabel(drillFilter.kind, record) === drillFilter.label) &&
    (!term || normalize([record.topic, record.number, record.matrix, record.followupNumber, record.office, record.responseOffice, nameOf(record.person), typeOf(record)?.name, entryOf('departments', record.department)?.name].join(' ')).includes(term));
  const threads = caseThreads().filter(thread => thread.stages.some(matches) &&
    (drillFilter?.kind !== 'threads' || threadPhase(thread) === drillFilter.label))
    .sort((a,b) => caseOrders[caseSort][1](a.record,b.record));
  main.querySelector('#case-count').textContent = threads.length === 1 ? '1 caso' : threads.length + ' casos';
  main.querySelector('#case-results').innerHTML = threadRows(threads);
}
function cases() {
  const tabs = [['','Todos'], ...Object.entries(caseCategories)];
  return `<section class="card case-list"><div class="case-tabs" role="group" aria-label="Filtrar por etapa">
    ${tabs.map(([mode,label]) => `<button type="button" class="case-tab case-kind-${mode || 'all'}" data-case-tab="${mode}"
      aria-pressed="${mode === caseTab}">${label}</button>`).join('')}</div>
    ${pendingFilter ? `<div class="toolbar active-filter"><strong>${pendingFilter === 'review' && !canManage() ? 'En revisión' : pendingCategories[pendingFilter][0]}</strong>
      <button type="button" class="action" data-clear-drill>Limpiar filtro</button></div>` : ''}${drillFilter ? `<div class="toolbar active-filter">
    <span><strong>${({people:'Analista', departments:'Dependencia solicitante', types:'Etapa', threads:'Etapas registradas'})[drillFilter.kind]}</strong> · ${escape(drillFilter.label)}</span>
    <button class="action" data-clear-drill>Limpiar filtro</button></div>` : ''}<div class="toolbar"><label class="case-query">${icon('search')}<input id="search" type="search" aria-label="Buscar casos" placeholder="Buscar por correlativo, caso, oficio o tema" value="${escape(query)}"></label>
    <select id="filter" aria-label="Filtrar por analista"><option value="">Todos los analistas</option>${sortedCatalog('people').map(person =>
    `<option value="${escape(person.id)}" ${filter === person.id ? 'selected' : ''}>${escape(person.name)}</option>`).join('')}</select><label class="case-sort-label">Ordenar por
      <select id="case-sort">${Object.entries(caseOrders).map(([key,[label]]) =>
        `<option value="${key}" ${caseSort === key ? 'selected' : ''}>${label}</option>`).join('')}</select>
    </label></div><div id="case-count" role="status"></div><div id="case-results"></div></section>`;
}
function matrixResponse(value) {
  const match = /^ST\s*\/\s*DIPT\s*\/\s*DRIGCT\s+No\.?\s*(\d+)$/i.exec((value ?? '').trim());
  return match ? `ST/DIPT/DRIGCT No. ${match[1]}` : '';
}
const cleanReference = value => normalize(String(value ?? '').trim()).replace(/[^a-z0-9]/g,'');
function matrixKey(value) {
  const key = cleanReference(value);
  const match = /^mrt(\d{1,9})(\d{4})$/.exec(key);
  return match ? `mrt-${Number(match[1])}-${match[2]}` : key;
}
function reviewCandidates(followup) {
  const matrices = data.cases.filter(isMatrixStage);
  const reference = matrixKey(followup.matrix);
  const office = cleanReference(followup.origin);
  const topic = cleanReference(followup.topic);
  return matrices.map(record => ({
    record, hits: [
      record.id === followup.sourceMatrixId && 'Vínculo registrado',
      reference && matrixKey(record.matrix) === reference && 'Número de matriz',
      office && cleanReference(record.responseOffice) === office && 'Oficio de respuesta de la matriz',
      topic && cleanReference(record.topic) === topic && 'Tema'
    ].filter(Boolean)
  })).sort((a,b) => b.hits.length - a.hits.length || compareNames(a.record.topic,b.record.topic));
}
function suggestedMatrix(followup, candidates) {
  if (followup.sourceMatrixId) return candidates.find(item => item.record.id === followup.sourceMatrixId)?.record;
  const references = candidates.filter(item => item.hits.some(hit => hit !== 'Tema'));
  return references.length === 1 ? references[0].record : undefined;
}
function suggestedFollowup(matrix) {
  return data.cases.find(stage => isFollowupStage(stage) && !stage.sourceMatrixId &&
    suggestedMatrix(stage,reviewCandidates(stage))?.id === matrix.id);
}
function reviewLink(matrix, followup, records = data.cases) {
  const errors = [];
  const warnings = [];
  const issues = [];
  if (!matrix) return {errors:['Selecciona la matriz de origen.'],warnings,issues,key:''};
  if (!matrix.closed) errors.push('Finaliza la matriz antes de vincular el seguimiento.');
  if (!isCalendarDate(matrix.closedAt) || matrix.closedAt > today()) errors.push('Registra una fecha de cierre válida para la matriz.');
  if (!isCalendarDate(followup.assigned)) errors.push('Registra una fecha de asignación válida para el seguimiento.');
  else if (matrix.closedAt > followup.assigned) errors.push('La asignación del seguimiento es anterior al cierre de la matriz.');
  for (const [stage,label] of [[matrix,'matriz'],[followup,'seguimiento']]) {
    if (isCalendarDate(stage.assigned) && ((stage.closedAt && (!isCalendarDate(stage.closedAt) || stage.closedAt < stage.assigned)) ||
        (stage.due && (!isCalendarDate(stage.due) || stage.due < stage.assigned)))) {
      errors.push(`Revisa el plazo y el cierre del ${label === 'matriz' ? 'registro de matriz' : 'seguimiento'}.`);
    }
    if (!isCalendarDate(stage.assigned) && label === 'matriz') warnings.push('La matriz carece de fecha de asignación válida.');
  }
  if (followup.closed && !isCalendarDate(followup.closedAt)) errors.push('El seguimiento finalizado necesita una fecha de cierre válida.');
  if (records.some(stage => stage.id !== followup.id && isFollowupStage(stage) && stage.sourceMatrixId === matrix.id)) {
    errors.push('Esta matriz ya tiene otro seguimiento vinculado. Revisa cuál corresponde.');
  }
  if (cleanReference(followup.topic) !== cleanReference(matrix.topic)) warnings.push('Los temas difieren. El caso mostrará el tema de la matriz.');
  if (!actualOffice(followup.office)) warnings.push('El seguimiento no tiene oficio de ingreso registrado.');
  else if (cleanReference(followup.office) === cleanReference(matrix.office)) warnings.push('Las dos etapas tienen el mismo oficio de ingreso.');
  if (!matrixKey(followup.matrix) || matrixKey(followup.matrix) !== matrixKey(matrix.matrix)) {
    issues.push('El número de matriz de origen está vacío o difiere del seleccionado.');
  }
  if (!cleanReference(followup.origin) || cleanReference(followup.origin) !== cleanReference(matrix.responseOffice)) {
    issues.push('El oficio de la matriz enviada está vacío o difiere del oficio de respuesta de la matriz.');
  }
  const key = JSON.stringify([matrix.id,matrix.topic,matrix.assigned,matrix.office,followup.topic,followup.office,warnings,issues]);
  return {errors,warnings,issues,key};
}
function linkage() {
  const followups = data.cases.filter(isFollowupStage).sort(byCorrelative);
  const rows = followups.map(record => {
    const candidates = reviewCandidates(record);
    const current = candidates.find(item => item.record.id === record.sourceMatrixId)?.record;
    const suggested = suggestedMatrix(record,candidates);
    const review = reviewLink(current ?? suggested,record);
    const complete = current && !review.errors.length &&
      (!(review.warnings.length || review.issues.length) || record.linkReview === review.key);
    const label = complete ? 'Vinculado' : current ? 'Vínculo por revisar' :
      !suggested ? 'Elegir matriz' : review.errors.length || review.warnings.length || review.issues.length ? 'Requiere revisión' : 'Coincidencia encontrada';
    return {record,complete,label,current,suggested};
  });
  const count = rows.filter(row => row.complete).length;
  return `<section class="card"><p>${count} de ${rows.length} seguimientos vinculados y revisados.</p>
    ${rows.sort((a,b) => Number(Boolean(a.complete)) - Number(Boolean(b.complete))).map(({record,complete,label,current,suggested}) =>
      `<article class="person row"><div><strong>${escape(stageReference(record))} · ${escape(record.topic)}</strong>
        <small>${escape(label)}${(current || suggested) ? ' · ' + escape(stageReference(current || suggested)) : ''}</small></div>
        <button type="button" class="action ${complete ? '' : 'primary'}" data-review-link="${escape(record.id)}">Revisar vínculo</button></article>`).join('')}
    ${!rows.length ? '<p class="empty">Aún no hay seguimientos registrados.</p>' : ''}</section>`;
}
function goToLinkReview(id) {
  if (!canManage() || !isFollowupStage(recordById(id) ?? {})) return;
  view = 'linkage';
  render();
  window.scrollTo(0,0);
  openLinkReview(id);
}
function openLinkReview(id, selected = '') {
  const record = data.cases.find(stage => stage.id === id && isFollowupStage(stage));
  if (!canManage() || view !== 'linkage' || !record) return;
  const candidates = reviewCandidates(record);
  const choice = selected || suggestedMatrix(record,candidates)?.id || '';
  openForm('Revisar vínculo', `<label>Matriz de origen<select name="matrixId" required>
    <option value="">Seleccionar matriz</option>${candidates.map(({record:matrix,hits}) =>
      `<option value="${escape(matrix.id)}" ${choice === matrix.id ? 'selected' : ''}>${escape(stageReference(matrix) + ' · ' + matrix.topic + (hits.length ? ' (' + hits.join(', ') + ')' : ''))}</option>`).join('')}
    </select></label><section id="link-preview" aria-live="polite"></section>`, (form,values) => {
    const matrix = candidates.find(item => item.record.id === values.matrixId)?.record;
    const review = reviewLink(matrix,record);
    if (review.errors.length || ((review.warnings.length || review.issues.length) && values.reviewed !== 'on')) {
      form.querySelector('.error').textContent = 'Corrige los errores o confirma que revisaste las observaciones.';
      return;
    }
    const update = {...record,sourceMatrixId:matrix.id,linkReview:review.key};
    if (values.sync === 'on') {
      update.matrix = matrix.matrix || record.matrix;
      update.origin = matrixResponse(matrix.responseOffice) || matrix.responseOffice || record.origin;
      update.linkReview = reviewLink(matrix,update).key;
    }
    void save({...data,cases:data.cases.map(stage => stage.id === id ? update : stage)}, 'Seguimiento vinculado al caso.');
  }, record.sourceMatrixId ? `<button type="button" class="action danger" data-unlink-stage="${escape(id)}">Desvincular</button>` : '');
  const form = dialog.querySelector('form');
  const select = form.elements.matrixId;
  const submit = form.querySelector('[type="submit"]');
  submit.textContent = 'Confirmar vínculo';
  const preview = form.querySelector('#link-preview');
  const draw = () => {
    const matrix = candidates.find(item => item.record.id === select.value)?.record;
    const {errors,warnings,issues} = reviewLink(matrix,record);
    const facts = stage => `<div><h3>${stageName(stage)}</h3><p>${escape(stage.topic)}</p>${stageFacts(stage)}
      <button type="button" class="action" data-edit-case="${escape(stage.id)}">Editar ${isFollowupStage(stage) ? 'seguimiento' : 'matriz'}</button></div>`;
    preview.innerHTML = `<div class="link-comparison">${matrix ? facts(matrix) : ''}${facts(record)}</div>
      ${errors.length ? `<ul class="error">${errors.map(text => `<li>${escape(text)}</li>`).join('')}</ul>` : ''}
      ${warnings.length || issues.length ? `<ul>${[...warnings,...issues].map(text => `<li>${escape(text)}</li>`).join('')}</ul>
        ${issues.length && (matrix?.matrix || matrix?.responseOffice) ? '<label class="link-checkbox"><input type="checkbox" name="sync"> Actualizar las referencias de origen con los datos de la matriz seleccionada</label>' : ''}
        <label class="link-checkbox"><input type="checkbox" name="reviewed" required> Revisé las observaciones y confirmo el vínculo</label>` : ''}`;
    submit.disabled = errors.length > 0;
    form.querySelector('.error').textContent = '';
  };
  select.addEventListener('change',draw);
  draw();
}
const isFinalizedMatrix = record => record.closed && ['matrix','research'].includes(typeOf(record)?.mode ?? 'matrix');
// El espacio se reemplaza al guardar o actualizar. Indexar una vez por versión,
// conservando el orden original al comparar enlaces explícitos y oficios históricos.
let followupIndex;
function existingFollowup(source) {
  if (followupIndex?.workspace !== data) {
    const linked = new Map(), byOffice = new Map();
    data.cases.forEach((item,index) => {
      if (!isFollowupStage(item)) return;
      if (item.sourceMatrixId) {
        if (!linked.has(item.sourceMatrixId)) linked.set(item.sourceMatrixId,{item,index});
        return;
      }
      const office = matrixResponse(item.origin);
      if (!office) return;
      if (!byOffice.has(office)) byOffice.set(office,[]);
      byOffice.get(office).push({item,index});
    });
    followupIndex = {workspace:data, linked, byOffice};
  }
  const linked = followupIndex.linked.get(source.id);
  const matches = followupIndex.byOffice.get(matrixResponse(source.responseOffice));
  const legacy = matches?.find(({item}) => (source.matrix && item.matrix === source.matrix) ||
    (source.number && item.number === source.number && (!source.matrix || !item.matrix)));
  return legacy && (!linked || legacy.index < linked.index) ? legacy.item : linked?.item;
}
function followupDate(record, includeLinked = false) {
  if (!canManage() || !record.closedAt || !isFinalizedMatrix(record) || (!includeLinked && existingFollowup(record))) return '';
  const [year, month, day] = record.closedAt.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, last))).toISOString().slice(0,10);
}
function agenda() {
  const controls = `<div class="case-tabs agenda-switch" role="group" aria-label="Vista de agenda">
    <button type="button" class="case-tab" data-agenda="pending" aria-pressed="${agendaView === 'pending'}">Por atender</button>
    <button type="button" class="case-tab" data-agenda="calendar" aria-pressed="${agendaView === 'calendar'}">Calendario mensual</button></div>`;
  if (agendaView === 'calendar') return controls + calendar();
  const date = today();
  const scope = agendaPerson ? data.cases.filter(record => record.person === agendaPerson) : data.cases;
  const open = scope.filter(record => !record.closed);
  const assigned = open.filter(record => reviews.category(record)==='draft');
  const sections = [
    [canManage() ? 'Por revisar' : 'En revisión', 'review', open.filter(record => reviews.category(record)==='review')],
    [canManage() ? 'Devueltos al analista' : 'Por corregir', 'changes', open.filter(record => reviews.category(record)==='changes')],
    ['Vencidos', 'overdue', assigned.filter(record => pendingCategories.overdue[1](record,date))],
    ['Vencen hoy o en los próximos 7 días', 'upcoming', assigned.filter(record => pendingCategories.upcoming[1](record,date))],
    ['Sin fecha límite', 'undated', assigned.filter(record => !record.due)],
    ['Plazos posteriores', 'later', assigned.filter(record => record.due && daysLeft(record.due) > 7)]
  ];
  const followups = canManage() ? scope.map(record => ({record,date:followupDate(record)}))
    .filter(item => item.date).sort((a,b) => a.date.localeCompare(b.date)) : [];
  return `${controls}<section class="card agenda-summary">
    <div><h2>${canManage() ? 'Agenda del equipo' : 'Mi agenda'}</h2><p>${open.length} casos abiertos${canManage() ? ' · ' + followups.length + ' seguimientos por iniciar' : ''}</p></div>
    ${canManage() ? `<label>Analista<select id="agenda-person"><option value="">Todos los analistas</option>
      ${sortedCatalog('people').map(person => `<option value="${escape(person.id)}" ${agendaPerson === person.id ? 'selected' : ''}>${escape(person.name)}</option>`).join('')}
    </select></label>` : ''}</section>
    ${sections.map(([label,key,records]) => `<section class="card agenda-section agenda-${key}">
      <h2>${label} <span class="pill">${records.length}</span></h2>
      ${caseRows(records.sort(sortDue), 'Sin casos en esta categoría.')}</section>`).join('')}
    ${canManage() ? `<section class="card agenda-section agenda-upcoming"><h2>Seguimientos por iniciar <span class="pill">${followups.length}</span></h2>
      ${followups.map(({record,date:planned}) => `<button type="button" class="event event-reminder" data-start-followup="${escape(record.id)}">
        <strong>${escape(caseIdentifier(record) || record.number || 'Matriz')} · ${escape(record.topic)}</strong>
        <span>${planned < date ? 'Vencido desde' : 'Programado para'} ${formatDate(planned)} · ${escape(nameOf(record.person))}</span></button>`).join('') ||
        '<p class="empty">Sin seguimientos por iniciar.</p>'}</section>` : ''}`;
}
function calendar() {
  const first = new Date(month + '-01T00:00:00Z');
  const leading = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const byDate = new Map();
  for (const record of data.cases) {
    for (const [date, label] of [[record.due, 'Plazo'], [record.closed && record.closedAt, 'Cierre'], [followupDate(record), 'Iniciar seguimiento']]) {
      if (!date || date.slice(0, 7) !== month) continue;
      if (!byDate.has(date)) byDate.set(date, []);
      byDate.get(date).push({record, label});
    }
  }
  for (const events of byDate.values()) events.sort((a,b) => a.label === b.label ? sortDue(a.record,b.record) : ['Plazo','Cierre','Iniciar seguimiento'].indexOf(a.label) - ['Plazo','Cierre','Iniciar seguimiento'].indexOf(b.label));
  const entries = ({record, label}) => {
    const mode = typeOf(record)?.mode ?? 'matrix';
    const office = label === 'Plazo' ? record.office : record.responseOffice;
    const reference = office || record.matrix || record.number || 'Sin oficio';
    const reminder = label === 'Iniciar seguimiento';
    const action = reminder ? 'data-start-followup' : 'data-edit-case';
    return `<button class="event event-${reminder ? 'reminder' : mode} ${label === 'Cierre' ? 'closure-event' : ''}" ${action}="${escape(record.id)}">
      <strong>${label} · ${escape(reference)}</strong><span>${escape(nameOf(record.person))}</span>
      <small>${escape(typeOf(record)?.name)}</small></button>`;
  };
  const cells = Array.from({ length: count }, (_, index) => {
    const day = month + '-' + String(index + 1).padStart(2, '0');
    const records = byDate.get(day) ?? [];
    return `<div class="calendar-cell"><button class="day ${day === today() ? 'today' : ''}" data-day="${day}" aria-pressed="${day === selected}"
      aria-label="${formatDate(day)}, ${records.length} eventos">${index + 1}
      <span class="day-count">${records.length || ''}</span></button><div class="events">${records.map(entries).join('')}</div></div>`;
  }).join('');
  return `<section class="card"><div class="row"><h2>${monthFormat.format(first)}</h2><div class="calendar-actions">
    <button class="action" data-month="-1" aria-label="Mes anterior">‹</button><button class="action" data-today>Hoy</button>
    <button class="action" data-month="1" aria-label="Mes siguiente">›</button></div></div>
    <div class="legend">${Object.entries(typeDetails).map(([mode, label]) =>
    `<span class="event-${mode}">${label}</span>`).join('')}${canManage() ? '<span class="event-reminder">Inicio de seguimiento</span>' : ''}</div>
    <div class="calendar">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(day => `<span class="weekday">${day}</span>`).join('')}
    ${'<span></span>'.repeat(leading)}${cells}</div><h2 class="section-title">${formatDate(selected)}</h2>
    <div class="selected-events">${byDate.has(selected) ? byDate.get(selected).map(entries).join('') : '<p class="empty">Sin eventos para este día.</p>'}</div>
    <div class="mobile-agenda"><h2>Agenda del mes</h2>${byDate.size ?
      [...byDate.keys()].sort().map(day =>
        `<section><h3>${formatDate(day)}</h3>${byDate.get(day).map(entries).join('')}</section>`).join('') :
      '<p class="empty">Sin eventos para este mes.</p>'}</div></section>`;
}
function people() {
  return `<div class="catalog-grid">${Object.entries(catalogLabels).map(([group, label]) =>
    `<section class="card"><div class="row section-title"><h2>${icon(({people:'team',researchers:'search',types:'layers',departments:'building'})[group])}${label}</h2>
      <button class="action" data-catalog="${group}" data-entry="">${icon('plus')}Añadir</button></div>
      ${sortedCatalog(group).map(entry => `<article class="person row"><div><strong>${escape(entry.name)}</strong>
        <small class="catalog-status ${entry.active?'is-active':''}">${entry.active ? 'Activo' : 'Inactivo'}${entry.mode ? ' · ' + typeDetails[entry.mode] : ''}</small></div>
        <button class="action" data-catalog="${group}" data-entry="${escape(entry.id)}" aria-label="Editar ${escape(entry.name)}">${icon('edit')}Editar</button></article>`).join('')}</section>`).join('')}</div>`;
}
const reportModes = {monthly:'Mensual', historical:'Histórico completo', open:'Casos abiertos', deliveries:'Entregas por rango de fechas'};
const deliveryTypes = {...caseCategories, minuta:'Minutas'};
const includesDeliveryType = (settings, type) => !settings.deliveryTypes.length || settings.deliveryTypes.includes(type);
const reportScope = settings => data.cases.filter(record =>
  (!settings.person || record.person === settings.person) &&
  (!settings.department || record.department === settings.department) &&
  (settings.mode === 'deliveries' ? includesDeliveryType(settings, caseMode(record))
    : !settings.type || caseMode(record) === settings.type));
const reportScopeLabel = settings => [settings.person ? nameOf(settings.person) : 'Todo el equipo',
  settings.department ? entryOf('departments',settings.department)?.name : '',
  settings.mode === 'deliveries' ? settings.deliveryTypes.map(type => deliveryTypes[type]).join(', ')
    : caseCategories[settings.type]].filter(Boolean).join(' · ');

function reportData(settings, currentDate = today()) {
  const mode = settings.mode ?? 'monthly';
  const monthly = mode === 'monthly';
  const [year, monthNumber] = (settings.month || currentDate.slice(0,7)).split('-').map(Number);
  const start = monthly ? settings.month + '-01' : '';
  const end = monthly ? new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0,10) : currentDate;
  const cutoff = !monthly || currentDate < end ? currentDate : end;
  const inPeriod = date => Boolean(date && date >= start && date <= cutoff);
  const scope = reportScope(settings);
  const records = scope.map(record => {
    const assigned = inPeriod(record.assigned);
    const closed = Boolean(record.closed && inPeriod(record.closedAt));
    const pending = Boolean(record.assigned && record.assigned <= cutoff &&
      (!record.closed || (monthly && record.closedAt && record.closedAt > cutoff)));
    const row = monthly ? {record, assigned, closed, pending}
      : {record, assigned: Boolean(record.assigned), closed: Boolean(record.closed), pending: !record.closed};
    return { ...row, overdue: row.pending && record.due && record.due < cutoff };
  }).filter(row => mode === 'open' ? row.pending : !monthly || row.assigned || row.closed || row.pending);
  const closed = records.filter(row => row.closed).map(row => row.record);
  const measured = closed.filter(record => record.due);
  const durations = closed.filter(record => record.assigned && record.assigned <= record.closedAt)
    .map(record => (Date.parse(record.closedAt) - Date.parse(record.assigned))/86400000);
  const followups = mode === 'open' ? [] : scope.filter(record =>
    isFinalizedMatrix(record) && (monthly ? inPeriod(record.closedAt) : Boolean(record.closedAt)));
  return {start, cutoff, records, measured, durations, followups,
    undetermined: scope.filter(record => record.closed && !record.closedAt && record.assigned && record.assigned <= cutoff).length};
}
function reportBreakdown(rows, kind, title, column, mode) {
  const grouped = new Map();
  for (const row of rows) {
    const label = caseGroupLabel(kind,row.record);
    const counts = grouped.get(label) ?? {assigned:0,closed:0,pending:0,total:0,overdue:0,undated:0};
    counts.assigned += Number(row.assigned);
    counts.closed += Number(row.closed);
    counts.pending += Number(row.pending);
    counts.total++;
    counts.overdue += Number(Boolean(row.overdue));
    counts.undated += Number(row.pending && !row.record.due);
    grouped.set(label,counts);
  }
  const entries = [...grouped].sort(([a,av],[b,bv]) => bv.total-av.total || compareNames(a,b));
  if (!entries.length) return '';
  const maximum = entries[0][1].total;
  const columns = mode === 'open' ? [['Abiertos','pending'],['Vencidos','overdue'],['Sin plazo','undated']]
    : mode === 'historical' ? [['Total','total'],['Finalizados','closed'],['Abiertos','pending']]
    : [['Asignados','assigned'],['Finalizados','closed'],['Pendientes','pending']];
  return `<section class="report-block"><h3>${title}</h3>
    <table class="report-numeric"><thead><tr><th scope="col">${column}</th>${columns.map(([label]) => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>
    ${entries.map(([label,counts]) => `<tr><th scope="row">${escape(label)}
    ${kind === 'types' ? `<span class="report-bar" aria-hidden="true"><span style="width:${counts.total / maximum * 100}%"></span></span>` : ''}</th>
    ${columns.map(([,key]) => `<td>${counts[key]}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
}
function reportHeader(title, settings, period, summary) {
  const icons = {
    monthly:['assigned','closed','pending','overdue'],
    historical:['cases','closed','pending','overdue'],
    open:['cases','overdue','calendar','pending']
  }[settings.mode];
  const metrics = icons ? summary.slice(0,4) : summary;
  const scope = reportScopeLabel(settings);
  return `<header class="report-heading">
    <img class="report-logo" src="./icon-192.png" width="40" height="40" alt="">
    <div><div class="eyebrow">Gestión de Riesgos</div><h2>${title}</h2>
      <p class="report-scope${scope === 'Todo el equipo' ? ' default-scope' : ''}">${escape(scope)}</p></div>
    <p class="report-period">${icon('calendar')}${period}<span>Emitido el ${escape(formatDate(today()))}</span></p>
    </header>
    ${metrics.length ? `<dl class="report-stats">${metrics.map(([label,value], i) => {
      const key = icons?.[i] ?? 'minutes';
      return `<div class="metric-${key}"><dt>${icon(key)}${label}</dt><dd>${value}</dd></div>`;
    }).join('')}</dl>` : ''}
    ${summary.length > metrics.length ? `<dl class="report-secondary">${summary.slice(metrics.length).map(([label,value]) =>
      `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>` : ''}`;
}
const validDeliveryRange = ({start,end}) =>
  isCalendarDate(start) && start >= '1900-01-01' && isCalendarDate(end) && start <= end && end <= today();
const needsMinutes = settings => includesDeliveryType(settings, 'minuta') && !settings.department;
const minutesRangeKey = ({start,end}) => start + '/' + end;

async function refreshReportMinutes(force = false) {
  const settings = reportSettings;
  if (!ready || !canManage() || view !== 'reports' || settings.mode !== 'deliveries' ||
      !validDeliveryRange(settings) || !needsMinutes(settings)) return;
  const key = minutesRangeKey(settings);
  if (!force && reportMinutes?.key === key) return;
  const request = {key, rows:null, error:false};
  const activeClient = client;
  reportMinutes = request;
  updateReportPreview(main.querySelector('#report-settings'));
  const rows = [];
  const periods = [];
  for (let date = new Date(settings.start.slice(0,7) + '-01T00:00:00Z');
      date.toISOString().slice(0,7) <= settings.end.slice(0,7); date.setUTCMonth(date.getUTCMonth() + 1)) {
    periods.push(date.toISOString().slice(0,10));
  }
  try {
    for (let i = 0; i < periods.length; i += 6) {
      if (reportMinutes !== request) return;
      const results = await Promise.all(periods.slice(i,i + 6).map(p_period =>
        activeClient.rpc('risk_minutas_snapshot', {p_period})));
      for (const result of results) {
        if (result.error || !Array.isArray(result.data?.minutes)) throw new Error('Minutas no disponibles');
        rows.push(...result.data.minutes.filter(entry =>
          isCalendarDate(entry.date) && entry.date >= settings.start && entry.date <= settings.end));
      }
    }
    request.rows = rows;
  } catch {
    request.error = true;
  }
  if (reportMinutes === request && view === 'reports' && canManage()) {
    updateReportPreview(main.querySelector('#report-settings'));
  }
}

function deliveryDetail(section, showNotes) {
  const minutes = section.key === 'minuta';
  return `<section class="report-block report-details">
    <h3>${section.title}</h3>
    <div class="report-table-scroll"><table class="delivery-table ${minutes ? 'delivery-minutes' : 'delivery-cases'}">
      <colgroup><col class="delivery-date"><col class="delivery-topic"><col class="delivery-person">
        ${minutes ? '' : '<col class="delivery-office">'}</colgroup>
      <thead><tr><th scope="col">${minutes ? 'Reunión' : 'Cierre'}</th><th scope="col">Referencia y tema</th>
        <th scope="col">Analista</th>${minutes ? '' : '<th scope="col">Oficio de respuesta</th>'}</tr></thead>
      <tbody>${section.rows.map(row => `<tr>
        <td><time datetime="${escape(row.date)}">${escape(formatDate(row.date))}</time></td>
        <th scope="row">
          ${row.reference ? `<span class="delivery-reference">${escape(row.reference)}</span>` : ''}
          <span class="delivery-title">${escape(row.topic)}</span>
          ${row.mode === 'research' ? '<span class="delivery-kind">Investigación con matriz</span>' : ''}
          ${showNotes && row.notes ? `<p class="report-notes">${escape(row.notes)}</p>` : ''}
        </th><td>${escape(row.person)}</td>
        ${minutes ? '' : `<td>${escape(row.office || '—').replaceAll('/', '/<wbr>')}</td>`}</tr>`).join('')}</tbody>
    </table></div>
  </section>`;
}

function deliveryAnalystRows(sections) {
  const analysts = new Map();
  for (const {key, rows} of sections) {
    for (const row of rows) {
      const analyst = analysts.get(row.personKey) ?? {name:row.person, counts:{}, total:0};
      analyst.counts[key] = (analyst.counts[key] ?? 0) + 1;
      analyst.total++;
      analysts.set(row.personKey, analyst);
    }
  }
  return [...analysts.values()].sort((a,b) => b.total - a.total || compareNames(a.name,b.name));
}

function deliveryAnalystMetrics(sections) {
  const ranked = deliveryAnalystRows(sections);
  return `<section class="report-block">
    <h3>Métricas por analista</h3>
    <div class="report-table-scroll"><table class="delivery-metrics report-numeric">
      <thead><tr><th scope="col">Analista</th>${sections.map(section => `<th scope="col">${section.label}</th>`).join('')}
        <th scope="col">Total</th></tr></thead>
      <tbody>${ranked.map(({name, counts, total}) => `<tr><th scope="row">${escape(name)}</th>
        ${sections.map(({key}) => `<td>${counts[key] ?? 0}</td>`).join('')}<td><strong>${total}</strong></td></tr>`).join('')}</tbody>
      <tfoot><tr class="report-total"><th scope="row">Total</th>
        ${sections.map(({rows}) => `<td>${rows.length}</td>`).join('')}
        <td>${ranked.reduce((sum, analyst) => sum + analyst.total, 0)}</td></tr></tfoot>
    </table></div>
  </section>`;
}

function minuteDeliveryAnalyst(entry) {
  const recordedName = entry.person?.trim() || '';
  const {personGroup, personId} = entry;
  if (personGroup && personId && personId !== 'historico') {
    const current = data[personGroup]?.find(person => person.id === personId);
    return {person:current?.name || recordedName || 'Sin analista', personKey:`${personGroup}:${personId}`};
  }
  const normalized = normalize(recordedName);
  const matches = ['people','researchers'].flatMap(group =>
    data[group].filter(person => normalize(person.name.trim()) === normalized)
      .map(person => ({group, person})));
  if (matches.length === 1) {
    const [{group, person}] = matches;
    return {person:person.name, personKey:`${group}:${person.id}`};
  }
  return {person:recordedName || 'Sin analista', personKey:normalized ? `name:${normalized}` : 'unassigned'};
}

function deliveryReportData(settings) {
  const {start,end} = settings;
  if (!validDeliveryRange(settings)) return {status:'invalid'};
  const includeMinutes = needsMinutes(settings);
  const loaded = reportMinutes?.key === minutesRangeKey(settings) ? reportMinutes : null;
  if (includeMinutes && !loaded?.rows) return {status:loaded?.error ? 'error' : 'loading'};
  const scope = reportScope(settings).filter(record => ['matrix','research','followup'].includes(caseMode(record)));
  const deliveries = scope.filter(record => record.closed && isCalendarDate(record.closedAt) &&
    record.closedAt >= start && record.closedAt <= end).map(record => ({
      date:record.closedAt, person:nameOf(record.person), personKey:record.person ? `people:${record.person}` : 'unassigned',
      reference:caseIdentifier(record) || record.number, topic:record.topic,
      mode:caseMode(record), office:record.responseOffice, notes:record.notes, record
    }));
  if (includeMinutes) {
    for (const entry of loaded.rows) {
      const analyst = minuteDeliveryAnalyst(entry);
      if (settings.person && analyst.personKey !== `people:${settings.person}`) continue;
      deliveries.push({date:entry.date, ...analyst, mode:'minuta',
        reference:`DRIGCT-RT-${entry.number}-${entry.date.slice(0,4)}`, topic:entry.topic, number:entry.number});
    }
  }
  deliveries.sort((a,b) => b.date.localeCompare(a.date) ||
    compareNames(a.reference ?? '', b.reference ?? '') || compareNames(a.topic ?? '', b.topic ?? ''));
  const sections = [
    {key:'matrix', title:'Matrices de riesgos', label:'Matrices', modes:['matrix','research']},
    {key:'followup', title:'Seguimientos', label:'Seguimientos', modes:['followup']},
    {key:'minuta', title:'Minutas', label:'Minutas', modes:['minuta']}
  ].map(section => ({...section, rows:deliveries.filter(row => section.modes.includes(row.mode))}))
    .filter(section => section.rows.length);
  const undated = scope.filter(record => record.closed && !isCalendarDate(record.closedAt)).length;
  return {sections, undated, total:deliveries.length};
}

function deliveriesPreview(settings, report) {
  const {start,end} = settings;
  const {status, sections, undated, total} = report;
  if (status === 'invalid') {
    return '<p class="empty" role="status">Selecciona un rango válido entre 1900 y hoy. La fecha inicial debe ser igual o anterior a la final.</p>';
  }
  if (status === 'error') {
    return '<p class="empty" role="alert">No se pudieron consultar las minutas. <button type="button" class="action" data-retry-minutes>Reintentar</button></p>';
  }
  if (status === 'loading') return '<p class="empty" role="status">Consultando las minutas del rango seleccionado…</p>';
  const summary = sections.map(({label, rows}) => [label, rows.length]);
  if (sections.length > 1) summary.push(['Total de entregas', total]);
  return `<article class="report-paper">
    ${reportHeader('Informe de entregas', settings, escape(formatDate(start)) + ' al ' + escape(formatDate(end)), summary)}
    ${undated ? `<p class="report-note">${undated === 1 ? 'Se excluyó un cierre' : `Se excluyeron ${undated} cierres`} sin fecha válida.</p>` : ''}
    ${total ? `
      ${settings.details ? sections.map(section => deliveryDetail(section, settings.notes)).join('') : ''}
      ${deliveryAnalystMetrics(sections)}` : '<p class="empty">Sin entregas para el rango y los filtros seleccionados.</p>'}
  </article>`;
}

function deliveryWorkbookSheets(sections) {
  const caseColumns = [
    ['Referencia',21], ['No. de caso',17], ['Tipo de entrega',32], ['Tema',65],
    ['Analista',29], ['Dependencia solicitante',44], ['Responsable de investigación',32],
    ['Fecha de asignación',22,true], ['Fecha límite',16,true], ['Fecha de cierre',18,true],
    ['Oficio de solicitud',30], ['Oficio de respuesta',30]
  ];
  const sheets = sections.map(({key, title, rows}) => {
    if (key === 'minuta') return {
      name:title,
      columns:[['Correlativo',14], ['Minuta',25], ['Fecha de reunión',20,true], ['Tema',65], ['Analista',29]],
      rows:rows.map(row => [row.number, row.reference, row.date, row.topic, row.person])
    };
    const followup = key === 'followup';
    const originColumns = followup ? [['Matriz de origen',21], ['Oficio de la matriz de origen',34]] : [];
    return {
      name:title,
      columns:[...caseColumns, ...originColumns, ['Observaciones',60]],
      rows:rows.map(({record, reference, topic, person, office, notes, date}) => [
        reference, record.number, caseGroupLabel('types', record), topic, person,
        entryOf('departments', record.department)?.name, entryOf('researchers', record.researcher)?.name,
        record.assigned, record.due, date, record.office, office,
        ...(followup ? [record.matrix, record.origin] : []), notes
      ])
    };
  });
  const analysts = deliveryAnalystRows(sections);
  sheets.push({
    name:'Métricas por analista',
    columns:[['Analista',31], ...sections.map(({label}) => [label,17]), ['Total',14]],
    rows:[
      ...analysts.map(({name, counts, total}) => [name, ...sections.map(({key}) => counts[key] ?? 0), total]),
      ['Total', ...sections.map(({rows}) => rows.length), sections.reduce((sum, {rows}) => sum + rows.length, 0)]
    ]
  });
  return sheets;
}

async function exportDeliveryReport(settings) {
  const report = deliveryReportData(settings);
  if (!report.total) return;
  const sheets = deliveryWorkbookSheets(report.sections);
  const session = generation;
  try {
    const {buildWorkbook, downloadWorkbook} = await import('./minutas-excel.js?v=32');
    if (session !== generation) return;
    downloadWorkbook(`Entregas_${settings.start}_a_${settings.end}.xlsx`, buildWorkbook(sheets));
  } catch {
    if (session === generation) notify('No se pudo generar el Excel. Intenta de nuevo.');
  }
}

// The monthly indicators overlap. Always filter the original rows so each case appears once.
function detailFilters(mode) {
  const monthly = mode === 'monthly';
  return [
    ['all','Todos', () => true],
    ...(monthly ? [
      ['assigned','Asignados', row => row.assigned],
      ['assignedOnly','Solo asignados', row => row.assigned && row.pending]
    ] : []),
    ...(mode !== 'open' ? [
      ['closed','Finalizados', row => row.closed],
      ['pending',monthly ? 'Pendientes' : 'Abiertos', row => row.pending]
    ] : []),
    ['overdue','Vencidos', row => row.overdue]
  ];
}

function reportCase(row, settings, cutoff) {
  const {record, assigned, closed, pending, overdue} = row;
  const monthly = settings.mode === 'monthly';
  const date = value => value ? escape(formatDate(value)) : '—';
  const field = (label,value) => `<div><dt>${label}</dt><dd>${escape(value || '—')}</dd></div>`;
  const assignment = assigned ? 'Asignado en el mes' : record.assigned && record.assigned < settings.month + '-01'
    ? 'Asignado antes del mes' : 'Sin asignación válida al corte';
  const afterCutoff = monthly && record.closedAt > cutoff;
  const state = closed ? 'closed' : overdue ? 'overdue' : pending ? 'pending' : 'unknown';
  const label = closed ? 'Finalizado' : !monthly ? status(record)[0]
    : overdue ? 'Vencido' : pending ? 'Pendiente' : 'Cierre sin fecha';
  const badge = `<span class="report-status status-${state}">${icon(state === 'unknown' ? 'calendar' : state)}${label}</span>`;
  return `<div class="report-case">
    <button type="button" class="report-case-row" data-report-case aria-expanded="false">
      <span class="report-topic"><b>${escape(stageReference(record))}</b><span>${escape(record.topic)}</span></span>
      <span class="report-person">${escape(nameOf(record.person))}</span>
      <span class="report-date"><span>Asignación</span>${date(record.assigned)}${monthly && assigned ? '<small>En el mes</small>' : ''}</span>
      <span class="report-date"><span>Cierre</span>${date(afterCutoff ? '' : record.closedAt)}</span>
      ${badge}${icon('expand')}
    </button>
    <div class="report-case-more">
      ${monthly ? `<p>${assignment} · ${closed ? 'Finalizado en el mes' : pending ? 'Pendiente al corte' : 'Cierre sin fecha'}</p>` : ''}
      <dl class="report-case-fields">
        ${field('Tipo',caseGroupLabel('types',record))}${field('Caso',record.number)}
        ${field('Dependencia',caseGroupLabel('departments',record))}
        ${record.researcher ? field('Investigación',entryOf('researchers',record.researcher)?.name) : ''}
        ${field('Oficio de ingreso',record.office)}${field('Oficio de respuesta',afterCutoff ? '' : record.responseOffice)}
        ${field('Plazo',date(record.due))}
        ${caseMode(record) === 'followup' && record.matrix ? field('Matriz de origen',record.matrix) : ''}
        ${record.origin ? field('Oficio de la matriz enviada',record.origin) : ''}
      </dl>
      ${settings.notes && record.notes ? `<p class="report-notes"><b>Observaciones</b> ${escape(record.notes)}</p>` : ''}
    </div></div>`;
}

function reportDetails(records, settings, cutoff) {
  const filters = detailFilters(settings.mode);
  const [selected, label, matches] = filters.find(([key]) => key === settings.detailFilter) ?? filters[0];
  const rows = records.filter(matches).sort((a,b) => byCorrelative(a.record,b.record));
  const monthly = settings.mode === 'monthly';
  const hint = monthly ? {
    all:'Cada caso aparece una vez, aunque se haya asignado y finalizado en el mismo mes.',
    assigned:'Asignados en el mes, incluidos los que también finalizaron.',
    assignedOnly:'Asignados en el mes que seguían pendientes al corte, incluidos los vencidos.',
    closed:'Finalizados en el mes, aunque se hayan asignado antes.',
    pending:'Pendientes al corte de cualquier mes, incluidos los vencidos.',
    overdue:'Pendientes cuyo plazo había vencido al corte.'
  }[selected] : '';
  return `<section class="report-details" data-panel="detail">
    <h3>Detalle de casos · ${label} (${rows.length})</h3>
    <div class="detail-options" role="group" aria-label="Filtrar detalle de casos">
      ${filters.map(([key,name,test]) =>
        `<button type="button" data-detail-filter="${key}" aria-pressed="${key === selected}">${name} <span>${records.filter(test).length}</span></button>`).join('')}
    </div>
    <p class="detail-hint" role="status">${hint}${selected !== 'all' ? '<span class="screen-note"> El filtro solo afecta al detalle en pantalla y en el PDF.</span>' : ''}</p>
    ${rows.length ? `<div class="report-case-row report-columns">
      <span>Caso</span><span>Analista</span><span>Asignación</span><span>Cierre</span><span>${monthly ? 'Estado al corte' : 'Estado'}</span>
    </div>${rows.map(row => reportCase(row, settings, cutoff)).join('')}`
    : '<p class="empty">Sin casos para este filtro de detalle.</p>'}
  </section>`;
}

function reportPreview(settings, deliveryReport) {
  const mode = settings.mode ?? 'monthly';
  if (mode === 'deliveries') return deliveriesPreview(settings, deliveryReport);
  const monthly = mode === 'monthly';
  if (monthly && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(settings.month) || settings.month > today().slice(0,7))) {
    return '<p class="empty">Selecciona un mes válido, hasta el mes actual.</p>';
  }
  const {start, cutoff, records, measured, durations, followups, undetermined} = reportData(settings);
  const e = escape;
  const count = key => records.filter(row => row[key]).length;
  const closedFromPeriod = records.filter(row => row.closed && row.assigned).length;
  const closedFromEarlier = records.filter(row => row.closed && row.record.assigned && row.record.assigned < start).length;
  const closedUnknown = count('closed') - closedFromPeriod - closedFromEarlier;
  const pendingFromPeriod = records.filter(row => row.pending && row.assigned).length;
  const pendingFromEarlier = count('pending') - pendingFromPeriod;
  const onTime = measured.filter(record => record.closedAt <= record.due).length;
  const average = durations.length ? new Intl.NumberFormat('es-GT',{maximumFractionDigits:1})
    .format(durations.reduce((sum,days) => sum+days,0)/durations.length) : '—';
  const title = monthly ? (settings.person ? 'Informe mensual por analista' : 'Informe mensual consolidado')
    : mode === 'open' ? 'Informe de casos abiertos' : 'Informe histórico completo';
  let summary = [['Asignados en el mes',count('assigned')],['Finalizados en el mes',count('closed')],['Pendientes al corte',count('pending')],
    ['Vencidos al corte', count('overdue')], ['Pendientes sin plazo',records.filter(row => row.pending && !row.record.due).length],
    ['Cierres a tiempo', measured.length ? onTime + ' de ' + measured.length + ' (' + new Intl.NumberFormat('es-GT',{style:'percent',maximumFractionDigits:1}).format(onTime/measured.length) + ')' : '—'],
    ['Cierres fuera de plazo',measured.length ? measured.length-onTime : '—'],
    ['Promedio de cierre',durations.length ? average + (average === '1' ? ' día calendario' : ' días calendario') : '—']];
  if (mode === 'historical') summary = [
    ['Total de casos registrados',records.length],['Finalizados',count('closed')],['Abiertos',count('pending')],
    ...summary.slice(3).map(([label,value]) => [label === 'Vencidos al corte' ? 'Abiertos vencidos' : label,value])
  ];
  if (mode === 'open') summary = [
    ['Total de casos abiertos',records.length],['Vencidos',count('overdue')],
    ['Vencen en 7 días',records.filter(row => pendingCategories.upcoming[1](row.record,cutoff)).length],
    ['Sin plazo',records.filter(row => !row.record.due).length]
  ];
  const date = value => value ? e(formatDate(value)) : '—';
  const showDetails = settings.details && records.length > 0;
  return `<article class="report-paper">
    ${reportHeader(title, settings, monthly ? date(start) + ' al ' + date(cutoff) : 'Al ' + date(cutoff), records.length ? summary : [])}
    <div class="report-content" data-active="${showDetails ? settings.panel : 'analysis'}">
    ${showDetails ? `<div class="report-switch" role="group" aria-label="Vista del informe">
      <button type="button" data-report-panel="detail" aria-pressed="${settings.panel === 'detail'}">${icon('list')}Detalle de casos</button>
      <button type="button" data-report-panel="analysis" aria-pressed="${settings.panel === 'analysis'}">${icon('reports')}Análisis</button>
    </div>` : ''}
    <div data-panel="analysis">
    ${monthly && records.length ? `<section class="report-block report-reconcile"><h3>Composición de cierres y pendientes</h3>
      <table><thead><tr><th>Fecha de asignación</th><th>Cierres del mes</th><th>Pendientes al corte</th></tr></thead>
      <tbody><tr><th scope="row">En el mes</th><td>${closedFromPeriod}</td><td>${pendingFromPeriod}</td></tr>
      <tr><th scope="row">Antes del mes</th><td>${closedFromEarlier}</td><td>${pendingFromEarlier}</td></tr>
      ${closedUnknown ? `<tr><th scope="row">Sin fecha de asignación válida para el corte</th><td>${closedUnknown}</td><td>—</td></tr>` : ''}
      <tr class="report-total"><th scope="row">Total</th><td>${count('closed')}</td><td>${count('pending')}</td></tr></tbody></table>
    </section>` : ''}
    ${monthly ? `<p class="report-note">Asignaciones y cierres se cuentan por sus respectivas fechas. Los pendientes al corte se estiman con las fechas y asignaciones actuales. Los cambios de responsable, reaperturas y eliminaciones pueden modificar un corte anterior. El cumplimiento considera solo cierres con plazo registrado.${undetermined ? ' Hay ' + undetermined + ' casos cerrados sin fecha que quedaron fuera del cálculo de pendientes al corte.' : ''}</p>` :
      `<p class="report-note">${mode === 'open' ? 'Incluye los casos abiertos al generar el informe, con o sin plazo.'
        : 'Incluye todos los casos disponibles en el registro actual, incluso los que carecen de fecha.'} El alcance por analista usa el responsable principal registrado.</p>`}
    ${records.length ? '' : '<p class="empty">Sin casos para los filtros seleccionados.</p>'}
    ${reportBreakdown(records,'types','Distribución por tipo','Tipo de caso',mode)}
    ${reportBreakdown(records,'departments','Distribución por dependencia','Dependencia',mode)}
    ${followups.length ? `<section class="report-block"><h3>Seguimientos de matrices cerradas${monthly ? ' en el mes' : ''}</h3>
      <table><thead><tr><th>Matriz</th><th>Oficio de respuesta</th><th>Inicio previsto</th><th>Seguimiento</th></tr></thead><tbody>
      ${followups.slice().sort(byCorrelative).map(record => {
        const link = existingFollowup(record);
        const planned = followupDate(record, true);
        return `<tr><th scope="row">${e(record.matrix || record.number || record.topic)}</th><td>${e(record.responseOffice || '—')}</td>
          <td>${date(planned)}</td><td>${link ? e([link.followupNumber,status(link)[0]].filter(Boolean).join(' · ')) : 'Por iniciar'}</td></tr>`;
      }).join('')}</tbody></table></section>` : ''}
    ${reportBreakdown(records,'people','Métricas por analista','Analista',mode)}
    </div>
    ${showDetails ? reportDetails(records, settings, cutoff) : ''}
    </div>
  </article>`;
}
function reportDetailLabel(settings) {
  if (settings.mode === 'deliveries') return 'Incluir detalle de entregas en PDF';
  const filter = detailFilters(settings.mode).find(([key]) => key === settings.detailFilter);
  const suffix = settings.details && filter && filter[0] !== 'all' ? ' · ' + filter[1] : '';
  return 'Incluir detalle de casos en PDF' + suffix;
}

function reports() {
  const settings = reportSettings;
  const deliveries = settings.mode === 'deliveries';
  const deliveryReport = deliveries ? deliveryReportData(settings) : null;
  const preview = reportPreview(settings, deliveryReport);
  const dateField = (name, label) => `<label ${deliveries ? '' : 'hidden'}>${label}
    <input name="${name}" type="date" value="${escape(settings[name])}" min="1900-01-01" max="${today()}" required ${deliveries ? '' : 'disabled'}></label>`;
  const options = (group,key) => sortedCatalog(group).map(entry =>
    `<option value="${escape(entry.id)}" ${settings[key] === entry.id ? 'selected' : ''}>${escape(entry.name)}</option>`).join('');
  return `<header class="reports-title">
    <div><h1 tabindex="-1">${views.reports[0]}</h1><p>${views.reports[1]}</p></div>
    <div class="buttons">
      <button form="report-settings" type="submit" value="pdf" class="action primary" ${preview.startsWith('<article') ? '' : 'disabled'}>${icon('download')}Generar PDF</button>
      <button form="report-settings" type="submit" value="excel" class="action" ${deliveries ? '' : 'hidden'} ${deliveryReport?.total ? '' : 'disabled'}>${icon('download')}Descargar Excel</button>
    </div>
  </header>
  <section class="card report-controls"><form id="report-settings">
    <div class="report-filters">
      <label>Tipo de informe<select name="mode">${Object.entries(reportModes).map(([key,label]) =>
        `<option value="${key}" ${key === settings.mode ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label ${settings.mode === 'monthly' ? '' : 'hidden'}>Mes<input ${settings.mode === 'monthly' ? '' : 'disabled'} name="month" type="month" value="${escape(settings.month)}" max="${today().slice(0,7)}" required></label>
      ${dateField('start','Fecha inicial')}
      ${dateField('end','Fecha final')}
      <label>Alcance<select name="person"><option value="">Todo el equipo</option>${options('people','person')}</select></label>
      <label>Dependencia<select name="department"><option value="">Todas</option>${options('departments','department')}</select></label>
      <label ${deliveries ? 'hidden' : ''}>Tipo de caso<select name="type" ${deliveries ? 'disabled' : ''}><option value="">Todos</option>${Object.entries(caseCategories).map(([key,label]) =>
        `<option value="${key}" ${key === settings.type ? 'selected' : ''}>${label}</option>`).join('')}
      </select></label>
    </div>
    <fieldset class="report-type-filter" data-report-types ${deliveries ? '' : 'hidden disabled'}>
      <legend>Tipo de entrega</legend>
      <p>Sin selección se incluyen todos los tipos.</p>
      <div>${Object.entries(deliveryTypes).map(([key,label]) =>
        `<label><input type="checkbox" name="deliveryType" value="${key}" ${settings.deliveryTypes.includes(key) ? 'checked' : ''}> ${label}</label>`).join('')}</div>
    </fieldset>
    <div class="report-actions">
      <label><input name="details" type="checkbox" ${settings.details ? 'checked' : ''}> <span data-report-detail-label>${reportDetailLabel(settings)}</span></label>
      <label><input name="notes" type="checkbox" ${settings.notes ? 'checked' : ''} ${settings.details ? '' : 'disabled'}> Incluir observaciones en PDF</label>
      <button type="button" data-reset-report>${icon('reload')}Restablecer</button>
    </div></form></section><section id="report-preview" aria-label="Vista previa del informe">${preview}</section>`;
}
function updateReport(form) {
  const mode = Object.hasOwn(reportModes,form.elements.mode.value) ? form.elements.mode.value : 'monthly';
  const deliveries = mode === 'deliveries';
  for (const [name, visible] of [['month',mode === 'monthly'],['start',deliveries],['end',deliveries],['type',!deliveries]]) {
    form.elements[name].disabled = !visible;
    form.elements[name].parentElement.hidden = !visible;
  }
  const typeFilter = form.querySelector('[data-report-types]');
  typeFilter.hidden = typeFilter.disabled = !deliveries;
  main.querySelector('.reports-title [value="excel"]').hidden = !deliveries;
  const values = new FormData(form);
  reportSettings = {
    ...reportSettings, mode,
    detailFilter:mode === reportSettings.mode ? reportSettings.detailFilter : 'all',
    panel:mode === reportSettings.mode && reportSettings.details ? reportSettings.panel : 'detail',
    month: String(form.elements.month.value),
    start: form.elements.start.value, end: form.elements.end.value, person:String(values.get('person') ?? ''),
    department:String(values.get('department') ?? ''), type:form.elements.type.value,
    deliveryTypes:deliveries ? values.getAll('deliveryType').filter(type => Object.hasOwn(deliveryTypes, type)) : reportSettings.deliveryTypes,
    details:values.has('details'), notes:form.elements.notes.checked
  };
  form.elements.notes.disabled = !reportSettings.details;
  updateReportPreview(form);
  void refreshReportMinutes();
}
function updateReportPreview(form) {
  if (!form) return;
  form.querySelector('[data-report-detail-label]').textContent = reportDetailLabel(reportSettings);
  const preview = main.querySelector('#report-preview');
  const deliveryReport = reportSettings.mode === 'deliveries' ? deliveryReportData(reportSettings) : null;
  preview.innerHTML = reportPreview(reportSettings, deliveryReport);
  main.querySelector('.reports-title [value="pdf"]').disabled = !preview.querySelector('.report-paper');
  main.querySelector('.reports-title [value="excel"]').disabled = !deliveryReport?.total;
}

function render() {
  if (!ready) return;
  shell.hidden = false;
  sessionBar.hidden = false;
  main.classList.remove('gated');
  sessionBar.querySelector('span').textContent = account.email ?? '';
  sessionBar.querySelector('strong').textContent = canManage() ? 'Administrador' :
    role === 'research' ? 'Investigación' : 'Analista de riesgos';
  sessionBar.querySelector('.account b').textContent = (account.email || 'U')[0].toUpperCase();
  shell.querySelector('[data-more]').classList.toggle('current', ['minutes','people','reports','plan'].includes(view));
  shell.classList.toggle('analyst-nav', !canManage());
  const importButton = canManage() && localData && revision === null
    ? '<div class="card import-card"><p>Hay datos de una versión anterior en este dispositivo.</p><button class="action" data-import>Importar a esta cuenta</button></div>'
    : '';
  shell.querySelectorAll('nav [data-view]').forEach(button => {
    button.hidden = !canManage() && ['people','reports','plan'].includes(button.dataset.view);
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  const badge = shell.querySelector('[data-review-count]');
  const waiting = reviews.count();
  badge.textContent = waiting;
  badge.hidden = !waiting;
  if (view === 'plan' && canManage()) {
    main.innerHTML = importButton + planView.render();
    return;
  }
  if (view === 'inbox') {
    main.innerHTML = importButton + reviews.render();
    return;
  }
  if (view === 'reports') {
    main.innerHTML = importButton + reports();
    return;
  }
  const [title, description] = !canManage() && view === 'cases'
    ? ['Mis casos', 'Consulta y actualiza los casos que tienes asignados.'] :
    !canManage() && view === 'dashboard' ? ['Dashboard global', 'Consulta los indicadores y la carga de trabajo de todo el equipo.'] : views[view];
  const action = !canManage() ? '' :
    view === 'people' ? `<button class="action primary" data-link-analyst>${icon('link')}Vincular cuenta</button>` :
    view === 'linkage' ? '<button type="button" class="action" data-view="cases">Volver a casos</button>' :
    view === 'minutes' ? `<button type="button" class="action" data-minute-report>${icon('reports')}Reporte de minutas</button>` :
    (view === 'cases' ? `<button class="action" data-view="linkage">${icon('link')}Vincular seguimientos</button>
      <button class="action" data-csv>${icon('upload')}Importar Excel</button>` : '') +
    `<button class="action primary" data-edit-case="">${icon('plus')}Nuevo caso</button>`;
  main.innerHTML = `<header><div><h1 tabindex="-1">${title}</h1><p>${description}</p></div>${action ? `<div class="header-actions">${action}</div>` : ''}</header>
    ${importButton}
    ${({ dashboard, cases, linkage, calendar:agenda, people, minutes:minutesView.render })[view]()}`;
  if (view === 'cases') filteredCases();
}
async function saveAnalystCase(record, values, form) {
  const errorText = form.querySelector('.error');
  if (!ready || canManage() || busy) return;
  const topic = values.topic.trim();
  if (!topic) { errorText.textContent = 'Escribe el tema del caso.'; return; }
  const finalizing = !record.closed && !record.closureReview && values.state === 'closed';
  const responseOffice = finalizing ? values.responseOffice.trim() : '';
  if (finalizing && (!actualOffice(responseOffice) || !/\d/.test(responseOffice))) {
    errorText.textContent = 'Ingresa el número de oficio de respuesta para solicitar el cierre.';
    return;
  }
  let refresh = false;
  busy = true;
  const request = generation;
  const button = form.querySelector('.primary');
  button.disabled = true;
  try {
    const { data: requestedOn, error } = await client.rpc('risk_update_assigned_case', {
      p_case_id: record.id, p_topic: topic, p_department: values.department, p_notes: values.notes.trim(),
      p_response_office: finalizing ? responseOffice : null,
      p_expected_topic: record.topic ?? '', p_expected_department: record.department ?? '', p_expected_notes: record.notes ?? '', p_expected_closed: Boolean(record.closed)
    });
    if (request !== generation) return;
    if (error) throw error;
    data = { ...data, cases: data.cases.map(item => item.id === record.id
      ? { ...item, topic, department: values.department, notes: values.notes.trim(),
        ...(finalizing ? {closureReview:{office:responseOffice, requestedOn}, closureRejection:null} : {}) } : item) };
    if (dialog.open && dialog.contains(form)) dialog.close();
    render();
    notify(finalizing ? 'Cierre enviado a revisión.' : 'Caso actualizado.');
    refresh = true;
  } catch (error) {
    if (request === generation) errorText.textContent = error.code === '40001' || error.code === '42501'
      ? 'El caso cambió o dejó de estar asignado a ti. Cierra el formulario y pulsa Actualizar.'
      : 'No se pudo guardar. Comprueba la dependencia seleccionada y vuelve a intentar.';
  } finally {
    if (request === generation) {
      busy = false;
      button.disabled = false;
      if (refresh) void loadWorkspace({quiet: true});
    }
  }
}
function openForm(title, fields, submit, deleteAttrs = '') {
  dialog.innerHTML = `<div class="row"><h2 id="dialog-title">${title}</h2><button type="button" class="action" data-cancel aria-label="Cerrar">${icon('close')}</button></div>
    <form>${fields}<div class="error" role="alert"></div><div class="buttons">${deleteAttrs}
    <button type="button" class="action" data-cancel>Cancelar</button><button type="submit" class="action primary">Guardar</button></div></form>`;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    submit(event.currentTarget, Object.fromEntries(new FormData(event.currentTarget)));
  });
  if (!dialog.open) dialog.showModal();
}
function startFollowup(id) {
  if (!canManage()) return;
  const source = data.cases.find(record => record.id === id);
  if (!source || !isFinalizedMatrix(source)) return;
  const linked = existingFollowup(source) ?? suggestedFollowup(source);
  if (linked?.sourceMatrixId) { openTimeline(source.id); return; }
  if (linked) { goToLinkReview(linked.id); return; }
  const type = sortedCatalog('types').find(item => item.mode === 'followup' && item.active);
  if (!type) { notify('Activa un tipo de seguimiento en Catálogos.'); return; }
  if (!matrixResponse(source.responseOffice)) {
    caseEditor(id, null, 'Para crear el seguimiento, corrige el oficio de respuesta de esta matriz con el formato ST/DIPT/DRIGCT No. 123.');
    return;
  }
  caseEditor('', source);
}
const historyLabels = {
  person:'Analista', researcher:'Investigación', department:'Dependencia', type:'Tipo',
  assigned:'Asignación', due:'Plazo', closedAt:'Fecha de cierre', responseOffice:'Oficio de respuesta',
  office:'Oficio de ingreso', number:'Número de caso', matrix:'Matriz', followupNumber:'Seguimiento',
  origin:'Oficio de la matriz enviada', topic:'Tema', reviewOffice:'Oficio propuesto', reviewReason:'Motivo de devolución'
};
const historyEventNames = {
  created:'Caso registrado', imported:'Caso importado', closed:'Caso finalizado',
  closure_requested:'Cierre solicitado', closure_approved:'Cierre confirmado', closure_rejected:'Cierre rechazado',
  reopened:'Caso reabierto', updated:'Caso actualizado', deleted:'Caso eliminado'
};
const historyClock = new Intl.DateTimeFormat('es-GT', {dateStyle:'medium', timeStyle:'short', timeZone:'America/Guatemala'});
function historyItem(row) {
  const changes = row.changes ?? {};
  const title = row.event_type === 'updated' && Object.hasOwn(changes,'person') ? 'Caso reasignado'
    : row.event_type === 'updated' && Object.hasOwn(changes,'due') ? 'Plazo actualizado'
    : historyEventNames[row.event_type] ?? 'Cambio registrado';
  return `<li><strong>${title}</strong><small>${escape(row.actor_label)} · ${escape(historyClock.format(new Date(row.occurred_at)))}</small>
    ${Object.entries(changes).filter(([key]) => Object.hasOwn(historyLabels,key)).map(([key,[before,after]]) => {
      const display = value => escape(!value ? 'Sin dato' : ['assigned','due','closedAt'].includes(key) ? formatDate(value) : value);
      return `<div><b>${historyLabels[key]}</b> ${before == null ? display(after) : `${display(before)} → ${display(after)}`}</div>`;
    }).join('')}</li>`;
}
function attachHistory(id) {
  const panel = dialog.querySelector('#case-history');
  const status = panel.querySelector('.history-status');
  const timeline = panel.querySelector('ol');
  const more = panel.querySelector('button');
  let loaded = false;
  let loading = false;
  let cursor = null;
  const request = generation;
  const fetchPage = async () => {
    if (loading) return;
    loading = true;
    more.hidden = true;
    status.textContent = 'Cargando historial…';
    try {
      const {data: rows, error} = await client.rpc('risk_read_case_history', {p_case_id:id,p_before:cursor});
      if (request !== generation || !panel.isConnected) return;
      if (error) throw error;
      timeline.insertAdjacentHTML('beforeend', rows.map(historyItem).join(''));
      if (rows.length) cursor = rows.at(-1).id;
      status.textContent = !loaded && !rows.length ? 'Aún no hay cambios registrados.' : '';
      loaded = true;
      more.textContent = 'Ver cambios anteriores';
      more.hidden = rows.length < 30;
    } catch {
      if (request !== generation || !panel.isConnected) return;
      status.textContent = 'No se pudo cargar el historial.';
      more.textContent = 'Reintentar';
      more.hidden = false;
    } finally {
      loading = false;
    }
  };
  panel.addEventListener('toggle', () => { if (panel.open && !loaded) void fetchPage(); });
  more.addEventListener('click', () => void fetchPage());
}
function resolveClosure(decision) {
  if (!ready || !canManage() || busy || !['approve','reject'].includes(decision)) return;
  const panel = dialog.querySelector('#closure-review');
  const record = data.cases.find(item => item.id === panel?.dataset.caseId);
  if (!record || record.closed || !record.closureReview) return;
  const reason = panel.querySelector('[name="closureReason"]').value.trim();
  const approved = decision === 'approve';
  const office = record.closureReview.office;
  const error = dialog.querySelector('.error');
  if (approved && (!actualOffice(office) || !/\d/.test(office) || (record.assigned && record.assigned > today()))) {
    error.textContent = 'Revisa el oficio propuesto y la fecha de asignación antes de confirmar.';
    return;
  }
  const updated = { ...record, closureReview:null, closed:approved, closedAt:approved ? today() : '',
    responseOffice:approved ? office : '',
    closureRejection:approved ? null : {reason, date:today()} };
  void save({ ...data, cases:data.cases.map(item => item.id === record.id ? updated : item) },
    approved ? 'Cierre confirmado.' : 'Solicitud rechazada. El caso sigue abierto.');
}
function caseEditor(id, source = null, message = '') {
  const analyst = !canManage();
  const existing = data.cases.find(record => record.id === id);
  if (analyst && !existing) return;
  const draft = source ? {
    sourceMatrixId: source.id, office: '', number: source.number, matrix: source.matrix,
    topic: source.topic, person: source.person, department: source.department, notes: '',
    origin: matrixResponse(source.responseOffice), assigned: today(),
    type: sortedCatalog('types').find(item => item.mode === 'followup' && item.active)?.id
  } : { assigned: today() };
  const record = existing ?? draft;
  const underReview = !record.closed && Boolean(record.closureReview);
  const documents = reviews.get(record);
  const adminReview = !analyst && underReview;
  const parent = source ?? data.cases.find(item => item.id === record.sourceMatrixId);
  const currentType = record.type ?? (existing ? 'matrix' : '');
  const linked = !analyst && existing && isFinalizedMatrix(existing) ? existingFollowup(existing) : null;
  const followupButton = !analyst && existing && isFinalizedMatrix(existing)
    ? `<button type="button" class="action" data-start-followup="${escape(id)}">${linked ? 'Ver seguimiento' : 'Crear seguimiento'}</button>` : '';
  const options = sortedCatalog('people').filter(person => person.active || person.id === record.person);
  if (!analyst && !options.length) {
    notify('Activa o añade un analista antes de asignar un caso.');
    return;
  }
  const field = (key, label, limit, required = true) => `<label>${label}<input name="${key}" value="${escape(record[key])}" maxlength="${limit}" ${required ? 'required' : ''}></label>`;
  openForm(adminReview ? 'Revisar cierre' : existing ? 'Editar caso' : source ? 'Crear seguimiento' : 'Nuevo caso', `
    ${existing ? reviews.entry(record) : ''}
    ${underReview ? `<section class="closure-review" id="closure-review" data-case-id="${escape(id)}">
      <strong>En revisión de cierre</strong>
      <p>Oficio propuesto <b>${escape(record.closureReview.office)}</b> · Solicitud del ${escape(formatDate(record.closureReview.requestedOn))}</p>
      ${adminReview ? `<label>Motivo de devolución (opcional)<textarea name="closureReason" rows="2" maxlength="1000"></textarea></label>
      <div class="buttons"><button type="button" class="action danger" data-resolve-closure="reject">Rechazar y devolver</button>
      <button type="button" class="action primary" data-resolve-closure="approve">Confirmar cierre</button></div>` : ''}
    </section>` : record.closureRejection && !record.closed ? `<p class="edit-scope">Cierre devuelto${record.closureRejection.reason ? ' · ' + escape(record.closureRejection.reason) : ''}.</p>` : ''}
    ${message ? `<p class="edit-scope">${escape(message)}</p>` : ''}
    ${existing ? `<button type="button" class="action" data-case-timeline="${escape(id)}">Ver línea de tiempo</button>` : ''}
    ${parent ? `<p class="edit-scope">Matriz de origen <strong>${escape(parent.matrix || parent.number || parent.topic)}</strong></p>` : ''}
    ${analyst ? '<p class="edit-scope">Puedes editar el tema, la dependencia solicitante y las observaciones.</p>' : ''}
    <div class="fields">${field('office', 'Oficio de ingreso', 100, Boolean(source) || (!record.historical && !record.sourceMatrixId))}${field('number', 'Número de caso', 100, !record.historical && !record.sourceMatrixId)}</div>
    ${field('matrix', 'Número de matriz', 100, false)}
    <label id="followup-number-field" hidden>Correlativo de seguimiento
      <input name="followupNumber" maxlength="100" value="${escape(record.followupNumber)}" placeholder="Automático al guardar">
    </label>
    ${field('topic', 'Tema', 300)}
    <label>Tipo de caso<select name="type" required ${record.sourceMatrixId ? 'disabled' : ''}><option value="">Seleccionar tipo</option>${catalogOptions('types', currentType)}</select></label>
    <label>Dependencia solicitante<select name="department" ${(record.historical || record.sourceMatrixId) ? '' : 'required'}><option value="">Seleccionar dependencia</option>${catalogOptions('departments', record.department)}</select></label>
    <label id="research-field" hidden>Responsable de investigación<select name="researcher"><option value="">Seleccionar responsable</option>${catalogOptions('researchers', record.researcher)}</select></label>
    <label id="followup-field" hidden>Oficio de la matriz enviada
      <input name="origin" list="matrix-offices" maxlength="100" value="${escape(record.origin)}" placeholder="ST/DIPT/DRIGCT No. 123" ${record.sourceMatrixId ? 'readonly' : ''}>
      <datalist id="matrix-offices">${[...new Set(data.cases.filter(isFinalizedMatrix).map(item => matrixResponse(item.responseOffice)).filter(Boolean))]
      .map(office => `<option value="${escape(office)}"></option>`).join('')}</datalist></label>
    <label>Analista<select name="person" required><option value="">Seleccionar analista</option>${options.map(person =>
    `<option value="${escape(person.id)}" ${record.person === person.id ? 'selected' : ''}>${escape(person.name)}${person.active ? '' : ' (inactivo)'}</option>`).join('')}</select></label>
    <div class="fields"><label>Fecha de asignación<input name="assigned" type="date" required value="${escape(record.assigned)}"></label>
    <label>Fecha de plazo<input name="due" type="date" ${record.historical ? '' : 'required'} value="${escape(record.due)}"></label></div>
    <label>Estado<select name="state"><option value="open">En seguimiento</option><option value="closed" ${record.closed ? 'selected' : ''}>${analyst && !record.closed ? 'Solicitar cierre' : 'Finalizado'}</option></select></label>
    <div id="close-fields" class="fields" hidden>
      <label>Fecha de cierre<input name="closedAt" type="date" value="${escape(record.closedAt)}"></label>
      ${field('responseOffice', 'Oficio de respuesta', 100, false)}
    </div>
    <label>Observaciones<textarea name="notes" rows="2">${escape(record.notes)}</textarea></label>
    ${existing ? `<details id="case-history" class="case-history"><summary>Historial del caso</summary>
      <p class="history-status" role="status"></p><ol class="history-timeline"></ol>
      <button type="button" class="action" hidden>Ver cambios anteriores</button></details>` : ''}`,
    (form, values) => {
      if (adminReview) return;
      if (analyst) { void saveAnalystCase(record, values, form); return; }
      const { person, assigned, due, state, department } = values;
      const type = record.sourceMatrixId ? currentType : values.type;
      const mode = entryOf('types', type)?.mode;
      const researcher = mode === 'research' ? values.researcher : '';
      const rawOrigin = values.origin?.trim() ?? '';
      const origin = mode === 'followup' ? matrixResponse(rawOrigin) ||
        (existing?.origin === rawOrigin && typeOf(existing)?.mode === 'followup' ? rawOrigin : '') : '';
      const [office, number, topic] = ['office','number','topic'].map(key => values[key].trim());
      const error = form.querySelector('.error');
      let matrix = values.matrix.trim();
      let followupNumber = values.followupNumber?.trim() ?? '';
      const prefix = mode === 'followup' ? 'SEG' : 'MRT';
      const year = assigned.slice(0,4);
      const value = prefix === 'SEG' ? followupNumber : matrix;
      const previous = prefix === 'SEG' ? existing?.followupNumber : caseMode(existing ?? {}) === 'followup' ? '' : existing?.matrix;
      let identifier = value;
      if (value !== previous || !value) {
        const entered = correlate(value);
        if (value && (!entered || entered.prefix !== prefix)) {
          error.textContent = 'Usa el formato ' + prefix + '-01-' + year + ' o deja el campo vacío para asignarlo automáticamente.'; return;
        }
        const amount = entered?.sequence ?? ((sequenceMarks(data)[prefix + '-' + year] ?? 0) + 1);
        if (amount > 999999999) { error.textContent = 'La serie de correlativos alcanzó su límite.'; return; }
        identifier = formatSequence(prefix, amount, entered?.year ?? year);
        const parsed = correlate(identifier);
        if (data.cases.some(item => {
          if (item.id === id) return false;
          const other = correlate(caseIdentifier(item));
          return other?.key === parsed.key && other.sequence === parsed.sequence;
        })) { error.textContent = 'Ya existe un caso con ese correlativo.'; return; }
      }
      if (mode === 'followup') followupNumber = identifier;
      else { matrix = identifier; followupNumber = ''; }
      const closed = state === 'closed';
      const closedAt = closed ? values.closedAt : '';
      const responseOffice = closed ? values.responseOffice.trim() : '';
      const unchangedClose = existing?.closed && (existing.closedAt ?? '') === closedAt && (existing.responseOffice ?? '') === responseOffice;
      if (closed && !unchangedClose && (!closedAt || !actualOffice(responseOffice) || !/\d/.test(responseOffice))) {
        error.textContent = 'Para cerrar el caso, ingresa la fecha de cierre y el número de oficio de respuesta.'; return;
      }
      if (closedAt && (closedAt < assigned || (!unchangedClose && closedAt > today()))) {
        error.textContent = 'La fecha de cierre debe estar entre la asignación y hoy.'; return;
      }
      if ((!record.historical && !record.sourceMatrixId && (!office || !number)) || !topic) { error.textContent = 'Completa el oficio, el número de caso y el tema.'; return; }
      if (source && (!actualOffice(office) || cleanReference(office) === cleanReference(source.office))) {
        error.textContent = 'Ingresa el oficio de ingreso propio del seguimiento.'; return;
      }
      if (!mode || ((department || (!record.historical && !record.sourceMatrixId)) && !entryOf('departments', department))) { error.textContent = 'Selecciona el tipo de caso y la dependencia solicitante.'; return; }
      if (mode === 'research' && !entryOf('researchers', researcher)) { error.textContent = 'Selecciona el responsable de investigación.'; return; }
      if (mode === 'followup' && !origin && !existing) { error.textContent = 'Indica el oficio de respuesta de la matriz con el formato ST/DIPT/DRIGCT No. 123.'; return; }
      if (due && due < assigned) { error.textContent = 'El plazo debe ser igual o posterior a la asignación.'; return; }
      if (matrix && data.cases.some(item => item.id !== id && normalize(item.matrix ?? '') === normalize(matrix) &&
          mode !== 'followup' && caseMode(item) !== 'followup')) {
        error.textContent = 'Ya existe un registro con ese número de matriz.'; return;
      }
      if (!record.historical && !record.sourceMatrixId && number && data.cases.some(item => item.id !== id && normalize(item.number ?? '') === normalize(number) &&
        (mode === 'followup' ? normalize(item.office) === normalize(office) : typeOf(item)?.mode !== 'followup' || normalize(item.office) === normalize(office)))) {
        error.textContent = 'Ya existe un registro con el mismo número de caso para esta asignación.'; return;
      }
      if (source && (existingFollowup(source) || suggestedFollowup(source))) {
        error.textContent = 'Esta matriz ya tiene un seguimiento.'; return;
      }
      const item = { ...record, id: id || crypto.randomUUID(), office, number, matrix, followupNumber, topic, person, assigned, due,
        type, department, researcher, origin, closed, closedAt, responseOffice, closureRejection:closed ? null : record.closureRejection, notes: values.notes.trim() };
      const children = existing ? linkedStages(id) : [];
      if (children.length && !['matrix','research'].includes(mode)) {
        error.textContent = 'Desvincula los seguimientos antes de cambiar el tipo de la matriz.'; return;
      }
      if (source || (parent && assigned !== existing?.assigned)) {
        if (!parent.closed || !isCalendarDate(parent.closedAt) || assigned < parent.closedAt) {
          error.textContent = 'La asignación del seguimiento debe ser igual o posterior al cierre de la matriz.'; return;
        }
      }
      if (children.length && (closed !== existing.closed || closedAt !== (existing.closedAt ?? '')) &&
          (!closed || !closedAt || children.some(child => child.assigned && child.assigned < closedAt))) {
        error.textContent = 'El cierre de la matriz debe ser previo o igual a la asignación de sus seguimientos.'; return;
      }
      save({ ...data, cases: existing ? data.cases.map(entry => entry.id === id ? item : entry) : [...data.cases, item] }, 'Caso guardado.');
    }, existing && !analyst && !adminReview ? `${followupButton}<button type="button" class="action danger" data-delete-case="${escape(id)}">Eliminar</button>` : '');
  const typeSelect = dialog.querySelector('[name="type"]');
  const updateFields = () => {
    const mode = entryOf('types', typeSelect.value)?.mode;
    const matrixInput = dialog.querySelector('[name="matrix"]');
    matrixInput.placeholder = mode === 'followup' ? 'Matriz de origen' : 'Automático al guardar';
    matrixInput.readOnly = mode === 'followup' && Boolean(record.sourceMatrixId);
    matrixInput.parentElement.firstChild.textContent = mode === 'followup' ? 'Número de matriz de origen' : 'Número de matriz';
    const followupField = dialog.querySelector('#followup-number-field');
    followupField.hidden = mode !== 'followup';
    followupField.querySelector('input').disabled = mode !== 'followup';
    for (const [selector, name, condition] of [
      ['#research-field', 'researcher', mode === 'research'],
      ['#followup-field', 'origin', mode === 'followup']
    ]) {
      const field = dialog.querySelector(selector);
      const control = field.querySelector(`[name="${name}"]`);
      field.hidden = !condition;
      control.disabled = !condition;
      control.required = condition;
    }
  };
  const stateSelect = dialog.querySelector('[name="state"]');
  const closeFields = dialog.querySelector('#close-fields');
  const dateInput = closeFields.querySelector('[name="closedAt"]');
  const responseInput = closeFields.querySelector('[name="responseOffice"]');
  const updateClose = () => {
    const closing = stateSelect.value === 'closed';
    closeFields.hidden = !closing;
    dateInput.disabled = !closing || analyst;
    responseInput.disabled = !closing || (analyst && Boolean(record.closed));
    responseInput.required = closing && !existing?.closed;
    if (closing && !dateInput.value && !existing?.closed) dateInput.value = today();
  };
  stateSelect.addEventListener('change', updateClose);
  updateClose();
  typeSelect.addEventListener('change', updateFields);
  updateFields();
  if (analyst) {
    dialog.querySelectorAll('input[name], select[name], textarea[name]').forEach(input => {
      const editable = ['topic','department','notes'];
      if (!record.closed && !underReview && !reviews.available()) editable.push('state','responseOffice');
      if (!editable.includes(input.name)) input.disabled = true;
    });
  }
  if (documents || (analyst && reviews.available() && !record.closed)) {
    stateSelect.disabled=true;
    stateSelect.parentElement.hidden=true;
  }
  if (existing) attachHistory(id);
  const submitButton = dialog.querySelector('form button[type="submit"]');
  if (adminReview) {
    dialog.querySelectorAll('input[name],select[name],textarea[name]').forEach(input => {
      if (input.name !== 'closureReason') input.disabled = true;
    });
    submitButton.hidden = true;
    submitButton.disabled = true;
  }
  const updateLabel = () => {
    submitButton.textContent = !existing?.closed && stateSelect.value === 'closed' ? (analyst ? 'Enviar a revisión' : 'Finalizar caso') : 'Guardar';
  };
  stateSelect.addEventListener('change', updateLabel);
  updateLabel();
}
function decodeCsv(bytes) {
  const bom = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
  const encoding = bom[0] === 255 && bom[1] === 254 ? 'utf-16le'
    : bom[0] === 254 && bom[1] === 255 ? 'utf-16be' : 'utf-8';
  let text;
  try {
    text = new TextDecoder(encoding, {fatal:true}).decode(bytes);
  } catch (error) {
    if (encoding !== 'utf-8') throw error;
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  if (text.includes('�')) throw new Error('El archivo ya contiene caracteres dañados (�). Exporta otra vez desde el Excel original como CSV UTF-8.');
  return text;
}
function csvRows(text) {
  const source = text.replace(/^\uFEFF/, '');
  const header = source.split(/\r?\n/, 1)[0];
  const delimiter = [';', ',', '\t'].sort((a,b) => header.split(b).length - header.split(a).length)[0];
  const rows = [];
  let row = [], value = '', quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') { value += '"'; i++; }
      else if (quoted || !value) quoted = !quoted;
      else value += c;
    } else if (!quoted && (c === delimiter || c === '\n' || c === '\r')) {
      row.push(value.trim());
      value = '';
      if (c !== delimiter) {
        if (c === '\r' && source[i + 1] === '\n') i++;
        rows.push(row);
        row = [];
      }
    } else value += c;
  }
  if (quoted) throw new Error('El CSV contiene comillas sin cerrar.');
  if (value || row.length) rows.push([...row, value.trim()]);
  return rows;
}
function importDate(value) {
  if (!value) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!iso && !local) return null;
  const date = iso ? value : [local[3], local[2].padStart(2,'0'), local[1].padStart(2,'0')].join('-');
  return isCalendarDate(date) ? date : null;
}
function isCalendarDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return false;
  const parsed = new Date(date + 'T00:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0,10) === date;
}
const missingValue = value => /^(?:n\/?a|no aplica|-)$/i.test(value) ? '' : value;
const actualOffice = value => Boolean(value && missingValue(value.trim()) && normalize(value.trim()) !== 'correo');
function prepareImport(text) {
  const [header, ...rows] = csvRows(text);
  const key = value => normalize(value).replace(/[^a-z0-9]/g,'');
  const keys = (header ?? []).map(key);
  const columns = {
    assigned:['fecha ingreso'], number:['# de caso','número de caso'], matrix:['no. matriz','número de matriz'],
    topic:['nombre de la matriz de riesgo','tema'], closedAt:['respuesta','fecha de respuesta','fecha de cierre'],
    responseOffice:['oficio de respuesta'], analyst:['designado principal','analista'], state:['estado'],
    office:['oficio de ingreso','oficio de solicitud'], due:['fecha de plazo','plazo'], department:['dependencia solicitante'], notes:['observaciones']
  };
  const positions = Object.fromEntries(Object.entries(columns).map(([name, labels]) => [name, keys.findIndex(value => labels.map(key).includes(value))]));
  if (positions.responseOffice < 0) {
    const adjacent = positions.closedAt + 1;
    if (positions.closedAt >= 0 && keys[adjacent] === 'oficio') positions.responseOffice = adjacent;
  }
  const required = ['assigned','number','matrix','topic','closedAt','responseOffice','analyst','state'];
  const absent = required.filter(name => positions[name] < 0);
  if (absent.length) throw new Error('Faltan columnas: ' + absent.map(name => columns[name][0]).join(', ') + '.');
  const existing = new Map(data.cases.filter(record => record.matrix && typeOf(record)?.mode !== 'followup').map(record => [normalize(record.matrix), record]));
  const seen = new Set();
  const accepted = [], issues = [], repairs = new Map();
  const textFields = ['topic', 'notes', 'office', 'responseOffice'];
  let duplicates = 0, historicalWithoutOffice = 0;
  rows.forEach((row, index) => {
    const get = name => row[positions[name]]?.trim() ?? '';
    const matrix = get('matrix');
    const topic = get('topic');
    const analyst = get('analyst');
    if (!matrix && !topic && !analyst) return;
    const matrixKey = normalize(matrix);
    if (matrixKey && seen.has(matrixKey)) { duplicates++; return; }
    if (matrixKey) seen.add(matrixKey);
    const stored = existing.get(matrixKey);
    if (stored) {
      const changes = {};
      if (stored.historical) for (const field of textFields) {
        const previous = stored[field] ?? '';
        const original = get(field);
        const characters = [...previous];
        const candidates = [...original];
        if (previous.includes('�') && characters.length === candidates.length &&
            characters.every((character, index) => character === '�' || character === candidates[index])) {
          changes[field] = original;
        }
      }
      if (Object.keys(changes).length) repairs.set(stored.id, changes);
      else duplicates++;
      return;
    }
    const assigned = importDate(get('assigned'));
    const closedAt = importDate(get('closedAt'));
    const due = importDate(get('due'));
    const person = data.people.find(item => normalize(item.name) === normalize(analyst));
    const dependency = missingValue(get('department'));
    const department = data.departments.find(item => normalize(item.name) === normalize(dependency));
    const state = normalize(get('state'));
    const closed = ['entregado','cerrado','finalizado'].includes(state) || (!state && Boolean(closedAt));
    const error = !matrix || !topic || !assigned ? 'Completa el número de matriz, el tema y la fecha de ingreso.'
      : !person ? 'El analista «' + (analyst || 'sin nombre') + '» no coincide con Catálogos.'
      : dependency && !department ? 'La dependencia «' + dependency + '» no coincide con Catálogos.'
      : due === null || closedAt === null || (due && due < assigned) || (closedAt && closedAt < assigned) ? 'Revisa las fechas.'
      : state && !['entregado','cerrado','finalizado','en proceso','en seguimiento','abierto','pendiente'].includes(state) ? 'Estado desconocido.'
      : closed && !closedAt ? 'Completa la fecha de respuesta del caso entregado.'
      : !closed && (closedAt || actualOffice(get('responseOffice'))) ? 'El caso está abierto y contiene datos de respuesta.'
      : '';
    if (error) { issues.push('Fila ' + (index + 2) + (matrix ? ' (' + matrix + ')' : '') + ' · ' + error); return; }
    const responseOffice = closed ? get('responseOffice') : '';
    if (closed && !actualOffice(responseOffice)) historicalWithoutOffice++;
    accepted.push({ id: crypto.randomUUID(), matrix, number: missingValue(get('number')), topic, person: person.id,
      assigned, due, department: department?.id ?? '', office: missingValue(get('office')), type:'matrix',
      closed, closedAt: closed ? closedAt : '', responseOffice, notes: get('notes'), historical: true });
  });
  return { accepted, issues, duplicates, historicalWithoutOffice, repairs };
}
function openCsvImport() {
  openForm('Importar Excel', `
    <p>Guarda tu hoja como CSV UTF-8 en Excel. Revisa el resultado antes de importar.</p>
    <label>Archivo CSV<input name="csv" type="file" accept=".csv,text/csv" required></label>
    <div id="csv-preview" aria-live="polite"></div>`, (form) => {
      if (!preview || (!preview.accepted.length && !preview.repairs.size)) return;
      const repaired = data.cases.map(record => preview.repairs.has(record.id) ? { ...record, ...preview.repairs.get(record.id) } : record);
      void save({ ...data, cases: [...repaired, ...preview.accepted] },
        `${preview.accepted.length} casos importados · ${preview.repairs.size} con texto reparado.`);
    });
  const form = dialog.querySelector('form');
  const input = form.elements.csv;
  const result = form.querySelector('#csv-preview');
  const submit = form.querySelector('.primary');
  submit.textContent = 'Aplicar importación';
  submit.disabled = true;
  let preview;
  input.addEventListener('change', async () => {
    const file = input.files[0];
    preview = undefined;
    submit.disabled = true;
    result.textContent = '';
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('El CSV supera 5 MB. Divide el archivo en varios bloques.');
      const text = decodeCsv(await file.arrayBuffer());
      if (input.files[0] !== file) return;
      preview = prepareImport(text);
      const { accepted, duplicates, issues, historicalWithoutOffice, repairs } = preview;
      result.innerHTML = `<p>${accepted.length} nuevos · ${repairs.size} para reparar · ${duplicates} matrices repetidas · ${issues.length} filas para corregir</p>
        ${historicalWithoutOffice ? `<p>${historicalWithoutOffice} cierres históricos carecen de número de oficio.</p>` : ''}
        ${issues.length ? `<ul class="import-errors">${issues.map(issue => `<li>${escape(issue)}</li>`).join('')}</ul>` : ''}`;
      submit.disabled = !accepted.length && !repairs.size;
    } catch (error) {
      result.textContent = error.message;
    }
  });
}

function linkAnalyst() {
  const profiles = ['people','researchers'].map(group =>
    `<optgroup label="${escape(catalogLabels[group])}">${sortedCatalog(group).filter(p=>p.active).map(p=>
      `<option value="${group}:${escape(p.id)}">${escape(p.name)}</option>`).join('')}</optgroup>`).join('');
  openForm('Vincular cuenta', `
    <p>Confirma con el analista qué correo verificó. Al vincularlo tendrá acceso a los casos y documentos asignados a su perfil.</p>
    <label>Correo verificado<input type="email" autocomplete="off" placeholder="nombre@ejemplo.com" name="email" required maxlength="254"></label>
    <label>Perfil de analista<select name="profile" required><option value="">Selecciona una persona activa</option>${profiles}</select></label>
    <small>Una cuenta por persona. Los perfiles ya vinculados se conservan.</small>`,async (form,values)=>{
      if(!ready||!canManage()||busy)return;
      const button=form.querySelector('[type=submit]');
      if(button.disabled)return;
      const [group, id]=values.profile.split(':');
      const entry=entryOf(group,id);
      if(!entry?.active || !['people','researchers'].includes(group))return;
      const email=values.email.trim();
      if(!confirm(`¿Autorizar el acceso de ${email} como ${entry.name} en ${catalogLabels[group]}?`))return;
      const request=generation;
      const message=form.querySelector('.error');
      message.textContent='';
      button.disabled=true;
      try{
        const {error}=await client.rpc('risk_link_analyst',{
          p_email:email,p_role:group==='people'?'risk':'research',p_catalog:id
        });
        if(error)throw error;
        if(request!==generation)return;
        if(form.isConnected && dialog.open)dialog.close();
        notify('Cuenta vinculada. El analista ya puede comprobar su acceso.');
      } catch(error) {
        message.textContent=error.code==='P0001' ? error.message :
          'No se pudo vincular la cuenta. Comprueba la conexión y los permisos.';
      } finally {
        button.disabled=false;
      }
    });
  dialog.querySelector('[type=submit]').textContent='Vincular cuenta';
}
function catalogEditor(group, id) {
  const entry = entryOf(group, id);
  const modeField = group === 'types' ? `<label>Comportamiento<select name="mode" ${entry ? 'disabled' : ''}>
    ${Object.entries(typeDetails).map(([mode, label]) =>
      `<option value="${mode}" ${entry?.mode === mode ? 'selected' : ''}>${label}</option>`).join('')}</select></label>` : '';
  openForm(entry ? 'Editar opción' : 'Añadir opción', `
    <label>Nombre<input name="name" required maxlength="150" value="${escape(entry?.name)}"></label>
    ${modeField}
    <label>Disponibilidad<select name="active"><option value="yes">Activo</option><option value="no" ${entry?.active === false ? 'selected' : ''}>Inactivo</option></select></label>`,
    (form, values) => {
      const name = values.name.trim();
      if (!name || data[group].some(item => item.id !== id && normalize(item.name) === normalize(name))) {
        form.querySelector('.error').textContent = 'Ingresa un nombre válido que no esté en este catálogo.';
        return;
      }
      const item = { id: id || crypto.randomUUID(), name, active: values.active === 'yes' };
      if (group === 'types') item.mode = entry?.mode ?? values.mode;
      save({ ...data, [group]: entry ? data[group].map(option => option.id === id ? item : option) : [...data[group], item] }, 'Opción guardada.');
    });
}
async function openInbox(tab = '') {
  reviews.select(tab);
  view = 'inbox';
  window.scrollTo(0,0);
  render();
  main.querySelector('h1')?.focus({preventScroll:true});
  if (!busy && Date.now() >= freshUntil) await loadWorkspace();
}
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { dataset } = button;
  if ('password' in dataset && account && !busy) access.changePassword(account);
  if ('reload' in dataset) void loadWorkspace();
  if ('logout' in dataset) {
    client.auth.signOut({ scope: 'local' }).then(({error}) => {
      if (error) notify('No se pudo cerrar la sesión. Intenta de nuevo.');
      else if (account) activateSession(null);
    });
  }
  if ('import' in dataset && ready && canManage() && localData && revision === null &&
      confirm('¿Importar los casos y catálogos de este dispositivo a tu cuenta actual?')) {
    void save(localData, 'Datos importados a Supabase.');
  }
  if (!ready) return;
  if ('more' in dataset && canManage()) {
    const links = [...shell.querySelectorAll('nav [data-secondary]:not([hidden])')];
    dialog.innerHTML = `<section class="more-menu"><div class="row"><h2 id="dialog-title">Más opciones</h2>
      <button class="action" data-cancel aria-label="Cerrar">${icon('close')}</button></div>
      ${links.map(button=>button.outerHTML).join('')}</section>`;
    dialog.setAttribute('aria-labelledby','dialog-title');
    dialog.showModal();
    return;
  }
  if ('inboxTab' in dataset && view==='inbox') {
    reviews.select(dataset.inboxTab);
    render();
    main.querySelector('[data-inbox-tab][aria-pressed=true]').focus({preventScroll:true});
    return;
  }
  if ('reviewId' in dataset) {
    if (busy) { notify('Actualizando los casos. Inténtalo de nuevo en un momento.'); return; }
    reviews.open(dataset.reviewId);
    return;
  }
  if (view === 'reports' && canManage()) {
    if ('resetReport' in dataset) {
      reportSettings = defaultReport();
      render();
      main.querySelector('[data-reset-report]').focus();
    }
    if ('reportCase' in dataset) {
      button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
    }
    if ('reportPanel' in dataset) {
      reportSettings.panel = dataset.reportPanel;
      main.querySelector('.report-content').dataset.active = reportSettings.panel;
      main.querySelectorAll('[data-report-panel]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    }
    if ('detailFilter' in dataset && reportSettings.detailFilter !== dataset.detailFilter) {
      reportSettings.detailFilter = dataset.detailFilter;
      updateReportPreview(main.querySelector('#report-settings'));
      main.querySelector('[data-detail-filter][aria-pressed="true"]').focus({preventScroll:true});
    }
  }
  if ('pending' in dataset && view === 'dashboard' && Object.hasOwn(pendingCategories,dataset.pending) &&
      (dataset.pending !== 'followups' || canManage())) {
    if (dataset.pending==='review') {
      void openInbox('review');
      return;
    }
    pendingFilter = dataset.pending;
    drillFilter = null;
    caseTab = '';
    filter = '';
    query = '';
    view = 'cases';
    render();
    window.scrollTo(0,0);
    main.querySelector('h1')?.focus({preventScroll:true});
  }
  if ('drillKind' in dataset && view === 'dashboard' && ['people','departments','types','threads'].includes(dataset.drillKind)) {
    pendingFilter = '';
    drillFilter = {kind:dataset.drillKind, label:dataset.drillLabel};
    const type = dataset.drillKind === 'types'
      ? data.types.find(type => type.name === dataset.drillLabel) ??
        initial.types.find(type => type.name === dataset.drillLabel)
      : null;
    caseTab = type?.mode ?? '';
    filter = '';
    query = '';
    view = 'cases';
    render();
    window.scrollTo(0, 0);
    main.querySelector('h1')?.focus({preventScroll:true});
  }
  if ('caseTab' in dataset && view === 'cases' && (dataset.caseTab === '' || Object.hasOwn(caseCategories,dataset.caseTab))) {
    caseTab = dataset.caseTab;
    if (['types','threads'].includes(drillFilter?.kind)) {
      drillFilter = null;
      render();
      [...main.querySelectorAll('[data-case-tab]')].find(tab => tab.dataset.caseTab === caseTab)?.focus();
      return;
    }
    main.querySelectorAll('[data-case-tab]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.caseTab === caseTab)));
    filteredCases();
  }
  if ('clearDrill' in dataset && view === 'cases') {
    pendingFilter = '';
    drillFilter = null;
    caseTab = '';
    filter = '';
    query = '';
    render();
    main.querySelector('#search')?.focus();
  }
  if ('view' in dataset && Object.hasOwn(views, dataset.view)
      && (canManage() || ['dashboard','cases','calendar','minutes','inbox'].includes(dataset.view))) {
    if (button.closest('.more-menu')) { dialog.close(); dialog.replaceChildren(); }
    if (dataset.view === 'inbox') { void openInbox(); return; }
    view = dataset.view;
    render();
    if (view === 'minutes') void minutesView.refresh();
    if (view === 'reports') void refreshReportMinutes(true);
    window.scrollTo(0, 0);
    main.focus({preventScroll:true});
  }
  if (canManage() && view === 'minutes' && 'minuteReport' in dataset) {
    reportSettings = { ...defaultReport(), mode:'deliveries', deliveryTypes:['minuta'] };
    view = 'reports';
    render();
    void refreshReportMinutes(true);
    window.scrollTo(0,0);
    main.querySelector('h1')?.focus({preventScroll:true});
  }
  if ('retryMinutes' in dataset) void refreshReportMinutes(true);
  if ('caseTimeline' in dataset) openTimeline(dataset.caseTimeline);
  if ('goLinkReview' in dataset) goToLinkReview(dataset.goLinkReview);
  if ('reviewLink' in dataset) openLinkReview(dataset.reviewLink);
  if (canManage() && view === 'linkage' && 'unlinkStage' in dataset) {
    const record = recordById(dataset.unlinkStage);
    if (record && isFollowupStage(record) && record.sourceMatrixId &&
        confirm('¿Desvincular el seguimiento? Podrás revisar y corregir su matriz de origen.')) {
      const update = {...record,sourceMatrixId:null,linkReview:null};
      void save({...data,cases:data.cases.map(stage => stage.id === record.id ? update : stage)},'Seguimiento desvinculado.');
    }
  }
  if ('resolveClosure' in dataset) resolveClosure(dataset.resolveClosure);
  if ('startFollowup' in dataset) startFollowup(dataset.startFollowup);
  if ('editCase' in dataset) caseEditor(dataset.editCase);
  if (canManage() && 'csv' in dataset) openCsvImport();
  if (canManage() && view === 'people' && 'linkAnalyst' in dataset) linkAnalyst();
  if (canManage() && 'catalog' in dataset) catalogEditor(dataset.catalog, dataset.entry);
  if ('cancel' in dataset) dialog.close();
  if (canManage() && 'deleteCase' in dataset) {
    if (linkedStages(dataset.deleteCase).length) showSaveError('Desvincula el seguimiento antes de eliminar la matriz.');
    else if (confirm('¿Eliminar esta etapa permanentemente?')) {
      void save({ ...data, cases: data.cases.filter(record => record.id !== dataset.deleteCase) }, 'Etapa eliminada.');
    }
  }
  if ('agenda' in dataset && view === 'calendar' && ['pending','calendar'].includes(dataset.agenda)) {
    agendaView = dataset.agenda;
    render();
    main.querySelector('[data-agenda][aria-pressed="true"]')?.focus();
  }
  if ('day' in dataset) {
    selected = dataset.day;
    render();
    main.querySelector('[aria-pressed="true"]').focus();
  }
  if ('today' in dataset) { selected = today(); month = selected.slice(0, 7); render(); }
  if ('month' in dataset) {
    const cursor = new Date(month + '-01T00:00:00Z');
    cursor.setUTCMonth(cursor.getUTCMonth() + Number(dataset.month));
    selected = cursor.toISOString().slice(0, 10);
    month = selected.slice(0, 7);
    render();
  }
});
main.addEventListener('input', event => {
  if (event.target.id === 'search') { query = event.target.value; filteredCases(); }
});
main.addEventListener('change', event => {
  if (view === 'calendar' && canManage() && event.target.id === 'agenda-person') {
    agendaPerson = event.target.value;
    render();
    main.querySelector('#agenda-person')?.focus();
  }
  if (view === 'reports' && canManage() && event.target.form?.id === 'report-settings') updateReport(event.target.form);
  if (event.target.id === 'case-sort' && Object.hasOwn(caseOrders,event.target.value)) {
    caseSort = event.target.value;
    filteredCases();
  }
  if (event.target.id === 'filter') { filter = event.target.value; filteredCases(); }
});
document.addEventListener('submit', async event => {
  if (event.target.id === 'report-settings') {
    event.preventDefault();
    if (!ready || !canManage() || view !== 'reports') return;
    updateReport(event.target);
    if (event.submitter?.value === 'excel') {
      if (reportSettings.mode === 'deliveries') void exportDeliveryReport(reportSettings);
      return;
    }
    if (main.querySelector('.report-paper')) {
      if (typeof window.print === 'function') window.print();
      else notify('Abre el informe en el navegador y usa su opción Imprimir para guardarlo como PDF.');
    }
    return;
  }
});
document.addEventListener('visibilitychange', () => {
  if (ready && !document.hidden && Date.now() >= freshUntil) void loadWorkspace({ quiet: true });
});
async function start() {
  showGate('Gestión de Riesgos', 'Preparando el inicio de sesión…');
  try {
    const [config, {createClient}] = await Promise.all([
      import('./supabase-config.js?v=19'),
      import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/+esm')
    ]);
    projectUrl = config.projectUrl;
    const {publishableKey} = config;
    if (!projectUrl || !publishableKey) {
      showGate('Configurar Supabase', 'Completa supabase-config.js y ejecuta supabase.sql para habilitar el inicio de sesión.');
      return;
    }
    client = createClient(projectUrl, publishableKey);
    client.auth.onAuthStateChange((event, session) => {
      if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT', 'PASSWORD_RECOVERY'].includes(event)) {
        setTimeout(() => {
          if (access.sessionEvent(event,session)) return;
          if (!session || session.user.id !== account?.id) activateSession(session);
        }, 0);
      }
    });
  } catch {
    showGate('Conexión no disponible', 'Revisa la configuración de Supabase y vuelve a cargar la página.');
  }
}
void start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
