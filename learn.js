/* 首頁、今日計畫、學習路徑、題目播放器（課程／程度測驗／程度檢定）、間隔複習 */
'use strict';

const CEFR_TOEIC = { A1: '120–220', A2: '225–545', B1: '550–780', B2: '785–940', C1: '945 以上' };
const BAND_LABEL = ['A1', 'A2', 'B1', 'B2', 'C1'];

function domainCounts(d) {
  const lv = [1, 2, 3, 4].map(L => { const ids = DM[d].list.filter(w => w.level === L).map(w => w.id); return { l: ids.filter(isLearned).length, m: ids.filter(id => status(id) === 'mastered').length, n: ids.length }; });
  return { lv, l: lv.reduce((a, b) => a + b.l, 0), m: lv.reduce((a, b) => a + b.m, 0), n: lv.reduce((a, b) => a + b.n, 0) };
}
function nextGrammar() {
  const tgt = bandOf(S.plan.target === 'C1' ? 'C1' : S.plan.target);
  return GRAMMAR.find(u => !(S.gram[u.id]?.best >= 70) && bandOf(u.cefr) <= Math.max(tgt, 2)) || GRAMMAR.find(u => !(S.gram[u.id]?.best >= 70)) || null;
}
function nextPassage(kind) {
  const focus = S.plan.focus.length ? S.plan.focus : [S.ui.domain];
  const store = kind === 'listen' ? S.lis : kind === 'read' ? S.rd : S.wr;
  const list = PASSAGES[kind];
  return list.find(p => focus.includes(p.d) && !store[p.id]) || list.find(p => !store[p.id]) || list[0] || null;
}
function planTasks() {
  const L = todayLog(), m = S.plan.minutes, wd = pdate(today()).getDay(), due = dueIds().length;
  const ct = continueTarget();
  const tasks = [];
  tasks.push({ k: 'lesson', t: '上 1 堂新課', sub: ct ? `${DM[ct.d].name} · 第 ${ct.k + 1} 課` : '所有課程都完成了', done: (L.lesson || 0) >= 1 || !ct, act: ct ? `data-act="lesson" data-d="${ct.d}" data-k="${ct.k}"` : '' });
  tasks.push({ k: 'review', t: '複習到期單字', sub: due ? `還有 ${due} 個到期` : '今天沒有到期的字', done: due === 0, act: due ? 'data-act="start-review"' : '' });
  const g = nextGrammar(), lp = nextPassage('listen'), rp = nextPassage('read'), wp = nextPassage('write');
  const pool = [
    { k: 'grammar', t: '文法 1 單元', sub: g ? g.title : '全部單元都達 70 分', done: (L.grammar || 0) >= 1, act: g ? `data-act="open-unit" data-id="${g.id}"` : '' },
    { k: 'listen', t: '情境聽力 1 篇', sub: lp ? lp.title : '', done: (L.listen || 0) >= 1, act: lp ? `data-act="open-listen" data-id="${lp.id}"` : '' },
    wd % 2 ? { k: 'read', t: '閱讀 1 篇', sub: rp ? rp.title : '', done: (L.read || 0) >= 1, act: rp ? `data-act="open-read" data-id="${rp.id}"` : '' }
           : { k: 'write', t: '寫作 1 題（AI 批改）', sub: wp ? wp.title : '', done: (L.write || 0) >= 1, act: wp ? `data-act="open-write" data-id="${wp.id}"` : '' },
    { k: 'talk', t: '口說：AI 對話或發音練習', sub: '說英文 5 分鐘', done: (L.talk || 0) + (L.pron || 0) >= 1, act: 'data-act="nav" data-r="coach"' }
  ];
  const n = m <= 15 ? 1 : m <= 30 ? 2 : m <= 45 ? 3 : 4;
  for (let i = 0; i < n; i++) tasks.push(pool[(wd + i) % pool.length]);
  if (m >= 60 && ct) tasks.push({ k: 'lesson2', t: '再上 1 堂新課', sub: '時間充裕時多學 6 個字', done: (L.lesson || 0) >= 2, act: `data-act="lesson" data-d="${ct.d}" data-k="${ct.k}"` });
  return tasks;
}
function levelInfo() {
  const t = S.tests[S.tests.length - 1];
  if (t) return { cefr: t.cefr, toeic: CEFR_TOEIC[t.cefr], date: t.t, src: 'test' };
  return null;
}

/* =========================================================
 * 首頁
 * ========================================================= */
