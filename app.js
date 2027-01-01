'use strict';
const SEC = ['Basic Science and Mathematics', 'Data Analysis and Interpretation', 'Logical Capability', 'Mental Reasoning'];
const RANGE = [[1, 30], [31, 60], [61, 80], [81, 100]];
const LEVELS = ['basic to moderate', 'moderate', 'moderate to difficult', 'advanced'];
const TESTS = 20, PER_Q = 1.2;                       // 120 minutes for 100 questions, kept the same in every shorter test
const app = document.getElementById('app'), dlg = document.getElementById('dlg');
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = s => s[0].toUpperCase() + s.slice(1);
const TOPIC_OF = Object.fromEntries(INDEX.map(t => [t.s, t]));
const RC = TOPIC_OF['reading-comprehension'];

/* ---------- storage ---------- */
const mem = {};
const store = {
  get(k, d) { try { const v = localStorage.getItem('sm.' + k); return v ? JSON.parse(v) : (k in mem ? mem[k] : d); } catch { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('sm.' + k, JSON.stringify(v)); } catch { /* kept in memory for this visit */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem('sm.' + k); } catch { /* memory copy is gone already */ } },
};
for (let n = 1; n <= TESTS; n++) for (const p of ['att.', 'exam.']) {   // results saved by the first version of this site
  const v = store.get(p + n); if (v) { if (!store.get(p + 'f' + n)) store.set(p + 'f' + n, v); store.del(p + n); }
}

/* ---------- papers ---------- */
function script(src, has) {
  if (has()) return Promise.resolve();
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok;
    s.onerror = () => no(new Error(`Could not load ${src}. Keep the data folder next to index.html.`));
    document.head.append(s);
  });
}
const mock = async n => { await script(`data/test-${String(n).padStart(2, '0')}.js`, () => window.MOCK && MOCK[n]); return MOCK[n]; };
const topic = async s => { await script(`data/topic-${s}.js`, () => window.TOPIC && TOPIC[s]); return TOPIC[s]; };

// f1 = full test 1, s1-0 = section 0 of test 1, t-average-2 = topic test 2, p3 = reading passage 3, r = revision
function info(id) {
  let m;
  if ((m = id.match(/^f(\d+)$/)) && m[1] >= 1 && m[1] <= TESTS) return { id, kind: 'full', title: `Mock Test ${m[1]}`, sub: cap(LEVELS[(m[1] - 1) / 5 | 0]), n: 100, back: '#/' };
  if ((m = id.match(/^s(\d+)-([0-3])$/)) && m[1] >= 1 && m[1] <= TESTS) return { id, kind: 'sec', title: `${SEC[m[2]]}: Test ${m[1]}`, sub: `Sectional test, ${LEVELS[(m[1] - 1) / 5 | 0]}. Same questions as Mock Test ${m[1]}.`, n: RANGE[m[2]][1] - RANGE[m[2]][0] + 1, back: '#/sectional' };
  if ((m = id.match(/^t-(.+)-(\d+)$/)) && TOPIC_OF[m[1]] && TOPIC_OF[m[1]].t[m[2] - 1]) { const t = TOPIC_OF[m[1]], [a, b] = t.t[m[2] - 1]; return { id, kind: 'topic', title: `${t.n}: Test ${m[2]}`, sub: m[2] > t.nf ? 'Topic test, questions taken from the 20 mock tests' : 'Topic test, new questions', n: b - a, back: t === RC ? '#/reading' : '#/topics' }; }
  if ((m = id.match(/^p(\d+)$/)) && RC.p[m[1] - 1]) { const p = RC.p[m[1] - 1]; return { id, kind: 'pass', title: `Passage ${m[1]}: ${p[0]}`, sub: `Reading passage, ${p[1].toLowerCase()}, ${p[2]}`, n: 5, back: '#/reading' }; }
  if (id === 'r' && store.get('rp')) return { id, kind: 'rev', title: 'Revision test', sub: 'Questions you answered wrongly', n: store.get('rp').q.length, back: '#/revision' };
  return null;
}
const mins = n => Math.round(n * PER_Q);
function regroup(qs, gs) {                             // number the shared passages and charts for this paper
  const g = []; let last = null;
  qs.forEach((q, i) => { if (q.g == null) { last = null; return; } if (last && last.i === q.g) last.to = i + 1; else g.push(last = { i: q.g, from: i + 1, to: i + 1, ...gs[q.g] }); });
  return g;
}
async function paper(id) {
  const P = info(id); let m;
  if (P.kind === 'full') { const T = await mock(id.slice(1)); return { ...P, q: T.q, g: T.g, secs: SEC.map((t, i) => ({ t, a: RANGE[i][0], b: RANGE[i][1], c: i + 1 })) }; }
  if (P.kind === 'sec') { m = id.slice(1).split('-'); const T = await mock(m[0]), [a, b] = RANGE[m[1]]; return { ...P, q: T.q.slice(a - 1, b), g: T.g.filter(g => g.from >= a && g.to <= b).map(g => ({ ...g, from: g.from - a + 1, to: g.to - a + 1 })), secs: [{ t: SEC[m[1]], a: 1, b: P.n, c: +m[1] + 1 }] }; }
  if (P.kind === 'rev') { const R = store.get('rp'); return { ...P, q: R.q, g: R.g, secs: [{ t: 'Revision', a: 1, b: P.n, c: 2 }] }; }
  const s = P.kind === 'pass' ? RC.s : id.match(/^t-(.+)-\d+$/)[1], D = await topic(s);
  const [a, b] = P.kind === 'pass' ? [(id.slice(1) - 1) * 5, id.slice(1) * 5] : TOPIC_OF[s].t[id.match(/(\d+)$/)[1] - 1];
  const q = D.q.slice(a, b);
  return { ...P, q, g: regroup(q, D.g), secs: [{ t: TOPIC_OF[s].n, a: 1, b: q.length, c: TOPIC_OF[s].sec + 1 }] };
}
const groupOf = (T, n) => T.g.find(g => n >= g.from && n <= g.to);
const hms = s => { s = Math.max(0, Math.round(s)); return `${s / 3600 | 0}:${[(s % 3600) / 60 | 0, s % 60].map(v => String(v).padStart(2, '0')).join(':')}`; };
const ms = s => s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
const fmt = third => (third / 3).toFixed(2).replace('-', '−');      // marks are kept in thirds, so −1/3 is exact
const when = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function mark(T, ans, a = 1, b = T.q.length) {
  let c = 0, w = 0;
  for (let n = a; n <= b; n++) if (ans[n] != null) ans[n] === T.q[n - 1].a ? c++ : w++;
  return { c, w, u: b - a + 1 - c - w, third: 3 * c - w };
}

