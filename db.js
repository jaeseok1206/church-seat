// 예매 데이터: Firebase Realtime Database `/seats/{좌석ID} = { denom, church, note, at }`
// 모든 기기가 같은 데이터를 실시간 구독한다. 예매·취소는 /seats 전체에 트랜잭션을 걸어
// 두 사람이 같은 좌석을 동시에 눌러도 한 명만 성공한다.
// firebase-config.js 가 비어 있으면 '데모 모드'(이 브라우저 localStorage, 탭 간 동기화)로 동작한다.
import config from './firebase-config.js';

const V = '13.4.0';
const DEMO_KEY = 'church-seat:demo-seats';
export const isDemo = !(config && config.apiKey && config.databaseURL);

let api;

export async function connect({ onSeats, onStatus }) {
  if (isDemo) return connectDemo({ onSeats, onStatus });
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const { getDatabase, ref, onValue, runTransaction } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const db = getDatabase(initializeApp(config));
  const seatsRef = ref(db, 'seats');
  onValue(seatsRef, snap => onSeats(snap.val() || {}), err => { console.error(err); onStatus('error'); });
  onValue(ref(db, '.info/connected'), snap => onStatus(snap.val() ? 'online' : 'offline'));

  api = {
    async book(ids, rec) {
      let conflicts = [];
      const res = await runTransaction(seatsRef, cur => {
        cur = cur || {};
        conflicts = ids.filter(id => cur[id]);
        if (conflicts.length) return;          // 하나라도 이미 예매됨 → 전체 중단
        for (const id of ids) cur[id] = rec;
        return cur;
      }, { applyLocally: false });
      return res.committed ? { ok: true } : { ok: false, conflicts };
    },
    async cancel(ids) {
      let gone = [];
      const res = await runTransaction(seatsRef, cur => {
        cur = cur || {};
        gone = ids.filter(id => !cur[id]);
        for (const id of ids) delete cur[id];
        return cur;
      }, { applyLocally: false });
      return { ok: res.committed, gone };
    },
  };
}

function connectDemo({ onSeats, onStatus }) {
  const read = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || {}; } catch { return {}; } };
  const write = v => { localStorage.setItem(DEMO_KEY, JSON.stringify(v)); onSeats(v); };
  addEventListener('storage', e => { if (e.key === DEMO_KEY) onSeats(read()); });
  onStatus('demo');
  onSeats(read());
  api = {
    async book(ids, rec) {
      const cur = read();
      const conflicts = ids.filter(id => cur[id]);
      if (conflicts.length) return { ok: false, conflicts };
      for (const id of ids) cur[id] = rec;
      write(cur);
      return { ok: true };
    },
    async cancel(ids) {
      const cur = read();
      const gone = ids.filter(id => !cur[id]);
      for (const id of ids) delete cur[id];
      write(cur);
      return { ok: true, gone };
    },
  };
}

export const book = (ids, rec) => api.book(ids, rec);
export const cancel = ids => api.cancel(ids);
