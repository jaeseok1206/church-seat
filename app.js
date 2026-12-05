import { createMap, W, H, TOTAL, BY_ID, seatLabel, seatShort, sortIds, compactSeats } from './seats.js';
import { panzoom } from './panzoom.js';
import * as db from './db.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CUSTOM = '__custom__';

let seats = {};               // 좌석ID → { denom, church, note, at }
let churches = [];            // [{ denom, churches: [...] }]
let highlight = null;         // 조회 탭에서 강조 중인 교회 key
const sel = new Set();        // 입력 탭 선택 좌석
let mode = null;              // 'book' | 'cancel' | null
let busy = false;
let loaded = false;           // 고른 공연의 데이터를 받았는지

// ---------- 공연 시간 ----------
const SHOW_KEY = 'church-seat:show';
let show = db.SHOWS.some(x => x.id === localStorage.getItem(SHOW_KEY)) ? localStorage.getItem(SHOW_KEY) : db.SHOWS[0].id;
const showLabel = s => (db.SHOWS.find(x => x.id === s) || db.SHOWS[0]).label;

const churchKey = r => `${r.denom || ''}|${r.church}`;
const churchName = r => r.denom ? `${r.church} (${r.denom})` : r.church;

// ---------- 공통 ----------
let toastTimer;
function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}
const fmtTime = ms => {
  if (!ms) return '';
  const d = new Date(ms), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

// ---------- 배치도 2개 (조회·입력) ----------
function mountMap(wrapSel, onTap) {
  const wrap = $(wrapSel);
  const map = createMap();
  wrap.prepend(map.el);
  const pz = panzoom(wrap, map.el, { W, H, onTap });
  wrap.querySelectorAll('.zoom-ctl button').forEach(b => b.addEventListener('click', () =>
    ({ in: pz.zoomIn, out: pz.zoomOut, fit: pz.fit })[b.dataset.z]()));
  return { ...map, pz };
}
const listMap = mountMap('#map-list', tapList);
const inputMap = mountMap('#map-input', tapInput);

// ---------- 탭 ----------
function showTab(name) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  $('#view-list').classList.toggle('hidden', name !== 'list');
  $('#view-input').classList.toggle('hidden', name !== 'input');
  (name === 'list' ? listMap : inputMap).pz.refresh();
}
document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

// ---------- 그리기 ----------
function groups() {
  const m = new Map();
  for (const id of sortIds(Object.keys(seats))) {
    const r = seats[id];
    const k = churchKey(r);
    if (!m.has(k)) m.set(k, { key: k, denom: r.denom, church: r.church, ids: [] });
    m.get(k).ids.push(id);
  }
  return [...m.values()].sort((a, b) => b.ids.length - a.ids.length || a.church.localeCompare(b.church, 'ko'));
}

function renderAll() {
  const n = Object.keys(seats).length;
  $('#count').textContent = loaded ? `예매 ${n} / ${TOTAL}` : '불러오는 중…';
  $('#show').disabled = busy;
  renderList();
  renderInput();
}

function renderList() {
  const gs = groups();
  if (highlight && !gs.some(g => g.key === highlight)) highlight = null;
  listMap.paint(id => {
    const r = seats[id];
    if (!highlight) return { booked: !!r };
    const mine = r && churchKey(r) === highlight;
    return { booked: !!r, hl: mine, dim: !mine };
  });
  const n = Object.keys(seats).length;
  $('#stats').innerHTML = `<b>${showLabel(show)}</b> 공연 · 예매 <b>${n}</b>석 · 남은 좌석 <b>${TOTAL - n}</b>석 · 교회 <b>${gs.length}</b>곳`;
  const hg = gs.find(g => g.key === highlight);
  $('#hl-bar').classList.toggle('hidden', !hg);
  if (hg) $('#hl-text').innerHTML = `<b>${esc(hg.church)}</b> ${hg.ids.length}석 강조 중`;
  $('#church-sum').innerHTML = gs.length ? gs.map(g => `
    <button class="sum-row${g.key === highlight ? ' on' : ''}" data-key="${esc(g.key)}">
      <span class="sum-name">${esc(g.church)}${g.denom ? `<small>${esc(g.denom)}</small>` : ''}</span>
      <span class="sum-n">${g.ids.length}석</span>
      <span class="sum-seats">${esc(compactSeats(g.ids))}</span>
    </button>`).join('') : '<p class="empty">아직 예매된 좌석이 없어요</p>';
}
$('#church-sum').addEventListener('click', e => {
  const b = e.target.closest('.sum-row');
  if (!b) return;
  highlight = highlight === b.dataset.key ? null : b.dataset.key;
  renderList();
});
$('#hl-clear').addEventListener('click', () => { highlight = null; renderList(); });