/* ---------- routing ---------- */
let timerId = 0, E = null, drillStop = null;
const go = h => { if (location.hash === h) route(); else location.hash = h; };
addEventListener('hashchange', route);
async function route() {
  clearInterval(timerId); leaveQuestion(); E = null;
  if (drillStop) { drillStop(); drillStop = null; }
  if (dlg.open) dlg.close();
  const [, page = '', id = '', k] = location.hash.split('/');
  try {
    if (page === 'test' && info(id)) return store.get('exam.' + id) ? await exam(id) : instructions(id);
    if (page === 'result' && info(id)) return await result(id, k);
    ({ sectional, topics, reading, analysis, revision, drills, pattern }[page] || full)();
    scrollTo(0, 0);
  } catch (e) {
    app.innerHTML = `<main class="wrap"><h2>Something went wrong</h2><p>${esc(e.message)}</p><p class="acts left"><button class="btn" data-go="#/">All tests</button></p></main>`;
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) return go(b.dataset.go);
  const im = e.target.closest('.ctx img');               // open a chart at full size
  if (!im || dlg.open) return;
  dlg.className = 'pic';
  dlg.innerHTML = `<div class="picwrap" tabindex="0"><img src="${im.getAttribute('src')}" alt="${esc(im.alt)}"></div><div class="acts"><button class="btn">Close</button></div>`;
  dlg.querySelector('button').onclick = () => dlg.close();
  dlg.showModal();
});

/* ---------- pages ---------- */
const NAV = [['#/', 'Tests'], ['#/analysis', 'Analysis'], ['#/revision', 'Revision'], ['#/drills', 'CBAT drills'], ['#/pattern', 'Pattern and syllabus']];
const KINDS_OF_TEST = [['#/', 'Full tests'], ['#/sectional', 'Sectional tests'], ['#/topics', 'Topic tests'], ['#/reading', 'Reading comprehension']];
const COUNT = 2000 + INDEX.reduce((a, t) => a + t.f, 0);
function shell(nav, body, sub) {
  document.title = 'Station Master Mock Tests';
  const link = ([h, t], on) => `<a href="${h}"${on ? ' aria-current="page"' : ''}>${t}</a>`;
  app.innerHTML = `<header class="sign"><div><h1>Mock Test Series</h1><p><span>RRB Station Master 2026, CEN 08/2026</span><span>${COUNT.toLocaleString('en-IN')} questions, full, sectional and topic tests</span></p></div></header>
    <nav class="nav" aria-label="Main"><div>${NAV.map(n => link(n, n[0] === nav)).join('')}</div></nav>
    <main class="wrap">${sub ? `<nav class="kinds" aria-label="Kind of test">${KINDS_OF_TEST.map(n => link(n, n[0] === sub)).join('')}</nav>` : ''}${body}</main>`;
}
function status(id) {
  const x = store.get('exam.' + id), att = store.get('att.' + id, []), n = info(id).n;
  if (x) return x.end > Date.now() ? { c: 'on', note: `In progress, ${hms((x.end - Date.now()) / 1000)} left`, act: 'Resume' } : { c: 'on', note: 'Time is over', act: 'See result' };
  if (att.length) { const best = Math.max(...att.map(a => a.third)); return { c: 'done', best, note: `Best ${fmt(best)} of ${n}, ${att.length} attempt${att.length > 1 ? 's' : ''}`, act: 'Retake', res: 1 }; }
  return { c: '', note: 'Not taken yet', act: 'Start' };
}
const stop = (id, name, extra = '') => { const s = status(id); return `<li class="${s.c}"><div><h3>${name}</h3><p>${extra}${s.note}</p></div><div class="row">${s.res ? `<button class="btn" data-go="#/result/${id}">Result</button>` : ''}<button class="btn${s.c === 'on' ? ' pri' : ''}" data-go="#/test/${id}" aria-label="${s.act} ${name}">${s.act}</button></div></li>`; };
const line = (title, items) => `<section><h2>${title}</h2><ol class="line">${items.join('')}</ol></section>`;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

