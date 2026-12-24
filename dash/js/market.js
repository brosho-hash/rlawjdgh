/* 시황 화면: 지수 띠 → 주요국 지수·공탐지수 → 핵심 지수·환율·원자재·금리·수급 → 히트맵 → 관심 종목 → Claude 추천 */
(function () {
  'use strict';
  const el = D.el, C = D.C;
  window.TD = window.TD || {};
  const PER = [
    { key: 'd1', label: '1일', clamp: 3 },
    { key: 'w1', label: '1주', clamp: 6 },
    { key: 'm1', label: '1달', clamp: 12 },
    { key: 'ytd', label: '연초 이후', clamp: 40 },
  ];
  const srcOf = (rows) => D.uniq(rows.map((r) => r.src)).join('·');
  const bp = (v) => (D.ok(v) ? D.sgn(v, 1) + 'bp' : '–');

  TD.market = function (root, d, picks) {
    const idx = d.indices || [];
    const byId = {};
    idx.forEach((r) => (byId[r.id] = r));
    const grp = (g) => idx.filter((r) => r.grp === g);

    /* 맨 위 띠 */
    const strip = (d.strip || []).map((id) => byId[id]).filter(Boolean);
    if (strip.length) {
      D.kpis(root, strip.map((r) => ({
        label: r.name,
        value: r.bp ? D.num(r.close, 2) : D.auto(r.close),
        unit: r.bp ? '%' : '',
        deltas: [
          { label: '1일', v: r.d1, text: r.bp ? bp(r.d1) : undefined },
          { label: '1달', v: r.m1, text: r.bp ? bp(r.m1) : undefined },
        ],
        spark: r.spark,
      })));
    }

    const g = el('div', 'td-grid');
    root.appendChild(g);

    /* 주요국 지수 */
    const major = grp('주요국 지수');
    const p1 = D.panel(g, { span: 'c7', title: '주요국 지수', sub: '종가, 등락률 %', src: srcOf(major) });
    if (major.length) D.table(p1, D.qcols({ nameLabel: '지수', drop: ['volx'] }), major, { showTk: false });
    else D.empty(p1);

    /* 공포·탐욕 지수 */
    const fg = d.fg;
    const p2 = D.panel(g, { span: 'c5', title: '공포·탐욕 지수(Fear & Greed Index)', sub: fg && fg.asof ? String(fg.asof).slice(0, 10) : '', src: 'CNN' });
    if (fg && D.ok(fg.score)) {
      const big = el('div', 'td-big', D.num(fg.score, 0));
      big.appendChild(el('small', null, fg.rating || ''));
      p2.appendChild(big);
      D.meter(p2, fg.score);
      const kv = el('div', 'td-kv');
      [['전일', fg.prev], ['1주 전', fg.w1], ['1달 전', fg.m1], ['1년 전', fg.y1]].forEach(([l, v]) => {
        if (!D.ok(v)) return;
        const s = el('span', null, l);
        s.appendChild(el('b', null, D.num(v, 0)));
        kv.appendChild(s);
      });
      p2.appendChild(kv);
      if (fg.hist && fg.hist.x && fg.hist.x.length > 2) {
        D.line(p2, {
          series: [{ name: '공포·탐욕 지수', x: fg.hist.x, y: fg.hist.y, color: C.ink, width: 1.6 }],
          h: 150, yFmt: (v) => D.num(v, 0), refs: [{ y: 25, label: '극단적 공포 25' }, { y: 75, label: '극단적 탐욕 75' }], ml: 28,
        });
      }
      if (fg.parts && fg.parts.length) {
        D.table(p2, [
          { k: 'name', label: '세부 지표', t: 'text' },
          { k: 'score', label: '점수', t: 'mbar', max: 100, d: 0, hi: (r) => r.score >= 75 || r.score <= 25 },
          { k: 'rating', label: '상태', t: 'chip', hot: (x) => /극단/.test(x) },
        ], fg.parts, { sortable: false });
      }
    } else D.empty(p2);

    /* 핵심 지수 */
    const core = grp('핵심 지수');
    const p3 = D.panel(g, { span: 'c5', title: '핵심 지수', sub: '반도체·기술·헬스케어', src: srcOf(core) });
    if (core.length) D.table(p3, D.qcols({ nameLabel: '지수', drop: ['volx', 'rsi', 'w1', 'm3', 'pos52'] }).map((c) => (c.k === 'm1' ? Object.assign({}, c, { t: 'pct' }) : c)), core, { showTk: false });
    else D.empty(p3);

    /* 환율·원자재·변동성 */
    const fx = grp('환율'), cm = grp('원자재'), vol = grp('변동성');
    const p4 = D.panel(g, { span: 'c7', title: '환율·원자재·변동성', sub: '종가, 등락률 %', src: srcOf(fx.concat(cm, vol)) });
    const rows4 = [];
    [['환율', fx], ['원자재', cm], ['변동성', vol]].forEach(([n, r]) => { if (r.length) { rows4.push({ _grp: n }); r.forEach((x) => rows4.push(x)); } });
    if (rows4.length) D.table(p4, D.qcols({ nameLabel: '항목', drop: ['volx', 'rsi', 'm3'] }), rows4, { showTk: false });
    else D.empty(p4);

    /* 금리 */
    const rates = grp('금리');
    const p5 = D.panel(g, { span: 'c5', title: '금리', sub: '수준 %, 변동 bp', src: srcOf(rates) });
    if (rates.length) {
      D.table(p5, [
        { k: 'name', label: '항목', t: 'name' },
        { k: 'close', label: '수준', t: 'num', fmt: (v) => D.num(v, 2), sort: false },
        { k: 'd1', label: '1일', t: 'bar', fmt: (v) => D.sgn(v, 1) },
        { k: 'm1', label: '1달', t: 'bar', fmt: (v) => D.sgn(v, 0) },
        { k: 'ytd', label: '연초 이후', t: 'bar', fmt: (v) => D.sgn(v, 0) },
        { k: 'spark', label: '60일', t: 'spark', sort: false },
      ], rates, { showTk: false });
    } else D.empty(p5);

    /* 코스피 투자자별 순매수 */
    if (d.flows && d.flows.rows && d.flows.rows.length) {
      const fr = d.flows.rows.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
      const p6 = D.panel(g, { span: 'c7', title: '코스피 투자자별 순매수', sub: '최근 ' + fr.length + '거래일, ' + (d.flows.unit || '억원'), src: d.flows.src });
      const who = [['indiv', '개인'], ['foreign', '외국인'], ['inst', '기관']];
      const sums = who.map(([k]) => fr.reduce((a, r) => a + (D.ok(r[k]) ? r[k] : 0), 0));
      const ms = D.mini(p6, who.map(([, n], i) => ({ name: n + ' 누적', value: D.sgn(sums[i], 0), cls: D.cls(sums[i]) })), 190);
      who.forEach(([k, n], i) => D.cols(ms[i], { x: fr.map((r) => r.date), y: fr.map((r) => r[k]), sign: true, h: 128, name: n, unit: d.flows.unit || '억원', labelLast: false, yFmt: (v) => D.num(v, 0), ml: 44 }));
    }

    /* 히트맵 */
    D.step(g, null, '히트맵', '칸 크기 = 시가총액, 색 = 등락률');
    const watch = d.watch || [];
    const unis = [
      { key: 'watch', label: '관심 종목', n: watch.length },
      { key: 'kr', label: '한국 시총 상위', n: (d.heat_kr || []).length },
      { key: 'us', label: 'S&P 500 상위', n: (d.heat_us || []).length },
    ].filter((u) => u.n > 0);
    let uni = unis.length ? unis[0].key : null, per = 'd1';
    const hp = D.panel(g, { span: 'c8', title: '히트맵', src: '네이버 금융·Yahoo Finance' });
    const hbody = el('div');
    hp.appendChild(hbody);
    const drawHeat = () => {
      D.clear(hbody);
      const P = PER.find((x) => x.key === per);
      let items = [];
      if (uni === 'watch') items = watch.map((r) => ({ name: r.name, grp: r.grp || '', size: r.cap, val: r[per], tip: [{ label: '시가총액', value: D.capKr(r.cap) }] }));
      else if (uni === 'kr') items = (d.heat_kr || []).map((r) => ({ name: r.name, grp: r.grp || '', size: r.cap, val: r[per], tip: [{ label: '시가총액', value: D.capKr(r.cap) }, { label: '시장', value: r.mkt || '' }] }));
      else if (uni === 'us') items = (d.heat_us || []).map((r) => ({ name: r.tk, grp: r.grp || '', size: r.cap, val: r[per], tip: [{ label: '종목', value: r.name || '' }, { label: '시가총액', value: D.num(r.cap, 0) + '십억 달러' }] }));
      if (!items.length) { D.empty(hbody); return; }
      D.treemap(hbody, { items, clamp: P.clamp });
      D.divScale(hbody, P.clamp);
    };
    if (uni) {
      D.seg(hp._ctl, unis, uni, (k) => { uni = k; drawHeat(); });
      D.seg(hp._ctl, PER, per, (k) => { per = k; drawHeat(); });
      drawHeat();
    } else D.empty(hbody);

    /* 묶음별 멀티플·예상이익 */
    const hv = D.hasVal();
    const vsrc = hv ? [].concat(D.valInfo().src || []).join('·') : '네이버 금융·Yahoo Finance';
    const p7 = D.panel(g, { span: 'c4', title: hv ? '관심 묶음별 멀티플' : '관심 묶음별 수익률', sub: hv ? '구성 종목 중앙값, 1일은 단순평균 %' : '단순평균 %', src: vsrc });
    if ((d.groups || []).length) {
      const xb = (v) => (D.ok(v) ? D.num(v, 1) + '배' : '–');
      D.table(p7, hv ? [
        { k: 'name', label: '묶음', t: 'text' },
        { k: 'd1', label: '1일', t: 'pct' },
        { k: 'per1', label: 'PER 올해E', t: 'num', fmt: xb },
        { k: 'pbr', label: 'PBR', t: 'num', fmt: xb },
        { k: 'g', label: '이익 증가율', t: 'pct', d: 0 },
      ] : [
        { k: 'name', label: '묶음', t: 'text' },
        { k: 'n', label: '종목', t: 'num', sort: false },
        { k: 'd1', label: '1일', t: 'bar' },
        { k: 'm1', label: '1달', t: 'pct' },
        { k: 'ytd', label: '연초 이후', t: 'pct', d: 0 },
      ], d.groups.map((x) => Object.assign({}, x, hv ? D.vagg(watch.filter((r) => r.grp === x.name)) : {})), { sortK: 'd1' });
    } else D.empty(p7);

    /* 관심 종목 */
    D.step(g, null, '관심 종목', '★ = 직접 표시 종목');
    const stars = watch.filter((r) => r.star);
    let wmode = stars.length ? 'star' : 'all';
    const p8 = D.panel(g, { span: 'c12', title: '관심 종목', sub: hv ? '종가 원, 멀티플 배, 예상이익 = 영업이익 컨센서스' : '종가 원, 등락률 %', src: vsrc });
    const wbody = el('div');
    p8.appendChild(wbody);
    const wcols = D.scols({ after: [{ k: 'grp', label: '묶음', t: 'chip' }, { k: 'cap', label: '시총', t: 'num', fmt: (v) => D.capKr(v) }, { k: 'vol', label: '거래량', t: 'num', fmt: (v) => (!D.ok(v) ? '–' : v >= 1e4 ? D.num(v / 1e4, v >= 1e6 ? 0 : 1) + '만' : D.num(v, 0)) }] });
    const drawWatch = () => {
      D.clear(wbody);
      let rows;
      if (wmode === 'star') rows = stars;
      else {
        rows = [];
        const order = (d.groups || []).map((x) => x.name);
        const seen = new Set();
        order.concat(D.uniq(watch.map((r) => r.grp))).forEach((gn) => {
          if (seen.has(gn)) return;
          seen.add(gn);
          const m = watch.filter((r) => r.grp === gn);
          if (m.length) { rows.push({ _grp: gn + ' ' + m.length }); m.forEach((r) => rows.push(r)); }
        });
      }
      if (rows.length) D.table(wbody, wcols, rows, { rowTip: D.valTip });
      else D.empty(wbody);
    };
    if (watch.length) {
      D.seg(p8._ctl, [{ key: 'star', label: '★ ' + stars.length }, { key: 'all', label: '전체 ' + watch.length }], wmode, (k) => { wmode = k; drawWatch(); });
      drawWatch();
    } else D.empty(wbody);

    /* Claude 추천 */
    D.step(g, null, 'Claude 추천', '★ 묶음과의 상관 순, 거래량과 함께');
    const cands = d.cands || [];
    const cById = {};
    cands.forEach((r) => (cById[r.code] = r));
    const pk = ((picks && picks.items) || []).map((p) => (cById[p.code] ? Object.assign({}, cById[p.code], { why: p.why, link: p.link, kind: p.kind || cById[p.code].kind }) : null)).filter(Boolean);
    let rmode = pk.length ? 'pick' : 'all';
    const p9 = D.panel(g, {
      span: 'c12', title: 'Claude 추천', sub: picks && picks.asof ? picks.asof + ' 선정' : '',
      note: picks && picks.basis ? picks.basis : null, src: vsrc,
    });
    const rbody = el('div');
    p9.appendChild(rbody);
    const volCol = { k: 'vol', label: '거래량', t: 'num', fmt: (v) => (!D.ok(v) ? '–' : v >= 1e4 ? D.num(v / 1e4, v >= 1e6 ? 0 : 1) + '만' : D.num(v, 0)) };
    const corrCol = { k: 'corr_star', label: '★ 상관', t: 'num', fmt: (v) => (D.ok(v) ? D.num(v, 2) : '–') };
    const drawRec = () => {
      D.clear(rbody);
      if (rmode === 'pick') {
        D.table(rbody, D.scols({ drop: ['w1', 'm3', 'rsi', 'op2', 'pos52'], after: [{ k: 'link', label: '연결', t: 'chip' }, { k: 'why', label: '근거', t: 'text', wrap: true }, corrCol, volCol] }), pk, { sortK: 'corr_star', rowTip: D.valTip });
      } else {
        const all = cands.slice().sort((a, b) => (D.ok(b.corr_star) ? b.corr_star : -9) - (D.ok(a.corr_star) ? a.corr_star : -9));
        D.table(rbody, D.scols({ drop: ['op2'], after: [corrCol, { k: 'corr', label: '전체 상관', t: 'num', fmt: (v) => (D.ok(v) ? D.num(v, 2) : '–') }, { k: 'cap', label: '시총', t: 'num', fmt: (v) => D.capKr(v) }, volCol] }), all, { sortK: 'corr_star', rowTip: D.valTip });
      }
    };
    if (cands.length) {
      const opts = [];
      if (pk.length) opts.push({ key: 'pick', label: '추천 ' + pk.length });
      opts.push({ key: 'all', label: '후보 전체 ' + cands.length });
      D.seg(p9._ctl, opts, rmode, (k) => { rmode = k; drawRec(); });
      drawRec();
    } else D.empty(rbody);

    return [
      '원천: 시세 Yahoo Finance·네이버 금융 종가 / 금리 FRED·한국은행 / 공포·탐욕 지수 CNN. 일 1회 수집',
      '52주 위치: 52주 저가 0 ~ 고가 100 / 거래량 배율: 최근 거래량 ÷ 평소 거래량 / 금리 변동 단위 bp',
      '★ 상관: ★ 종목 동일가중 묶음 대비 120거래일 일간 수익률 상관계수 / 전체 상관: 관심 종목 전체 묶음 기준',
    ];
  };
})();
