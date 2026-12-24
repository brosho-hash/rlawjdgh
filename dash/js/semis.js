/* 반도체·AI 화면: 지표 모아보기(성격별 대표 지표 + 접힌 나머지) → 밸류체인 주가 → 메모리 가격 → AI 수요 → 컴퓨팅 투자 → 칩 매출 → 전력 → 공정 전환과 소부장(일정 → 묶음 → 그림) */
(function () {
  'use strict';
  const el = D.el, C = D.C;
  window.TD = window.TD || {};
  const STEP_NAMES = {
    A1: '증착', A2: '식각·스트립', A3: '세정', A4: 'CMP', A5: '노광 주변', A6: '열처리', A7: '계측·검사', A8: '웨이퍼 이송',
    B1: '후공정 웨이퍼 가공', B2: '본딩', B3: '조립·몰딩', B4: '후공정 검사', B5: '유리기판·TGV', C1: '테스터', C2: '핸들러·프로버', C3: '기판·소켓',
    D: '부품(소모품)', E: '부대설비', E1: '칠러·온도제어', E2: '스크러버·배기', E3: '클린룸·공조', E4: '가스·약액 공급설비', E5: '초순수·폐수',
    F: '공정 소재', F1: '포토 소재', F2: '습식 화학', F3: 'CMP 소재', F4: '증착 소재', F5: '특수가스', F6: '후공정 소재',
  };
  const FREQ = { D: '일', W: '주', M: '월', Q: '분기', A: '연' };
  const PREV = { D: '전일 대비', W: '전주 대비', M: '전월 대비', Q: '전 분기 대비' };
  const NO = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨'];
  const big = (v) => (!D.ok(v) ? '–' : v >= 1e12 ? D.num(v / 1e12, 2) + '조' : v >= 1e8 ? D.num(v / 1e8, 0) + '억' : D.num(v, 0));
  const ctx = (v) => (!D.ok(v) ? '–' : v >= 1e6 ? String(Math.round(v / 1e5) / 10) + 'M' : D.num(v / 1e3, 0) + 'K');

  TD.semis = function (root, d) {
    const S = d.series || {};
    const has = (k) => !!(S[k] && S[k].x && D.pts(S[k]).length > 0);
    const sub = (k, extra) => (has(k) ? [S[k].unit, FREQ[S[k].freq]].filter(Boolean).join(', ') + (extra ? ', ' + extra : '') : '');
    const srcs = (keys) => D.uniq(keys.filter(has).map((k) => S[k].src)).join('·');
    const tk = d.tokens, sp = d.spot, chain = d.chain || [];

    const g = el('div', 'td-grid');
    root.appendChild(g);

    /* 구획 제목: 번호는 놓인 순서대로. 보드 카드 제목을 누르면 그 구획으로 이동 */
    const steps = {};
    let stepN = 0;
    const step = (key, title, desc) => { steps[key] = D.step(g, NO[stepN++], title, desc); };
    /* 긴 거리라 바로 이동한다 */
    const go = (key) => () => { if (steps[key]) steps[key].scrollIntoView({ block: 'start' }); };

    /* ---------- 지표 모아보기 ---------- */
    /* 날마다 쌓는 시계열은 수집을 거른 날이 있으면 직전 값이 며칠 전 것이라, 4일 넘게 벌어지면 전기 대비를 비운다 */
    const near = (s) => { const x = s.x || []; return x.length > 1 && (Date.parse(x[x.length - 1]) - Date.parse(x[x.length - 2])) / 864e5 <= 4; };
    const srow = (k, label, o) => {
      if (!has(k)) return null;
      o = o || {};
      const s = S[k], l = D.last(s);
      const prevOn = !!PREV[s.freq] && !o.noPrev;
      const prev = prevOn && (s.freq !== 'D' || near(s)) ? D.chgN(s, 1) : null;
      const yoy = s.freq === 'D' ? null : D.yoy(s);
      const tip = [{ label: '단위', value: s.unit || '' }];
      if (prevOn) tip.push({ label: PREV[s.freq], value: D.pct(prev), cls: D.cls(prev) });
      if (yoy !== null) tip.push({ label: '전년 대비', value: D.pct(yoy), cls: D.cls(yoy) });
      tip.push({ label: '자료', value: s.src || '' });
      return {
        name: label, tag: [D.xl(l.x), s.unit].filter(Boolean).join(' · '), val: (o.fmt || D.auto)(l.y), d: [{ v: prev }, { v: yoy }],
        spark: D.pts(s).slice(-(o.n || 24)).map((p) => p.y), sparkSign: false, rep: !!o.rep, tip: [s.name + ' · ' + l.x, tip],
      };
    };
    const f1 = (v) => D.num(v, 1), f2 = (v) => D.num(v, 2);
    const chainRows = chain.map((c) => {
      const ix = c.index && c.index.x && c.index.x.length > 1 ? c.index : null;
      /* 지수 값과 1일·1달이 같은 날 기준이 되게, 지수를 묶음 평균의 기준일(avg.date)에서 자른다 */
      const a = c.avg || {}, pts = ix ? D.pts(ix).filter((p) => !a.date || p.x <= a.date) : [];
      const l = pts.length ? pts[pts.length - 1] : null;
      return {
        name: c.layer, tag: ['종목 ' + (c.rows || []).length + '개', a.date ? D.xl(a.date) : null].filter(Boolean).join(' · '), val: l ? D.num(l.y, 1) : '–', d: [{ v: a.d1 }, { v: a.m1 }],
        spark: pts.length > 1 ? pts.slice(-60).map((p) => p.y) : null, rep: true,
        tip: [c.layer + (a.date ? ' · ' + a.date : ''), [{ label: '1주', value: D.pct(a.w1), cls: D.cls(a.w1) }, { label: '3달', value: D.pct(a.m3), cls: D.cls(a.m3) }, { label: '자료', value: 'Yahoo Finance' }]],
      };
    });
    const spotRows = (sp && sp.rows ? sp.rows : []).map((r, i) => ({
      name: r.item, tag: ['현물가', sp.asof ? D.xl(sp.asof) : null, '달러'].filter(Boolean).join(' · '), val: D.auto(r.price), d: [{ v: r.chg, text: D.pct(r.chg, 2) }, {}],
      rep: i === 0, tip: [r.item + (sp.asof ? ' · ' + sp.asof : ''), [{ label: '전일 대비', value: D.pct(r.chg, 2), cls: D.cls(r.chg) }, { label: '자료', value: sp.src || '' }]],
    }));
    const tokRows = [];
    if (tk && D.ok(tk.index)) {
      const ts = has('token_index') ? S.token_index : null;
      const tag = [tk.asof ? D.xl(tk.asof) : null, '달러/100만 토큰'].filter(Boolean).join(' · ');
      tokRows.push({
        name: '토큰 가격 지수', tag, val: D.num(tk.index, 2), d: [{ v: ts && near(ts) ? D.chgN(ts, 1) : null }, {}],
        spark: ts ? D.pts(ts).slice(-60).map((p) => p.y) : null, sparkSign: false, rep: true,
        tip: ['토큰 가격 지수' + (tk.asof ? ' · ' + tk.asof : ''), [{ label: '기준', value: '혼합가 중앙값' }, { label: '자료', value: tk.src || '' }]],
      });
      if (D.ok(tk.frontier_avg)) {
        tokRows.push({
          name: '연구소별 최신 모델 평균', tag, val: D.num(tk.frontier_avg, 2), d: [{}, {}], rep: true,
          tip: ['연구소별 최신 모델 평균' + (tk.asof ? ' · ' + tk.asof : ''), [{ label: '기준', value: '표시 모델 ' + (tk.models || []).length + '개 혼합가 평균' }, { label: '자료', value: tk.src || '' }]],
        });
      }
    }
    const HEAD = ['최근 값', '전기 대비', '전년 대비'];
    const groups = [
      { title: '밸류체인 주가', note: '올해 첫 거래일 = 100', go: go('chain'), head: ['지수', '1일', '1달'], sparkLabel: '60일', rows: chainRows },
      { title: '메모리 가격', go: go('mem'), head: HEAD, sparkLabel: '추이', rows: [
        srow('dram_xpi', 'DRAM 수출물가지수', { rep: true, fmt: f1 }), srow('nand_xpi', '낸드 수출물가지수', { rep: true, fmt: f1 }),
      ].concat(spotRows.slice(0, 1), [
        srow('mem_export', '메모리 수출액', { fmt: f1 }), srow('mem_unit', '메모리 수출 단가', { fmt: (v) => D.num(v, 0) }), srow('dram_xpi_krw', 'DRAM 수출물가지수(원화)', { fmt: f1 }),
      ], spotRows.slice(1)) },
      { title: 'AI 수요', go: go('demand'), head: HEAD, sparkLabel: '추이', rows: tokRows },
      { title: '컴퓨팅 투자', go: go('capex'), head: HEAD, sparkLabel: '추이', rows: [
        srow('capex_total', '하이퍼스케일러 5사 설비투자', { rep: true, fmt: f1, n: 16 }), srow('dc_mw', 'AI 데이터센터 가동 전력', { rep: true, fmt: (v) => D.num(v, 0), n: 16 }),
        srow('capex_msft', '마이크로소프트 설비투자', { fmt: f1, n: 16 }), srow('capex_googl', '알파벳 설비투자', { fmt: f1, n: 16 }), srow('capex_amzn', '아마존 설비투자', { fmt: f1, n: 16 }),
        srow('capex_meta', '메타 설비투자', { fmt: f1, n: 16 }), srow('capex_orcl', '오라클 설비투자', { fmt: f1, n: 16 }), srow('chip_h100e', 'AI 칩 출하량', { fmt: big, n: 16 }),
      ] },
      { title: '칩 매출', go: go('chip'), head: HEAD, sparkLabel: '추이', rows: [
        srow('nvda_rev', '엔비디아 분기 매출', { rep: true, fmt: f1, n: 16 }), srow('tsmc_rev', 'TSMC 월 매출', { rep: true, fmt: (v) => D.num(v, 0), noPrev: true }), srow('wsts', '세계 반도체 판매', { rep: true, fmt: f1 }),
      ] },
      { title: '전력 요금', go: go('power'), head: HEAD, sparkLabel: '추이', rows: [
        srow('us_power_ind', '미국 산업용', { rep: true, fmt: f2, noPrev: true }), srow('us_power_com', '미국 상업용', { rep: true, fmt: f2, noPrev: true }),
        srow('us_power_cpi', '미국 도시 평균(가정용)', { fmt: (v) => D.num(v, 3), noPrev: true }), srow('kr_power_ind', '한국 산업용 판매단가', { fmt: f1 }),
      ] },
    ].map((G) => { const rows = G.rows.filter(Boolean); return Object.assign(G, { rows, note: G.note || (rows.length ? rows.length + '개' : '') }); });
    const bsrc = D.uniq(Object.keys(S).map((k) => S[k].src).concat(tk ? [tk.src] : [], sp ? [sp.src] : [], chain.length ? ['Yahoo Finance'] : [])).join('·');
    const pBd = D.panel(g, { span: 'c12', title: '지표 모아보기', sub: '최근 값, 전기 대비·전년 대비 %', src: bsrc });
    if (groups.some((G) => G.rows.length)) {
      let segB = null;
      const board = D.board(pBd, groups, { onToggle: () => { if (segB) D.segSet(segB, D.foldState(board.folds)); } });
      if (board.folds.length) segB = D.seg(pBd._ctl, [{ key: 'rep', label: '대표' }, { key: 'all', label: '전체' }], 'rep', (k) => board.setAll(k === 'all'));
    } else D.empty(pBd);

    const lineP = (o) => {
      const keys = o.keys.filter((k) => has(k[0]));
      const p = D.panel(g, { span: o.span, title: o.title, sub: o.sub !== undefined ? o.sub : keys.length ? sub(keys[0][0]) : '', src: o.src || srcs(keys.map((k) => k[0])), note: o.note });
      if (!keys.length) { D.empty(p); return p; }
      D.line(p, { series: keys.map(([k, name, color, dash]) => { const s = o.n ? D.tail(S[k], o.n) : S[k]; return { name: name || s.name, x: s.x, y: s.y, color: color || C.ink, dash }; }), h: o.h || 190, unit: S[keys[0][0]].unit, yFmt: o.yFmt, yZero: o.yZero, marks: keys.length === 1 });
      return p;
    };
    const colP = (o) => {
      const p = D.panel(g, { span: o.span, title: o.title, sub: o.sub !== undefined ? o.sub : sub(o.key), src: o.src || srcs([o.key]), note: o.note });
      if (!has(o.key)) { D.empty(p); return p; }
      const s = o.n ? D.tail(S[o.key], o.n) : S[o.key];
      D.cols(p, { x: s.x, y: s.y, h: o.h || 190, name: o.name || s.name, unit: s.unit, yFmt: o.yFmt });
      return p;
    };
    const vsrc = D.hasVal() ? [].concat(D.valInfo().src || []).join('·') || '컨센서스' : 'Yahoo Finance';
    const vsub = '중앙값 · 올해E·내년E = 컨센서스 회계연도 1·2년차';
    const ssub = '종가 현지 통화 · 이익 = 영업이익 컨센서스(없으면 순이익, "순") · 원화 억·조, 그 외 백만(M)·십억(B)';

    /* ---------- 밸류체인 주가 ---------- */
    step('chain', '밸류체인', '하이퍼스케일러 → 칩메이커 → 설계 → 소부장 → 인프라');
    const STYLE = [[C.ink, null], [C.ink, '5 3'], [C.ink3, null], [C.accent, null], [C.ink3, '5 3']];
    const pV = D.panel(g, { span: 'c5', title: '층별 주가 지수', sub: '올해 첫 거래일 = 100, 동일가중', src: 'Yahoo Finance' });
    const ser = chain.filter((c) => c.index && c.index.x && c.index.x.length > 1).map((c) => { const i = chain.indexOf(c); return { name: c.layer, x: c.index.x, y: c.index.y, color: STYLE[i % 5][0], dash: STYLE[i % 5][1], width: STYLE[i % 5][0] === C.accent ? 2.2 : 1.6 }; });
    if (ser.length) D.line(pV, { series: ser, h: 250, yFmt: (v) => D.num(v, 0), refs: [{ y: 100 }] });
    else D.empty(pV);
    const pA = D.panel(g, { span: 'c7', title: '층별 멀티플·예상이익', sub: vsub, src: vsrc });
    if (chain.length) {
      D.table(pA, [
        { k: 'layer', label: '층', t: 'name', get: (r) => r.layer },
        { k: 'n', label: '종목', t: 'num', sort: false },
        { k: 'd1', label: '1일', t: 'pct' },
      ].concat(D.vaggCols(), [{ k: 'desc', label: '구성', t: 'text', wrap: true }]),
      chain.map((c) => Object.assign({ layer: c.layer, desc: c.desc, n: (c.rows || []).length, d1: (c.avg || {}).d1 }, D.vagg(c.rows))), { showTk: false });
    } else D.empty(pA);
    /* 종목은 층 하나씩 골라 본다 */
    const pQ = D.panel(g, { span: 'c12', title: '층별 종목', sub: ssub, src: vsrc });
    const layers = chain.filter((c) => (c.rows || []).length);
    if (layers.length) {
      const ALL = '전체';
      let layer = (layers.find((c) => c.layer === '칩메이커') || layers[0]).layer;
      const qbody = el('div');
      const drawQ = () => {
        D.clear(qbody);
        const rows = [];
        layers.filter((c) => layer === ALL || c.layer === layer).forEach((c) => { if (layer === ALL) rows.push({ _grp: c.layer }); c.rows.forEach((r) => rows.push(r)); });
        D.table(qbody, D.scols(), rows, { rowTip: D.valTip });
      };
      const segQ = D.seg(pQ, layers.map((c) => ({ key: c.layer, label: c.layer + ' ' + c.rows.length })).concat([{ key: ALL, label: ALL + ' ' + layers.reduce((a, c) => a + c.rows.length, 0) }]), layer, (k) => { layer = k; drawQ(); });
      segQ.classList.add('wrap');
      segQ.style.marginBottom = '6px';
      pQ.appendChild(qbody);
      drawQ();
    } else D.empty(pQ);

    /* ---------- 메모리 ---------- */
    step('mem', '메모리 가격', '수출물가지수·수출 단가·현물가, 비트 출하(B/G)');
    lineP({ span: 'c6', title: 'DRAM·낸드 수출물가지수', keys: [['dram_xpi', 'DRAM', C.accent], ['nand_xpi', '낸드플래시', C.ink]], note: has('dram_xpi') ? S.dram_xpi.note : null, yFmt: (v) => D.num(v, 1) });
    colP({ span: 'c3', key: 'mem_export', title: '메모리 수출액', n: 36, yFmt: (v) => D.num(v, 1) });
    lineP({ span: 'c3', title: '메모리 수출 단가', keys: [['mem_unit', null, C.ink]], note: has('mem_unit') ? S.mem_unit.note : null, yFmt: (v) => D.num(v, 0) });

    const pS = D.panel(g, { span: 'c5', title: '현물가', sub: sp && sp.asof ? '달러, ' + sp.asof : '', src: sp ? sp.src : '' });
    if (sp && (sp.rows || []).length) {
      D.table(pS, [
        { k: 'item', label: '품목', t: 'text' },
        { k: 'price', label: '가격', t: 'num', fmt: (v) => D.auto(v) },
        { k: 'chg', label: '전일 대비', t: 'bar', d: 2 },
      ], sp.rows, { sortable: false });
      const spk = Object.keys(S).filter((k) => /^spot_/.test(k) && D.pts(S[k]).length > 2);
      if (!spk.length) pS.appendChild(el('div', 'td-note', '현물가 추이: 일 1점 누적 중'));
    } else D.empty(pS);
    const pB = D.panel(g, { span: 'c7', title: '비트 출하 증가율(B/G)과 평균판매단가(ASP)', sub: '분기, 전 분기 대비', src: D.uniq((d.bg || []).map((r) => r.src)).slice(0, 5).join('·') });
    if ((d.bg || []).length) {
      const t = (k, l) => ({ k, label: l, t: 'text', get: (r) => r[k] || '–' });
      D.table(pB, [
        { k: 'co', label: '회사', t: 'name' },
        { k: 'period', label: '분기', t: 'text' },
        t('dram_bg', 'DRAM B/G'), t('dram_asp', 'DRAM ASP'), t('nand_bg', '낸드 B/G'), t('nand_asp', '낸드 ASP'),
        { k: 'guide', label: '가이던스', t: 'text', wrap: true, get: (r) => r.guide || '' },
        D.srcCol,
      ], d.bg, { sortable: false, showTk: false });
    } else D.empty(pB);
    const spk = Object.keys(S).filter((k) => /^spot_/.test(k) && D.pts(S[k]).length > 2).slice(0, 4);
    if (spk.length) {
      const pX = D.panel(g, { span: 'c12', title: '현물가 추이', sub: '달러, 일', src: srcs(spk) });
      const ms = D.mini(pX, spk.map((k) => ({ name: S[k].name, value: D.auto(D.last(S[k]).y) })), 240);
      spk.forEach((k, i) => D.line(ms[i], { series: [{ name: S[k].name, x: S[k].x, y: S[k].y, color: C.ink }], h: 120, endLabel: false }));
    }

    /* ---------- 수요 ---------- */
    step('demand', 'AI 수요', '토큰 가격과 사용량, 수요·투자 발언');
    const pT = D.panel(g, { span: 'c7', title: '모델별 토큰 가격', sub: '달러/100만 토큰' + (tk && tk.asof ? ', ' + tk.asof : ''), src: tk ? tk.src : '' });
    if (tk && (tk.models || []).length) {
      D.table(pT, [
        { k: 'name', label: '모델', t: 'text' },
        { k: 'lab', label: '개발사', t: 'chip' },
        { k: 'in', label: '입력', t: 'num', fmt: (v) => D.num(v, 2) },
        { k: 'out', label: '출력', t: 'num', fmt: (v) => D.num(v, 2) },
        { k: 'blend', label: '가중 평균', t: 'mbar', fmt: (v) => D.num(v, 2) },
        { k: 'ctx', label: '문맥 길이', t: 'num', fmt: (v) => ctx(v) },
        { k: 'created', label: '등록일', t: 'text', align: 'l' },
      ], tk.models, { sortK: null });
    } else D.empty(pT);

    const pI = D.panel(g, { span: 'c5', title: '토큰 가격 지수와 사용량', sub: tk && tk.asof ? tk.asof : '', src: tk ? D.uniq([tk.src, tk.volume && tk.volume.src]).join('·') : '' });
    if (tk && D.ok(tk.index)) {
      const b = el('div', 'td-big', '$' + D.num(tk.index, 2));
      b.appendChild(el('small', null, '100만 토큰당'));
      pI.appendChild(b);
      if (tk.basis) pI.appendChild(el('div', 'td-note', tk.basis));
      if (has('token_index') && D.pts(S.token_index).length > 2) D.line(pI, { series: [{ name: '토큰 가격 지수', x: S.token_index.x, y: S.token_index.y, color: C.accent }], h: 120, unit: S.token_index.unit });
      else pI.appendChild(el('div', 'td-note', '지수 추이: ' + (has('token_index') ? S.token_index.x[0] : '오늘') + '부터 일 1점 누적'));
      if (tk.volume && (tk.volume.rows || []).length) {
        const h = el('div', 'td-kv');
        h.appendChild(el('span', null, '주간 토큰 사용량 상위 모델' + (tk.volume.asof ? ' · ' + tk.volume.asof : '')));
        pI.appendChild(h);
        D.table(pI, [
          { k: 'model', label: '모델', t: 'text' },
          { k: 'tokens', label: '토큰', t: 'mbar', fmt: (v) => big(v), hi: (r) => r === tk.volume.rows[0] },
        ], tk.volume.rows, { sortable: false });
      }
    } else D.empty(pI);

    if ((d.demand || []).length) {
      const dm = d.demand.slice().sort((x, y) => (x.date < y.date ? -1 : 1));
      const laneOf = (r) => r.lane || (/설비투자/.test(r.metric) ? '설비투자' : /전력|원전|GW|MW|데이터센터|임차|GPU/.test(r.metric + (r.unit || '')) ? '전력·데이터센터' : '사용량');
      const now = (d.generated || d.asof || '').slice(0, 10);
      const ax = D.mAxis(dm[0].date.slice(0, 7), (now || dm[dm.length - 1].date).slice(0, 7), now);
      const pD = D.panel(g, { span: 'c12', title: '수요·투자 발언', sub: dm.length + '건, 발표일 기준', src: D.uniq(dm.map((r) => r.src)).slice(0, 6).join('·') });
      D.gantt(pD, {
        cols: ax.cols, now: ax.now, minSpan: ax.n <= 8 ? 1 : 2, colMin: ax.n <= 8 ? 150 : 96, labelW: 118, corner: '구분',
        rows: ['설비투자', '전력·데이터센터', '사용량'].map((ln) => ({
          label: ln,
          bars: dm.filter((r) => laneOf(r) === ln).map((r) => ({
            r0: ax.pos(r.date), title: r.tl || r.who, tag: D.xl(r.date).slice(3), href: r.url,
            text: r.tl ? r.text : [r.metric, [r.value, r.unit].filter(Boolean).join(' ')].filter(Boolean).join(' '),
            tone: ln === '설비투자' ? 'hot' : '', tip: [r.who + ' · ' + r.date, [{ label: r.metric, value: [r.value, r.unit].filter(Boolean).join(' ') }, { label: r.text || '', value: '' }]],
          })),
        })).filter((r) => r.bars.length),
      });
    }

    /* ---------- 투자 ---------- */
    step('capex', '컴퓨팅 투자', '하이퍼스케일러 설비투자와 데이터센터 용량');
    colP({ span: 'c5', key: 'capex_total', title: '하이퍼스케일러 5사 설비투자 합계', note: has('capex_total') ? S.capex_total.note : null, yFmt: (v) => D.num(v, 1) });
    const cos = [['capex_msft', '마이크로소프트'], ['capex_googl', '알파벳'], ['capex_amzn', '아마존'], ['capex_meta', '메타'], ['capex_orcl', '오라클']].filter((c) => has(c[0]));
    const pC = D.panel(g, { span: 'c7', title: '회사별 설비투자', sub: cos.length ? sub(cos[0][0]) + ', 괄호는 전년 대비' : '', src: srcs(cos.map((c) => c[0])) });
    if (cos.length) {
      const ms = D.mini(pC, cos.map(([k, n]) => { const l = D.last(S[k]), y = D.yoy(S[k]); return { name: n, value: D.num(l.y, 1) + ' (' + D.pct(y, 0) + ')', cls: D.cls(y) }; }), 128);
      cos.forEach(([k, n], i) => D.cols(ms[i], { x: S[k].x, y: S[k].y, h: 118, name: n, unit: S[k].unit, labelLast: false, yFmt: (v) => D.num(v, 1), ml: 30 }));
    } else D.empty(pC);
    if (has('dc_mw')) lineP({ span: 'c6', title: 'AI 데이터센터 가동 전력 용량', keys: [['dc_mw', null, C.accent]], note: S.dc_mw.note, yFmt: (v) => D.num(v, 0) });
    if (has('chip_h100e')) colP({ span: 'c6', key: 'chip_h100e', title: 'AI 칩 출하량', note: S.chip_h100e.note, yFmt: (v) => big(v) });

    /* ---------- 칩 ---------- */
    step('chip', '칩 매출', '엔비디아·TSMC·세계 반도체 판매');
    colP({ span: 'c4', key: 'nvda_rev', title: '엔비디아 분기 매출', note: has('nvda_rev') ? S.nvda_rev.note : null, yFmt: (v) => D.num(v, 1) });
    colP({ span: 'c4', key: 'tsmc_rev', title: 'TSMC 월 매출', sub: sub('tsmc_rev', has('tsmc_yoy') ? '전년 대비 ' + D.pct(D.last(S.tsmc_yoy).y, 1) : (D.yoy(S.tsmc_rev) !== null ? '전년 대비 ' + D.pct(D.yoy(S.tsmc_rev), 1) : '')), yFmt: (v) => D.num(v, 0) });
    lineP({ span: 'c4', title: '세계 반도체 판매', keys: [['wsts', null, C.ink]], sub: sub('wsts', has('wsts_yoy') ? '3개월 평균 전년 대비 ' + D.pct(D.last(S.wsts_yoy).y, 1) : ''), note: has('wsts') ? S.wsts.note : null, yFmt: (v) => D.num(v, 1) });

    /* ---------- 전력 ---------- */
    step('power', '전력 요금', '데이터센터 운영비(OPEX) 핵심 변수');
    lineP({ span: 'c6', title: '미국 전력 소매요금', keys: [['us_power_ind', '산업용', C.accent], ['us_power_com', '상업용', C.ink]], yFmt: (v) => D.num(v, 2) });
    if (has('us_power_cpi')) lineP({ span: 'c3', title: '미국 도시 평균 전력 단가', keys: [['us_power_cpi', null, C.ink]], yFmt: (v) => D.num(v, 3), h: 190 });
    if (has('kr_power_ind')) colP({ span: 'c3', key: 'kr_power_ind', title: '한국 산업용 전력 판매단가', yFmt: (v) => D.num(v, 1) });

    /* ---------- 공정 전환과 소부장 ---------- */
    step('proc', '공정 전환과 소부장', '전환 공정 ↔ 해당 단계 장비·소재 묶음');
    const proc = d.process || [];
    const stepName = Object.assign({}, STEP_NAMES);
    proc.forEach((p) => (stepName[p.code] = p.step));
    const road = d.roadmap || [];
    const rmCount = {};
    const codes = proc.map((p) => p.code);
    const toBasket = (c) => (codes.includes(c) ? c : codes.includes(c.slice(0, 1)) ? c.slice(0, 1) : null);
    road.forEach((r) => D.uniq((r.steps || []).map(toBasket)).forEach((c) => (rmCount[c] = (rmCount[c] || 0) + 1)));

    /* 가로 타임라인: 줄 = 전환 항목, 막대 = 시점별 단계, 설명은 막대 안 */
    const LANES = ['메모리', '파운드리·노광', '패키징·테스트', '데이터센터 인프라'];
    const laneOf = (r) => r.lane || (/hbm|dram|nand/.test(r.id) ? '메모리' : /foundry|high-na/.test(r.id) ? '파운드리·노광' : /800vdc|liquid/.test(r.id) ? '데이터센터 인프라' : '패키징·테스트');
    const msOf = (r) => {
      if (Array.isArray(r.milestones) && r.milestones.length) return r.milestones.filter((m) => m.t0);
      const ys = (String(r.when || '').match(/20\d\d/g) || []).map(Number);
      return ys.length ? [{ t0: Math.min.apply(null, ys) + 'Q1', t1: Math.max.apply(null, ys) + 'Q4', label: r.when }] : [];
    };
    const pR = D.panel(g, { span: 'c12', title: '공정 전환 일정', sub: road.length + '건, 분기', src: D.uniq(road.map((r) => r.src)).slice(0, 8).join('·') });
    /* 타임라인 이름 → 아래 그림 카드. 카드가 다른 구분으로 걸러져 있으면 그 구분으로 바꾼 뒤 이동 */
    let showLane = null;
    const goFig = (r) => {
      let n = document.getElementById('fig-' + r.id);
      if (!n && showLane) { showLane(laneOf(r)); n = document.getElementById('fig-' + r.id); }
      if (n) n.scrollIntoView({ block: 'center' });
    };
    if (road.length) {
      const today = (d.generated || d.asof || '2026-12-01').slice(0, 10);
      const y0 = +today.slice(0, 4);
      const qNow = y0 + 'Q' + (Math.floor((+today.slice(5, 7) - 1) / 3) + 1);
      const all = road.flatMap(msOf);
      const qi = (s) => { const m = /^(\d{4})Q([1-4])$/.exec(String(s)); return m ? +m[1] * 4 + +m[2] - 1 : null; };
      const lo = qi(qNow) - 1;
      const qk = (s) => { const m = /^(\d{4})Q([1-4])$/.exec(String(s)); return m ? m[1] + '년 ' + m[2] + '분기' : String(s); };
      const hi = Math.min(qi(qNow) + 12, Math.max.apply(null, all.map((m) => qi(m.t1 || m.t0)).filter(D.ok).concat([qi(qNow) + 8])));
      const qs = (i) => Math.floor(i / 4) + 'Q' + ((i % 4) + 1);
      const ax = D.qAxis(qs(lo), qs(hi), today);
      const lg = el('div', 'td-gl');
      [['hot', '양산·램프'], ['', '샘플·증설·도입'], ['plan', '계획']].forEach(([c, t]) => { const x = el('span'); x.appendChild(el('i', c)); x.appendChild(document.createTextNode(t)); lg.appendChild(x); });
      lg.appendChild(el('span', null, '이름을 누르면 아래 그림으로 이동'));
      pR.appendChild(lg);
      const rows = [];
      LANES.forEach((ln) => {
        const items = road.filter((r) => laneOf(r) === ln);
        if (!items.length) return;
        rows.push({ _grp: ln });
        items.forEach((r) => {
          /* 축 시작 전에 끝난 일정은 막대로 그리지 않고 시점을 붙여 메모로 */
          const msAll = msOf(r);
          const ms = msAll.filter((m) => { const q = qi(m.t1 || m.t0); return q === null || q >= lo; });
          const past = msAll.filter((m) => ms.indexOf(m) < 0).map((m) => qk(m.t1 || m.t0) + ' ' + m.label);
          rows.push({
            label: r.title, sub: (r.steps || []).map((c) => stepName[c] || c).join(' · '),
            onClick: () => goFig(r),
            bars: ms.map((m, i) => ({
              r0: Math.max(0, ax.pos(m.t0)), r1: Math.min(ax.n, ax.pos(m.t1 || m.t0) + 1),
              title: m.label, text: i === 0 ? r.what : null, tag: m.kind || null,
              tone: m.kind === '계획' ? 'plan' : m.kind === '양산' || m.kind === '램프' ? 'hot' : '',
              tip: [r.title, [{ label: r.when || '', value: '' }, { label: r.who || '', value: '' }]],
            })),
            note: (ms.length ? past.concat([r.t_note]) : past.concat([r.t_note || r.when, r.what])).filter(Boolean).join(' · ') || null,
          });
        });
      });
      D.gantt(pR, { cols: ax.cols, now: ax.now, rows, labelW: 168, minSpan: 2, colMin: 84, corner: '전환 항목 · 관련 공정' });
    } else D.empty(pR);

    /* 공정 단계별 묶음: 전환 일정이 걸린 단계부터 */
    const pP = D.panel(g, { span: 'c5', title: '공정 단계별 묶음 멀티플·예상이익', sub: vsub, src: vsrc });
    let pick = null;
    const pL = D.panel(g, { span: 'c7', title: '단계별 종목', sub: ssub, src: vsrc });
    const lbody = el('div');
    const drawStep = () => {
      D.clear(lbody);
      const p = proc.find((x) => x.code === pick);
      if (!p) { D.empty(lbody); return; }
      D.table(lbody, D.scols({ drop: ['op1', 'pos52'] }), p.rows || [], { rowTip: D.valTip });
    };
    if (proc.length) {
      const rows = proc.map((p) => Object.assign({ code: p.code, step: p.step, grp: p.grp, n: (p.rows || []).length, rm: rmCount[p.code] || 0, d1: (p.avg || {}).d1 }, D.vagg(p.rows)))
        .sort((a, b) => b.rm - a.rm || (D.ok(b.g) ? b.g : -999) - (D.ok(a.g) ? a.g : -999));
      D.table(pP, [
        { k: 'step', label: '공정 단계', t: 'text' },
        { k: 'n', label: '종목', t: 'num', sort: false },
        { k: 'rm', label: '전환 일정', t: 'mbar', fmt: (v) => (v ? v + '건' : '–'), hi: (r) => r.rm > 0 },
        { k: 'd1', label: '1일', t: 'pct' },
      ].concat(D.vaggCols()), rows);
      pick = rows[0].code;
      const seg = D.seg(pL, rows.map((r) => ({ key: r.code, label: r.step })), pick, (k) => { pick = k; drawStep(); });
      seg.classList.add('wrap');
      seg.style.marginBottom = '6px';
      pL.appendChild(lbody);
      drawStep();
    } else { D.empty(pP); D.empty(pL); }

    /* 기술별 전후 변화와 핵심 원리: 길어서 맨 끝에 둔다 */
    if (road.length) {
      const pG = D.panel(g, { span: 'c12', title: '기술별 전후 변화와 핵심 원리', sub: '전 → 후, 빨강 = 바뀌는 부분 · 관련 공정은 자체 분류', src: '자체 작성' });
      const gbody = el('div', 'td-figs');
      /* 구분 하나씩 본다. 전체는 단추로 */
      const lanesOn = LANES.filter((ln) => road.some((r) => laneOf(r) === ln));
      let lane = lanesOn[0] || '전체';
      const drawFigs = () => {
        D.clear(gbody);
        road.filter((r) => lane === '전체' || laneOf(r) === lane).forEach((r) => D.figcard(gbody, {
          id: r.id, title: r.title, tag: laneOf(r), when: r.when, what: r.what, why: null,
          chips: (r.steps || []).map((c) => ({ label: stepName[c] || c, hot: true })), chipLabel: '관련 공정',
          extra: [{ k: '소부장', v: r.step_note }, { k: '주체', v: r.who }], src: r,
        }));
      };
      const segN = D.seg(pG._ctl, lanesOn.map((k) => ({ key: k, label: k + ' ' + road.filter((r) => laneOf(r) === k).length })).concat([{ key: '전체', label: '전체 ' + road.length }]), lane, (k) => { lane = k; drawFigs(); });
      showLane = (ln) => {
        lane = ln;
        segN.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === ln)));
        drawFigs();
      };
      pG.appendChild(gbody);
      drawFigs();
    }

    return [
      '원천: 수출물가지수 한국은행 / 수출액·단가 관세청(HS 854232) / CAPEX·엔비디아 매출 SEC 공시 / TSMC 매출 회사 자료 / 세계 반도체 판매 WSTS / 전력 요금 EIA',
      '토큰 가격: OpenRouter 공개 가격, 가중 평균 = 입력 3 : 출력 1 / 현물가: TrendForce 공개 화면',
      '지표 모아보기: 전기 대비 = 직전 발표 주기(일·월·분기) 대비 / 밸류체인 지수 = 층별 동일가중, 1일·1달은 구성 종목 단순평균',
      '분기 표기: 회계 분기의 가운데 날짜가 속한 달력 분기 / 묶음 멀티플: 구성 종목 중앙값 / 관련 공정·소부장 연결: 자체 분류',
    ];
  };
})();