function full() {
  shell('#/', `<div class="cols">${LEVELS.map((l, i) => line(`Tests ${i * 5 + 1} to ${i * 5 + 5}: ${l}`, range(i * 5 + 1, i * 5 + 5).map(n => stop('f' + n, `Mock Test ${n}`)))).join('')}</div>`, '#/');
}
function sectional() {
  const open = store.get('secopen', 0);
  shell('#/', `<p class="lead">Each sectional test is one section of a full mock test, with its own clock. Take the full test first if you want its questions to be new to you.</p>
    <div class="filters" id="sf">${SEC.map((s, i) => `<button class="btn" data-i="${i}" aria-pressed="${i === open}">${s}</button>`).join('')}</div>
    <p class="lead">${RANGE[open][1] - RANGE[open][0] + 1} questions in ${mins(RANGE[open][1] - RANGE[open][0] + 1)} minutes</p>
    <div class="cols">${LEVELS.map((l, i) => line(`Tests ${i * 5 + 1} to ${i * 5 + 5}: ${l}`, range(i * 5 + 1, i * 5 + 5).map(n => stop(`s${n}-${open}`, `Sectional Test ${n}`)))).join('')}</div>`, '#/sectional');
  $('sf').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { store.set('secopen', +b.dataset.i); sectional(); } };
}
const pills = t => t.t.map(([a, b], i) => { const id = `t-${t.s}-${i + 1}`, s = status(id); return `<button class="pill ${s.c}" data-go="#/test/${id}" aria-label="${t.n} test ${i + 1}, ${s.note}" title="${b - a} questions. ${s.note}"><b>${i + 1}</b>${s.best != null ? `<small>${Math.round(s.best / 3 / (b - a) * 100)}%</small>` : s.c === 'on' ? '<small>Resume</small>' : `<small>${b - a} Q</small>`}</button>`; }).join('');
const topicRow = t => `<li><div><h3>${t.n}</h3><p>${t.f ? `${t.f} new questions, ` : ''}${t.c - t.f} from the mock tests</p></div><div class="pills">${pills(t)}</div></li>`;
function topics() {
  shell('#/', `<p class="lead">Topics follow the CEN 08/2026 syllabus. Choose a test number to begin. The last tests in each topic use questions from the 20 mock tests.</p>
    ${SEC.map((s, i) => `<section class="tsec" style="--c:var(--s${i + 1})"><h2>${s}</h2><ul class="tlist">${INDEX.filter(t => t.sec === i).map(topicRow).join('')}</ul></section>`).join('')}`, '#/topics');
}
function reading() {
  const th = ['All', ...new Set(RC.p.map(p => p[1]))], f = store.get('rctheme', 'All');
  shell('#/', `<p class="lead">${RC.p.length} new passages with five questions each, in the style of railway, SSC, banking and aptitude papers. They are practice passages, not past papers.</p>
    <section class="tsec" style="--c:var(--s3)"><h2>Mixed reading tests</h2><ul class="tlist">${topicRow(RC)}</ul></section>
    <section><h2>One passage at a time</h2><div class="filters" id="rf">${th.map(t => `<button class="btn" data-t="${t}" aria-pressed="${t === f}">${t}</button>`).join('')}</div>
    <div class="cols">${['easy', 'moderate', 'difficult'].map(l => { const it = RC.p.map((p, i) => [p, i + 1]).filter(([p]) => p[2] === l && (f === 'All' || p[1] === f)); return it.length ? line(cap(l), it.map(([p, i]) => stop('p' + i, `${i}. ${p[0]}`, `${p[1]}. `))) : ''; }).join('')}</div></section>`, '#/reading');
  $('rf').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { store.set('rctheme', b.dataset.t); const y = scrollY; reading(); scrollTo(0, y); } };
}

/* ---------- analysis ---------- */
const allIds = () => [...range(1, TESTS).flatMap(n => ['f' + n, ...[0, 1, 2, 3].map(i => `s${n}-${i}`)]), ...INDEX.flatMap(t => t.t.map((_, i) => `t-${t.s}-${i + 1}`)), ...RC.p.map((_, i) => 'p' + (i + 1)), 'r'];
function analysis() {
  const A = allIds().flatMap(id => store.get('att.' + id, []).map(a => ({ ...a, id }))).sort((a, b) => a.at - b.at);
  if (!A.length) return shell('#/analysis', '<h2>Your analysis</h2><p class="lead">Finish a test to see your scores, section accuracy and weak topics here.</p><button class="btn pri" data-go="#/">Choose a test</button>');
  const tp = {}; let c = 0, w = 0, used = 0;
  for (const a of A) { used += a.used; for (const [k, v] of Object.entries(a.tp || {})) { const t = tp[k] ||= [0, 0, 0]; v.forEach((x, i) => { t[i] += x; }); c += v[0]; w += v[1]; } }
  const pct = (a, b) => a + b ? a / (a + b) * 100 : null, show = p => p == null ? 'None' : p.toFixed(0) + '%';
  const F = A.filter(a => a.id[0] === 'f').slice(-12);
  const rows = Object.entries(tp).filter(([k, v]) => TOPIC_OF[k] && v[0] + v[1]).sort((a, b) => pct(...a[1]) - pct(...b[1]));
  const bar = (p, cl = '') => `<span class="meter ${cl}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></span>`;
  shell('#/analysis', `<h2>Your analysis</h2><div class="score num"><div><span>Tests finished</span><b>${A.length}</b></div><div><span>Questions answered</span><b>${c + w}</b></div><div><span>Accuracy</span><b>${show(pct(c, w))}</b></div><div><span>Average full test score</span><b>${F.length ? fmt(F.reduce((s, a) => s + a.third, 0) / F.length) : 'None yet'}</b></div><div><span>Time in tests</span><b>${hms(used)}</b></div></div>
    ${F.length ? `<section><h2>Full test scores, latest ${F.length}</h2><table class="num"><tr><th>Test</th><th>Date</th><th class="grow">Score out of 100</th><th></th></tr>${F.map(a => `<tr><td>Mock ${a.id.slice(1)}</td><td>${when(a.at)}</td><td>${bar(a.third / 3)}</td><td class="r">${fmt(a.third)}</td></tr>`).join('')}</table></section>` : ''}
    <section><h2>Accuracy by section</h2><table class="num"><tr><th>Section</th><th class="grow">Accuracy</th><th></th><th class="r">Answered</th></tr>${SEC.map((s, i) => { const v = INDEX.filter(t => t.sec === i).reduce((x, t) => { const y = tp[t.s] || [0, 0]; return [x[0] + y[0], x[1] + y[1]]; }, [0, 0]), p = pct(...v); return `<tr><td>${s}</td><td>${bar(p || 0)}</td><td class="r">${show(p)}</td><td class="r">${v[0] + v[1]}</td></tr>`; }).join('')}</table></section>
    <section><h2>Topics, weakest first</h2><div class="scroll"><table class="num"><tr><th>Topic</th><th class="grow">Accuracy</th><th></th><th class="r">Right</th><th class="r">Wrong</th><th class="r">Blank</th><th></th></tr>${rows.map(([k, v]) => { const t = TOPIC_OF[k], nx = t.t.findIndex((_, i) => !store.get(`att.t-${k}-${i + 1}`)) + 1 || 1; return `<tr><td>${t.n}</td><td>${bar(pct(...v))}</td><td class="r">${show(pct(...v))}</td><td class="r">${v[0]}</td><td class="r">${v[1]}</td><td class="r">${v[2]}</td><td class="r"><a href="#/test/t-${k}-${nx}">Practise</a></td></tr>`; }).join('')}</table></div></section>`);
}

