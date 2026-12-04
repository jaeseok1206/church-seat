// 배치도 이동/확대축소: 한 손가락·마우스 드래그 = 이동, 두 손가락 핀치·휠 = 확대축소, 빈 곳 더블탭 = 2배 확대.
// 8px 이상 움직이면 드래그로 보고 좌석 탭으로 처리하지 않는다.
export function panzoom(wrap, content, { W, H, onTap, maxZoom = 6 }) {
  let s = 1, tx = 0, ty = 0, fitS = 1, atFit = true;
  const pts = new Map();
  let drag = null, pinch = null, moved = false, lastTap = { t: 0, x: 0, y: 0 };

  const apply = () => { content.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`; };
  const size = () => ({ cw: wrap.clientWidth, ch: wrap.clientHeight });
  const clampS = v => Math.min(fitS * maxZoom, Math.max(fitS, v));
  function clampPan() {
    const { cw, ch } = size();
    const w = W * s, h = H * s;
    tx = w <= cw ? (cw - w) / 2 : Math.min(0, Math.max(cw - w, tx));
    ty = h <= ch ? (ch - h) / 2 : Math.min(0, Math.max(ch - h, ty));
  }
  function fit() {
    const { cw, ch } = size();
    if (!cw || !ch) return;
    fitS = Math.min(cw / W, ch / H);
    s = fitS; atFit = true;
    clampPan(); apply();
  }
  function zoomAt(f, px, py) {
    const ns = clampS(s * f), k = ns / s;
    tx = px - (px - tx) * k; ty = py - (py - ty) * k; s = ns;
    atFit = Math.abs(s - fitS) < 1e-6;
    clampPan(); apply();
  }
  const local = e => { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  wrap.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoom-ctl')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { wrap.setPointerCapture(e.pointerId); } catch { /* 캡처 실패해도 진행 */ }
    pts.set(e.pointerId, local(e));
    if (pts.size === 1) { drag = { ...local(e), tx, ty }; moved = false; }
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s, tx, ty };
      moved = true;
    }
  });
  wrap.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, local(e));
    if (pts.size >= 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ns = clampS(pinch.s * d / pinch.d), k = ns / pinch.s;
      s = ns; tx = mx - (pinch.mx - pinch.tx) * k; ty = my - (pinch.my - pinch.ty) * k;
      atFit = false; clampPan(); apply();
    } else if (pts.size === 1 && drag) {
      const p = pts.get(e.pointerId);
      const dx = p.x - drag.x, dy = p.y - drag.y;
      if (!moved && Math.hypot(dx, dy) > 8) moved = true;
      if (moved) { tx = drag.tx + dx; ty = drag.ty + dy; clampPan(); apply(); }
    }
  });
  function end(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 1) {            // 핀치 후 한 손가락이 남으면 그 위치부터 이어서 이동
      const p = [...pts.values()][0];
      drag = { ...p, tx, ty }; pinch = null;
      return;
    }
    if (pts.size > 0) return;
    pinch = null; drag = null;
    if (moved || e.type !== 'pointerup') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const seat = el && el.closest('[data-id]');
    if (seat) { onTap(seat.dataset.id); return; }
    const p = local(e), now = Date.now();
    if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
      zoomAt(2, p.x, p.y); lastTap.t = 0;
    } else lastTap = { t: now, ...p };
  }
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);

  wrap.addEventListener('wheel', e => {
    e.preventDefault();
    const p = local(e);
    const mouseWheel = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || mouseWheel) {   // 트랙패드 핀치(ctrlKey) 또는 마우스 휠 = 확대축소
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0025)), p.x, p.y);
    } else {                         // 트랙패드 두 손가락 스크롤 = 이동
      tx -= e.deltaX; ty -= e.deltaY; clampPan(); apply();
    }
  }, { passive: false });
  // iOS Safari 페이지 확대 방지
  wrap.addEventListener('gesturestart', e => e.preventDefault());

  // 크기가 바뀌면(회전, 탭 전환으로 보이게 될 때 등) 다시 맞춤
  let lastW = 0, lastH = 0;
  function refresh() {
    const { cw, ch } = size();
    if (!cw || !ch || (cw === lastW && ch === lastH)) return;
    lastW = cw; lastH = ch;
    const nf = Math.min(cw / W, ch / H);
    if (atFit) fit();
    else { s = Math.max(s * nf / fitS, nf); fitS = nf; clampPan(); apply(); }
  }
  new ResizeObserver(refresh).observe(wrap);
  addEventListener('resize', refresh);
  refresh();

  const center = () => { const { cw, ch } = size(); return [cw / 2, ch / 2]; };
  return {
    zoomIn: () => zoomAt(1.6, ...center()),
    zoomOut: () => zoomAt(1 / 1.6, ...center()),
    fit,
    refresh,
  };
}