// ---------- 조회: 좌석 탭 ----------
function tapList(id) {
  const r = seats[id];
  if (!r) { toast(`${seatLabel(id)} · 빈 좌석`); return; }
  highlight = churchKey(r);
  renderList();
  const g = groups().find(x => x.key === highlight);
  $('#sheet-card').innerHTML = `
    <p class="sheet-seat">${esc(seatLabel(id))}</p>
    <h2>${esc(r.church)}${r.denom ? ` <small>${esc(r.denom)}</small>` : ''}</h2>
    ${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}
    <p class="muted">예매 ${esc(fmtTime(r.at))}</p>
    <p>이 교회 좌석 <b>${g.ids.length}석</b> · ${esc(compactSeats(g.ids))}</p>
    <div class="form-actions"><button class="primary" id="sheet-close">닫기</button></div>`;
  $('#sheet').classList.remove('hidden');
  $('#sheet-close').addEventListener('click', closeSheet);
}
const closeSheet = () => $('#sheet').classList.add('hidden');
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

// ---------- 입력: 좌석 선택 ----------
function tapInput(id) {
  if (busy || !loaded) return;
  const m = seats[id] ? 'cancel' : 'book';
  if (sel.size && mode !== m) {
    sel.clear();
    toast(m === 'book' ? '빈 좌석을 골라 예매 모드로 바꿨어요' : '예매된 좌석을 골라 취소 모드로 바꿨어요');
  }
  mode = m;
  if (sel.has(id)) sel.delete(id); else sel.add(id);
  if (!sel.size) mode = null;
  renderInput();
}

function renderInput() {
  inputMap.paint(id => ({ booked: !!seats[id], sel: sel.has(id) }));
  const ids = sortIds(sel);
  const n = ids.length;
  $('#sel-head').innerHTML = !n
    ? '<span class="muted">배치도에서 좌석을 눌러 선택하세요.<br>빈 좌석을 고르면 <b>예매</b>, 예매된 좌석을 고르면 <b>예매취소</b>를 할 수 있어요.</span>'
    : `<b>${showLabel(show)}</b> 공연 · <b>${n}석</b> 선택 · ${mode === 'book' ? '예매할 좌석' : '취소할 좌석'}`;
  $('#sel-chips').innerHTML = ids.map(id => `<button class="chip${mode === 'cancel' ? ' x' : ''}" data-id="${id}" title="${esc(seatLabel(id))}">${esc(seatShort(id))} ✕</button>`).join('');
  $('#book-form').classList.toggle('hidden', mode !== 'book');
  $('#cancel-list').classList.toggle('hidden', mode !== 'cancel');
  if (mode === 'cancel') {
    const m = new Map();
    for (const id of ids) {
      const r = seats[id]; const k = churchKey(r);
      if (!m.has(k)) m.set(k, { r, ids: [] });
      m.get(k).ids.push(id);
    }
    $('#cancel-list').innerHTML = [...m.values()].map(({ r, ids }) =>
      `<div class="cancel-row"><b>${esc(churchName(r))}</b> · ${ids.length}석<br><span class="muted">${esc(compactSeats(ids))}</span>${r.note ? `<br><span class="note-s">${esc(r.note)}</span>` : ''}</div>`).join('');
  }
  const btn = $('#btn-action');
  btn.textContent = mode === 'cancel' ? `${n}석 예매취소` : n ? `${n}석 예매` : '예매';
  btn.classList.toggle('danger-fill', mode === 'cancel');
  btn.disabled = busy || !n || (mode === 'book' && !currentChurch());
  $('#btn-clear').disabled = !n;
}
$('#sel-chips').addEventListener('click', e => {
  const b = e.target.closest('.chip');
  if (b) tapInput(b.dataset.id);
});
$('#btn-clear').addEventListener('click', () => { sel.clear(); mode = null; renderInput(); });

// ---------- 입력: 교단 / 교회 ----------
function fillDenoms() {
  $('#f-denom').innerHTML = '<option value="">교단 선택</option>'
    + churches.map(g => `<option>${esc(g.denom)}</option>`).join('')
    + `<option value="${CUSTOM}">직접입력</option>`;
  fillChurches();
}
function fillChurches() {
  const d = $('#f-denom').value;
  const custom = d === CUSTOM;
  $('#church-field').classList.toggle('hidden', custom);
  $('#custom-row').classList.toggle('hidden', !custom);
  const g = churches.find(x => x.denom === d);
  $('#f-church').innerHTML = `<option value="">${g ? '교회 선택' : '교단을 먼저 선택'}</option>`
    + (g ? g.churches.map(c => `<option>${esc(c)}</option>`).join('') : '');
  $('#f-church').disabled = !g;
}
function currentChurch() {
  const d = $('#f-denom').value;
  if (d === CUSTOM) {
    const church = $('#c-church').value.trim();
    return church ? { denom: $('#c-denom').value.trim(), church } : null;
  }
  const church = $('#f-church').value;
  return d && church ? { denom: d, church } : null;
}
$('#f-denom').addEventListener('change', () => { fillChurches(); renderInput(); });
$('#f-church').addEventListener('change', renderInput);
$('#c-church').addEventListener('input', renderInput);