/* ---------- revision ---------- */
function revision() {
  const R = Object.entries(store.get('rev', {})), by = {};
  for (const [, r] of R) (by[r.q.k] ||= []).push(r);
  if (!R.length) return shell('#/revision', '<h2>Revision</h2><p class="lead">Every question you answer wrongly is kept here until you answer it correctly in a later test.</p><button class="btn pri" data-go="#/">Choose a test</button>');
  shell('#/revision', `<h2>Revision</h2><p class="lead">${R.length} question${R.length > 1 ? 's' : ''} to get right. A question leaves this list when you answer it correctly in any test.</p>
    <button class="btn pri" data-k="">Test me on ${Math.min(20, R.length)} of them</button>
    <ul class="tlist" style="margin-top:22px">${Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([k, v]) => `<li><div><h3>${TOPIC_OF[k] ? TOPIC_OF[k].n : 'Other'}</h3><p>${v.length} question${v.length > 1 ? 's' : ''}</p></div><button class="btn" data-k="${k}">Revise</button></li>`).join('')}</ul>`);
  app.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => startRevision(b.dataset.k); });
}
function startRevision(k) {
  let L = Object.values(store.get('rev', {})).filter(r => !k || r.q.k === k);
  L = L.map(r => [Math.random(), r]).sort((a, b) => a[0] - b[0]).slice(0, 20).map(x => x[1]);
  L.sort((a, b) => (a.g ? a.g.title : '').localeCompare(b.g ? b.g.title : ''));
  const gs = [], q = L.map(r => { if (!r.g) return { ...r.q, g: undefined }; let i = gs.findIndex(g => g.title === r.g.title && g.html === r.g.html && g.img === r.g.img); if (i < 0) i = gs.push(r.g) - 1; return { ...r.q, g: i }; });
  store.set('rp', { q, g: regroup(q, gs) }); store.del('exam.r'); store.del('att.r');
  go('#/test/r');
}
function remember(T, ans) {
  const rev = store.get('rev', {});
  T.q.forEach((q, i) => {
    const a = ans[i + 1]; if (a == null) return;
    delete rev[q.id];
    if (a !== q.a) { const g = groupOf(T, i + 1); rev[q.id] = { q: { ...q, g: undefined }, g: g ? { title: g.title, html: g.html, img: g.img, alt: g.alt } : null }; }
  });
  store.set('rev', Object.fromEntries(Object.entries(rev).slice(-300)));
}

/* ---------- pattern and syllabus ---------- */
function pattern() {
  const syl = [['Number System, LCM and HCF, Ratio and Proportion, Averages, Percentages, Profit, Loss and Discount, Time, Speed and Distance, Power and Work, Algebra, Linear Equations, Arithmetic Progression, Geometry and Trigonometry, Area and Volume, basic Probability and Statistics.', 'Units and Measurements, Mass, Weight and Density, Work, Power and Energy, Kinetic Energy, Friction, Speed and Velocity, Relative Velocity, Heat and Temperature, Basic Electricity, Levers and Simple Machines.'],
    ['Multi-source data, drawing inferences from text, tables, charts and graphs, scatter plots, pie charts, statistical curves, Venn diagrams, data sufficiency and data arrangement.'],
    ['Binary Logic, Syllogism, Clocks and Calendars, Assumptions, Blood Relations, Family Tree and logic-based puzzles.', 'English reading comprehension: main idea, supporting idea, application, logical structure and style, on passages from history, society, literature, science, environment, abstract topics, mythology, technology and culture.'],
    ['Analogy, Series Completion, Coding and Decoding, Ranking and Arrangements.']];
  shell('#/pattern', `<h2>Exam pattern, CEN 08/2026</h2><div class="scroll"><table class="num"><tr><th>Section</th><th class="r">Questions</th><th class="r">Marks</th></tr>${SEC.map((s, i) => `<tr><td>${s}</td><td class="r">${RANGE[i][1] - RANGE[i][0] + 1}</td><td class="r">${RANGE[i][1] - RANGE[i][0] + 1}</td></tr>`).join('')}<tr><td><b>Total, 120 minutes</b></td><td class="r"><b>100</b></td><td class="r"><b>100</b></td></tr></table></div>
    <ul class="plain"><li>One computer-based test, then the aptitude test (CBAT), document check and medical examination.</li><li>A right answer earns 1 mark and a wrong answer loses 1/3 mark.</li><li>Minimum qualifying marks: UR and EWS 40%, OBC (NCL) and SC 30%, ST 25%.</li><li>CBAT: a T-score of at least 42 in every battery, with no negative marking.</li><li>Merit: 70% from the computer-based test and 30% from the CBAT.</li><li>The section split is described as indicative, so the actual paper may differ a little.</li></ul>
    <h2>Syllabus</h2>${SEC.map((s, i) => `<section class="tsec" style="--c:var(--s${i + 1})"><h2>${s}</h2>${syl[i].map(p => `<p class="syl">${p}</p>`).join('')}</section>`).join('')}
    <button class="btn pri" data-go="#/topics">Practise by topic</button>
    <p class="lead" style="margin-top:26px">Collected on 1 January 2027 from <a href="https://www.karmasandhan.com/rrb-station-master-syllabus-2026/" target="_blank" rel="noopener">Karmasandhan</a> and <a href="https://www.oliveboard.in/blog/railway-station-master-syllabus/" target="_blank" rel="noopener">Oliveboard</a>. Confirm the details in the official notification on your RRB website.</p>`);
}

