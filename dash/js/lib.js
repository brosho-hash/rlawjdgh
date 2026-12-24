/* 공용 부품: 포맷·툴팁·선/막대 그래프·표 안 막대·트리맵 히트맵·행렬 히트표.
   전역 D 하나만 만든다. d3 v7 필요. 데이터에서 온 글자는 textContent로만 넣는다. */
(function () {
  'use strict';
  const D = (window.D = {});
  const C = (D.C = { ink: '#111111', ink2: '#474747', ink3: '#737373', line: '#D9D9D9', hair: '#ECECEC', bar: '#BDBDBD', accent: '#E2231A', up: '#E2231A', down: '#1E5BD8' });

  /* ---------- 포맷 ---------- */
  const ok = (v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
  D.ok = ok;
  D.num = (v, d = 0) => (ok(v) ? Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  D.auto = (v) => {
    if (!ok(v)) return '–';
    const a = Math.abs(v);
    return D.num(v, a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4);
  };
  D.tk = (v) => (ok(v) ? Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) : '');
  D.pct = (v, d = 1) => (ok(v) ? (v > 0 ? '+' : '') + Number(v).toFixed(d) + '%' : '–');
  D.sgn = (v, d = 1) => (ok(v) ? (v > 0 ? '+' : '') + D.num(v, d) : '–');
  D.cls = (v) => (!ok(v) || Math.abs(v) < 1e-9 ? 'fl' : v > 0 ? 'up' : 'dn');
  D.pd = (s) => {
    if (s instanceof Date) return s;
    s = String(s);
    let m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return new Date(+m[1], +m[2] - 1, +m[3]);
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return new Date(+m[1], +m[2] - 1, 1);
    if ((m = /^(\d{4})Q([1-4])$/.exec(s))) return new Date(+m[1], (+m[2] - 1) * 3, 1);
    if ((m = /^(\d{4})$/.exec(s))) return new Date(+m[1], 0, 1);
    return new Date(s);
  };
  /* 축·툴팁에 쓰는 짧은 날짜 글자 */
  D.xl = (s) => {
    s = String(s);
    let m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1].slice(2) + '.' + m[2] + '.' + m[3];
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return m[1].slice(2) + '.' + m[2];
    if ((m = /^(\d{4})Q([1-4])$/.exec(s))) return m[2] + 'Q' + m[1].slice(2);
    return s;
  };

  /* ---------- DOM ---------- */
  const el = (D.el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  });
  D.clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); return n; };

  /* 판(제목 + 단위 + 본문 + 자료 줄). 본문 노드를 돌려준다.
     o: { span, id, title, unit(괄호 없이), stat: { label, v, text, d }, src, asof(화면 기준일과 다를 때만, 자료 줄 끝 괄호) } */
  D.panel = (parent, o) => {
    const p = el('section', 'td-panel ' + (o.span || 'c6'));
    if (o.id) p.id = o.id;
    const h = el('div', 'td-ph');
    h.appendChild(el('h3', null, o.title));
    if (o.stat) {
      const x = o.stat, s = el('span', 'stat');
      s.appendChild(el('span', 'k', x.label));
      s.appendChild(el('b', D.cls(x.v), x.text !== undefined && x.text !== null ? x.text : D.pct(x.v, x.d === undefined ? 1 : x.d)));
      h.appendChild(s);
    }
    const ctl = el('span', 'ctl');
    h.appendChild(ctl);
    p.appendChild(h);
    if (o.unit) p.appendChild(el('div', 'td-unit', '(' + o.unit + ')'));
    const b = el('div', 'td-pb');
    p.appendChild(b);
    const tail = [o.src ? '자료: ' + o.src : '', o.asof ? '(' + o.asof + ')' : ''].filter(Boolean).join(' ');
    if (tail) p.appendChild(el('div', 'td-src', tail));
    parent.appendChild(p);
    b._ctl = ctl;
    b._panel = p;
    return b;
  };
  D.step = (parent, n, title) => {
    const s = el('div', 'td-step');
    if (n) s.appendChild(el('span', 'n', n));
    s.appendChild(el('h2', null, title));
    parent.appendChild(s);
    return s;
  };
  D.empty = (parent, msg) => parent.appendChild(el('div', 'td-empty', msg || '자료 없음'));

  /* 선택 단추 묶음 */
  D.seg = (parent, opts, cur, onPick) => {
    const g = el('span', 'td-seg');
    opts.forEach((o) => {
      const b = el('button', null, o.label);
      b.type = 'button';
      b.dataset.k = o.key;
      b.setAttribute('aria-pressed', String(o.key === cur));
      b.addEventListener('click', () => {
        g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
        onPick(o.key);
      });
      g.appendChild(b);
    });
    parent.appendChild(g);
    return g;
  };
  /* 선택 단추 묶음의 눌림 표시만 바꾼다. key가 null이면 아무것도 눌리지 않은 상태 */
  D.segSet = (seg, key) => seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(key !== null && b.dataset.k === String(key))));

  /* 접기 단추 + 본문. 닫힌 동안은 그리지 않고 처음 열 때 한 번 그린다.
     o: { label, close, draw(본문), body(이미 있는 노드), open, onToggle(열림) } → { set(열림), isOpen(), button, body } */
  D.fold = (parent, o) => {
    const b = el('button', 'td-more');
    b.type = 'button';
    const body = o.body || el('div', 'td-fold');
    let open = false, drawn = false, ready = false;
    const set = (v) => {
      const was = open;
      open = !!v;
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? o.close || '접기' : o.label;
      body.hidden = !open;
      if (open && !drawn) { drawn = true; if (o.draw) o.draw(body); }
      if (open) D.redrawAll();
      if (ready && was !== open && o.onToggle) o.onToggle(open);
    };
    b.addEventListener('click', () => set(!open));
    parent.appendChild(b);
    if (!o.body) parent.appendChild(body);
    set(o.open);
    ready = true;
    return { set, isOpen: () => open, button: b, body };
  };

  /* 지표 보드: 성격별 카드에 대표 줄만 두고 나머지는 단추로 연다.
     groups: [{ title, unit(괄호 없이), go, head: ['값', '1일', …], sparkLabel, rows: [{ name, tag, val, d: [{ v, text }], spark, sparkSign, rep, tip }], after(카드) → 접기 묶음 }]
     rep 표시가 하나도 없으면 앞 3줄이 대표. opt.onToggle = 카드의 접기 단추가 바뀔 때 부른다.
     돌려주는 값: { node, folds, setAll(열림) }. D.foldState(folds) = 'all'(다 열림)·'rep'(다 닫힘)·null(섞임) */
  D.foldState = (folds) => (folds.length && folds.every((f) => f.isOpen()) ? 'all' : folds.every((f) => !f.isOpen()) ? 'rep' : null);
  D.board = (parent, groups, opt) => {
    opt = opt || {};
    const g = el('div', 'td-board');
    const folds = [];
    groups.forEach((G) => {
      const rows = (G.rows || []).filter(Boolean);
      if (!rows.length && !G.after) return;
      const c = el('section', 'td-bc');
      const h = el('h4');
      if (G.go) { const b = el('button', null, G.title); b.type = 'button'; b.addEventListener('click', G.go); h.appendChild(b); }
      else h.appendChild(el('span', null, G.title));
      c.appendChild(h);
      if (rows.length) {
        const head = G.head || ['값'];
        const nD = head.length - 1;
        const anyRep = rows.some((r) => r.rep);
        const tb = el('table', 'td-bt');
        const thead = el('thead'), trh = el('tr');
        /* 묶음 공통 단위는 표 왼쪽 위 머리 칸에 둔다 */
        trh.appendChild(el('th', 'l', G.unit ? '(' + G.unit + ')' : ''));
        head.forEach((x, i) => trh.appendChild(el('th', i >= 3 ? 'x3' : null, x)));
        trh.appendChild(el('th', 'sp', G.sparkLabel || ''));
        thead.appendChild(trh); tb.appendChild(thead);
        const main = el('tbody'), rest = el('tbody');
        rows.forEach((r, i) => {
          const tr = el('tr');
          const n = el('td', 'l');
          n.appendChild(el('span', 'nm', r.name));
          if (r.tag) n.appendChild(el('span', 'tg', r.tag));
          tr.appendChild(n);
          tr.appendChild(el('td', 'v', r.val));
          for (let j = 0; j < nD; j++) {
            const x = (r.d || [])[j] || {};
            tr.appendChild(el('td', D.cls(x.v) + (j >= 2 ? ' x3' : ''), x.text !== undefined ? x.text : D.pct(x.v, 1)));
          }
          const s = el('td', 'sp');
          if (Array.isArray(r.spark) && r.spark.filter(ok).length > 1) D.spark(s, r.spark, { sign: r.sparkSign !== false, w: 56, h: 16 });
          tr.appendChild(s);
          if (r.tip) D.hover(tr, () => r.tip);
          ((anyRep ? r.rep : i < 3) ? main : rest).appendChild(tr);
        });
        tb.appendChild(main);
        c.appendChild(tb);
        if (rest.children.length) {
          tb.appendChild(rest);
          folds.push(D.fold(c, { label: '더보기 ' + rest.children.length, close: '접기', body: rest, onToggle: opt.onToggle }));
        }
      }
      if (G.after) folds.push.apply(folds, [].concat(G.after(c) || []));
      g.appendChild(c);
    });
    parent.appendChild(g);
    return { node: g, folds, setAll: (v) => folds.forEach((f) => f.set(v)) };
  };

  /* ---------- 툴팁 ---------- */
  let tipEl = null;
  const tip = (D.tip = {
    show(evt, head, rows) {
      if (!tipEl) { tipEl = el('div', 'td-tip'); document.body.appendChild(tipEl); }
      D.clear(tipEl);
      if (head) tipEl.appendChild(el('div', 'h', head));
      (rows || []).forEach((r) => {
        const row = el('div', 'r');
        const l = el('span');
        if (r.color) { const k = el('i'); k.style.borderTopColor = r.color; l.appendChild(k); }
        l.appendChild(document.createTextNode(r.label || ''));
        row.appendChild(l);
        const b = el('b', r.cls || null, r.value);
        row.appendChild(b);
        tipEl.appendChild(row);
      });
      tipEl.style.display = 'block';
      const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
      let x = evt.clientX + 14, y = evt.clientY + 14;
      if (x + w > window.innerWidth - 8) x = evt.clientX - w - 14;
      if (y + h > window.innerHeight - 8) y = evt.clientY - h - 14;
      tipEl.style.left = Math.max(4, x) + 'px';
      tipEl.style.top = Math.max(4, y) + 'px';
    },
    hide() { if (tipEl) tipEl.style.display = 'none'; },
  });
  D.hover = (node, fn) => {
    node.addEventListener('pointermove', (e) => { const r = fn(e); if (r) tip.show(e, r[0], r[1]); });
    node.addEventListener('pointerleave', tip.hide);
  };

  /* ---------- 색 ---------- */
  const upRamp = d3.interpolateRgb('#F3F3F3', C.up), dnRamp = d3.interpolateRgb('#F3F3F3', C.down);
  D.divColor = (v, clamp) => {
    if (!ok(v)) return '#F3F3F3';
    const t = Math.max(-1, Math.min(1, v / (clamp || 3)));
    return t >= 0 ? upRamp(Math.pow(t, 0.75)) : dnRamp(Math.pow(-t, 0.75));
  };
  const seqRamp = d3.interpolateRgb('#FFFFFF', '#C81E16');
  D.seqColor = (t) => seqRamp(Math.max(0, Math.min(1, t)));
  D.onColor = (bg) => {
    const c = d3.rgb(bg);
    const L = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
    return L < 0.55 ? '#FFFFFF' : C.ink;
  };

  /* ---------- 스파크라인 ---------- */
  D.spark = (parent, ys, o) => {
    o = o || {};
    const w = o.w || 84, h = o.h || 22;
    const svg = d3.select(parent).append('svg').attr('width', w).attr('height', h).attr('aria-hidden', 'true');
    const v = (ys || []).filter(ok);
    if (v.length < 2) return svg.node();
    const x = d3.scaleLinear().domain([0, v.length - 1]).range([2, w - 4]);
    const y = d3.scaleLinear().domain(d3.extent(v)).range([h - 3, 3]);
    const col = o.color || (o.sign ? (v[v.length - 1] >= v[0] ? C.up : C.down) : C.ink);
    svg.append('path').attr('d', d3.line().x((d, i) => x(i)).y((d) => y(d))(v)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.3).attr('stroke-linejoin', 'round');
    svg.append('circle').attr('cx', x(v.length - 1)).attr('cy', y(v[v.length - 1])).attr('r', 2.2).attr('fill', col);
    return svg.node();
  };

  /* 크기가 바뀌면 다시 그리기 */
  const redraws = [];
  D.onResize = (node, draw) => {
    let lastW = -1;
    const run = () => { const w = node.clientWidth; if (w > 0 && w !== lastW) { lastW = w; draw(w); } };
    run.node = node;
    redraws.push(run);
    run();
  };
  let rt = null;
  D.redrawAll = () => {
    for (let i = redraws.length - 1; i >= 0; i--) if (!redraws[i].node.isConnected) redraws.splice(i, 1);
    redraws.forEach((f) => f());
  };
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(D.redrawAll, 120); });

  /* ---------- 선 그래프 ----------
     cfg: { series:[{name,x:[],y:[],color,width,dash}], h, yFmt, yZero, endLabel(기본 참), refs:[{y,label}], legend, xFmt } */
  D.line = (parent, cfg) => {
    const box = el('div', 'td-chart');
    const series = (cfg.series || []).map((s) => {
      const pts = [];
      (s.x || []).forEach((xv, i) => { if (ok(s.y[i])) pts.push({ x: D.pd(xv), y: +s.y[i], k: xv }); });
      return Object.assign({}, s, { pts });
    }).filter((s) => s.pts.length > 1);
    if (!series.length) { D.empty(parent); return box; }
    if (series.length > 1 && cfg.legend !== false) {
      const lg = el('div', 'td-legend');
      series.forEach((s) => { const sp = el('span'); const k = el('i'); k.style.borderTopColor = s.color || C.ink; if (s.dash) k.style.borderTopStyle = 'dashed'; sp.appendChild(k); sp.appendChild(document.createTextNode(s.name)); lg.appendChild(sp); });
      parent.appendChild(lg);
    }
    parent.appendChild(box);
    const yFmt = cfg.yFmt || D.auto, tFmt = cfg.tFmt || D.tk;
    D.onResize(box, (W) => {
      D.clear(box);
      const H = cfg.h || 170;
      const endLab = cfg.endLabel !== false;
      const m = { t: cfg.marks || cfg.notes ? 20 : 10, r: endLab ? 54 : 10, b: 20, l: cfg.ml || 40 };
      const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', cfg.aria || series.map((s) => s.name).join(', '));
      const all = series.flatMap((s) => s.pts);
      const x = d3.scaleTime().domain(d3.extent(all, (d) => d.x)).range([m.l, W - m.r]);
      let [lo, hi] = d3.extent(all, (d) => d.y);
      (cfg.refs || []).forEach((r) => { lo = Math.min(lo, r.y); hi = Math.max(hi, r.y); });
      if (cfg.yZero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      const pad = (hi - lo || Math.abs(hi) || 1) * 0.08;
      let dlo = cfg.yZero && lo === 0 ? 0 : lo - pad;
      if (lo >= 0 && dlo < 0) dlo = 0;
      const y = d3.scaleLinear().domain([dlo, hi + pad]).range([H - m.b, m.t]).nice(4);
      const gy = svg.append('g').attr('class', 'ax');
      y.ticks(4).forEach((t) => {
        gy.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t));
        gy.append('text').attr('x', m.l - 5).attr('y', y(t) + 3.5).attr('text-anchor', 'end').text(tFmt(t));
      });
      const span = (x.domain()[1] - x.domain()[0]) / 864e5;
      const maxT = Math.max(2, Math.floor((W - m.l - m.r) / 62));
      let ticks, tf;
      if (cfg.xFmt) { ticks = x.ticks(maxT); tf = cfg.xFmt; }
      else if (span > 800) { ticks = x.ticks(d3.timeYear.every(Math.max(1, Math.ceil(span / 365 / maxT)))); tf = d3.timeFormat('%Y'); }
      else if (span > 100) { const mos = span / 30.4; ticks = x.ticks(d3.timeMonth.every([1, 2, 3, 4, 6, 12].find((s) => mos / s <= maxT) || 12)); tf = d3.timeFormat('%y.%m'); }
      else { ticks = x.ticks(maxT); tf = d3.timeFormat('%m/%d'); }
      const gx = svg.append('g').attr('class', 'ax');
      ticks.forEach((t) => {
        gx.append('text').attr('x', x(t)).attr('y', H - 5).attr('text-anchor', 'middle').text(tf(t));
      });
      (cfg.refs || []).forEach((r) => {
        svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(r.y)).attr('y2', y(r.y)).attr('stroke', C.ink2).attr('stroke-width', 1.2).attr('stroke-dasharray', '6 4');
        if (r.label) svg.append('text').attr('class', 'lab2').attr('x', m.l + 3).attr('y', y(r.y) - 4).text(r.label);
      });
      const ln = d3.line().x((d) => x(d.x)).y((d) => y(d.y));
      const ends = [];
      series.forEach((s) => {
        const col = s.color || C.ink;
        svg.append('path').attr('d', ln(s.pts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', s.width || 1.7).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').attr('stroke-dasharray', s.dash || null);
        const e = s.pts[s.pts.length - 1];
        svg.append('circle').attr('cx', x(e.x)).attr('cy', y(e.y)).attr('r', 3.5).attr('fill', col).attr('stroke', '#fff').attr('stroke-width', 2);
        ends.push({ y: y(e.y), v: e.y, s });
      });
      if (endLab) {
        ends.sort((a, b) => a.y - b.y);
        for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 12) ends[i].y = ends[i - 1].y + 12;
        ends.forEach((e) => svg.append('text').attr('class', 'lab').attr('x', W - m.r + 7).attr('y', e.y + 3.5).style('fill', e.s.color || C.ink).text(yFmt(e.v)));
      }
      /* 그래프 안 설명: 고점·저점(첫 계열), 세로 주석 */
      if (cfg.marks && series[0].pts.length > 3) {
        const p = series[0].pts, last = p[p.length - 1];
        const hiP = p.reduce((a, b) => (b.y > a.y ? b : a)), loP = p.reduce((a, b) => (b.y < a.y ? b : a));
        [[hiP, '고점', -7], [loP, '저점', 14]].forEach(([q, nm, dy]) => {
          if (q === last || hiP === loP) return;
          const cx = x(q.x), cy = y(q.y);
          svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 3).attr('fill', '#fff').attr('stroke', C.ink).attr('stroke-width', 1.4);
          const anc = cx > W - m.r - 70 ? 'end' : cx < m.l + 70 ? 'start' : 'middle';
          svg.append('text').attr('class', 'lab2').attr('x', cx).attr('y', Math.min(H - m.b - 3, Math.max(10, cy + dy))).attr('text-anchor', anc).text(nm + ' ' + D.xl(q.k) + ' · ' + yFmt(q.y));
        });
      }
      (cfg.notes || []).forEach((n) => {
        const dx = D.pd(n.x);
        if (dx < x.domain()[0] || dx > x.domain()[1]) return;
        const cx = x(dx);
        svg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', m.t - 4).attr('y2', H - m.b).attr('stroke', n.hot ? C.accent : C.ink3).attr('stroke-width', 1).attr('stroke-dasharray', '3 3');
        svg.append('text').attr('class', 'lab2').attr('x', cx + (cx > W - m.r - 80 ? -4 : 4)).attr('y', m.t - 8).attr('text-anchor', cx > W - m.r - 80 ? 'end' : 'start').text(n.text);
      });
      /* 십자선 */
      const cross = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.ink3).attr('stroke-width', 1).style('display', 'none');
      const hit = svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.l - m.r)).attr('height', H - m.t - m.b).attr('fill', 'transparent');
      const bis = d3.bisector((d) => d.x).center;
      hit.on('pointermove', (ev) => {
        const [px] = d3.pointer(ev);
        const t = x.invert(px);
        const base = series[0].pts[bis(series[0].pts, t)];
        cross.style('display', null).attr('x1', x(base.x)).attr('x2', x(base.x));
        const rows = series.map((s) => { const p = s.pts[bis(s.pts, base.x)]; return { label: s.name, value: yFmt(p.y) + (cfg.unit ? ' ' + cfg.unit : ''), color: s.color || C.ink }; });
        tip.show(ev, D.xl(base.k), rows);
      }).on('pointerleave', () => { cross.style('display', 'none'); tip.hide(); });
    });
    return box;
  };

  /* ---------- 막대(세로) 그래프 ----------
     cfg: { x:[], y:[], h, yFmt, hiLast(기본 참), sign, color, name, unit, labelLast(기본 참), est:[bool] } */
  D.cols = (parent, cfg) => {
    const box = el('div', 'td-chart');
    parent.appendChild(box);
    const data = (cfg.x || []).map((k, i) => ({ k, v: cfg.y[i], e: cfg.est ? cfg.est[i] : false })).filter((d) => ok(d.v));
    if (!data.length) { D.clear(parent); D.empty(parent); return box; }
    const yFmt = cfg.yFmt || D.auto, tFmt = cfg.tFmt || D.tk;
    D.onResize(box, (W) => {
      D.clear(box);
      const H = cfg.h || 150, m = { t: 16, r: 8, b: 20, l: cfg.ml || 38 };
      const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', cfg.name || '막대 그래프');
      const x = d3.scaleBand().domain(data.map((d) => d.k)).range([m.l, W - m.r]).paddingInner(0.28).paddingOuter(0.15);
      const lo = Math.min(0, d3.min(data, (d) => d.v)), hi = Math.max(0, d3.max(data, (d) => d.v));
      const y = d3.scaleLinear().domain([lo, hi + (hi - lo) * 0.06]).range([H - m.b, m.t]).nice(4);
      const g = svg.append('g').attr('class', 'ax');
      y.ticks(4).forEach((t) => {
        g.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t));
        g.append('text').attr('x', m.l - 5).attr('y', y(t) + 3.5).attr('text-anchor', 'end').text(tFmt(t));
      });
      const bw = Math.min(24, x.bandwidth());
      const lw = d3.max(data, (d) => D.xl(d.k).length) * 6.2 + 10;
      const every = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor((W - m.l - m.r) / lw))));
      data.forEach((d, i) => {
        const last = i === data.length - 1;
        const col = cfg.sign ? (d.v >= 0 ? C.up : C.down) : cfg.hiLast !== false && last ? C.accent : cfg.color || C.bar;
        const y0 = y(0), y1 = y(d.v);
        const r = svg.append('rect').attr('x', x(d.k) + (x.bandwidth() - bw) / 2).attr('y', Math.min(y0, y1)).attr('width', bw).attr('height', Math.max(1, Math.abs(y1 - y0))).attr('fill', col);
        if (d.e) r.attr('fill-opacity', 0.45);
        D.hover(r.node(), () => [D.xl(d.k) + (d.e ? ' (' + (cfg.estLabel || '전망') + ')' : ''), [{ label: cfg.name || '', value: yFmt(d.v) + (cfg.unit ? ' ' + cfg.unit : '') }]]);
        if ((data.length - 1 - i) % every === 0) g.append('text').attr('x', x(d.k) + x.bandwidth() / 2).attr('y', H - 5).attr('text-anchor', 'middle').text(D.xl(d.k));
        if (last && cfg.labelLast !== false) svg.append('text').attr('class', 'lab').attr('x', x(d.k) + x.bandwidth() / 2).attr('y', (d.v >= 0 ? y1 : y0) - 4).attr('text-anchor', 'middle').text(yFmt(d.v));
      });
      svg.append('line').attr('class', 'base').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0));
    });
    return box;
  };

  /* ---------- 표(표 안 막대 포함) ----------
     cols: [{k,label,t:'text|name|num|pct|bar|mbar|pos|spark|chip|html',d,align,max,fmt,get,sort:false}]
     rows: [{...}] / 묶음 행은 {_grp:'이름'}
     o.fold: 묶음 없는 표에서 앞 n줄만 보이고 나머지는 단추로 연다 */
  D.table = (parent, cols, rows, o) => {
    o = o || {};
    const wrap = el('div', 'td-tw');
    const tb = el('table', 'td-table');
    wrap.appendChild(tb);
    parent.appendChild(wrap);
    let sortK = o.sortK || null, sortDir = o.sortDir || -1;
    const foldN = o.fold && !rows.some((r) => r._grp) ? o.fold : 0;
    let openAll = false;
    const val = (c, r) => (c.get ? c.get(r) : r[c.k]);
    const render = () => {
      D.clear(tb);
      const thead = el('thead'), trh = el('tr');
      cols.forEach((c) => {
        const th = el('th', c.t === 'text' || c.t === 'name' || c.t === 'chip' || c.align === 'l' ? 'l' : null, c.label);
        if (c.w) th.style.width = c.w;
        const sortable = o.sortable !== false && c.sort !== false && ['num', 'pct', 'bar', 'mbar', 'pos'].includes(c.t);
        if (sortable) {
          th.dataset.k = c.k; th.tabIndex = 0;
          if (sortK === c.k) th.appendChild(el('span', 'ar', sortDir < 0 ? '▼' : '▲'));
          const go = () => { if (sortK === c.k) sortDir = -sortDir; else { sortK = c.k; sortDir = -1; } render(); };
          th.addEventListener('click', go);
          th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        }
        trh.appendChild(th);
      });
      thead.appendChild(trh); tb.appendChild(thead);
      const body = el('tbody');
      let list = rows.slice();
      if (sortK) {
        const c = cols.find((x) => x.k === sortK);
        list = list.filter((r) => !r._grp).sort((a, b) => { const x = val(c, a), y = val(c, b), p = ok(x), q = ok(y); if (!p || !q) return p ? -1 : q ? 1 : 0; return (x - y) * sortDir; });
      }
      const maxAbs = {};
      cols.forEach((c) => { if (c.t === 'bar' || c.t === 'mbar') maxAbs[c.k] = c.max || d3.max(rows.filter((r) => !r._grp), (r) => Math.abs(val(c, r) || 0)) || 1; });
      (foldN && !openAll ? list.slice(0, foldN) : list).forEach((r) => {
        const tr = el('tr', r._grp ? 'grp' : null);
        if (r._grp) { const td = el('td', null, r._grp); td.colSpan = cols.length; tr.appendChild(td); body.appendChild(tr); return; }
        cols.forEach((c) => {
          const v = val(c, r);
          const td = el('td', c.t === 'text' || c.t === 'name' || c.t === 'chip' || c.align === 'l' ? 'l' : null);
          if (c.wrap) td.classList.add('w');
          if (c.t === 'name') {
            if (r.star) td.appendChild(el('span', 'star', '★'));
            td.appendChild(el('span', 'nm', v));
            if (r.tk && o.showTk !== false) td.appendChild(el('span', 'tk', r.tk));
          } else if (c.t === 'text') td.textContent = ok(v) || typeof v === 'string' ? v : '–';
          else if (c.t === 'num') td.textContent = c.fmt ? c.fmt(v, r) : D.num(v, c.d || 0);
          else if (c.t === 'pct') { td.textContent = c.fmt ? c.fmt(v, r) : D.pct(v, c.d === undefined ? 1 : c.d); td.classList.add(D.cls(v)); }
          else if (c.t === 'bar') {
            const s = el('span', 'bc');
            const n = el('span', D.cls(v), c.fmt ? c.fmt(v, r) : D.pct(v, c.d === undefined ? 1 : c.d));
            const t = el('span', 'tr');
            if (ok(v)) { const i = el('i', v >= 0 ? 'p' : 'n'); i.style.width = Math.min(50, (Math.abs(v) / maxAbs[c.k]) * 50) + '%'; t.appendChild(i); }
            s.appendChild(n); s.appendChild(t); td.appendChild(s);
          } else if (c.t === 'mbar') {
            const s = el('span', 'mb');
            s.appendChild(el('span', null, c.fmt ? c.fmt(v, r) : D.num(v, c.d || 0)));
            const t = el('span', 'tr');
            if (ok(v)) { const i = el('i', c.hi && c.hi(r) ? 'hi' : null); i.style.width = Math.min(100, (Math.abs(v) / maxAbs[c.k]) * 100) + '%'; t.appendChild(i); }
            s.appendChild(t); td.appendChild(s);
          } else if (c.t === 'pos') {
            if (ok(v)) { const p = el('span', 'pos'); const i = el('i'); i.style.left = Math.max(0, Math.min(100, v)) + '%'; p.appendChild(i); p.title = '52주 범위 안 위치 ' + D.num(v, 0) + '%'; td.appendChild(p); } else td.textContent = '–';
          } else if (c.t === 'spark') { if (Array.isArray(v) && v.length > 1) D.spark(td, v, { sign: true, w: c.sw || 72, h: 18 }); }
          else if (c.t === 'chip') { (Array.isArray(v) ? v : v ? [v] : []).forEach((x) => { td.appendChild(el('span', 'chip' + (c.hot && c.hot(x, r) ? ' hot' : ''), x)); td.appendChild(document.createTextNode(' ')); }); }
          else if (c.t === 'node') { const n = c.node(r); if (n) td.appendChild(n); }
          tr.appendChild(td);
        });
        if (o.rowTip) D.hover(tr, () => o.rowTip(r));
        body.appendChild(tr);
      });
      if (foldN && list.length > foldN) {
        const tr = el('tr', 'more'), td = el('td');
        td.colSpan = cols.length;
        const b = el('button', 'td-more', openAll ? '접기' : '더보기 ' + (list.length - foldN));
        b.type = 'button';
        b.setAttribute('aria-expanded', String(openAll));
        b.addEventListener('click', () => { openAll = !openAll; render(); const nb = tb.querySelector('tr.more button'); if (nb) nb.focus(); });
        td.appendChild(b); tr.appendChild(td); body.appendChild(tr);
      }
      tb.appendChild(body);
    };
    render();
    return tb;
  };

  /* ---------- 트리맵 히트맵 ----------
     cfg: { items:[{name,grp,size,val,tip:[rows]}], h, clamp, valFmt } */
  D.treemap = (parent, cfg) => {
    const box = el('div', 'td-tree');
    parent.appendChild(box);
    const items = (cfg.items || []).filter((d) => ok(d.size) && d.size > 0);
    if (!items.length) { D.clear(parent); D.empty(parent); return box; }
    const vf = cfg.valFmt || ((v) => D.pct(v, 1));
    D.onResize(box, (W) => {
      D.clear(box);
      const H = cfg.h || Math.max(300, Math.min(560, Math.round(W * 0.5)));
      box.style.height = H + 'px';
      const groups = d3.groups(items, (d) => d.grp || '');
      const root = d3.hierarchy({ children: groups.map(([g, ch]) => ({ g, children: ch })) }).sum((d) => (d.size ? Math.pow(d.size, cfg.pow || 0.7) : 0)).sort((a, b) => b.value - a.value);
      d3.treemap().size([W, H]).paddingInner(1).paddingOuter(1).paddingTop((n) => (n.depth === 1 ? 15 : 1)).round(true)(root);
      (root.children || []).forEach((gn) => {
        const gl = el('div', 'g', gn.data.g);
        gl.style.left = gn.x0 + 2 + 'px'; gl.style.top = gn.y0 + 'px'; gl.style.width = Math.max(0, gn.x1 - gn.x0 - 4) + 'px';
        box.appendChild(gl);
        (gn.children || []).forEach((n) => {
          const d = n.data, w = n.x1 - n.x0, h = n.y1 - n.y0;
          const c = el('div', 'c');
          const bg = D.divColor(d.val, cfg.clamp);
          c.style.left = n.x0 + 'px'; c.style.top = n.y0 + 'px'; c.style.width = w + 'px'; c.style.height = h + 'px';
          c.style.background = bg; c.style.color = D.onColor(bg);
          if (w > 34 && h > 15) { const b = el('b', null, d.name); if (w < 60) b.style.fontSize = '10px'; c.appendChild(b); }
          if (w > 40 && h > 30) c.appendChild(el('span', null, vf(d.val)));
          D.hover(c, () => [d.grp ? d.grp : '', [{ label: d.name, value: vf(d.val), cls: D.cls(d.val) }].concat(d.tip || [])]);
          box.appendChild(c);
        });
      });
    });
    return box;
  };
  D.divScale = (parent, clamp, unit) => {
    const s = el('div', 'td-scale');
    s.appendChild(el('span', null, '−' + clamp + (unit || '%')));
    const sw = el('span', 'sw');
    [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].forEach((t) => { const i = el('i'); i.style.background = D.divColor(t * clamp, clamp); sw.appendChild(i); });
    s.appendChild(sw);
    s.appendChild(el('span', null, '+' + clamp + (unit || '%')));
    parent.appendChild(s);
    return s;
  };

  /* ---------- 행렬 히트표 ----------
     cfg: { rows:[{key,label}], cols:[{key,label}], cell:(r,c)=>{v, sub, tip}, color:'seq'|'div', clamp, fmt, totals } */
  D.matrix = (parent, cfg) => {
    const wrap = el('div', 'td-tw');
    const t = el('table', 'td-mx');
    wrap.appendChild(t); parent.appendChild(wrap);
    const fmt = cfg.fmt || ((v) => D.num(v, 0));
    let mx = 0;
    cfg.rows.forEach((r) => cfg.cols.forEach((c) => { const x = cfg.cell(r, c); if (x && ok(x.v)) mx = Math.max(mx, Math.abs(x.v)); }));
    const hr = el('tr'); hr.appendChild(el('th', 'r', cfg.corner || ''));
    cfg.cols.forEach((c) => hr.appendChild(el('th', null, c.label)));
    if (cfg.rowTotal) hr.appendChild(el('th', null, cfg.rowTotalLabel || '합계'));
    t.appendChild(hr);
    cfg.rows.forEach((r) => {
      const tr = el('tr'); tr.appendChild(el('th', 'r', r.label));
      cfg.cols.forEach((c) => {
        const x = cfg.cell(r, c) || {};
        const td = el('td', null, ok(x.v) ? fmt(x.v) : '');
        const bg = !ok(x.v) ? '#FAFAFA' : cfg.color === 'div' ? D.divColor(x.c !== undefined ? x.c : x.v, cfg.clamp) : D.seqColor(Math.sqrt(Math.abs(x.v) / (mx || 1)) * 0.92);
        td.style.background = bg; td.style.color = D.onColor(bg);
        if (x.tip) D.hover(td, () => [r.label + ' × ' + c.label, x.tip]);
        tr.appendChild(td);
      });
      if (cfg.rowTotal) { const v = cfg.rowTotal(r); tr.appendChild(el('td', 't', ok(v) ? fmt(v) : '')); }
      t.appendChild(tr);
    });
    if (cfg.colTotal) {
      const tr = el('tr'); tr.appendChild(el('th', 'r', cfg.colTotalLabel || '전체'));
      cfg.cols.forEach((c) => { const v = cfg.colTotal(c); tr.appendChild(el('td', 't', ok(v) ? fmt(v) : '')); });
      if (cfg.rowTotal) tr.appendChild(el('td', 't', ''));
      t.appendChild(tr);
    }
    return t;
  };

  /* ---------- 숫자 타일 ---------- */
  D.kpis = (parent, list) => {
    const g = el('div', 'td-kpis');
    list.forEach((k) => {
      const c = el('div', 'td-kpi');
      const lb = el('div', 'l', k.label); lb.title = k.label; c.appendChild(lb);
      const v = el('div', 'v', k.value);
      if (k.unit) v.appendChild(el('small', null, k.unit));
      c.appendChild(v);
      const d = el('div', 'd');
      (k.deltas || []).forEach((x) => { const s = el('span'); s.appendChild(el('span', 't', x.label + ' ')); s.appendChild(el('span', D.cls(x.v), x.text || D.pct(x.v, x.d === undefined ? 1 : x.d))); d.appendChild(s); });
      if (k.note) d.appendChild(el('span', 't', k.note));
      c.appendChild(d);
      if (k.spark) D.spark(c, k.spark, { w: 120, h: 20, sign: k.sparkSign !== false });
      if (k.tip) c.title = k.tip;
      g.appendChild(c);
    });
    parent.appendChild(g);
    return g;
  };

  /* ---------- 0~100 계기 ---------- */
  D.meter = (parent, v, labels, bounds) => {
    const b = bounds || [0, 25, 45, 55, 75, 100];
    const m = el('div', 'td-meter');
    const trk = el('div', 'trk');
    for (let i = 0; i < b.length - 1; i++) { const s = el('i'); s.style.flex = String(b[i + 1] - b[i]); if (ok(v) && v >= b[i] && (v < b[i + 1] || (i === b.length - 2 && v <= b[i + 1]))) s.className = 'on'; trk.appendChild(s); }
    m.appendChild(trk);
    if (ok(v)) { const mk = el('div', 'mk'); mk.style.left = Math.max(0, Math.min(100, v)) + '%'; m.appendChild(mk); }
    parent.appendChild(m);
    const l = el('div', 'td-meter-l');
    (labels || ['극단적 공포', '공포', '중립', '탐욕', '극단적 탐욕']).forEach((x, i) => { const sp = el('span', null, x); sp.style.flex = String(b[i + 1] - b[i]); l.appendChild(sp); });
    parent.appendChild(l);
    return m;
  };

  /* 일정·사건 줄 */
  D.events = (parent, list) => {
    const ul = el('ul', 'td-ev');
    list.forEach((e) => {
      const li = el('li');
      li.appendChild(el('span', 'dt', e.date || ''));
      const tx = el('span', 'tx');
      if (e.who) { tx.appendChild(el('b', null, e.who)); tx.appendChild(document.createTextNode(' ')); }
      tx.appendChild(document.createTextNode(e.text || ''));
      if (e.url && /^https?:\/\//.test(e.url)) { tx.appendChild(document.createTextNode(' ')); const a = el('a', 'who', e.src || '원문'); a.href = e.url; a.target = '_blank'; a.rel = 'noopener'; tx.appendChild(a); }
      else if (e.src) tx.appendChild(el('span', 'who', ' · ' + e.src));
      li.appendChild(tx);
      ul.appendChild(li);
    });
    parent.appendChild(ul);
    return ul;
  };
  /* ---------- 시계열 도우미 ---------- */
  D.pts = (s) => (s && s.x ? s.x.map((x, i) => ({ x: String(x), y: s.y[i] })).filter((p) => ok(p.y)) : []);
  D.last = (s) => { const p = D.pts(s); return p.length ? p[p.length - 1] : null; };
  D.chgN = (s, n) => { const p = D.pts(s); if (p.length <= n) return null; const a = p[p.length - 1].y, b = p[p.length - 1 - n].y; return b ? (a / b - 1) * 100 : null; };
  /* 전년 같은 기간 대비(%). 월·분기·연 글자는 같은 이름표를 찾고, 일별은 250거래일 전. */
  D.yoy = (s) => {
    const p = D.pts(s); if (!p.length) return null;
    const e = p[p.length - 1]; let m, key = null;
    if ((m = /^(\d{4})(-\d{2}|Q[1-4])?$/.exec(e.x))) key = (+m[1] - 1) + (m[2] || '');
    if (key === null) return D.chgN(s, 250);
    const b = p.find((q) => q.x === key);
    return b && b.y ? (e.y / b.y - 1) * 100 : null;
  };
  D.tail = (s, n) => (s ? Object.assign({}, s, { x: s.x.slice(-n), y: s.y.slice(-n) }) : s);
  /* 여러 시계열을 공통 첫 날짜 = 100 으로 맞춘다 */
  D.rebase = (list) => {
    const starts = list.map((s) => { const p = D.pts(s); return p.length ? p[0].x : null; }).filter(Boolean);
    if (!starts.length) return [];
    const st = starts.sort()[starts.length - 1];
    return list.map((s) => { const p = D.pts(s).filter((q) => q.x >= st); const b = p.length ? p[0].y : null; return Object.assign({}, s, { x: p.map((q) => q.x), y: p.map((q) => (b ? (q.y / b) * 100 : null)) }); });
  };

  /* 작은 그래프 묶음: 칸마다 이름 + 값. 칸 노드 배열을 돌려준다. */
  D.mini = (parent, list, min) => {
    const g = el('div', 'td-mini');
    if (min) g.style.gridTemplateColumns = 'repeat(auto-fit, minmax(' + min + 'px, 1fr))';
    parent.appendChild(g);
    return list.map((it) => {
      const m = el('div', 'm');
      const h = el('h4', null, it.name);
      if (it.value !== undefined && it.value !== null) h.appendChild(el('span', it.cls || null, it.value));
      m.appendChild(h);
      g.appendChild(m);
      return m;
    });
  };

  /* 시세 표의 기본 열 */
  D.qcols = (o) => {
    o = o || {};
    const c = [
      { k: 'name', label: o.nameLabel || '종목', t: 'name' },
      { k: 'close', label: '종가', t: 'num', fmt: (v) => D.auto(v), sort: false },
      { k: 'd1', label: '1일', t: 'bar' },
      { k: 'w1', label: '1주', t: 'pct' },
      { k: 'm1', label: '1달', t: 'bar' },
      { k: 'm3', label: '3달', t: 'pct' },
      { k: 'ytd', label: '연초 이후', t: 'bar' },
      { k: 'rsi', label: 'RSI', t: 'num', d: 0 },
      { k: 'volx', label: '거래량 배율', t: 'num', fmt: (v) => (ok(v) ? D.num(v, 1) + '배' : '–') },
      { k: 'pos52', label: '52주 위치', t: 'pos' },
      { k: 'spark', label: '60일', t: 'spark', sort: false },
    ];
    const out = o.drop ? c.filter((x) => !o.drop.includes(x.k)) : c;
    return (o.before || []).concat(out.slice(0, 1), o.after || [], out.slice(1));
  };
  /* 원문 링크 */
  D.srcNode = (r) => {
    if (r.url && /^https?:\/\//.test(r.url)) { const a = el('a', null, r.src || '원문'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; if (r.pub) a.title = '발행 ' + r.pub; return a; }
    return r.src ? el('span', 'dim', r.src) : null;
  };
  D.srcCol = { k: 'src', label: '출처', t: 'node', align: 'l', node: (r) => D.srcNode(r) };
  D.uniq = (a) => Array.from(new Set(a.filter(Boolean)));
  D.avg = (rows, k) => { const v = rows.map((r) => r[k]).filter(ok); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  D.capKr = (v) => (!ok(v) ? '–' : v >= 10000 ? D.num(v / 10000, 1) + '조' : D.num(v, 0) + '억');

  /* ---------- 가로 타임라인 ----------
     cfg: { cols:[{label, top}], now(열 좌표), rows:[{label, sub, subTip, bars:[{r0,r1,title,text,tag,tone:'hot|plan',href,tip,span}], note} | {_grp}], labelW, colMin, minSpan, corner }
     r0·r1 = 열 좌표(0 = 첫 열의 왼쪽 끝). 한 시점이면 r1 생략. 설명 글자는 막대 안에 넣는다. */
  D.gantt = (parent, cfg) => {
    const N = cfg.cols.length, lw = cfg.labelW === undefined ? 132 : cfg.labelW, minSpan = cfg.minSpan || 2;
    const wrap = el('div', 'td-gw'), g = el('div', 'td-gantt');
    wrap.appendChild(g); parent.appendChild(wrap);
    /* 화면이 최소 폭보다 10% 이내로 좁으면 옆으로 밀지 않고 폭에 맞춘다 */
    const minW = lw + N * (cfg.colMin || 84);
    g.style.minWidth = 'min(' + minW + 'px, max(100%, ' + Math.round(minW * 0.9) + 'px))';
    g.style.setProperty('--glw', lw + 'px');
    const tpl = 'repeat(' + N + ', minmax(0, 1fr))';
    const line = (cls, lbNode) => {
      const r = el('div', cls);
      if (lw) r.appendChild(lbNode || el('div', 'lb'));
      const inner = el('div', 'in'); inner.style.gridTemplateColumns = tpl;
      r.appendChild(inner); g.appendChild(r);
      return inner;
    };
    const nowOn = (i) => ok(cfg.now) && cfg.now >= i && cfg.now < i + 1;
    const bg = line('bg');
    cfg.cols.forEach((c, i) => {
      const s = el('span', 'c' + (c.top ? ' yr' : ''));
      if (nowOn(i)) { const n = el('i', 'now'); n.style.left = (cfg.now - i) * 100 + '%'; s.appendChild(n); }
      bg.appendChild(s);
    });
    const hd = line('hd', el('div', 'lb', cfg.corner || ''));
    cfg.cols.forEach((c, i) => {
      const s = el('span', 'c');
      s.appendChild(el('b', null, c.top || '\u00a0'));
      s.appendChild(document.createTextNode(c.label));
      if (nowOn(i)) { const n = el('em', 'nowl', cfg.nowLabel || '오늘'); n.style.left = (cfg.now - i) * 100 + '%'; s.appendChild(n); }
      hd.appendChild(s);
    });
    cfg.rows.forEach((r) => {
      if (r._grp) { g.appendChild(el('div', 'gp', r._grp)); return; }
      const lb = el('div', 'lb');
      if (r.onClick) { const bt = el('button', 'lk', r.label); bt.type = 'button'; bt.addEventListener('click', r.onClick); lb.appendChild(bt); } else lb.appendChild(el('b', null, r.label));
      if (r.sub) { const s = el('span', null, r.sub); if (r.subTip) s.title = r.subTip; lb.appendChild(s); }
      const inner = line('rw', lb);
      (r.bars || []).slice().sort((a, b) => a.r0 - b.r0).forEach((b) => {
        const r0 = Math.max(0, Math.min(N, b.r0)), r1 = Math.max(r0, Math.min(N, b.r1 === undefined ? b.r0 : b.r1));
        let d0 = Math.min(N - 1, Math.floor(r0)), d1 = Math.max(d0 + 1, Math.ceil(r1));
        const need = Math.min(N, b.span || minSpan);
        if (d1 - d0 < need) d1 = d0 + need;
        if (d1 > N) { d0 = Math.max(0, d0 - (d1 - N)); d1 = N; }
        const link = b.href && /^https?:\/\//.test(b.href);
        const card = el(link ? 'a' : 'div', 'br' + (b.tone ? ' ' + b.tone : ''));
        if (link) { card.href = b.href; card.target = '_blank'; card.rel = 'noopener'; }
        card.style.gridColumn = d0 + 1 + ' / ' + (d1 + 1);
        const per = el('i', r1 > r0 ? 'per' : 'pt');
        per.style.left = ((r0 - d0) / (d1 - d0)) * 100 + '%';
        if (r1 > r0) per.style.width = ((r1 - r0) / (d1 - d0)) * 100 + '%';
        card.appendChild(per);
        if (b.tag) card.appendChild(el('span', 'tg', b.tag));
        if (b.title) card.appendChild(el('b', null, b.title));
        if (b.text) card.appendChild(el('span', 'tx', b.text));
        if (b.tip) D.hover(card, () => b.tip);
        inner.appendChild(card);
      });
      if (r.note) { const n = el('div', 'nt', r.note); n.style.gridColumn = '1 / -1'; inner.appendChild(n); }
    });
    return g;
  };
  /* 분기 열: 'YYYYQn' ~ 'YYYYQn'. 반환 { cols, pos(글자) → 열 좌표 } */
  D.qAxis = (from, to, today) => {
    const idx = (s) => { const m = /^(\d{4})Q([1-4])$/.exec(String(s)); return m ? +m[1] * 4 + (+m[2] - 1) : null; };
    const a = idx(from), b = idx(to), cols = [];
    for (let i = a; i <= b; i++) { const y = Math.floor(i / 4), q = (i % 4) + 1; cols.push({ label: q + '분기', top: q === 1 || i === a ? String(y) : '' }); }
    let now = null;
    if (today) { const t = D.pd(today); const qi = t.getFullYear() * 4 + Math.floor(t.getMonth() / 3); const qs = new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3, 1), qe = new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3 + 3, 1); now = qi - a + (t - qs) / (qe - qs); }
    return { cols, now, pos: (s) => { const i = idx(s); return i === null ? null : i - a; }, n: b - a + 1 };
  };
  /* 월 열: 'YYYY-MM' ~ 'YYYY-MM'. pos('YYYY-MM-DD') = 열 좌표(날짜까지 반영) */
  D.mAxis = (from, to, today) => {
    const idx = (s) => { const m = /^(\d{4})-(\d{2})/.exec(String(s)); return m ? +m[1] * 12 + (+m[2] - 1) : null; };
    const a = idx(from), b = idx(to), cols = [];
    for (let i = a; i <= b; i++) { const y = Math.floor(i / 12), mo = (i % 12) + 1; cols.push({ label: mo + '월', top: mo === 1 || i === a ? String(y) : '' }); }
    const pos = (s) => { const i = idx(s); if (i === null) return null; const m = /^\d{4}-\d{2}-(\d{2})/.exec(String(s)); const dim = new Date(Math.floor(i / 12), (i % 12) + 1, 0).getDate(); return i - a + (m ? (+m[1] - 0.5) / dim : 0.5); };
    return { cols, now: today ? pos(today) : null, pos, n: b - a + 1 };
  };

  /* ---------- 기술 그림(전 → 후) ---------- */
  D.figs = {};
  const SVG_OK = new Set(['svg', 'g', 'rect', 'circle', 'ellipse', 'line', 'path', 'polygon', 'polyline', 'text', 'tspan', 'title']);
  D.svgNode = (str) => {
    if (!str) return null;
    const doc = new DOMParser().parseFromString(str, 'image/svg+xml');
    const rootEl = doc.documentElement;
    if (!rootEl || rootEl.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) return null;
    const walk = (n) => {
      Array.from(n.children).forEach((c) => { if (!SVG_OK.has(c.nodeName.toLowerCase())) c.remove(); else walk(c); });
      Array.from(n.attributes).forEach((a) => { if (/^on/i.test(a.name) || /href/i.test(a.name) || a.name === 'style' || /url\(|javascript:/i.test(a.value)) n.removeAttribute(a.name); });
    };
    walk(rootEl);
    rootEl.removeAttribute('width'); rootEl.removeAttribute('height');
    return document.importNode(rootEl, true);
  };
  /* o: { id, title, tag, when, what, why, chips:[{label,hot}], chipLabel, cos:[..], cosLabel, src(행), extra:[{k,v}] } */
  D.figcard = (parent, o) => {
    const f = D.figs[o.id] || {};
    const a = el('article', 'td-fig');
    if (o.id) a.id = 'fig-' + o.id;
    const h = el('header');
    if (o.tag) h.appendChild(el('span', 'chip ink', o.tag));
    h.appendChild(el('h4', null, o.title));
    if (o.when) h.appendChild(el('span', 'wh', o.when));
    a.appendChild(h);
    if (o.what) a.appendChild(el('p', 'wt', o.what));
    const node = D.svgNode(f.svg);
    if (node) { const sv = el('div', 'sv'); sv.appendChild(node); a.appendChild(sv); }
    const dl = el('dl');
    [['전', f.before], ['후', f.after], ['핵심 원리', f.principle], ['과제', f.watch], [o.whyLabel || '최근 계기', o.why]].forEach(([k, v]) => {
      if (!v) return;
      dl.appendChild(el('dt', k === '후' || k === '핵심 원리' ? 'hot' : null, k));
      dl.appendChild(el('dd', null, v));
    });
    (o.extra || []).forEach((e) => { if (e.v) { dl.appendChild(el('dt', null, e.k)); dl.appendChild(el('dd', null, e.v)); } });
    if (dl.children.length) a.appendChild(dl);
    const ft = el('footer');
    const chipRow = (label, list) => {
      if (!list || !list.length) return;
      const r = el('div', 'cr');
      r.appendChild(el('span', 'k', label));
      list.forEach((c) => r.appendChild(el('span', 'chip' + (c.hot ? ' hot' : ''), c.label || c)));
      ft.appendChild(r);
    };
    chipRow(o.chipLabel || '관련 공정', o.chips);
    chipRow(o.cosLabel || '관련 기업', o.cos);
    const sr = el('div', 'sr');
    sr.appendChild(document.createTextNode('자료: '));
    const links = [];
    if (o.src) { const n = D.srcNode(o.src); if (n) links.push(n); }
    (f.refs || []).slice(0, 2).forEach((r) => { if (r.url && /^https?:\/\//.test(r.url)) { const x = el('a', null, r.title || '원문'); x.href = r.url; x.target = '_blank'; x.rel = 'noopener'; links.push(x); } });
    links.forEach((n, i) => { if (i) sr.appendChild(document.createTextNode(' · ')); sr.appendChild(n); });
    if (links.length) ft.appendChild(sr);
    if (ft.children.length) a.appendChild(ft);
    parent.appendChild(a);
    return a;
  };

  /* ---------- 멀티플·예상이익(valuation.json) ---------- */
  let VAL = { rows: {} };
  D.setVal = (v) => { VAL = v && v.rows ? v : { rows: {} }; };
  D.valInfo = () => VAL;
  D.hasVal = () => Object.keys(VAL.rows).length > 0;
  D.val = (r) => (r && (VAL.rows[r.sym] || (r.code && (VAL.rows[r.code + '.KS'] || VAL.rows[r.code + '.KQ'])) || VAL.rows[r.tk])) || null;
  const NM = 200; /* PER 200배 이상(이익이 0에 가까움)은 N/M 표기, 정렬·중앙값에서 제외 */
  const vg = (k) => (r) => { const v = D.val(r); if (!v || !ok(v[k])) return null; return /^per/.test(k) && +v[k] >= NM ? null : +v[k]; };
  const xper = (k) => (x, r) => { if (ok(x)) return D.num(x, 1) + '배'; const v = D.val(r); return v && ok(v[k]) && +v[k] >= NM ? 'N/M' : '–'; };
  const gfmt = (x) => (!ok(x) ? '–' : x > 999 ? '+999%↑' : D.pct(x, 0));
  const CUR = { USD: '$', EUR: '€', JPY: '¥', TWD: 'NT$', HKD: 'HK$', CHF: 'CHF ', GBP: '£', CNY: '¥' };
  /* 이익 금액: 원화는 억원 단위, 그 밖은 백만 단위 */
  D.money = (v, cur) => {
    if (!ok(v)) return '–';
    if (!cur || cur === 'KRW') return (v < 0 ? '-' : '') + D.capKr(Math.abs(v));
    const a = Math.abs(v), sg = v < 0 ? '-' : '', c = CUR[cur] || cur + ' ';
    return sg + c + (a >= 1e6 ? D.num(a / 1e6, 2) + 'T' : a >= 1000 ? D.num(a / 1000, 1) + 'B' : D.num(a, 0) + 'M');
  };
  const xb = (v) => (ok(v) ? D.num(v, 1) + '배' : '–');
  /* 예상이익: 영업이익 → 순이익 → 주당순이익(EPS) 순으로 있는 값 */
  const profit = (k) => (r) => { const v = D.val(r); if (!v) return null; return ok(v['op' + k]) ? +v['op' + k] : ok(v['ni' + k]) ? +v['ni' + k] : ok(v['eps' + k]) ? +v['eps' + k] : null; };
  const perShare = (x, cur) => (!ok(x) ? '–' : !cur || cur === 'KRW' ? D.num(x, 0) + '원' : (CUR[cur] || cur + ' ') + D.num(x, Math.abs(x) >= 100 ? 0 : 2));
  const profitFmt = (k) => (x, r) => {
    const v = D.val(r); if (!v || !ok(x)) return '–';
    if (ok(v['op' + k])) return D.money(x, v.fin_cur || v.cur);
    if (ok(v['ni' + k])) return '순 ' + D.money(x, v.fin_cur || v.cur);
    return 'EPS ' + perShare(x, v.cur);
  };
  /* 표 줄 위에 올렸을 때: 회계연도 표기와 EPS·매출 컨센서스 */
  D.valTip = (r) => {
    const v = D.val(r); if (!v) return null;
    const f1 = v.fy1 ? v.fy1 + 'E' : '올해E', f2 = v.fy2 ? v.fy2 + 'E' : '내년E';
    const rows = [];
    if (ok(v.eps1) || ok(v.eps2)) rows.push({ label: 'EPS ' + f1 + ' → ' + f2, value: perShare(v.eps1, v.cur) + ' → ' + perShare(v.eps2, v.cur) });
    if (ok(v.sales1) || ok(v.sales2)) rows.push({ label: '매출 ' + f1 + ' → ' + f2, value: D.money(v.sales1, v.fin_cur || v.cur) + ' → ' + D.money(v.sales2, v.fin_cur || v.cur) });
    rows.push({ label: 'PER 최근 4개 분기', value: xb(v.per_ttm) });
    if (ok(v.roe1)) rows.push({ label: 'ROE ' + f1, value: D.num(v.roe1, 1) + '%' });
    if (ok(v.tp)) rows.push({ label: '목표주가 평균', value: perShare(v.tp, v.cur) });
    if (ok(v.n_est)) rows.push({ label: '추정 기관 수', value: D.num(v.n_est, 0) });
    if (v.note) rows.push({ label: v.note, value: '' });
    return [(r.name || '') + (v.fy1_end ? ' · 결산 ' + v.fy1_end : ''), rows];
  };
  D.growth = (r) => { const v = D.val(r); if (!v) return null; return ok(v.g_op) ? +v.g_op : ok(v.g_eps) ? +v.g_eps : null; };
  /* 종목 표의 기본 열: 수익률 대신 멀티플과 예상이익. o: { nameLabel, after:[], drop:[], vol } */
  D.scols = (o) => {
    o = o || {};
    if (!D.hasVal()) return D.qcols(o);
    const c = [
      { k: 'name', label: o.nameLabel || '종목', t: 'name' },
      { k: 'close', label: '종가', t: 'num', fmt: (v) => D.auto(v), sort: false },
      { k: 'd1', label: '1일', t: 'bar' },
      { k: 'per1', label: 'PER 올해E', t: 'num', get: vg('per_fwd'), fmt: xper('per_fwd') },
      { k: 'per2', label: 'PER 내년E', t: 'num', get: vg('per_fy2'), fmt: xper('per_fy2') },
      { k: 'pbr', label: 'PBR', t: 'num', get: vg('pbr'), fmt: xb },
      { k: 'op1', label: '예상이익 올해E', t: 'num', get: profit(1), fmt: profitFmt(1), sort: false },
      { k: 'op2', label: '예상이익 내년E', t: 'num', get: profit(2), fmt: profitFmt(2), sort: false },
      { k: 'g', label: '이익 증가율', t: 'bar', get: D.growth, max: 100, fmt: gfmt },
      { k: 'pos52', label: '52주 위치', t: 'pos' },
      { k: 'spark', label: '60일', t: 'spark', sort: false },
    ];
    const out = o.drop ? c.filter((x) => !o.drop.includes(x.k)) : c;
    return (o.before || []).concat(out.slice(0, 1), o.after || [], out.slice(1));
  };
  D.median = (a) => { const v = a.filter(ok).map(Number).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  /* 묶음 한 줄: 중앙값 멀티플·이익 증가율 */
  D.vagg = (rows) => {
    rows = rows || [];
    const vs = rows.map(D.val).filter(Boolean);
    /* 값이 있는 종목이 2개 미만이거나 묶음의 3분의 1에 못 미치면 중앙값을 비운다 */
    const need = Math.max(2, Math.ceil(rows.length / 3));
    const med = (a) => (a.filter(ok).length >= Math.min(need, rows.length) ? D.median(a) : null);
    const per = (k) => vs.map((v) => (ok(v[k]) && +v[k] < NM ? v[k] : null));
    return {
      nv: vs.filter((v) => ok(v.per_fwd) || ok(v.per_fy2) || ok(v.pbr)).length,
      per1: med(per('per_fwd')), per2: med(per('per_fy2')), pbr: med(vs.map((v) => v.pbr)),
      g: med(rows.map(D.growth)),
    };
  };
  D.vaggCols = () => [
    { k: 'per1', label: 'PER 올해E', t: 'num', fmt: xb },
    { k: 'per2', label: 'PER 내년E', t: 'num', fmt: xb },
    { k: 'pbr', label: 'PBR', t: 'num', fmt: xb },
    { k: 'g', label: '이익 증가율', t: 'bar', max: 100, fmt: gfmt },
  ];
  /* 지표 정의에 넣는 [용어, 정의] 묶음. 멀티플 자료가 없으면 빈 배열 */
  D.valNote = () => {
    if (!D.hasVal()) return [];
    const out = [
      ['멀티플·예상이익', '컨센서스' + (VAL.asof ? '(' + VAL.asof + ' 종가)' : '')],
      ['올해E', '발표 전 회계연도'],
      ['내년E', '그다음 회계연도'],
      ['예상이익', '국내 영업이익(없으면 순이익 = 순), 해외 주당순이익(EPS)'],
      ['이익 증가율', '내년E ÷ 올해E'],
      ['묶음 값', '구성 종목 중앙값'],
    ];
    if (VAL.src) out.push(['자료', [].concat(VAL.src).join('·')]);
    return out;
  };

  /* 쪽 맨 아래 '지표 정의' 접힘. pairs: [[용어, 정의], …] */
  D.defs = (parent, pairs) => {
    if (!pairs || !pairs.length) return null;
    const box = el('details', 'td-defs');
    box.appendChild(el('summary', null, '지표 정의'));
    const dl = el('dl');
    pairs.forEach(([k, v]) => { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v)); });
    box.appendChild(dl);
    parent.appendChild(box);
    return box;
  };
})();
