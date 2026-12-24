/* 바이오 화면: 모달리티 × 질환(행렬·증감·연도 추이) → 허가(심사 일정 → 승인) → 생산시설 → 연구 → 주가 → 주목 기술·균주(그림) */
(function () {
  'use strict';
  const el = D.el, C = D.C;
  window.TD = window.TD || {};
  const NO = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
  const gro = (n, p) => (D.ok(n) && D.ok(p) && p > 0 ? (n / p - 1) * 100 : null);

  TD.bio = function (root, d) {
    const S = d.series || {};
    const has = (k) => !!(S[k] && S[k].x && D.pts(S[k]).length > 1);
    const mx = d.matrix, ap = d.approvals, fac = d.facilities, rs = d.research;

    /* 탭 기준일과 다른 날짜만 단위·이름 옆에 짧게 적는다 */
    const sd = (s) => (String(s).slice(0, 4) === String(d.asof).slice(0, 4) ? String(s).slice(5, 10).replace('-', '.') : D.xl(s));
    const dated = (s) => (s && s !== d.asof ? ' (' + D.xl(s) + ')' : '');

    /* 맨 위 숫자 */
    const tiles = [];
    if (has('xbi')) {
      const s = S.xbi, l = D.last(s);
      const pts0 = D.pts(s), yr = l.x.slice(0, 4);
      const y0 = pts0.filter((p) => p.x.slice(0, 4) < yr).pop() || pts0[0];
      tiles.push({ label: 'XBI' + dated(l.x), value: D.num(l.y, 2), deltas: [{ label: '1달', v: D.chgN(s, 21) }, { label: '연초 이후', v: y0 ? (l.y / y0.y - 1) * 100 : null }], spark: D.pts(s).slice(-60).map((p) => p.y) });
    }
    if (mx && (mx.rows || []).length) {
      const top = mx.rows.slice().filter((r) => r.n + r.prev >= 20).sort((a, b) => (gro(b.n, b.prev) || -999) - (gro(a.n, a.prev) || -999))[0];
      const mostN = mx.rows.slice().sort((a, b) => b.n - a.n)[0];
      if (mostN) tiles.push({ label: '임상 개시 최다', value: D.num(mostN.n), unit: '건', deltas: [], note: mostN.label });
      if (top) tiles.push({ label: '임상 개시 증가 1위', value: D.pct(gro(top.n, top.prev), 0), deltas: [], note: top.label });
    }
    if (ap && ap.by_year && (ap.by_year.x || []).length > 1) {
      const b = ap.by_year, i = b.x.length - 1;
      tiles.push({ label: b.x[i] + '년 FDA 신약 누계', value: D.num(b.novel[i]), unit: '건', deltas: [], note: b.x[i - 1] + '년 ' + D.num(b.novel[i - 1]) + '건' });
      tiles.push({ label: b.x[i] + '년 FDA BLA 누계', value: D.num(b.bla[i]), unit: '건', deltas: [], note: b.x[i - 1] + '년 ' + D.num(b.bla[i - 1]) + '건' });
    }
    if (fac && fac.decrs && D.ok(fac.decrs.total)) {
      const kr = (fac.decrs.by_country || []).find((r) => r.c === '한국');
      tiles.push({ label: 'FDA 등록 제조시설', value: D.num(fac.decrs.total), unit: '곳', deltas: [], note: kr ? '한국 ' + D.num(kr.n) + '곳' : '' });
    }
    if (has('chem_construction')) {
      const s = S.chem_construction, l = D.last(s);
      tiles.push({ label: '미국 제약 공장 건설', value: D.num(l.y, 1), unit: s.unit, deltas: [{ label: (l.x !== d.asof ? D.xl(l.x) + ' ' : '') + '전년 대비', v: D.yoy(s) }], spark: D.pts(s).slice(-36).map((p) => p.y), sparkSign: false });
    }
    if (tiles.length) D.kpis(root, tiles);

    const g = el('div', 'td-grid');
    root.appendChild(g);
    /* 구획 번호는 놓인 순서대로 */
    let stepN = 0;
    const step = (title) => D.step(g, NO[stepN++], title);

    /* ---------- 모달리티 × 질환 ---------- */
    step('모달리티 × 질환');
    const pM = D.panel(g, { span: 'c8', title: '모달리티별·질환별 임상 개시', src: mx ? mx.src : '' });
    const mbody = el('div');
    pM.appendChild(mbody);
    let mode = 'n';
    const drawMx = () => {
      D.clear(mbody);
      const isG = mode === 'g';
      D.matrix(mbody, {
        corner: '모달리티 \\ 질환', rows: mx.rows, cols: mx.cols,
        cell: (r, c) => {
          const x = mx.cells[r.key + '|' + c.key];
          if (!x) return null;
          const gr = gro(x.n, x.prev);
          const tip = [
            { label: '최근 12개월', value: D.num(x.n) + '건' },
            { label: '그 전 12개월', value: D.num(x.prev) + '건' },
            { label: '증감', value: D.pct(gr, 0), cls: D.cls(gr) },
            { label: '3상', value: D.num(x.p3) + '건' },
          ];
          if (mode === 'n') return { v: x.n, tip };
          if (mode === 'p3') return { v: x.p3, tip };
          return { v: x.n + x.prev >= 10 ? gr : null, tip };
        },
        color: isG ? 'div' : 'seq', clamp: 60,
        fmt: isG ? (v) => D.pct(v, 0) : (v) => D.num(v, 0),
        rowTotal: (r) => (isG ? gro(r.n, r.prev) : mode === 'n' ? r.n : null), rowTotalLabel: '질환 무관', colTotalLabel: '모달리티 무관',
        colTotal: (c) => (isG ? gro(c.n, c.prev) : mode === 'n' ? c.n : null),
      });
      if (isG) D.divScale(mbody, 60);
    };
    if (mx && (mx.rows || []).length && (mx.cols || []).length) {
      D.seg(pM._ctl, [{ key: 'n', label: '최근 12개월' }, { key: 'g', label: '전년 대비' }, { key: 'p3', label: '3상' }], mode, (k) => { mode = k; drawMx(); });
      drawMx();
    } else D.empty(mbody);

    const pG = D.panel(g, { span: 'c4', title: '모달리티별 임상 개시 증감', src: mx ? mx.src : '' });
    if (mx && (mx.rows || []).length) {
      D.table(pG, [
        { k: 'label', label: '모달리티', t: 'text' },
        { k: 'n', label: '최근 12개월', t: 'mbar' },
        { k: 'g', label: '전년 대비', t: 'bar', d: 0 },
      ], mx.rows.map((r) => ({ label: r.label, n: r.n, g: gro(r.n, r.prev) })), { sortK: 'n' });
    } else D.empty(pG);

    const tr = d.trend;
    if (tr && tr.years && tr.series && mx) {
      const pT = D.panel(g, { span: 'c12', title: '모달리티별 임상 개시 연도 추이', src: tr.src || mx.src });
      const rows = mx.rows.filter((r) => tr.series[r.key]);
      const ms = D.mini(pT, rows.map((r) => { const gr = gro(r.n, r.prev); return { name: r.label, value: D.pct(gr, 0), cls: D.cls(gr) }; }), 210);
      const est = tr.years.map((_, i) => !!tr.partial_last && i === tr.years.length - 1);
      rows.forEach((r, i) => D.cols(ms[i], { x: tr.years.map(String), y: tr.series[r.key], h: 112, name: r.label, unit: '건', est, estLabel: '연중 집계', hiLast: false, color: C.bar, labelLast: true, yFmt: (v) => D.num(v, 0), ml: 34 }));
    }

    /* ---------- 허가: 다가오는 심사 일정 먼저, 그다음 승인 실적 ---------- */
    step('허가');
    const ev = (d.events || []).slice().sort((x, y) => (x.date < y.date ? -1 : 1));
    if (ev.length) {
      const today = (d.generated || d.asof || '').slice(0, 10);
      const laneOf = (e) => (/PDUFA|심사 기한/.test(e.type) ? '심사 기한(PDUFA)' : /보완|CRL/.test(e.type) ? '보완요구(CRL)' : /임상/.test(e.type) ? '임상 결과' : '승인');
      const ax = D.mAxis(ev[0].date.slice(0, 7), ev[ev.length - 1].date.slice(0, 7), today);
      const pE = D.panel(g, { span: 'c12', title: '심사 일정과 최근 결정', src: D.uniq(ev.map((e) => e.src)).slice(0, 6).join('·') });
      D.gantt(pE, {
        cols: ax.cols, now: ax.now, minSpan: ax.n <= 8 ? 1 : 2, colMin: ax.n <= 8 ? 150 : 104, labelW: 118, corner: '구분',
        rows: ['승인', '보완요구(CRL)', '임상 결과', '심사 기한(PDUFA)'].map((ln) => ({
          label: ln,
          bars: ev.filter((e) => laneOf(e) === ln).map((e) => ({
            r0: ax.pos(e.date), title: [e.who, e.drug].filter(Boolean).join(' · '), tag: D.xl(e.date).slice(3), href: e.url,
            text: e.tl || [[e.modality, e.indication].filter(Boolean).join(', '), e.text].filter(Boolean).join(' / '),
            tone: ln === '보완요구(CRL)' ? 'hot' : e.date > today ? 'plan' : '',
            tip: [e.who + ' · ' + e.date, [{ label: '약물', value: e.drug || '' }, { label: '모달리티', value: e.modality || '' }, { label: '적응증', value: e.indication || '' }, { label: e.text || '', value: '' }]],
          })),
        })).filter((r) => r.bars.length),
      });
      const lg = el('div', 'td-gl');
      [['', '결정·결과'], ['hot', '보완요구'], ['plan', '예정']].forEach(([c, t]) => { const x = el('span', null); x.appendChild(el('i', c || null)); x.appendChild(document.createTextNode(t)); lg.appendChild(x); });
      pE.appendChild(lg);
    }
    const unc = ap && ap.by_year && ap.by_year.unclassified ? ap.by_year.unclassified[ap.by_year.unclassified.length - 1] : null;
    const pY = D.panel(g, { span: 'c5', title: 'FDA 연도별 승인 건수', asof: ap && ap.asof && ap.asof !== d.asof ? sd(ap.asof) + ' 기준' : '', src: ap ? ap.src : '' });
    if (ap && ap.by_year && (ap.by_year.x || []).length) {
      const b = ap.by_year, xs = b.x.map(String);
      const est = xs.map((_, i) => i === xs.length - 1);
      const defs = [['novel', '신약(신물질 + 바이오)'], ['nda', '신약 허가 신청(NDA) 승인'], ['bla', '바이오의약품 허가(BLA)']];
      const ms = D.mini(pY, defs.map(([k, n]) => ({ name: n, value: D.num(b[k][b[k].length - 1]) })), 200);
      defs.forEach(([k, n], i) => D.cols(ms[i], { x: xs, y: b[k], h: 118, name: n, unit: '건', est, estLabel: '연중 누계', hiLast: k === 'novel', yFmt: (v) => D.num(v, 0), ml: 30 }));
      if (ap.biosim && (ap.biosim.x || []).length > 1) {
        const m2 = D.mini(pY, [{ name: '바이오시밀러 승인', value: D.num(ap.biosim.y[ap.biosim.y.length - 1]) }], 200);
        D.cols(m2[0], { x: ap.biosim.x.map(String), y: ap.biosim.y, h: 100, name: '바이오시밀러', unit: '건', hiLast: false, yFmt: (v) => D.num(v, 0), ml: 30 });
      }
    } else D.empty(pY);
    const pN = D.panel(g, { span: 'c7', title: '최근 FDA 승인', src: ap ? ap.src : '' });
    if (ap && (ap.recent || []).length) {
      D.table(pN, [
        { k: 'date', label: '승인일', t: 'text', align: 'l' },
        { k: 'brand', label: '제품', t: 'name' },
        { k: 'generic', label: '성분', t: 'text', wrap: true },
        { k: 'sponsor', label: '회사', t: 'text' },
        { k: 'cls', label: '구분', t: 'chip', hot: (x) => /바이오/.test(x) },
      ], ap.recent.slice(0, 24), { sortable: false, showTk: false, fold: 10 });
    } else D.empty(pN);

    /* ---------- 생산시설 ---------- */
    step('생산시설');
    const facAsof = fac && fac.decrs ? fac.decrs.asof : '';
    const pF = D.panel(g, { span: 'c4', title: 'FDA 등록 의약품 제조시설', asof: facAsof && facAsof !== d.asof ? sd(facAsof) + ' 기준' : '', src: fac ? fac.src : '' });
    if (fac && fac.decrs && (fac.decrs.by_country || []).length) {
      D.table(pF, [
        { k: 'c', label: '국가', t: 'text' },
        { k: 'n', label: '시설 수', t: 'mbar', hi: (r) => r.c === '한국' },
        { k: 'sh', label: '비중', t: 'num', fmt: (v) => D.num(v, 1) + '%' },
      ], fac.decrs.by_country.map((r) => ({ c: r.c, n: r.n, sh: (r.n / fac.decrs.total) * 100 })), { sortable: false });
    } else D.empty(pF);
    if (has('chem_construction')) {
      const s = S.chem_construction;
      const pC = D.panel(g, { span: 'c8', title: '미국 화학·제약 공장 건설지출', unit: String(s.unit || '').replace('(', ', ').replace(')', ''), src: s.src });
      D.line(pC, { series: [{ name: s.name, x: s.x, y: s.y, color: C.accent }], h: 250, unit: s.unit, yFmt: (v) => D.num(v, 1) });
    }
    const pK = D.panel(g, { span: 'c12', title: '바이오의약품 생산설비', src: D.uniq((d.capacity || []).map((r) => r.src)).slice(0, 6).join('·') });
    if ((d.capacity || []).length) {
      D.table(pK, [
        { k: 'co', label: '회사', t: 'name' },
        { k: 'site', label: '공장', t: 'text' },
        { k: 'kl', label: '설비(kL)', t: 'mbar', fmt: (v) => (D.ok(v) ? D.num(v, v % 1 ? 1 : 0) : '–'), hi: (r) => r.status === '가동' || r.status === '준공' },
        { k: 'status', label: '상태', t: 'chip', hot: (x) => x === '건설' },
        { k: 'timing', label: '시기', t: 'text', wrap: true },
        D.srcCol,
      ], d.capacity, { showTk: false });
    } else D.empty(pK);
    if ((d.invest || []).length) {
      const iv = d.invest.slice().sort((x, y) => (x.date < y.date ? -1 : 1));
      const laneOf = (r) => r.lane || (/^연구|연구시설|임상 검체/.test(r.what || '') ? '연구시설' : '생산시설');
      const now = (d.generated || d.asof || '').slice(0, 10);
      const ax = D.mAxis(iv[0].date.slice(0, 7), (now || iv[iv.length - 1].date).slice(0, 7), now);
      const pV = D.panel(g, { span: 'c12', title: '생산·연구시설 투자 발표', src: D.uniq(iv.map((r) => r.src)).slice(0, 6).join('·') });
      D.gantt(pV, {
        cols: ax.cols, now: ax.now, minSpan: 2, colMin: 96, labelW: 118, corner: '구분',
        rows: ['생산시설', '연구시설'].map((ln) => ({
          label: ln,
          bars: iv.filter((r) => laneOf(r) === ln).map((r) => ({
            r0: ax.pos(r.date), title: r.who, tag: D.xl(r.date).slice(3), href: r.url,
            text: r.tl || [r.amount, r.where, r.what].filter(Boolean).join(' / '),
            tone: ln === '연구시설' ? '' : 'hot',
            tip: [r.who + ' · ' + r.date, [{ label: '규모', value: r.amount || '' }, { label: '지역', value: r.where || '' }, { label: r.what || '', value: '' }]],
          })),
        })).filter((r) => r.bars.length),
      });
    }

    /* ---------- 연구 ---------- */
    if (rs && ((rs.sites && rs.sites.years) || (rs.nih && rs.nih.years))) {
      step('연구');
      if (rs.sites && rs.sites.years) {
        const names = Object.keys(rs.sites.series || {});
        const pS = D.panel(g, { span: rs.nih && rs.nih.years ? 'c7' : 'c12', title: '임상 수행 국가별 개시 수', src: rs.src || (mx ? mx.src : '') });
        const yrs = rs.sites.years.map(String);
        const est = yrs.map((_, i) => !!rs.sites.partial_last && i === yrs.length - 1);
        const ms = D.mini(pS, names.map((n) => { const y = rs.sites.series[n]; const a = y[y.length - 2], b = y[y.length - 3]; const gr = gro(a, b); return { name: n, value: yrs[yrs.length - 2] + '년 ' + D.pct(gr, 0), cls: D.cls(gr) }; }), 128);
        names.forEach((n, i) => D.cols(ms[i], { x: yrs, y: rs.sites.series[n], h: 112, name: n, unit: '건', est, estLabel: '연중 집계', hiLast: false, color: n === '한국' ? C.accent : C.bar, labelLast: false, yFmt: (v) => D.num(v, 0), ml: 36 }));
      }
      if (rs.nih && rs.nih.years && mx) {
        const pH = D.panel(g, { span: rs.sites && rs.sites.years ? 'c5' : 'c12', title: 'NIH 과제 수', src: 'NIH RePORTER' });
        const rows = mx.rows.filter((r) => rs.nih.series[r.key]);
        D.matrix(pH, {
          corner: '모달리티 \\ 회계연도', rows, cols: rs.nih.years.map((y) => ({ key: String(y), label: String(y) })),
          cell: (r, c) => { const i = rs.nih.years.map(String).indexOf(c.key); const v = rs.nih.series[r.key][i]; return D.ok(v) ? { v, tip: [{ label: '과제', value: D.num(v) + '건' }] } : null; },
          color: 'seq',
        });
      }
    }

    /* ---------- 주가 ---------- */
    const bk = d.baskets || [];
    step('주가');
    const idxKeys = [['xbi', 'XBI', C.accent, null], ['ibb', 'IBB', C.ink, null], ['kodex_health', 'KODEX 헬스케어', C.ink3, null]].filter((k) => has(k[0]));
    const pI = D.panel(g, { span: 'c5', title: '바이오 지수', unit: '첫 날 = 100', src: D.uniq(idxKeys.map((k) => S[k[0]].src)).join('·') });
    if (idxKeys.length) {
      const rb = D.rebase(idxKeys.map((k) => S[k[0]]));
      D.line(pI, { series: rb.map((s, i) => ({ name: idxKeys[i][1], x: s.x, y: s.y, color: idxKeys[i][2], width: i === 0 ? 2.2 : 1.6 })), h: 230, yFmt: (v) => D.num(v, 0), refs: [{ y: 100 }] });
    } else D.empty(pI);
    const pA = D.panel(g, { span: 'c7', title: '묶음별 멀티플·예상이익', src: D.hasVal() ? [].concat(D.valInfo().src || []).join('·') : 'Yahoo Finance' });
    if (bk.length) {
      D.table(pA, [
        { k: 'grp', label: '묶음', t: 'text' },
        { k: 'n', label: '종목', t: 'num', sort: false },
        { k: 'd1', label: '1일', t: 'bar' },
      ].concat(D.hasVal() ? D.vaggCols() : [{ k: 'm1', label: '1달', t: 'bar' }, { k: 'ytd', label: '연초 이후', t: 'bar', d: 0 }]),
      bk.map((b) => Object.assign({ grp: b.grp, n: (b.rows || []).length }, b.avg || {}, D.hasVal() ? D.vagg(b.rows) : {})));
    } else D.empty(pA);
    /* 종목은 묶음 하나씩 골라 본다 */
    const pQ = D.panel(g, { span: 'c12', title: '묶음별 종목', src: D.hasVal() ? [].concat(D.valInfo().src || []).join('·') : 'Yahoo Finance' });
    const bks = bk.filter((b) => (b.rows || []).length);
    if (bks.length) {
      const ALL = '전체';
      let pickG = bks[0].grp;
      const qbody = el('div');
      const drawQ = () => {
        D.clear(qbody);
        const rows = [];
        bks.filter((b) => pickG === ALL || b.grp === pickG).forEach((b) => { if (pickG === ALL) rows.push({ _grp: b.grp }); b.rows.forEach((r) => rows.push(r)); });
        D.table(qbody, D.scols(), rows, { rowTip: D.valTip });
      };
      const segQ = D.seg(pQ, bks.map((b) => ({ key: b.grp, label: b.grp + ' ' + b.rows.length })).concat([{ key: ALL, label: ALL + ' ' + bks.reduce((a, b) => a + b.rows.length, 0) }]), pickG, (k) => { pickG = k; drawQ(); });
      segQ.classList.add('wrap');
      segQ.style.marginBottom = '6px';
      pQ.appendChild(qbody);
      drawQ();
    } else D.empty(pQ);

    /* ---------- 주목 기술·균주: 길어서 맨 끝에 둔다 ---------- */
    const tech = d.tech || [];
    if (tech.length) {
      step('주목 기술·균주');
      const cats = D.uniq(tech.map((t) => t.cat));
      /* 구분 하나씩 본다(처음은 건수가 가장 많은 구분). 전체는 단추로 */
      const catN = (c) => tech.filter((t) => t.cat === c).length;
      let cat = cats.slice().sort((a, b) => catN(b) - catN(a))[0] || 'all';
      const pX = D.panel(g, { span: 'c12', title: '기술별 전후 변화와 핵심 원리', src: D.uniq(tech.map((t) => t.src)).slice(0, 6).join('·') });
      const xbody = el('div', 'td-figs');
      pX.appendChild(xbody);
      const drawX = () => {
        D.clear(xbody);
        tech.filter((t) => cat === 'all' || t.cat === cat).forEach((t) => {
          const gr = gro(t.n12, t.prev12);
          D.figcard(xbody, {
            id: t.id, title: t.name, tag: t.cat, what: t.what, why: t.why_now,
            chips: (t.cos_kr || []).map((x) => ({ label: x, hot: true })), chipLabel: '국내',
            cos: t.cos_global || [], cosLabel: '해외', src: t,
            extra: D.ok(t.n12) ? [{ k: '임상 개시', v: '최근 12개월 ' + D.num(t.n12) + '건' + (D.ok(t.prev12) ? ', 그 전 12개월 ' + D.num(t.prev12) + '건' + (D.ok(gr) && t.n12 + t.prev12 >= 10 ? '(' + D.pct(gr, 0) + ')' : '') : '') }] : [],
          });
        });
      };
      D.seg(pX._ctl, cats.map((c) => ({ key: c, label: c + ' ' + tech.filter((t) => t.cat === c).length })).concat([{ key: 'all', label: '전체 ' + tech.length }]), cat, (k) => { cat = k; drawX(); });
      drawX();
    }

    const cn = (S.chem_construction && S.chem_construction.note) || '';
    const byYear = !!(ap && ap.by_year);
    return [
      ['임상 수', 'ClinicalTrials.gov 등록 중재 임상, 개시일 기준' + (mx && mx.window ? ', 최근 12개월 = ' + mx.window : '')],
      ['모달리티·질환 분류', '검색식 기준, 칸 간 중복 집계 가능'],
      ['모달리티별 임상 개시 증감', '최근 12개월 대 그 전 12개월'],
      ['임상 개시 증가 1위', '전년 대비 증가율, 두 기간 합계 20건 이상 모달리티'],
      ['모달리티별·질환별 임상 개시', '전년 대비 증감률 표시 조건: 두 기간 합계 10건 이상'],
      ['3상', '최근 12개월 개시분, 2/3상 포함'],
      tr && tr.partial_last ? ['모달리티별 임상 개시 연도 추이', '마지막 해 = 연중 집계'] : null,
      ev.length ? ['심사 일정과 최근 결정', '결정일·기한 기준'] : null,
      byYear ? ['신약', '신물질 NDA(Type 1·1/4) + 신규 BLA(바이오시밀러·제형 변경 제외, 동일 성분 1회)'] : null,
      byYear ? ['FDA 연도별 승인 건수', '마지막 해 = 연초 이후 누계'] : null,
      byYear && D.ok(unc) && unc > 0 ? ['미분류 BLA', 'Purple Book 미등재 BLA ' + unc + '건, 신약 집계 제외'] : null,
      ['FDA 승인', 'openFDA 신청 번호별 최초 승인(ORIG·AP)'],
      ['최근 FDA 승인', '신물질 신약과 바이오의약품'],
      ['바이오시밀러 구분', 'FDA Purple Book'],
      ['제조시설', 'FDA 의약품 시설 등록 현황(DECRS)'],
      ['건설지출', '미국 Census ' + (cn.includes('계절조정 연율') ? cn.replace('계절조정 연율', '계절조정 연율(SAAR)') : '계절조정 연율(SAAR)' + (cn ? ', ' + cn : ''))],
      ['설비·투자·일정', '회사 발표·보도'],
      ['임상 수행 국가별 개시 수', '해당 국가에 시험기관이 있는 중재 임상'],
      ['묶음별 1일 등락률', '구성 종목 단순평균'],
      ['묶음별 종목 종가', '현지 통화'],
      ['기술 그림', '원리 모식도'],
      ['관련 기업(국내·해외)', '자체 분류'],
    ].filter(Boolean);
  };
})();