/* ---------- CBAT drills ---------- */
const DR = [['find', 'Number search', 'Find 1 to 25 in order, as fast as you can.', 's'], ['same', 'Quick checking', 'Decide whether two codes are the same. You have 60 seconds.', ''], ['order', 'Signal memory', 'Watch a sequence of signals and repeat it. It grows by one each round.', '']];
const ri = n => Math.floor(Math.random() * n);
function drills() {
  const best = store.get('drill', {});
  shell('#/drills', `<h2>CBAT drills</h2><p class="lead">Short exercises for attention, checking speed and memory. The notification does not publish the test batteries, so these are general practice and not copies of the real test. RDSO gives official guidance in its Psychology Candidate's Corner.</p>
    <ul class="tlist">${DR.map(([k, t, d, un]) => `<li><div><h3>${t}</h3><p>${d}${best[k] != null ? ` Best: ${best[k]}${un && ' s'}` : ''}</p></div><button class="btn" data-d="${k}">Start</button></li>`).join('')}</ul><div id="arena" class="arena" aria-live="polite"></div>`);
  app.querySelectorAll('[data-d]').forEach(b => { b.onclick = () => { if (drillStop) drillStop(); drillStop = null; play[b.dataset.d]($('arena')); $('arena').scrollIntoView({ block: 'center' }); }; });
}
function drillEnd(k, v, text, lower) {
  const b = store.get('drill', {}); if (b[k] == null || (lower ? v < b[k] : v > b[k])) { b[k] = v; store.set('drill', b); }
  drillStop = null; $('arena').innerHTML = `<p class="bigp">${text}</p><button class="btn pri" id="again">Play again</button> <button class="btn" id="fin">Finish</button>`;
  $('again').onclick = () => play[k]($('arena')); $('fin').onclick = drills;
}
const play = {
  find(el) {
    const n = range(1, 25).map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), t0 = Date.now(); let want = 1;
    el.innerHTML = `<p class="bigp">Find <b id="want">1</b></p><div class="g5">${n.map(x => `<button class="btn">${x}</button>`).join('')}</div>`;
    el.querySelector('.g5').onclick = e => { const b = e.target.closest('button'); if (!b || +b.textContent !== want) return; b.disabled = true; if (want++ === 25) { const s = +((Date.now() - t0) / 1000).toFixed(1); return drillEnd('find', s, `Finished in ${s} seconds.`, true); } $('want').textContent = want; };
  },
  same(el) {
    const CH = 'ABCDEFGHKLMNPRSTUVXYZ2345678'; let ok = 0, bad = 0, same; const end = Date.now() + 60000;
    el.innerHTML = '<p>Time left <b id="tl">60</b> s</p><p class="codes" id="cd"></p><button class="btn" id="ys">Same</button> <button class="btn" id="no">Different</button>';
    const next = () => { const a = Array.from({ length: 7 }, () => CH[ri(CH.length)]), b = [...a]; same = Math.random() < .5; if (!same) { const i = ri(7); let c; do c = CH[ri(CH.length)]; while (c === a[i]); b[i] = c; } $('cd').innerHTML = `${a.join('')}<br>${b.join('')}`; };
    const pick = v => { v === same ? ok++ : bad++; next(); }; $('ys').onclick = () => pick(true); $('no').onclick = () => pick(false); next();
    const t = setInterval(() => { const l = Math.ceil((end - Date.now()) / 1000); if (l <= 0) { clearInterval(t); return drillEnd('same', ok - bad, `${ok} right and ${bad} wrong. Score ${ok - bad}.`); } $('tl').textContent = l; }, 250);
    drillStop = () => clearInterval(t);
  },
  order(el) {
    const C = [['Red', '#c8371f'], ['Yellow', '#ffd21f'], ['Green', '#0b7a4a'], ['White', '#fff']], seq = [0, 0, 0].map(() => ri(4)); let live = true, tm; drillStop = () => { live = false; clearTimeout(tm); };
    const round = () => {
      el.innerHTML = '<p class="bigp" id="ms">Watch</p><div class="lamp" id="lp"></div><div class="row" id="bt"></div>'; let i = 0;
      const flash = () => { if (!live) return; if (i === seq.length) return ask(); const c = C[seq[i++]]; $('lp').style.background = c[1]; $('lp').textContent = c[0]; tm = setTimeout(() => { if (!live) return; $('lp').style.background = ''; $('lp').textContent = ''; tm = setTimeout(flash, 250); }, 750); };
      tm = setTimeout(flash, 500);
    };
    const ask = () => { let i = 0; $('ms').textContent = `Repeat the ${seq.length} signals`; $('bt').innerHTML = C.map((c, k) => `<button class="btn" data-c="${k}"><i class="dot" style="background:${c[1]}"></i>${c[0]}</button>`).join(''); $('bt').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; if (+b.dataset.c !== seq[i]) { const s = seq.length - 1; return drillEnd('order', s < 3 ? 0 : s, s < 3 ? 'Not quite. Try again.' : `You remembered ${s} signals.`); } $('ms').textContent = `${++i} of ${seq.length}`; if (i === seq.length) { seq.push(ri(4)); round(); } }; };
    round();
  },
};

