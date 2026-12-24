/* 시황 화면: 지수 모아보기(성격별 대표 지수 + 접힌 나머지, 공포·탐욕 지수, 코스피 수급) → 히트맵·묶음 멀티플 → 관심 종목 → Claude 추천 */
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
  /* 보드 카드 순서: [자료의 grp, 카드 제목] */
  const CARDS = [['주요국 지수', '주요국 지수'], ['핵심 지수', '핵심 지수'], ['변동성', '변동성·심리'], ['환율', '환율'], ['금리', '금리'], ['원자재', '원자재']];
  const bp = (v, d) => (D.ok(v) ? D.sgn(v, d === undefined ? 1 : d) + 'bp' : '–');
  const volFmt = (v) => (!D.ok(v) ? '–' : v >= 1e4 ? D.num(v / 1e4, v >= 1e6 ? 0 : 1) + '만' : D.num(v, 0));

  TD.market = function (root, d, picks) {
    const idx = d.indices || [];
    const g = el('div', 'td-grid');
    root.appendChild(g);

    /* ---------- 지수 모아보기 ---------- */
    const irow = (r) => {
      const b = !!r.bp;
      const chg = (v, dg) => (b ? { v, text: D.sgn(v, dg) } : { v });
      const one = (label, v) => ({ label, value: b ? bp(v, 0) : D.pct(v), cls: D.cls(v) });
      const tip = [one('1주', r.w1), one('3달', r.m3), one('연초 이후', r.ytd)];
      if (!b && D.ok(r.rsi)) tip.push({ label: 'RSI', value: D.num(r.rsi, 0) });
      if (D.ok(r.pos52)) tip.push({ label: '52주 위치', value: D.num(r.pos52, 0) + '%' });
      if (D.ok(r.volx)) tip.push({ label: '거래량 배율', value: D.num(r.volx, 1) + '배' });
      tip.push({ label: '자료', value: r.src || '' });
      return { name: r.name, val: b ? D.num(r.close, 2) : D.auto(r.close), d: [chg(r.d1, 1), chg(r.m1, 0), chg(r.ytd, 0)], spark: r.spark, rep: r.rep, tip: [r.name + (r.date ? ' · ' + r.date : ''), tip] };
    };

    /* 공포·탐욕 지수: 점수·계기는 늘 보이고, 추이와 세부 지표는 접어 둔다 */
    const fg = d.fg;
    /* 카드의 접기 단추를 따로 눌러도 [대표|전체] 표시가 따라오게 한다 */
    const folds = [];
    let segB = null;
    const sync = () => { if (segB) D.segSet(segB, D.foldState(folds)); };
    const fgBlock = (card) => {
      if (!fg || !D.ok(fg.score)) return null;
      const w = el('div', 'td-fg');
      const hd = el('div', 'hd');
      const k = el('span', 'k', '공포·탐욕 지수');
      k.appendChild(el('small', null, '(Fear & Greed Index)'));
      hd.appendChild(k);
      hd.appendChild(el('span', 'n', D.num(fg.score, 0)));
      hd.appendChild(el('span', 'r', fg.rating || ''));
      w.appendChild(hd);
      D.meter(w, fg.score);
      const kv = el('div', 'td-kv');
      [['전일', fg.prev], ['1주 전', fg.w1], ['1달 전', fg.m1], ['1년 전', fg.y1]].forEach(([l, v]) => {
        if (!D.ok(v)) return;
        const s = el('span', null, l);
        s.appendChild(el('b', null, D.num(v, 0)));
        kv.appendChild(s);
      });
      w.appendChild(kv);
      card.appendChild(w);
      const hasHist = fg.hist && fg.hist.x && fg.hist.x.length > 2;
      const parts = fg.parts || [];
      if (!hasHist && !parts.length) return null;
      return D.fold(w, {
        onToggle: sync,
        label: parts.length ? '세부 지표' : '추이',
        draw: (body) => {
          if (hasHist) {
            D.line(body, {
              series: [{ name: '공포·탐욕 지수', x: fg.hist.x, y: fg.hist.y, color: C.ink, width: 1.6 }],
              h: 150, yFmt: (v) => D.num(v, 0), refs: [{ y: 25, label: '극단적 공포 25' }, { y: 75, label: '극단적 탐욕 75' }], ml: 28,
            });
          }
          if (parts.length) {
            D.table(body, [
              { k: 'name', label: '세부 지표', t: 'text' },
              { k: 'score', label: '점수', t: 'mbar', max: 100, d: 0, hi: (r) => r.score >= 75 || r.score <= 25 },
              { k: 'rating', label: '상태', t: 'chip', hot: (x) => /극단/.test(x) },
            ], parts, { sortable: false });
          }
        },
      });
    };

    const groups = CARDS.map(([key, title]) => {
      const rows = idx.filter((r) => r.grp === key);
      const rate = rows.length > 0 && rows.every((r) => r.bp);
      return {
        title,
        head: rate ? ['수준 %', '1일 bp', '1달 bp', '연초 이후 bp'] : ['종가', '1일', '1달', '연초 이후'], sparkLabel: '60일',
        rows: rows.map(irow),
        after: key === '변동성' ? fgBlock : null,
      };
    });

    const fl = d.flows && d.flows.rows && d.flows.rows.length ? d.flows : null;
    const srcB = D.uniq(idx.map((r) => r.src).concat(fg && D.ok(fg.score) ? [fg.src || 'CNN'] : [], fl ? [fl.src] : [])).join('·');
    const pB = D.panel(g, { span: 'c12', title: '지수 모아보기', src: srcB });
    if (idx.length || (fg && D.ok(fg.score))) {
      const board = D.board(pB, groups, { onToggle: sync });
      board.folds.forEach((f) => folds.push(f));

      /* 코스피 투자자별 순매수: 합계 한 줄, 일별 추이는 접어 둔다 */
      if (fl) {
        const fr = fl.rows.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
        const unit = fl.unit || '억원';
        const who = [['indiv', '개인'], ['foreign', '외국인'], ['inst', '기관']];
        const sum = (k, n) => fr.slice(-n).reduce((a, r) => a + (D.ok(r[k]) ? r[k] : 0), 0);
        const c = el('section', 'td-bc wide');
        const h = el('h4');
        h.appendChild(el('span', null, '코스피 투자자별 순매수(' + unit + ')'));
        const last = String(fr[fr.length - 1].date);
        const stale = last.slice(0, 10) !== String(d.asof || '').slice(0, 10);
        c.appendChild(h);
        const line = el('div', 'td-fl');
        D.uniq([1, Math.min(5, fr.length), fr.length]).forEach((n) => {
          const p = el('span', 'p');
          p.appendChild(el('i', null, n === 1 ? (stale ? D.xl(last) : '당일') : n + '거래일 누적'));
          who.forEach(([k, name]) => {
            const v = sum(k, n);
            const s = el('span', null, name);
            s.appendChild(el('b', D.cls(v), D.sgn(v, 0)));
            p.appendChild(s);
          });
          line.appendChild(p);
        });
        c.appendChild(line);
        folds.push(D.fold(c, {
          onToggle: sync,
          label: '일별 추이',
          draw: (body) => {
            const ms = D.mini(body, who.map(([k, name]) => ({ name: name + ' ' + fr.length + '거래일 누적', value: D.sgn(sum(k, fr.length), 0), cls: D.cls(sum(k, fr.length)) })), 190);
            who.forEach(([k, name], i) => D.cols(ms[i], { x: fr.map((r) => r.date), y: fr.map((r) => r[k]), sign: true, h: 128, name, unit, labelLast: false, yFmt: (v) => D.num(v, 0), ml: 44 }));
          },
        }));
        board.node.appendChild(c);
      }
      if (folds.length) segB = D.seg(pB._ctl, [{ key: 'rep', label: '대표' }, { key: 'all', label: '전체' }], 'rep', (k) => folds.forEach((f) => f.set(k === 'all')));
    } else D.empty(pB);

    /* ---------- 히트맵 ---------- */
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
    const p7 = D.panel(g, { span: 'c4', title: hv ? '관심 묶음별 멀티플' : '관심 묶음별 수익률', src: vsrc });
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

    /* ---------- 관심 종목 ---------- */
    const stars = watch.filter((r) => r.star);
    let wmode = stars.length ? 'star' : 'all';
    const p8 = D.panel(g, { span: 'c12', title: '관심 종목', src: vsrc });
    const wbody = el('div');
    p8.appendChild(wbody);
    const wcols = D.scols({ after: [{ k: 'grp', label: '묶음', t: 'chip' }, { k: 'cap', label: '시총', t: 'num', fmt: (v) => D.capKr(v) }, { k: 'vol', label: '거래량', t: 'num', fmt: volFmt }] });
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

    /* ---------- Claude 추천 ---------- */
    const cands = d.cands || [];
    const cById = {};
    cands.forEach((r) => (cById[r.code] = r));
    const pk = ((picks && picks.items) || []).map((p) => (cById[p.code] ? Object.assign({}, cById[p.code], { why: p.why, link: p.link, kind: p.kind || cById[p.code].kind }) : null)).filter(Boolean);
    let rmode = pk.length ? 'pick' : 'all';
    const pickDate = String((picks && picks.asof) || '').slice(0, 10);
    const p9 = D.panel(g, {
      span: 'c12', title: 'Claude 추천', asof: pickDate && pickDate !== String(d.asof || '').slice(0, 10) ? D.xl(pickDate) + ' 선정' : null,
      src: vsrc,
    });
    const rbody = el('div');
    p9.appendChild(rbody);
    const volCol = { k: 'vol', label: '거래량', t: 'num', fmt: volFmt };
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

    const basis = String((picks && picks.basis) || '').replace(/^선정 기준:\s*/, '').replace(/\.\s*[^.]*매일 재계산\.?\s*$/, '');
    return [
      ['시세', 'Yahoo Finance·네이버 금융 종가'],
      ['금리', 'FRED·한국은행·Yahoo Finance, 변동 단위 bp'],
      ['공포·탐욕 지수', 'CNN'],
      ['수집 주기', '일 1회'],
      ['52주 위치', '52주 저가 0 ~ 고가 100'],
      ['거래량 배율', '최근 거래량 ÷ 평소 거래량'],
      ['히트맵', '칸 크기 = 시가총액, 색 = 등락률'],
      hv ? ['관심 묶음별 멀티플', '1일 등락률은 구성 종목 단순평균'] : ['관심 묶음별 수익률', '구성 종목 등락률 단순평균'],
      ['★ 종목', '직접 표시 종목'],
      ['관심 종목 종가', '원'],
      basis ? ['Claude 추천', basis] : null,
      ['★ 상관', '★ 종목 동일가중 묶음 대비 120거래일 일간 수익률 상관계수'],
      ['전체 상관', '관심 종목 전체 묶음 기준'],
    ].filter(Boolean);
  };
})();
