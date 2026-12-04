// 공연장 좌석 배치도 (현장 안내판 사진 그대로: 배치 변경 없음)
// A·B·C 3구역, 1~11열. 1~4열 다음에 가로 통로. 번호는 구역마다 왼쪽부터 1, 2, 3…
// 11열: A는 8석 + 오른쪽 끝 휠체어석, B는 휠체어석 + 9석 + 휠체어석, C는 왼쪽 끝 휠체어석 + 8석.
const COUNTS = {
  A: [4, 5, 5, 6, 7, 7, 8, 8, 9, 9, 8],
  B: [13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 9],
  C: [4, 5, 5, 6, 7, 7, 8, 8, 9, 9, 8],
};

export const W = 1110, H = 690;           // SVG 좌표계 크기
const P = 30, S = 26;                     // 좌석 간격, 좌석 크기
const A_RIGHT = 325, B_LEFT = 360, C_LEFT = 785;
const LABEL_AB = 341, LABEL_BC = 766;     // 열 번호 위치 (A 오른쪽, B 오른쪽 = C 왼쪽)
const rowY = r => 186 + (r - 1) * 32 + (r >= 5 ? 26 : 0);

// 좌석 목록: { id, sec, row, num, wc, x, y }
export const SEATS = [];
for (let r = 1; r <= 11; r++) {
  const y = rowY(r);
  const nums = n => Array.from({ length: n }, (_, i) => i + 1);
  // A: 오른쪽 정렬
  const a = nums(COUNTS.A[r - 1]).map(String);
  if (r === 11) a.push('W');
  a.forEach((n, i) => SEATS.push(seat('A', r, n, A_RIGHT - (a.length - i) * P, y)));
  // B: 13칸, 11열은 휠체어석 포함 11칸을 가운데에
  const b = nums(COUNTS.B[r - 1]).map(String);
  if (r === 11) { b.unshift('WL'); b.push('WR'); }
  const bOff = (13 - b.length) / 2;
  b.forEach((n, i) => SEATS.push(seat('B', r, n, B_LEFT + (bOff + i) * P, y)));
  // C: 왼쪽 정렬
  const c = nums(COUNTS.C[r - 1]).map(String);
  if (r === 11) c.unshift('W');
  c.forEach((n, i) => SEATS.push(seat('C', r, n, C_LEFT + i * P, y)));
}
function seat(sec, row, num, x, y) {
  const wc = num.startsWith('W');
  return { id: `${sec}-${row}-${num}`, sec, row, num: wc ? null : +num, wcSide: wc ? num : null, wc, x, y };
}
export const BY_ID = Object.fromEntries(SEATS.map((s, i) => [s.id, { ...s, order: i }]));
export const TOTAL = SEATS.length;
export const isSeatId = id => id in BY_ID;

const wcName = s => (s.wcSide === 'WL' ? '휠체어석(왼쪽)' : s.wcSide === 'WR' ? '휠체어석(오른쪽)' : '휠체어석');
export const seatLabel = id => {
  const s = BY_ID[id];
  return s ? `${s.sec}구역 ${s.row}열 ${s.wc ? wcName(s) : s.num + '번'}` : id;
};
export const seatShort = id => {
  const s = BY_ID[id];
  return s ? `${s.sec}${s.row}-${s.wc ? (s.wcSide === 'WL' ? '♿좌' : s.wcSide === 'WR' ? '♿우' : '♿') : s.num}` : id;
};
export const sortIds = ids => [...ids].sort((a, b) => (BY_ID[a]?.order ?? 0) - (BY_ID[b]?.order ?? 0));

// 좌석 목록을 "B5열 1~6, B6열 3·4, A11열 ♿" 처럼 줄여서
export function compactSeats(ids) {
  const groups = [];
  for (const id of sortIds(ids)) {
    const s = BY_ID[id];
    const key = `${s.sec}${s.row}열`;
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) groups.push(g = { key, nums: [], wc: [] });
    if (s.wc) g.wc.push(s.wcSide === 'WL' ? '♿좌' : s.wcSide === 'WR' ? '♿우' : '♿');
    else g.nums.push(s.num);
  }
  return groups.map(g => {
    const parts = [];
    for (let i = 0; i < g.nums.length;) {
      let j = i;
      while (j + 1 < g.nums.length && g.nums[j + 1] === g.nums[j] + 1) j++;
      parts.push(j - i >= 2 ? `${g.nums[i]}~${g.nums[j]}` : g.nums.slice(i, j + 1).join('·'));
      i = j + 1;
    }
    return `${g.key} ${[...parts, ...g.wc].join('·')}`;
  }).join(', ');
}

// ---------- SVG ----------
const NS = 'http://www.w3.org/2000/svg';
export function createMap() {
  const rows = Array.from({ length: 11 }, (_, i) => i + 1);
  const rowLabels = rows.map(r => {
    const y = rowY(r) + S / 2;
    return `<text class="row-no" x="${LABEL_AB}" y="${y}">${r}</text><text class="row-no" x="${LABEL_BC}" y="${y}">${r}</text>`;
  }).join('');
  const seats = SEATS.map(s => `
    <g class="seat${s.wc ? ' wc' : ''}" data-id="${s.id}">
      <rect x="${s.x}" y="${s.y}" width="${S}" height="${S}" rx="6"/>
      <text x="${s.x + S / 2}" y="${s.y + S / 2 + 1}">${s.wc ? '♿' : s.num}</text>
    </g>`).join('');
  const svg = `
  <svg xmlns="${NS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="seatmap" role="img" aria-label="좌석 배치도">
    <rect class="board" x="0" y="0" width="${W}" height="${H}" rx="26"/>
    <g class="walls">
      <path d="M300 22 H810 V120 H300 Z M398 120 V140 H120 L10 600 L310 640 M400 640 H710 M800 640 L1100 600 L990 140 H712 V120"/>
    </g>
    <text class="stage" x="555" y="66">무 대</text>
    <text class="stage-en" x="555" y="96">STAGE</text>
    <g class="exit"><rect x="38" y="120" width="62" height="26" rx="5"/><text x="69" y="133">비상구</text></g>
    <g class="exit"><rect x="1010" y="120" width="62" height="26" rx="5"/><text x="1041" y="133">비상구</text></g>
    <g class="exit"><rect x="324" y="648" width="62" height="26" rx="5"/><text x="355" y="661">출입문</text></g>
    <g class="exit"><rect x="724" y="648" width="62" height="26" rx="5"/><text x="755" y="661">출입문</text></g>
    <text class="sec" x="${A_RIGHT - 4.5 * P}" y="166">A</text>
    <text class="sec" x="${B_LEFT + 6.5 * P - 2}" y="166">B</text>
    <text class="sec" x="${C_LEFT + 4.5 * P - 4}" y="166">C</text>
    ${rowLabels}
    <g class="seats">${seats}</g>
  </svg>`;
  const holder = document.createElement('div');
  holder.className = 'map-content';
  holder.innerHTML = svg;
  const els = {};
  holder.querySelectorAll('.seat').forEach(g => { els[g.dataset.id] = g; });
  // classesOf(id) → { booked, sel, dim, hl }
  function paint(classesOf) {
    for (const id in els) {
      const c = classesOf(id) || {};
      const cl = els[id].classList;
      for (const k of ['booked', 'sel', 'dim', 'hl']) cl.toggle(k, !!c[k]);
    }
  }
  return { el: holder, paint };
}