/* ---------- instructions ---------- */
function instructions(id) {
  const P = info(id), F = P.kind === 'full';
  document.title = `${P.title}: instructions`;
  app.innerHTML = `<main class="wrap"><form class="sheet"><h1>${P.title}</h1><p class="mute">${P.sub}</p>
  <div class="score num"><div><span>Questions</span><b>${P.n}</b></div><div><span>Minutes</span><b>${mins(P.n)}</b></div><div><span>Right answer</span><b>+1</b></div><div><span>Wrong answer</span><b>−1/3</b></div></div>
  ${F ? `<h2>Sections</h2><table><tr><th>Section</th><th class="r">Questions</th><th class="r">Marks</th></tr>${SEC.map((s, i) => `<tr><td>${s}</td><td class="r">${RANGE[i].join('–')}</td><td class="r">${RANGE[i][1] - RANGE[i][0] + 1}</td></tr>`).join('')}</table>` : ''}
  <h2>Instructions</h2><ol>
  <li>The clock starts when you press “I am ready to begin”. The test submits itself when time runs out.</li>
  <li>The clock keeps running if you close or refresh the page. Open the test again in the same browser to continue with your answers.</li>
  <li>A question left blank loses nothing.</li>
  <li>Your choice is saved as soon as you select it. “Clear response” removes it.</li>
  <li>You can answer the questions in any order${F ? ' and move freely between sections' : ''}.</li>
  <li>Questions that are answered and marked for review are counted in your score.</li></ol>
  <h2>Question palette</h2><div class="legend">${legend()}</div>
  <h2><label for="nm">Candidate name (optional)</label></h2><input class="name" id="nm" maxlength="40" autocomplete="name" value="${esc(store.get('name', ''))}">
  <label class="agree"><input type="checkbox" id="ok"><span>I have read and understood the instructions.</span></label>
  <div class="acts left"><button class="btn pri" id="begin" disabled>I am ready to begin</button><button type="button" class="btn" data-go="${P.back}">Go back</button></div></form></main>`;
  scrollTo(0, 0);
  const f = app.querySelector('form'), b = $('begin');
  $('ok').onchange = e => { b.disabled = !e.target.checked; };
  f.onsubmit = async e => {
    e.preventDefault(); b.disabled = true;
    store.set('name', $('nm').value.trim());
    const fs = document.documentElement.requestFullscreen?.();
    if (fs) fs.catch(() => {});
    try { await paper(id); } catch (err) { alert(err.message); b.disabled = false; return; }
    const now = Date.now();
    store.set('exam.' + id, { start: now, end: now + mins(P.n) * 60000, cur: 1, ans: {}, seen: { 1: 1 }, mk: {}, time: {} });
    exam(id);
  };
}
const KINDS = [['', 'Not visited'], ['na', 'Not answered'], ['an', 'Answered'], ['mk', 'Marked for review'], ['am', 'Answered and marked for review']];
const legend = c => KINDS.map(([k, t]) => `<div><span class="chip ${k}">${c ? c[k] : ''}</span>${t}</div>`).join('');
const kind = (x, n) => { const a = x.ans[n] != null; return x.mk[n] ? (a ? 'am' : 'mk') : a ? 'an' : x.seen[n] ? 'na' : ''; };
function counts(x, a, b) { const c = { '': 0, na: 0, an: 0, mk: 0, am: 0 }; for (let n = a; n <= b; n++) c[kind(x, n)]++; return c; }