VIEWS.home = function () {
  const xpT = S.days[today()] || 0, goal = S.settings.goal, p = clamp(xpT / goal, 0, 1);
  const C = 2 * Math.PI * 56;
  const learned = WORDS.filter(w => isLearned(w.id)).length;
  const due = dueIds().length;
  const ct = continueTarget();
  const lv = levelInfo();
  const tasks = planTasks();
  const doneN = tasks.filter(t => t.done).length;
  const strips = D.map(d => {
    const c = domainCounts(d.id);
    return `<button class="strip" data-act="open-domain" data-d="${d.id}">
      <span class="code">${d.code}</span>
      <span><span class="nm">${esc(d.name)}<small>${esc(d.en)}</small></span>
      <span class="bar" aria-label="基礎、中級、中高級、高級進度">${c.lv.map(x => `<i style="--p:${x.n ? x.l / x.n * 100 : 0}%"><b style="--m:${x.n ? x.m / x.n * 100 : 0}%"></b></i>`).join('')}</span></span>
      <span class="ct">${c.l}<span class="muted">/${c.n}</span></span></button>`;
  }).join('');
  return `
  <section class="hero"><div class="wrap">
    <div class="readout">
      <span class="lbl">今日目標 ${goal} XP</span>
      <div class="ringrow">
        <svg class="ring" viewBox="0 0 132 132" role="img" aria-label="今日進度 ${Math.round(p * 100)}%"><circle class="bgc" cx="66" cy="66" r="56"/><circle class="fg" cx="66" cy="66" r="56" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 66 66)"/></svg>
        <div><div class="big">${xpT}</div><span class="lbl">今天獲得的 XP${p >= 1 ? '，目標達成' : ''}</span></div>
      </div>
      <div class="kpis">
        <div><b>${streak()}</b><span>連續學習天數</span></div>
        <div><b>${learned}</b><span>已學 / ${WORDS.length} 字</span></div>
        <div><b>${lv ? esc(lv.cefr) : '—'}</b><span>${lv ? '估計程度' : '尚未檢定'}</span></div>
      </div>
      ${lv ? `<p class="small" style="opacity:.8">約等於 TOEIC 聽讀 ${esc(lv.toeic)} 分（${esc(lv.date)} 檢定，依 ETS 公布的 CEFR 對照，僅供參考）</p>` : ''}
      <div class="row"><button class="btn pri" data-act="leveltest">${lv ? '重新檢定程度' : '做程度檢定（約 8 分鐘）'}</button>${due ? `<button class="btn" style="border-color:currentColor" data-act="start-review">複習 ${due} 個字</button>` : ''}</div>
    </div>
    <div class="planbox">
      <div class="sec-h"><div><h1>今日計畫</h1><p class="muted">目標 ${esc(S.plan.target)} · 每天 ${S.plan.minutes} 分鐘${S.plan.focus.length ? ' · 重點：' + S.plan.focus.map(id => esc(DM[id].name)).join('、') : ''}</p></div>
        <span class="planct"><b>${doneN}</b>/${tasks.length}</span></div>
      <ol class="plan">${tasks.map(t => `<li class="${t.done ? 'done' : ''}"><span class="pchk">${t.done ? I.check : ''}</span><span><b>${esc(t.t)}</b><span class="small muted">${esc(t.sub || '')}</span></span>${t.act && !t.done ? `<button class="btn sm dark" ${t.act}>開始</button>` : ''}</li>`).join('')}</ol>
      <button class="btn ghost sm" data-act="nav" data-r="stats" style="justify-self:start">調整計畫與目標</button>
      ${ct ? `<p class="small muted">下一課：${esc(DM[ct.d].name)} 第 ${ct.k + 1} 課（${LV_NAME[lessonBand(ct.d, ct.k)]}）— ${lessonWords(ct.d, ct.k).map(w => esc(w.w)).join(' · ')}</p>` : ''}
    </div>
  </div></section>
  <section class="band"><div class="wrap">
    <div class="sec-h"><h2>10 個專業，依 CEFR 由淺入深</h2><span class="muted small">每條四段＝基礎、中級、中高級、高級；黑色＝已學，紅色＝已熟練</span></div>
    <div class="strips two">${strips}</div>
  </div></section>
  <section class="band"><div class="wrap">
    <div class="sec-h"><h2>聽、說、讀、寫、文法</h2></div>
    <div class="grid3">
      <button class="feature" data-act="nav" data-r="listen"><b>情境聽力</b><span class="muted">${PASSAGES.listen.length} 篇會議、電話、簡報，多人語音朗讀，附題目與逐字稿。</span></button>
      <button class="feature" data-act="nav" data-r="rw"><b>閱讀與寫作</b><span class="muted">${PASSAGES.read.length} 篇規格書、郵件、報告閱讀；${PASSAGES.write.length} 題寫作由 AI 依五項標準批改。</span></button>
      <button class="feature" data-act="nav" data-r="grammar"><b>文法句型課</b><span class="muted">${GRAMMAR.length} 個單元，A2 到 C1，職場例句與即時練習。</span></button>
      <button class="feature" data-act="nav" data-r="coach"><b>AI 語音對話</b><span class="muted">用說的和 Claude 角色扮演，回覆會念出來，每句都評分糾正。</span></button>
      <button class="feature" data-act="practice-mode" data-m="pron"><b>發音評分</b><span class="muted">念例句，逐字比對辨識結果，AI 指出可能念錯的音並給練習方法。</span></button>
      <button class="feature" data-act="practice-mode" data-m="match"><b>配對遊戲</b><span class="muted">英中配對計時挑戰，另有 60 秒衝刺、拼字、聽字等玩法。</span></button>
    </div>
  </div></section>
  <section class="band"><div class="wrap">
    <details><summary style="cursor:pointer;font-family:var(--ft);font-size:20px;font-weight:600">使用說明</summary>
    <div style="display:grid;gap:10px;margin-top:12px;max-width:72ch">
      <p><b>1. 先做程度檢定：</b>首頁按「做程度檢定」，32 題約 8 分鐘，得到 CEFR 等級與 TOEIC 參考分數。再到「紀錄」頁設定目標等級、每天分鐘數與重點專業，首頁的「今日計畫」會依此排任務。</p>
      <p><b>2. 依序上課：</b>「學習路徑」每個專業依 CEFR 分成基礎（A2）、中級（B1）、中高級（B2）、高級（C1）四段，每課 6 個字：先看字卡，再做克漏字、拼字、聽力等題，答錯的題目會在最後再出一次。完成一課才解鎖下一課；已有程度可用「程度測驗」跳過整段。</p>
      <p><b>3. 每天複習：</b>學過的字依記憶曲線安排複習，到「複習」依熟悉度選「忘了／困難／記得／很簡單」。</p>
      <p><b>4. 聽說讀寫：</b>「聽力」播放多人對話後作答；「讀寫」閱讀後作答，寫作交給 AI 依任務完成度、結構、文法、用字、語氣評分；「文法」每單元有說明、常見錯誤與練習；「練習場」的發音評分會比對你念的每個字。</p>
      <p><b>5. AI 教練：</b>AI 功能需要你自己的 Anthropic API key，到「紀錄」頁的「AI 設定」貼上即可；費用由 Anthropic 依用量向你的帳戶收取。情境對話可開「語音模式」，用說的回覆，Claude 的回答會自動念出來。沒有 key 也能使用所有非 AI 功能。</p>
      <p><b>6. 弱點與報表：</b>「紀錄」頁有技能分數、題型正確率、最弱單字與文法、每週報表，也能請 AI 依數據寫學習建議。</p>
      <p><b>7. 進度儲存：</b>進度只存在這個瀏覽器（localStorage），不會上傳。換電腦或換瀏覽器前，請在「紀錄」頁按「複製進度備份」，到新的地方「匯入備份」。清除瀏覽器網站資料會把進度一起清掉。</p>
      <p><b>鍵盤：</b>選擇題按 1–4，Enter 繼續，空白鍵翻卡。</p>
    </div></details>
  </div></section>`;
};

