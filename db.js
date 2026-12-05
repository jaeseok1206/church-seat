// 예매 데이터: Firebase Realtime Database. 공연 시간마다 경로가 따로 있다.
//   15:50 → /seats/{좌석ID}        (처음부터 쓰던 경로 그대로: 기존 데이터 = 15:50 공연)
//   17:50 → /seats_1750/{좌석ID}
// 값은 { denom, church, note, at }. 모든 기기가 고른 공연의 데이터를 실시간 구독한다.
// 예매·취소는 그 공연 경로 전체에 트랜잭션을 걸어 두 사람이 같은 좌석을 동시에 눌러도 한 명만 성공한다.
// firebase-config.js 가 비어 있으면 '데모 모드'(이 브라우저 localStorage, 탭 간 동기화)로 동작한다.
import config from './firebase-config.js';

export const SHOWS = [
  { id: '1550', label: '15:50', path: 'seats' },
  { id: '1750', label: '17:50', path: 'seats_1750' },
];
const pathOf = show => (SHOWS.find(s => s.id === show) || SHOWS[0]).path;

const V = '13.4.0';
const demoKey = show => show === '1550' ? 'church-seat:demo-seats' : `church-seat:demo-seats-${show}`;
export const isDemo = !(config && config.apiKey && config.databaseURL);

let api;

// show 공연을 구독한다. 다시 부르면 이전 공연 구독은 끊는다.
export async function connect({ show, onSeats, onStatus }) {
  if (isDemo) return connectDemo({ show, onSeats, onStatus });
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const { getDatabase, ref, onValue, runTransaction } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const db = getDatabase(initializeApp(config));
  onValue(ref(db, '.info/connected'), snap => onStatus(snap.val() ? 'online' : 'offline'));

  let unsub = null;
  const watch = s => {
    if (unsub) unsub();
    unsub = onValue(ref(db, pathOf(s)), snap => onSeats(s, snap.val() || {}), err => { console.error(err); onStatus('error'); });
  };
  watch(show);

  api = {
    watch,
    async book(s, ids, rec) {
      let conflicts = [];
      const res = await runTransaction(ref(db, pathOf(s)), cur => {
        cur = cur || {};
        conflicts = ids.filter(id => cur[id]);
        if (conflicts.length) return;          // 하나라도 이미 예매됨 → 전체 중단
        for (const id of ids) cur[id] = rec;
        return cur;
      }, { applyLocally: false });
      return res.committed ? { ok: true } : { ok: false, conflicts };
    },
    async cancel(s, ids) {
      let gone = [];
      const res = await runTransaction(ref(db, pathOf(s)), cur => {
        cur = cur || {};
        gone = ids.filter(id => !cur[id]);
        for (const id of ids) delete cur[id];
        return cur;
      }, { applyLocally: false });
      return { ok: res.committed, gone };
    },
  };
}

function connectDemo({ show, onSeats, onStatus }) {
  const read = s => { try { return JSON.parse(localStorage.getItem(demoKey(s))) || {}; } catch { return {}; } };
  const write = (s, v) => { localStorage.setItem(demoKey(s), JSON.stringify(v)); if (s === cur) onSeats(s, v); };
  let cur = show;
  addEventListener('storage', e => { if (e.key === demoKey(cur)) onSeats(cur, read(cur)); });
  onStatus('demo');
  const watch = s => { cur = s; onSeats(s, read(s)); };
  watch(show);
  api = {
    watch,
    async book(s, ids, rec) {
      const v = read(s);
      const conflicts = ids.filter(id => v[id]);
      if (conflicts.length) return { ok: false, conflicts };
      for (const id of ids) v[id] = rec;
      write(s, v);
      return { ok: true };
    },
    async cancel(s, ids) {
      const v = read(s);
      const gone = ids.filter(id => !v[id]);
      for (const id of ids) delete v[id];
      write(s, v);
      return { ok: true, gone };
    },
  };
}

export const watch = show => api && api.watch(show);
export const book = (show, ids, rec) => api.book(show, ids, rec);
export const cancel = (show, ids) => api.cancel(show, ids);