/* ---------- exam ---------- */
async function exam(id) {
  const x = store.get('exam.' + id), T = await paper(id), N = T.q.length;
  if (x.end <= Date.now()) { finish(T, x); return; }
  E = { T, x, since: Date.now() };
  document.title = T.title;
  document.documentElement.style.setProperty('--fs', store.get('zoom', 17) + 'px');
  app.innerHTML = `<div class="exam"><header class="bar"><h1>${T.title}</h1>
    <span class="zoom"><button data-z="-1" aria-label="Smaller text">A−</button> <button data-z="1" aria-label="Larger text">A+</button></span>
    <span class="timer">Time left<b id="clock"></b></span><button class="btn ptog" id="ptog">Questions</button></header>
    <nav class="tabs" aria-label="Sections">${T.secs.map((s, i) => `<button data-sec="${i}" style="--c:var(--s${s.c})">${s.t}</button>`).join('')}</nav>
    <main class="main"><div class="qhead"><b id="qn"></b><span class="mute">+1 right, −1/3 wrong</span></div><div class="body" id="body"></div></main>
    <footer class="foot"><button class="btn" id="mark">Mark for review and next</button><button class="btn" id="clear">Clear response</button><span class="sp"></span>
    <button class="btn" id="prev">Previous</button><button class="btn pri" id="next">Save and next</button></footer>
    <aside class="side" id="side"><div class="who">${esc(store.get('name', '') || 'Candidate')}</div><div class="counts" id="counts"></div><h2 id="sname"></h2>
    <div class="grid" id="grid"></div><div class="sub"><button class="btn go" id="submit">Submit test</button></div></aside></div>`;
  app.querySelectorAll('[data-sec]').forEach(b => { b.onclick = () => show(T.secs[b.dataset.sec].a); });
  app.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => { const v = Math.min(24, Math.max(14, store.get('zoom', 17) + +b.dataset.z)); store.set('zoom', v); document.documentElement.style.setProperty('--fs', v + 'px'); }; });
  const step = d => show((x.cur - 1 + d + N) % N + 1);
  $('next').onclick = () => { delete x.mk[x.cur]; step(1); };
  $('mark').onclick = () => { x.mk[x.cur] = 1; step(1); };
  $('prev').onclick = () => step(-1);
  $('clear').onclick = () => { delete x.ans[x.cur]; delete x.mk[x.cur]; app.querySelectorAll('.opt input').forEach(i => { i.checked = false; }); save(); palette(); };
  $('grid').onclick = e => { const b = e.target.closest('[data-q]'); if (b) show(+b.dataset.q); };
  $('ptog').onclick = e => { e.stopPropagation(); $('side').classList.toggle('open'); };
  app.querySelector('.main').onclick = () => $('side').classList.remove('open');
  $('submit').onclick = askSubmit;
  $('body').onchange = e => { if (e.target.name === 'o') { x.ans[x.cur] = +e.target.value; save(); palette(); } };
  show(Math.min(x.cur, N));
  const tick = () => {
    const left = (x.end - Date.now()) / 1000;
    $('clock').textContent = hms(left);
    app.querySelector('.timer').classList.toggle('low', left <= Math.min(300, N * 7));
    if (left <= 0) { leaveQuestion(); finish(T, x, true); }
  };
  tick(); timerId = setInterval(tick, 500);
}
const save = () => store.set('exam.' + E.T.id, E.x);
function leaveQuestion() {      // adds the time spent on the open question
  if (!E) return;
  const now = Math.min(Date.now(), E.x.end);
  E.x.time[E.x.cur] = (E.x.time[E.x.cur] || 0) + Math.max(0, now - E.since) / 1000;
  E.since = Date.now();
  if (store.get('exam.' + E.T.id)) save();
}
addEventListener('pagehide', leaveQuestion);
function show(n) {
  leaveQuestion();
  const { T, x } = E, q = T.q[n - 1], g = groupOf(T, n), body = $('body');
  const same = body.dataset.g === (g ? String(g.from) : '') && g;
  x.cur = n; x.seen[n] = 1; save();
  $('qn').textContent = `Question ${n} of ${T.q.length}`;
  const html = `<div class="stem">${q.q}</div>${figure(q)}<div class="opts" role="radiogroup" aria-label="Options">${q.o.map((o, i) => `<label class="opt"><input type="radio" name="o" value="${i}"${x.ans[n] === i ? ' checked' : ''}><b>${'ABCD'[i]}</b><span>${o}</span></label>`).join('')}</div>`;
  if (same) body.querySelector('.q').innerHTML = html;      // keep the passage where the reader left it
  else body.innerHTML = (g ? `<section class="pane ctx" tabindex="0" aria-label="Information for questions ${g.from} to ${g.to}">${context(g)}</section>` : '') + `<section class="pane q">${html}</section>`;
  body.dataset.g = g ? g.from : '';
  body.querySelector('.q').scrollTop = 0;
  if (!same) body.scrollTop = 0;
  $('side').classList.remove('open');
  palette();
}
const figure = q => q.img ? `<img class="fig" src="img/${q.img}" width="${Math.round(q.w * 1.5)}" alt="Figure for this question">` : '';
const context = g => `<p class="mute">${g.from === g.to ? `Question ${g.from}` : `Questions ${g.from} to ${g.to}`}</p><h2>${g.title}</h2>${g.img ? `<p class="mute">Select the figure to enlarge it.</p><img src="img/${g.img}" alt="${esc(g.alt)}">` : `<div>${g.html}</div>`}`;
function palette() {
  const { T, x } = E, i = T.secs.findIndex(s => x.cur >= s.a && x.cur <= s.b), s = T.secs[i];
  app.querySelectorAll('[data-sec]').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('sname').textContent = s.t; $('sname').style.setProperty('--c', `var(--s${s.c})`);
  $('counts').innerHTML = legend(counts(x, s.a, s.b));
  $('grid').innerHTML = range(s.a, s.b).map(n => { const k = kind(x, n); return `<button class="chip ${k}${n === x.cur ? ' cur' : ''}" data-q="${n}" aria-label="Question ${n}, ${KINDS.find(z => z[0] === k)[1]}">${n}</button>`; }).join('');
}
function askSubmit() {
  const { T, x } = E;
  const row = (t, c) => `<tr><td>${t}</td><td class="r">${c.an + c.am}</td><td class="r">${c.na + c.mk}</td><td class="r">${c.mk + c.am}</td><td class="r">${c['']}</td></tr>`;
  dlg.className = '';
  dlg.innerHTML = `<h2>Submit this test?</h2><div class="scroll"><table><tr><th>Section</th><th class="r">Answered</th><th class="r">Not answered</th><th class="r">Marked</th><th class="r">Not visited</th></tr>
    ${T.secs.map(s => row(s.t, counts(x, s.a, s.b))).join('')}${T.secs.length > 1 ? row('<b>Total</b>', counts(x, 1, T.q.length)) : ''}</table></div>
    <p style="margin-top:12px">You cannot change your answers after you submit.</p>
    <div class="acts"><button class="btn" id="back">Return to test</button><button class="btn go" id="yes">Submit test</button></div>`;
  dlg.showModal();
  $('back').onclick = () => dlg.close();
  $('yes').onclick = () => { leaveQuestion(); finish(T, x); };
}
const tally = (T, ans) => { const t = {}; T.q.forEach((q, i) => { const a = ans[i + 1], r = t[q.k] ||= [0, 0, 0]; r[a == null ? 2 : a === q.a ? 0 : 1]++; }); return t; };
function finish(T, x, auto) {
  clearInterval(timerId); E = null;
  const r = mark(T, x.ans), att = store.get('att.' + T.id, []), at = Math.min(Date.now(), x.end);
  att.push({ at, used: (at - x.start) / 1000, ans: x.ans, time: x.time, third: r.third, tp: tally(T, x.ans), auto: auto || at === x.end });
  store.set('att.' + T.id, att); store.del('exam.' + T.id);
  remember(T, x.ans);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  go('#/result/' + T.id);
}