/* =========================================================
 * 學習路徑
 * ========================================================= */
function dChips(cur, act, withAll) {
  return `<div class="dpick" role="group" aria-label="選擇專業">${withAll ? `<button class="chip" data-act="${act}" data-d="all" aria-pressed="${cur === 'all'}">全部</button>` : ''}${D.map(d => `<button class="chip" data-act="${act}" data-d="${d.id}" aria-pressed="${cur === d.id}">${esc(d.name)}</button>`).join('')}</div>`;
}
function wordRows(list, showDomain) {
  return list.map(w => {
    const st = status(w.id), on = S.stars.includes(w.id);
    return `<tr><td class="w">${esc(w.w)}${w.abbr ? ` <span class="abbr" style="font-size:12px">${esc(w.abbr)}</span>` : ''}<small>${esc(w.pos)}</small></td>
      <td>${esc(w.zh)}</td>
      <td>${showDomain ? esc(DM[w.d].name) + ' ' : ''}${cefrTag(w.cefr)}</td>
      <td><span class="dot ${st === 'mastered' ? 'm' : st === 'learning' ? 'l' : ''}"></span>${st === 'mastered' ? '已熟練' : st === 'learning' ? '學習中' : '未學'}</td>
      <td><div class="acts">${spk(w.w)}<button class="icon ${on ? 'on' : ''}" data-act="star" data-id="${w.id}" aria-label="${on ? '取消收藏' : '收藏'}" title="收藏">${on ? I.starOn : I.star}</button><button class="icon need-ai" data-act="explain" data-id="${w.id}" aria-label="AI 解說" title="AI 解說">${I.ai}</button></div></td></tr>`;
  }).join('');
}
VIEWS.learn = function () {
  const d = DM[S.ui.domain] || D[0];
  const c = domainCounts(d.id);
  const cur = nextLesson(d.id);
  const band = DRAFTS.learnBand || (cur >= 0 ? lessonBand(d.id, cur) : 1);
  const lessons = d.lessons.filter(l => l.band === band);
  const tiles = lessons.map(l => {
    const k = l.k, done = lessonDone(d.id, k), un = unlocked(d.id, k);
    const cls = done ? 'done' : (k === cur && un ? 'cur' : '');
    return `<button class="ltile ${cls}" data-act="lesson" data-d="${d.id}" data-k="${k}" ${un ? '' : 'disabled'} title="${lessonWords(d.id, k).map(w => esc(w.w)).join(', ')}">
      <span class="n">${done ? I.check : un ? k + 1 : I.lock}</span><span class="lw">${lessonWords(d.id, k).slice(0, 3).map(w => esc(w.w)).join(' · ')}</span></button>`;
  }).join('');
  const bandWords = d.list.filter(w => w.level === band);
  return `<div class="wrap band">
    <div class="sec-h"><div><h1>學習路徑</h1><p class="muted">選一個專業，依 CEFR 等級從基礎學到高級。</p></div></div>
    ${dChips(d.id, 'set-domain')}
    <div class="sec-h" style="margin-top:22px"><div><h2>${esc(d.name)}</h2><p class="muted">${esc(d.en)} · ${d.list.length} 字 · ${d.lessons.length} 課 · 已學 ${c.l} · 熟練 ${c.m}</p></div>
      ${cur >= 0 && unlocked(d.id, cur) ? `<button class="btn pri" data-act="lesson" data-d="${d.id}" data-k="${cur}">繼續第 ${cur + 1} 課</button>` : ''}</div>
    <div class="bandtabs" role="tablist">${[1, 2, 3, 4].map(b => `<button class="btab" role="tab" data-act="learn-band" data-b="${b}" aria-pressed="${b === band}"><b>${BANDS[b]}</b><span>${BAND_CEFR[b]} · ${c.lv[b - 1].l}/${c.lv[b - 1].n}</span><i style="--p:${c.lv[b - 1].n ? c.lv[b - 1].l / c.lv[b - 1].n * 100 : 0}%"></i></button>`).join('')}</div>
    <div class="lgrid">${tiles || '<p class="muted">這一段沒有課程。</p>'}</div>
    <div class="row" style="margin-top:12px"><button class="btn ghost sm" data-act="placement" data-d="${d.id}" data-l="${band}">程度測驗：直接通過${BANDS[band]}（${BAND_CEFR[band]}）</button><span class="small muted">15 題答對 12 題以上，就把這一段之前的課都標成完成。</span></div>
  </div>
  <div class="wrap band">
    <div class="sec-h"><h2>${BANDS[band]}單字（依學習順序，共 ${bandWords.length} 個）</h2></div>
    <table class="wtable stack"><thead><tr><th>單字</th><th>中文</th><th>等級</th><th>狀態</th><th></th></tr></thead>
    <tbody>${wordRows(bandWords, false)}</tbody></table>
  </div>`;
};

