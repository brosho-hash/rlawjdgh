/* 탭 전환(주소의 #market·#semis·#bio), 자료 불러오기, 기준일·각주. */
(function () {
  'use strict';
  const VIEWS = {
    market: { file: 'data/market.json', extra: 'data/picks.json' },
    semis: { file: 'data/semis.json' },
    bio: { file: 'data/bio.json' },
  };
  const ORDER = ['market', 'semis', 'bio'];
  const state = {};
  let current = null;
  const $ = (id) => document.getElementById(id);
  const getJson = (u) => fetch(u, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });

  /* 탭 공용 자료: 멀티플·예상이익, 기술 그림. 없어도 화면은 뜬다. */
  const shared = Promise.all([getJson('data/valuation.json').catch(() => null), getJson('data/figs.json').catch(() => null)])
    .then(([v, f]) => { D.setVal(v); D.figs = f || {}; });

  function chrome(key) {
    const st = state[key] || {};
    const stamp = D.clear($('stamp'));
    const foot = D.clear($('foot'));
    stamp.removeAttribute('title');
    if (!st.data) return;
    const d = st.data;
    stamp.appendChild(D.el('b', null, d.asof || '–'));
    stamp.appendChild(document.createTextNode(' 기준'));
    if (d.generated) stamp.title = '수집 ' + String(d.generated).slice(5, 16).replace('T', ' ');
    const miss = D.uniq((d.errors || []).map((e) => e.name));
    if (miss.length) foot.appendChild(D.el('div', 'td-miss', '이번 수집 누락: ' + miss.join(', ')));
    /* 아직 [용어, 정의]로 바꾸지 않은 탭의 글 한 줄은 '참고'로 받는다 */
    const defs = (st.notes || []).map((n) => (typeof n === 'string' ? ['참고', n] : n)).concat(D.valNote());
    if (d.intraday_dropped) defs.push(['장중 수집', d.intraday_dropped + '개 종목·지수는 직전 거래일 종가']);
    D.defs(foot, defs);
  }

  async function show(key) {
    if (!VIEWS[key]) key = 'market';
    current = key;
    ORDER.forEach((k) => {
      const on = k === key;
      const tab = $('tab-' + k);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      $('view-' + k).classList.toggle('on', on);
    });
    const st = state[key] || (state[key] = {});
    const root = $('view-' + key);
    if (!st.started) {
      st.started = true;
      D.clear(root).appendChild(D.el('div', 'td-load', '불러오는 중'));
      try {
        const v = VIEWS[key];
        const [d, x] = await Promise.all([getJson(v.file), v.extra ? getJson(v.extra).catch(() => null) : Promise.resolve(null), shared]);
        st.data = d;
        D.clear(root);
        st.notes = window.TD[key](root, d, x) || [];
      } catch (e) {
        st.started = false;
        D.clear(root);
        D.empty(root, '자료 불러오기 실패 (' + (e && e.message ? e.message : e) + ')');
        if (window.console) console.error(e);
      }
    }
    if (current === key) { chrome(key); D.redrawAll(); }
  }

  ORDER.forEach((k, i) => {
    const tab = $('tab-' + k);
    tab.addEventListener('click', () => { if (location.hash !== '#' + k) location.hash = k; else show(k); });
    tab.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const n = ORDER[(i + step + ORDER.length) % ORDER.length];
      $('tab-' + n).focus();
      location.hash = n;
    });
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(location.hash.slice(1) || 'market');
})();