/* ---------- result ---------- */
async function result(id, k) {
  const att = store.get('att.' + id, []);
  if (!att.length) return instructions(id);
  const T = await paper(id), N = T.q.length, i = k && att[k - 1] ? k - 1 : att.length - 1, A = att[i], r = mark(T, A.ans), done = r.c + r.w;
  document.title = `${T.title}: result`;
  const weak = Object.entries(tally(T, A.ans)).filter(([, t]) => t[1]).sort((a, b) => b[1][1] - a[1][1] || a[1][0] - b[1][0]).slice(0, 10), multi = T.secs.length > 1;
  const nx = T.kind === 'topic' ? id.replace(/\d+$/, n => +n + 1) : T.kind === 'full' ? 'f' + (+id.slice(1) + 1) : T.kind === 'pass' ? 'p' + (+id.slice(1) + 1) : '';
  app.innerHTML = `<header class="sign"><div><h1>${T.title}</h1><p><span>Result, ${when(A.at)}${A.auto ? '. Submitted automatically when time ran out.' : ''}</span></p></div></header><main class="wrap">
  <section><div class="score num"><div><span>Score out of ${N}</span><div class="big">${fmt(r.third)}</div></div>
    <div><span>Right</span><b>${r.c}</b></div><div><span>Wrong</span><b>${r.w}</b></div><div><span>Not attempted</span><b>${r.u}</b></div>
    <div><span>Marks lost</span><b>${fmt(r.w)}</b></div><div><span>Accuracy</span><b>${done ? (r.c / done * 100).toFixed(1) + '%' : 'None'}</b></div><div><span>Time used</span><b>${hms(A.used)}</b></div></div>
    ${T.kind === 'full' ? '<p class="mute">Minimum qualifying marks: UR and EWS 40, OBC (NCL) and SC 30, ST 25. Selection needs a place in the merit list.</p>' : ''}
    <div class="acts left">${nx && info(nx) ? `<button class="btn pri" data-go="#/test/${nx}">Next test</button>` : ''}${T.kind === 'rev' ? '' : `<button class="btn" data-go="#/test/${id}">Retake test</button>`}<button class="btn" data-go="${T.back}">${T.kind === 'rev' ? 'Revision list' : 'All tests'}</button></div></section>
  ${multi ? `<section><h2>Sections</h2><div class="scroll"><table class="num"><tr><th>Section</th><th class="r">Right</th><th class="r">Wrong</th><th class="r">Blank</th><th class="r">Score</th><th class="r">Time</th></tr>
    ${T.secs.map(s => { const m = mark(T, A.ans, s.a, s.b); let t = 0; for (let q = s.a; q <= s.b; q++) t += A.time[q] || 0; return `<tr><td>${s.t}</td><td class="r">${m.c}</td><td class="r">${m.w}</td><td class="r">${m.u}</td><td class="r">${fmt(m.third)} / ${s.b - s.a + 1}</td><td class="r">${hms(t)}</td></tr>`; }).join('')}</table></div></section>` : ''}
  ${weak.length && T.kind !== 'topic' && T.kind !== 'pass' ? `<section><h2>Topics to revise</h2><div class="scroll"><table class="num"><tr><th>Topic</th><th class="r">Wrong</th><th class="r">Right</th><th class="r">Blank</th><th></th></tr>${weak.map(([t, v]) => `<tr><td>${TOPIC_OF[t].n}</td><td class="r">${v[1]}</td><td class="r">${v[0]}</td><td class="r">${v[2]}</td><td class="r"><a href="#/test/t-${t}-1">Practise</a></td></tr>`).join('')}</table></div></section>` : ''}
  ${att.length > 1 ? `<section><h2>All attempts</h2><div class="scroll"><table class="num"><tr><th>Attempt</th><th>Date</th><th class="r">Score</th><th></th></tr>${att.map((a, j) => `<tr><td>${j + 1}</td><td>${when(a.at)}</td><td class="r">${fmt(a.third)}</td><td class="r">${j === i ? 'Showing' : `<a href="#/result/${id}/${j + 1}">Open</a>`}</td></tr>`).join('')}</table></div></section>` : ''}
  <section><h2>Answers and solutions</h2><div class="filters" id="flt"></div><div class="jump" id="jump"></div><div id="list" style="margin-top:16px"></div></section></main>`;
  scrollTo(0, 0);
  const st = q => A.ans[q] == null ? 'blank' : A.ans[q] === T.q[q - 1].a ? 'ok' : 'bad';
  const F = [['all', `All (${N})`], ['bad', `Wrong (${r.w})`], ['blank', `Not attempted (${r.u})`], ['ok', `Right (${r.c})`]];
  const draw = f => {
    $('flt').innerHTML = F.map(([v, t]) => `<button class="btn" data-f="${v}" aria-pressed="${v === f}">${t}</button>`).join('');
    const ns = range(1, N).filter(q => f === 'all' || st(q) === f);
    $('jump').innerHTML = ns.map(q => `<button class="chip ${st(q)}" data-j="${q}" aria-label="Go to question ${q}">${q}</button>`).join('');
    let last = null;
    $('list').innerHTML = ns.map(q => {
      const Q = T.q[q - 1], g = groupOf(T, q), s = st(q), first = g && g !== last; if (g) last = g;
      return `<article class="rv" id="q${q}">${g ? `<details class="ctx"${first ? ' open' : ''}><summary>${g.title}</summary>${context(g)}</details>` : ''}
      <div class="meta"><b class="${s}">${{ ok: 'Right, +1', bad: 'Wrong, −1/3', blank: 'Not attempted' }[s]}</b><span>${Q.t}, ${Q.d}</span><span>Time spent: ${ms(A.time[q] || 0)}</span></div>
      <div class="stem">${q}. ${Q.q}</div>${figure(Q)}<div class="opts">${Q.o.map((o, j) => `<div class="opt${j === Q.a ? ' ok' : j === A.ans[q] ? ' bad' : ''}"><b>${'ABCD'[j]}</b><span>${o}</span>${j === A.ans[q] ? '<em>Your answer</em>' : j === Q.a ? '<em>Correct answer</em>' : ''}</div>`).join('')}</div>
      <div class="sol"><p>${Q.s}</p>${Q.f ? `<p><b>Formula:</b> ${Q.f}</p>` : ''}${Q.h ? `<p><b>Tip:</b> ${Q.h}</p>` : ''}</div></article>`;
    }).join('') || '<p class="mute">No questions here.</p>';
  };
  $('flt').onclick = e => { const b = e.target.closest('[data-f]'); if (b) draw(b.dataset.f); };
  $('jump').onclick = e => { const b = e.target.closest('[data-j]'); if (b) $('q' + b.dataset.j).scrollIntoView(); };
  draw('all');
}

route();