/* =========================================================
 * 題目播放器
 * ========================================================= */
const curStep = () => RUN?.steps ? RUN.steps[RUN.i] : null;
function runTitle() {
  if (RUN.kind === 'lesson') return `${DM[RUN.d].name} · 第 ${RUN.k + 1} 課`;
  if (RUN.kind === 'placement') return `${DM[RUN.d].name} · ${BANDS[RUN.lv]}程度測驗`;
  if (RUN.kind === 'leveltest') return '程度檢定';
  return RUN.title || '練習';
}
function topBar(p) {
  return `<div class="ptop"><button class="icon" data-act="quit" aria-label="離開" title="離開">${I.x}</button>
    <div class="prog" role="progressbar" aria-valuenow="${Math.round(p * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p * 100}%"></i></div>
    <span class="small muted">${esc(runTitle())}</span></div>`;
}
RUNVIEWS.lesson = RUNVIEWS.placement = RUNVIEWS.quiz = RUNVIEWS.leveltest = () => RUN.fin ? vRunEnd() : vStepper();
function vStepper() {
  const st = curStep();
  const body = st.t === 'learn' ? vLearnCard(BY[st.id]) : vQuestion(st.q);
  return `<div class="player">${topBar(RUN.i / RUN.steps.length)}${body}</div>`;
}
function vLearnCard(w) {
  const n = RUN.steps.filter(s => s.t === 'learn').length, idx = RUN.steps.slice(0, RUN.i + 1).filter(s => s.t === 'learn').length;
  return `<div class="qcard">
    <p class="qlabel">新單字 ${idx}/${n} · ${cefrTag(w.cefr)}</p>
    <div class="row"><span class="qword">${esc(w.w)}</span>${spk(w.w)}</div>
    <div><span class="pos">${esc(w.pos)}</span>${w.abbr ? `<span class="abbr">${esc(w.abbr)}</span>` : ''}</div>
    <div class="qzh">${esc(w.zh)}</div>
    <div class="row" style="flex-wrap:nowrap;align-items:start"><p class="ex" style="flex:1">${exHTML(w)}</p>${spk(w.ex, '播放例句')}</div>
    <div class="row">
      <button class="btn ghost sm mic-only" data-act="shadow-one" data-id="${w.id}" data-mic="one">${I.mic}跟讀這句</button>
      <button class="btn ghost sm need-ai" data-act="explain" data-id="${w.id}">${I.ai}AI 深入解說</button>
    </div>
    <div id="shadow-one"></div>
  </div>
  <div class="row" style="justify-content:flex-end"><span class="kb">Enter 下一步</span><button class="btn pri" data-act="next">${RUN.steps[RUN.i + 1]?.t === 'q' ? '開始測驗' : '下一個'}</button></div>`;
}
function vQuestion(q) {
  const a = RUN.ans;
  if (q.tp === 'gmc') {
    const g = q.g;
    return `<div class="qcard"><p class="qlabel">文法：選出正確答案 · ${esc(q.cefr)}</p><p class="qzh" style="font-size:22px;font-weight:600">${esc(g.q)}</p>
      <div class="opts">${g.opts.map((o, i) => `<button class="opt ${a ? (i === g.a ? 'ok' : a.pick === i ? 'no' : '') : ''}" data-act="ans" data-i="${i}" ${a ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div></div>
      ${a ? `<div class="fb ${a.ok ? 'ok' : 'no'}" role="status"><b>${a.ok ? '答對了！' : '答錯了'}</b><p>${esc(g.why)}</p></div>
      <div class="row" style="justify-content:flex-end"><span class="kb">Enter 繼續</span><button class="btn pri" data-act="next" autofocus>繼續</button></div>` : ''}`;
  }
  const w = BY[q.id];
  let head = '';
  if (q.tp === 'en2zh') head = `<p class="qlabel">選出正確的中文意思</p><div class="row"><span class="qword">${esc(w.w)}</span>${spk(w.w)}</div>${w.abbr ? `<div><span class="abbr">${esc(w.abbr)}</span></div>` : ''}`;
  else if (q.tp === 'zh2en') head = `<p class="qlabel">選出正確的英文</p><div class="qzh">${esc(w.zh)}</div><div><span class="pos">${esc(w.pos)}</span></div>`;
  else if (q.tp === 'cloze') head = `<p class="qlabel">選出最適合填入空格的字（句中可能是變化形）</p><p class="ex">${clozeHTML(w)}</p><p class="small muted">提示：${esc(w.zh)}</p>`;
  else if (q.tp === 'listen') head = `<p class="qlabel">聽發音，選出你聽到的字</p><button class="listenbig" data-act="say" data-t="${esc(w.w)}" data-r="0.9" aria-label="再聽一次">${I.spk}</button><p class="small muted" style="text-align:center">點紅色按鈕可重聽</p>`;
  else if (q.tp === 'spell') {
    const sp = findSpan(w, false);
    const hintTxt = w.w.split('').map((ch, i) => ch === ' ' ? '\u00a0\u00a0' : (RUN.hint && i === 0 ? ch : '_')).join(' ');
    head = `<p class="qlabel">拼出這個英文${w.w.includes(' ') ? '片語' : '單字'}</p><div class="qzh">${esc(w.zh)}</div><div><span class="pos">${esc(w.pos)}</span></div>
      ${sp ? `<p class="ex">${clozeHTML(w)}</p>` : ''}
      <div class="hint" aria-label="共 ${w.w.length} 個字元">${esc(hintTxt)}</div>
      <form class="spellbox" data-form="spell"><input id="spell" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="輸入英文" ${a ? 'disabled' : ''} value="${esc(a?.typed || '')}" aria-label="輸入拼字">
      <button class="btn dark" ${a ? 'disabled' : ''}>送出</button></form>
      <div class="row">${spk(w.w, '聽發音提示')}${!a && !RUN.hint ? `<button class="btn ghost sm" data-act="hint">顯示第一個字母</button>` : ''}${!a ? `<button class="btn ghost sm" data-act="giveup">不會，看答案</button>` : ''}</div>`;
  }
  const opts = q.opts ? `<div class="opts">${q.opts.map((o, i) => {
    let cls = '';
    if (a) { if (o.id === q.id) cls = 'ok'; else if (a.pick === i) cls = 'no'; }
    return `<button class="opt ${cls}" data-act="ans" data-i="${i}" ${a ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${esc(o.t)}</span></button>`;
  }).join('')}</div>` : '';
  let fb = '';
  if (a) {
    fb = `<div class="fb ${a.ok ? 'ok' : 'no'}" role="status">
      <b>${a.ok ? '答對了！' : a.near ? '差一點！' : '答錯了'}</b>
      <div class="row">${a.ok ? '' : '<span>正確答案：</span>'}<b style="font-size:22px">${esc(w.w)}</b>${w.abbr ? `<span class="abbr">${esc(w.abbr)}</span>` : ''}<span>${esc(w.zh)}</span>${spk(w.w)}</div>
      <p class="small">${exHTML(w)}</p>
      ${a.typed && !a.ok ? `<p class="small">你輸入：${esc(a.typed)}</p>` : ''}
    </div>
    <div class="row" style="justify-content:flex-end"><span class="kb">Enter 繼續</span><button class="btn pri" data-act="next" autofocus>繼續</button></div>`;
  }
  return `<div class="qcard">${head}${opts}</div>${fb}`;
}
function answer(ok, extra = {}) {
  const st = curStep(); if (!st || st.t !== 'q' || RUN.ans) return;
  RUN.ans = { ok, ...extra };
  beep(ok);
  if (st.q.tp === 'gmc') { skill('grammar', ok); qtype('grammar', ok); }
  else markAnswer(st.q.id, ok, st.q.tp);
  if (ok) RUN.ok++; else { RUN.bad++; if (st.q.id) RUN.miss[st.q.id] = (RUN.miss[st.q.id] || 0) + 1; }
  if (st.q.band) { const b = RUN.bands[st.q.band] || (RUN.bands[st.q.band] = { c: 0, n: 0 }); b.n++; if (ok) b.c++; }
  if (!ok && !st.q.re && RUN.kind !== 'placement' && RUN.kind !== 'leveltest' && st.q.tp !== 'gmc') {
    const nq = makeQ(st.q.tp, BY[st.q.id]); nq.re = true;
    RUN.steps.push({ t: 'q', q: nq });
  }
  render();
}
function nextStep() {
  if (!RUN?.steps) return;
  const st = curStep();
  if (st?.t === 'q' && !RUN.ans) return;
  RUN.ans = null; RUN.hint = false; RUN.played = false;
  RUN.i++;
  if (RUN.i >= RUN.steps.length) finishSteps();
  render();
  scrollTo(0, 0);
}
function finishSteps() {
  RUN.fin = true;
  const qn = RUN.steps.filter(s => s.t === 'q').length;
  if (RUN.kind === 'lesson') {
    lessonWords(RUN.d, RUN.k).forEach(w => grade(w.id, RUN.miss[w.id] ? 1 : 2));
    const first = !lessonDone(RUN.d, RUN.k);
    markLesson(RUN.d, RUN.k);
    RUN.xp = 10 + RUN.ok * 2 + (first ? 5 : 0);
    S.ui.domain = RUN.d;
    logAct('lesson');
  } else if (RUN.kind === 'placement') {
    RUN.pass = RUN.ok >= Math.ceil(qn * 0.8);
    if (RUN.pass) {
      DM[RUN.d].lessons.forEach(l => { if (l.band <= RUN.lv) markLesson(RUN.d, l.k); });
      RUN.steps.forEach(s => { if (!RUN.miss[s.q.id] && !isLearned(s.q.id)) grade(s.q.id, 2); });
    }
    RUN.xp = RUN.ok * 2;
    logAct('quiz');
  } else if (RUN.kind === 'leveltest') {
    let est = 0;
    for (let b = 1; b <= 4; b++) { const x = RUN.bands[b]; if (x && x.n && x.c / x.n >= 0.6) est = b; else break; }
    RUN.cefr = BAND_LABEL[est];
    RUN.xp = 20;
    S.tests.push({ cefr: RUN.cefr, t: today(), bands: Object.fromEntries(Object.entries(RUN.bands).map(([k, v]) => [k, Math.round(v.c / v.n * 100)])) });
    S.tests = S.tests.slice(-20);
    logAct('quiz');
  } else {
    RUN.xp = RUN.ok * 2;
    logAct('quiz');
  }
  addXP(RUN.xp);
  save();
  if (RUN.kind !== 'placement' || RUN.pass) setTimeout(confetti, 60);
}
function vRunEnd() {
  const qn = RUN.ok + RUN.bad;
  const acc = qn ? Math.round(RUN.ok / qn * 100) : 0;
  let title = '練習完成', sub = '';
  if (RUN.kind === 'lesson') { title = '這一課完成了！'; sub = `${DM[RUN.d].name} · 第 ${RUN.k + 1} 課的字已加入複習排程。`; }
  if (RUN.kind === 'placement') { title = RUN.pass ? `通過${BANDS[RUN.lv]}程度測驗！` : '還差一點'; sub = RUN.pass ? `${BANDS[RUN.lv]}（含以前）的課都已標成完成，答對的字已加入複習。` : `需要答對 ${Math.ceil(RUN.steps.length * 0.8)} 題才能通過，建議先上課。`; }
  if (RUN.kind === 'leveltest') {
    title = `你的估計程度：${RUN.cefr}`;
    sub = `約等於 TOEIC 聽讀 ${CEFR_TOEIC[RUN.cefr]} 分（依 ETS 公布的 CEFR 對照，僅供參考）。`;
    const bars = [1, 2, 3, 4].map(b => { const x = RUN.bands[b] || { c: 0, n: 0 }; const p = x.n ? Math.round(x.c / x.n * 100) : 0; return `<div class="hb"><span>${BANDS[b]} ${BAND_CEFR[b]}</span><span class="t"><i style="--p:${p}%"></i></span><b>${p}%</b></div>`; }).join('');
    return `<div class="player">${topBar(1)}<div class="qcard" style="justify-items:start"><h1>${esc(title)}</h1><p class="muted">${esc(sub)}</p>
      <div class="hbars" style="width:100%">${bars}</div><p class="note">每一段答對 60% 以上才算通過，估計程度是連續通過的最高一段。</p></div>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-act="quit">完成</button><button class="btn pri" data-act="nav" data-r="stats">設定學習目標</button></div></div>`;
  }
  const missed = Object.keys(RUN.miss).map(id => BY[id]).filter(Boolean);
  const ct = RUN.kind === 'lesson' ? (() => { const k = nextLesson(RUN.d); return k >= 0 && unlocked(RUN.d, k) ? k : -1; })() : -1;
  return `<div class="player">${topBar(1)}
    <div class="qcard" style="text-align:center;justify-items:center">
      <h1>${esc(title)}</h1><p class="muted">${esc(sub)}</p>
      <div class="nums" style="width:100%;text-align:left">
        <div><b>${acc}%</b><span>正確率</span></div><div><b>${RUN.ok}</b><span>答對</span></div><div><b>${RUN.bad}</b><span>答錯</span></div><div><b>+${RUN.xp}</b><span>XP</span></div>
      </div>
    </div>
    ${missed.length ? `<div class="panelbox"><h3>這次答錯的字</h3><table class="wtable"><tbody>${missed.map(w => `<tr><td class="w">${esc(w.w)}<small>${esc(w.pos)}</small></td><td>${esc(w.zh)}</td><td><div class="acts">${spk(w.w)}</div></td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="row" style="justify-content:flex-end">
      <button class="btn" data-act="quit">回到${RUN.route === 'learn' ? '學習路徑' : '練習場'}</button>
      ${ct >= 0 ? `<button class="btn pri" data-act="lesson" data-d="${RUN.d}" data-k="${ct}">下一課：第 ${ct + 1} 課</button>` : ''}
      ${RUN.kind === 'placement' && !RUN.pass ? `<button class="btn pri" data-act="lesson" data-d="${RUN.d}" data-k="${DM[RUN.d].lessons.find(l => l.band === RUN.lv)?.k ?? 0}">從${BANDS[RUN.lv]}第一課開始</button>` : ''}
      ${RUN.kind === 'quiz' ? `<button class="btn pri" data-act="practice-again">再練一次</button>` : ''}
    </div></div>`;
}
function buildLesson(d, k) {
  const list = lessonWords(d, k);
  const steps = list.map(w => ({ t: 'learn', id: w.id }));
  const qs = [];
  list.forEach((w, j) => {
    qs.push(makeQ(findSpan(w, false) ? 'cloze' : 'en2zh', w));
    qs.push(makeQ(j % 3 === 0 ? 'spell' : j % 3 === 1 ? 'listen' : 'zh2en', w));
  });
  let order = shuffle(qs);
  for (let a = 0; a < 8; a++) { let bad = false; for (let i = 1; i < order.length; i++) if (order[i].id === order[i - 1].id) { bad = true; break; } if (!bad) break; order = shuffle(qs); }
  steps.push(...order.map(q => ({ t: 'q', q })));
  return { kind: 'lesson', route: 'learn', d, k, steps, i: 0, ok: 0, bad: 0, miss: {}, bands: {}, ans: null };
}
function startLesson(d, k) {
  if (!DM[d]?.lessons[k]) return;
  if (!unlocked(d, k)) { toast('請先完成前一課'); return; }
  stopRun(); RUN = buildLesson(d, k); S.ui.domain = d; DRAFTS.learnBand = 0;
  if (route() !== 'learn') location.hash = 'learn'; else render();
  scrollTo(0, 0);
}
function startPlacement(d, L) {
  const words = pick(DM[d].list.filter(w => w.level === L), 15);
  const steps = words.map((w, i) => ({ t: 'q', q: makeQ(i % 3 === 0 ? 'zh2en' : i % 3 === 1 ? 'en2zh' : 'cloze', w) }));
  stopRun();
  RUN = { kind: 'placement', route: 'learn', d, lv: L, steps, i: 0, ok: 0, bad: 0, miss: {}, bands: {}, ans: null };
  render(); scrollTo(0, 0);
}
function startLevelTest() {
  const focus = S.plan.focus.length ? S.plan.focus : D.map(d => d.id);
  const steps = [];
  for (let b = 1; b <= 4; b++) {
    const pool = WORDS.filter(w => w.level === b && focus.includes(w.d));
    pick(pool.length >= 6 ? pool : WORDS.filter(w => w.level === b), 6).forEach((w, i) => { const q = makeQ(i % 2 ? 'cloze' : 'en2zh', w); q.band = b; steps.push({ t: 'q', q }); });
    const gex = [];
    GRAMMAR.filter(u => bandOf(u.cefr) === b).forEach(u => u.exercises.forEach(e => { if (e.t === 'mc') gex.push({ e, u }); }));
    pick(gex, 2).forEach(({ e, u }) => steps.push({ t: 'q', q: { tp: 'gmc', g: e, band: b, cefr: u.cefr, unit: u.id } }));
  }
  stopRun();
  RUN = { kind: 'leveltest', route: 'stats', steps, i: 0, ok: 0, bad: 0, miss: {}, bands: {}, ans: null };
  if (route() !== 'stats') location.hash = 'stats'; else render();
  scrollTo(0, 0);
}

/* =========================================================
 * 複習
 * ========================================================= */
VIEWS.review = function () {
  const due = dueIds();
  const learning = WORDS.filter(w => isLearned(w.id));
  const upcoming = {};
  learning.forEach(w => { const s = ws(w.id); if (s.due > today()) upcoming[s.due] = (upcoming[s.due] || 0) + 1; });
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i + 1));
  const mx = Math.max(1, ...days.map(d => upcoming[d] || 0));
  return `<div class="wrap band">
    <div class="sec-h"><div><h1>複習</h1><p class="muted">依記憶曲線，在你快要忘記時再出現。</p></div></div>
    <div class="hero" style="border-radius:14px"><div class="wrap" style="grid-template-columns:minmax(0,4fr) minmax(0,6fr)">
      <div class="readout"><span class="lbl">今天到期</span><div class="big">${due.length}</div>
        ${due.length ? `<div class="row"><button class="btn pri" data-act="start-review" data-m="en">看英文想中文</button><button class="btn" style="border-color:currentColor" data-act="start-review" data-m="zh">看中文想英文</button></div>` : `<p>${learning.length ? '今天的複習都完成了。' : '先去上一課，學過的字就會出現在這裡。'}</p>`}
      </div>
      <div class="panelbox" style="align-content:start"><h3>未來 7 天的複習量</h3>
        <div class="hbars">${days.map(d => `<div class="hb"><span>${d.slice(5).replace('-', '/')}（${'日一二三四五六'[pdate(d).getDay()]}）</span><span class="t"><i style="--p:${(upcoming[d] || 0) / mx * 100}%"></i></span><b>${upcoming[d] || 0}</b></div>`).join('')}</div>
        <p class="note">共 ${learning.length} 個字在複習排程中，其中 ${learning.filter(w => status(w.id) === 'mastered').length} 個已熟練（間隔 21 天以上）。</p>
      </div>
    </div></div>
  </div>`;
};
function startReview(mode = 'en') {
  const ids = shuffle(dueIds()).slice(0, 40);
  if (!ids.length) { toast('目前沒有到期的單字'); return; }
  stopRun();
  RUN = { kind: 'review', route: 'review', mode, queue: ids, i: 0, flip: false, again: {}, n: 0, counts: [0, 0, 0, 0] };
  if (route() !== 'review') location.hash = 'review'; else render();
}
RUNVIEWS.review = function () {
  if (RUN.i >= RUN.queue.length) {
    return `<div class="player">${topBar(1)}<div class="qcard" style="text-align:center;justify-items:center"><h1>今天的複習完成了！</h1>
      <div class="nums" style="width:100%;text-align:left"><div><b>${RUN.n}</b><span>複習次數</span></div><div><b>${RUN.counts[0]}</b><span>忘了</span></div><div><b>${RUN.counts[2] + RUN.counts[3]}</b><span>記得</span></div><div><b>+${RUN.n * 2}</b><span>XP</span></div></div></div>
      <div class="row" style="justify-content:flex-end"><button class="btn pri" data-act="quit">完成</button></div></div>`;
  }
  const w = BY[RUN.queue[RUN.i]];
  const front = RUN.mode === 'zh'
    ? `<div class="qzh">${esc(w.zh)}</div><span class="pos">${esc(w.pos)}</span><p class="muted small">想想英文怎麼說，再點卡片翻面</p>`
    : `<div class="qword">${esc(w.w)}</div>${w.abbr ? `<span class="abbr">${esc(w.abbr)}</span>` : ''}<p class="muted small">想想中文意思，再點卡片翻面</p>`;
  const back = `<div class="qword" style="font-size:32px">${esc(w.w)}</div><div class="qzh" style="font-size:24px">${esc(w.zh)}</div><p class="ex" style="text-align:left">${exHTML(w)}</p>`;
  return `<div class="player">${topBar(RUN.i / RUN.queue.length)}
    <div class="flip ${RUN.flip ? 'on' : ''}"><div class="flip-in" data-act="flip" role="button" tabindex="0" aria-label="翻面">
      <div class="face">${front}</div><div class="face back">${back}</div></div></div>
    <div class="row" style="justify-content:center">${spk(w.w)}${spk(w.ex, '播放例句')}<span class="kb">空白鍵翻面</span></div>
    ${RUN.flip ? `<div class="grades">${[['忘了', 0], ['困難', 1], ['記得', 2], ['很簡單', 3]].map(([t, q]) => `<button class="g${q}" data-act="grade" data-q="${q}">${t}<small>${ivLabel(w.id, q)}</small></button>`).join('')}</div>` : `<button class="btn dark" data-act="flip" style="justify-self:center">顯示答案</button>`}
  </div>`;
};
function doGrade(q) {
  const id = RUN.queue[RUN.i];
  grade(id, q);
  markAnswer(id, q > 0, 'review');
  RUN.counts[q]++; RUN.n++;
  addXP(2); logAct('review');
  if (q === 0 && (RUN.again[id] || 0) < 2) { RUN.again[id] = (RUN.again[id] || 0) + 1; RUN.queue.push(id); }
  RUN.i++; RUN.flip = false;
  save();
  if (RUN.i >= RUN.queue.length) setTimeout(confetti, 60);
  render();
}

Object.assign(ACT, {
  'open-domain': el => { S.ui.domain = el.dataset.d; DRAFTS.learnBand = 0; save(); go('learn'); },
  'set-domain': el => { S.ui.domain = el.dataset.d; DRAFTS.learnBand = 0; save(); render(); },
  'learn-band': el => { DRAFTS.learnBand = +el.dataset.b; render(); },
  lesson: el => startLesson(el.dataset.d, +el.dataset.k),
  placement: el => startPlacement(el.dataset.d, +el.dataset.l),
  leveltest: () => startLevelTest(),
  next: () => nextStep(),
  ans: el => {
    const st = curStep(); if (!st || RUN.ans) return; const i = +el.dataset.i;
    if (st.q.tp === 'gmc') answer(i === st.q.g.a, { pick: i }); else answer(st.q.opts[i].id === st.q.id, { pick: i });
  },
  hint: () => { RUN.hint = true; const v = $('#spell')?.value || ''; render(); const s = $('#spell'); if (s) { s.value = v; s.focus(); } },
  giveup: () => answer(false, { typed: $('#spell')?.value || '' }),
  'start-review': el => startReview(el.dataset.m || 'en'),
  flip: () => { if (!RUN) return; RUN.flip = !RUN.flip; render(); },
  grade: el => { if (RUN?.kind === 'review' && RUN.flip) doGrade(+el.dataset.q); }
});