// ---------- 입력: 예매 / 예매취소 (버튼 하나) ----------
$('#btn-action').addEventListener('click', async () => {
  const ids = sortIds(sel);
  if (!ids.length || busy) return;
  const s = show, L = showLabel(s);
  if (mode === 'book') {
    const c = currentChurch();
    if (!c) { toast('교단과 교회를 선택해 주세요'); return; }
    const rec = { church: c.church, at: Date.now() };
    if (c.denom) rec.denom = c.denom;
    const note = $('#f-note').value.trim();
    if (note) rec.note = note;
    await run(async () => {
      const res = await db.book(s, ids, rec);
      if (res.ok) {
        toast(`${L} 공연 · ${c.church} ${ids.length}석 예매 완료`);
        sel.clear(); mode = null; $('#f-note').value = '';
      } else {
        res.conflicts.forEach(id => sel.delete(id));
        if (!sel.size) mode = null;
        toast(`이미 예매된 좌석이 있어 예매하지 않았어요: ${res.conflicts.map(seatShort).join(', ')}`, 4000);
      }
    });
  } else if (mode === 'cancel') {
    if (!confirm(`${L} 공연 ${ids.length}석 예매를 취소할까요?\n${compactSeats(ids)}`)) return;
    await run(async () => {
      const res = await db.cancel(s, ids);
      if (res.ok) { toast(`${L} 공연 · ${ids.length - res.gone.length}석 예매취소 완료`); sel.clear(); mode = null; }
      else toast('취소하지 못했어요. 다시 시도해 주세요');
    });
  }
});
async function run(fn) {
  busy = true; renderAll();
  try { await fn(); } catch (e) { console.error(e); toast('저장하지 못했어요. 인터넷 연결을 확인해 주세요', 4000); }
  busy = false; renderAll();
}

// ---------- 실시간 데이터 ----------
function onSeats(s, next) {
  if (s !== show) return;     // 방금 바꾸기 전 공연의 데이터
  loaded = true;
  seats = {};
  for (const [id, r] of Object.entries(next || {})) if (BY_ID[id] && r && r.church) seats[id] = r;
  // 다른 기기에서 바뀐 좌석은 내 선택에서 뺀다
  if (mode && !busy) {
    const dropped = [...sel].filter(id => (mode === 'book') === !!seats[id]);
    dropped.forEach(id => sel.delete(id));
    if (!sel.size) mode = null;
    if (dropped.length) toast(`다른 곳에서 바뀐 좌석 ${dropped.length}석을 선택에서 뺐어요`);
  }
  renderAll();
}
function onStatus(s) {
  const el = $('#conn');
  el.dataset.s = s;
  $('#conn-text').textContent = { online: '실시간', offline: '연결 끊김', error: '오류', demo: '데모' }[s] || s;
}

$('#demo-banner').classList.toggle('hidden', !db.isDemo);
// 교단·교회 모두 가나다순
const ko = new Intl.Collator('ko').compare;
fetch('data/churches.json').then(r => r.json()).then(list => {
  churches = list.map(g => ({ denom: g.denom, churches: [...g.churches].sort(ko) })).sort((a, b) => ko(a.denom, b.denom));
  fillDenoms(); renderInput();
})
  .catch(() => { churches = []; fillDenoms(); });
// 공연 시간 콤보박스: 바꾸면 그 공연의 좌석 현황·입력으로 전환
$('#show').innerHTML = db.SHOWS.map(x => `<option value="${x.id}">${x.label} 공연</option>`).join('');
$('#show').value = show;
$('#show').addEventListener('change', e => {
  if (busy) { e.target.value = show; return; }
  show = e.target.value;
  localStorage.setItem(SHOW_KEY, show);
  seats = {}; loaded = false; highlight = null; sel.clear(); mode = null;
  closeSheet();
  renderAll();
  ready.then(() => db.watch(show));
  toast(`${showLabel(show)} 공연으로 바꿨어요`);
});
renderAll();
const ready = db.connect({ show, onSeats, onStatus }).catch(e => { console.error(e); onStatus('error'); toast('서버에 연결하지 못했어요', 4000); });
