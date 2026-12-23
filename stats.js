/* 單字庫、學習紀錄：程度、學習計畫設定、技能分析、弱點、每週報表、AI 學習報告、設定與備份 */
'use strict';

/* =========================================================
 * 單字庫（分頁顯示）
 * ========================================================= */
function wordFilter() {
  const q = norm(DRAFTS.wq), qz = DRAFTS.wq.trim();
  let list = WORDS.filter(w => (DRAFTS.wd === 'all' || w.d === DRAFTS.wd) && (DRAFTS.wl === 'all' || w.level === +DRAFTS.wl));
  if (DRAFTS.wst === 'star') list = list.filter(w => S.stars.includes(w.id));
  else if (DRAFTS.wst === 'wrong') list = list.filter(w => (ws(w.id)?.w || 0) > 0);
  else if (DRAFTS.wst !== 'all') list = list.filter(w => status(w.id) === DRAFTS.wst);
  if (q) list = list.filter(w => norm(w.w).includes(q) || w.zh.includes(qz) || norm(w.abbr).includes(q) || norm(w.ex).includes(q));
  return list;
}
VIEWS.words = function () {
  const list = wordFilter();
  const shown = list.slice(0, DRAFTS.wlimit);
  return `<div class="wrap band">
    <div class="sec-h"><div><h1>單字庫</h1><p class="muted">${WORDS.length} 個專業字彙，每個字都標 CEFR 等級；可搜尋英文、中文、縮寫或例句。</p></div></div>
    <div style="display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:10px" class="wfilters">
      <input type="search" id="wq" data-model="wq" placeholder="搜尋，例如 yield、良率、FEC" value="${esc(DRAFTS.wq)}" aria-label="搜尋單字">
      <select data-model="wd" aria-label="專業"><option value="all">全部專業</option>${D.map(d => `<option value="${d.id}" ${DRAFTS.wd === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
      <select data-model="wl" aria-label="等級"><option value="all">全部等級</option>${[1, 2, 3, 4].map(L => `<option value="${L}" ${DRAFTS.wl == L ? 'selected' : ''}>${LV_NAME[L]}</option>`).join('')}</select>
      <select data-model="wst" aria-label="狀態">${[['all', '全部狀態'], ['new', '未學'], ['learning', '學習中'], ['mastered', '已熟練'], ['star', '收藏'], ['wrong', '答錯過']].map(([k, t]) => `<option value="${k}" ${DRAFTS.wst === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <div id="wbox">${wordBox(list, shown)}</div>
  </div>`;
};
function wordBox(list, shown) {
  return `<p class="muted small" style="margin:12px 0" id="wcount">共 ${list.length} 個字${list.length > shown.length ? `，顯示前 ${shown.length} 個` : ''}</p>
    <table class="wtable stack" id="wtable"><thead><tr><th>單字</th><th>中文</th><th>專業／等級</th><th>狀態</th><th></th></tr></thead><tbody>${wordRows(shown, true)}</tbody></table>
    ${list.length ? '' : '<p class="muted">找不到符合的字。</p>'}
    ${list.length > shown.length ? `<button class="btn" data-act="w-more" style="margin-top:12px">再顯示 120 個</button>` : ''}`;
}
function refreshWordTable() {
  if (route() !== 'words') return;
  const list = wordFilter();
  const box = $('#wbox'); if (box) box.innerHTML = wordBox(list, list.slice(0, DRAFTS.wlimit));
}

/* =========================================================
 * 學習紀錄、弱點分析、報表、設定
 * ========================================================= */
const QT_NAME = { en2zh: '英選中', zh2en: '中選英', cloze: '克漏字', spell: '拼字', listen: '聽字', review: '複習自評', flash: '翻卡', match: '配對', sentence: '造句', grammar: '文法（檢定）', 'g-mc': '文法選擇', 'g-fill': '文法填空', 'g-order': '句子重組', 'listen-meeting': '聽力：會議', 'listen-phone': '聽力：電話', 'listen-presentation': '聽力：簡報', 'read-spec': '閱讀：規格', 'read-email': '閱讀：郵件', 'read-report': '閱讀：報告' };
function skillScores() {
  const sk = k => { const x = S.sk[k]; return x ? pct(x.c, x.w) : null; };
  const wrv = Object.values(S.wr).map(x => x.last);
  const speak = [...S.pron.slice(-10).map(x => x.s), ...S.talk.slice(-10).map(x => x.s)];
  return [
    { k: 'vocab', t: '詞彙', v: sk('vocab'), n: (S.sk.vocab?.c || 0) + (S.sk.vocab?.w || 0) },
    { k: 'grammar', t: '文法', v: sk('grammar'), n: (S.sk.grammar?.c || 0) + (S.sk.grammar?.w || 0) },
    { k: 'listen', t: '聽力', v: sk('listen'), n: (S.sk.listen?.c || 0) + (S.sk.listen?.w || 0) },
    { k: 'read', t: '閱讀', v: sk('read'), n: (S.sk.read?.c || 0) + (S.sk.read?.w || 0) },
    { k: 'write', t: '寫作', v: wrv.length ? avg(wrv) : sk('write'), n: wrv.length + (S.sk.write?.c || 0) + (S.sk.write?.w || 0) },
    { k: 'speak', t: '口說', v: speak.length ? avg(speak) : null, n: speak.length }
  ];
}
function weakWords(n = 12) {
  return WORDS.map(w => ({ w, s: ws(w.id) })).filter(x => x.s && (x.s.w || 0) > 0)
    .map(x => ({ ...x, k: (x.s.w || 0) * 2 + (x.s.l || 0) * 2 - (x.s.c || 0) * 0.5 })).filter(x => x.k > 0)
    .sort((a, b) => b.k - a.k).slice(0, n);
}
function weekStats(offset) {
  const end = addDays(today(), -7 * offset), start = addDays(end, -6);
  const sum = {}; let xp = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) { xp += S.days[d] || 0; for (const [k, v] of Object.entries(S.log[d] || {})) sum[k] = (sum[k] || 0) + v; }
  const newWords = Object.values(S.words).filter(s => s.first && s.first >= start && s.first <= end).length;
  return { start, end, xp, sum, newWords };
}
VIEWS.stats = function () {
  const learned = WORDS.filter(w => isLearned(w.id)).length, mastered = WORDS.filter(w => status(w.id) === 'mastered').length;
  const lv = levelInfo();
  const end = today(); const start = addDays(end, -83 - pdate(end).getDay());
  const cells = []; for (let d = start; d <= end; d = addDays(d, 1)) { const x = S.days[d] || 0; cells.push(`<i data-l="${x === 0 ? 0 : x < S.settings.goal / 2 ? 1 : x < S.settings.goal ? 2 : 3}" title="${d}：${x} XP"></i>`); }
  const st = S.settings, pl = S.plan;
  const skills = skillScores();
  const qts = Object.entries(S.qt).filter(([k, v]) => QT_NAME[k] && v.c + v.w >= 3).map(([k, v]) => ({ k, t: QT_NAME[k], p: pct(v.c, v.w), n: v.c + v.w })).sort((a, b) => a.p - b.p);
  const weak = weakWords();
  const weakG = GRAMMAR.filter(u => S.gram[u.id] && S.gram[u.id].best < 70).sort((a, b) => S.gram[a.id].best - S.gram[b.id].best).slice(0, 6);
  const w0 = weekStats(0), w1 = weekStats(1);
  const ACTS = [['lesson', '上課'], ['review', '複習'], ['grammar', '文法'], ['listen', '聽力'], ['read', '閱讀'], ['write', '寫作'], ['talk', 'AI 對話'], ['pron', '發音'], ['quiz', '測驗練習']];
  const days7 = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));
  const mx7 = Math.max(S.settings.goal, ...days7.map(d => S.days[d] || 0));
  const rep = S.report;
  const bandCov = [1, 2, 3, 4].map(b => { const all = WORDS.filter(w => w.level === b); return { b, l: all.filter(w => isLearned(w.id)).length, n: all.length }; });
  return `<div class="wrap band">
    <div class="sec-h"><div><h1>學習紀錄與分析</h1><p class="muted">累積 ${S.xp} XP · 連續 ${streak()} 天 · 已學 ${learned} 字 · 已熟練 ${mastered} 字</p></div></div>
    <div class="hero" style="border-radius:14px"><div class="wrap" style="grid-template-columns:minmax(0,4fr) minmax(0,6fr)">
      <div class="readout"><span class="lbl">目前估計程度</span><div class="big">${lv ? esc(lv.cefr) : '—'}</div>
        <p class="small" style="opacity:.85">${lv ? `約 TOEIC 聽讀 ${esc(lv.toeic)} 分，${esc(lv.date)} 檢定。依 ETS 公布的 CEFR 對照，僅供參考。` : '還沒做過程度檢定。'}</p>
        <p class="small" style="opacity:.85">目標：${esc(pl.target)}（約 TOEIC ${CEFR_TOEIC[pl.target] || ''}）</p>
        <button class="btn pri" data-act="leveltest" style="justify-self:start">${lv ? '重新檢定' : '開始程度檢定'}</button>
        ${S.tests.length > 1 ? `<p class="small" style="opacity:.8">歷次：${S.tests.slice(-6).map(t => esc(t.t.slice(5)) + ' ' + esc(t.cefr)).join(' → ')}</p>` : ''}
      </div>
      <div class="panelbox" style="align-content:start"><h3>學習計畫</h3>
        <div class="grid2">
          <label class="f">目標等級<select data-model="plan-target">${['B1', 'B2', 'C1'].map(c => `<option value="${c}" ${pl.target === c ? 'selected' : ''}>${c}（TOEIC ${CEFR_TOEIC[c]}）</option>`).join('')}</select></label>
          <label class="f">每天時間<select data-model="plan-min">${[15, 30, 45, 60].map(m => `<option value="${m}" ${pl.minutes === m ? 'selected' : ''}>${m} 分鐘</option>`).join('')}</select></label>
          <label class="f">每日 XP 目標<select data-model="goal">${[10, 20, 30, 50, 80].map(g => `<option value="${g}" ${st.goal === g ? 'selected' : ''}>${g} XP</option>`).join('')}</select></label>
        </div>
        <span class="small muted">重點專業（最多 3 個，今日計畫與程度檢定會優先用）</span>
        <div class="row">${D.map(d => `<button class="chip" data-act="plan-focus" data-d="${d.id}" aria-pressed="${pl.focus.includes(d.id)}">${esc(d.name)}</button>`).join('')}</div>
      </div>
    </div></div>
  </div>
  <div class="wrap band"><div class="sec-h"><h2>技能分析</h2><span class="small muted">依你的作答紀錄計算；灰色表示資料還不夠</span></div>
    <div class="skills">${skills.map(s => `<div class="sk ${s.v == null ? 'na' : ''}"><span>${s.t}</span><span class="t"><i style="--p:${s.v ?? 0}%;background:${s.v == null ? 'var(--line)' : s.v >= 80 ? 'var(--ok)' : s.v >= 60 ? 'var(--ink)' : 'var(--red)'}"></i></span><b>${s.v == null ? '—' : s.v}</b><small class="muted">${s.n ? s.n + ' 筆' : '尚無資料'}</small></div>`).join('')}</div>
    ${(() => { const have = skills.filter(s => s.v != null && s.n >= 5).sort((a, b) => a.v - b.v); return have.length ? `<p class="note" style="margin-top:12px">目前最弱：<b>${have[0].t}</b>（${have[0].v} 分）${have.length > 1 ? `，最強：<b>${have[have.length - 1].t}</b>（${have[have.length - 1].v} 分）` : ''}。</p>` : ''; })()}
  </div>
  <div class="wrap band"><div class="grid2 wide">
    <div><h2 style="margin-bottom:12px">題型正確率（低到高）</h2>
      ${qts.length ? `<div class="hbars">${qts.slice(0, 10).map(q => `<div class="hb"><span>${q.t}</span><span class="t"><i style="--p:${q.p}%"></i></span><b>${q.p}%</b></div>`).join('')}</div>` : '<p class="muted">作答 3 題以上的題型會出現在這裡。</p>'}</div>
    <div><h2 style="margin-bottom:12px">最需要加強的單字</h2>
      ${weak.length ? `<table class="wtable"><tbody>${weak.map(x => `<tr><td class="w">${esc(x.w.w)}<small>${esc(x.w.zh)}</small></td><td class="small muted">錯 ${x.s.w || 0} · 對 ${x.s.c || 0}</td><td><div class="acts">${spk(x.w.w)}</div></td></tr>`).join('')}</tbody></table>
        <button class="btn sm" data-act="drill-weak" style="margin-top:10px">用錯題本練習</button>` : '<p class="muted">還沒有答錯的字。</p>'}</div>
  </div></div>
  <div class="wrap band"><div class="grid2 wide">
    <div><h2 style="margin-bottom:12px">待加強的文法單元</h2>
      ${weakG.length ? `<div class="plist">${weakG.map(u => `<button class="pitem" data-act="open-unit" data-id="${u.id}"><span class="ptype">${esc(u.id.toUpperCase())}</span><span><b>${esc(u.title)}</b></span><span class="pscore">${S.gram[u.id].best}%</span></button>`).join('')}</div>` : '<p class="muted">做過的文法單元都在 70 分以上，或還沒開始做。</p>'}</div>
    <div><h2 style="margin-bottom:12px">各等級詞彙覆蓋</h2>
      <div class="hbars">${bandCov.map(x => `<div class="hb"><span>${BANDS[x.b]} ${BAND_CEFR[x.b]}</span><span class="t"><i style="--p:${x.l / x.n * 100}%"></i></span><b>${x.l}/${x.n}</b></div>`).join('')}</div></div>
  </div></div>
  <div class="wrap band"><div class="sec-h"><h2>每週報表</h2><span class="small muted">${w0.start.slice(5)}–${w0.end.slice(5)}，和前一週比較</span></div>
    <div class="weekbars">${days7.map(d => `<div><span class="wb" style="--h:${(S.days[d] || 0) / mx7 * 100}%"></span><b>${S.days[d] || 0}</b><small>${'日一二三四五六'[pdate(d).getDay()]}</small></div>`).join('')}</div>
    <table class="wtable" style="margin-top:14px"><thead><tr><th>項目</th><th>本週</th><th>上週</th></tr></thead><tbody>
      <tr><td>XP</td><td><b>${w0.xp}</b></td><td>${w1.xp}</td></tr>
      <tr><td>新學單字</td><td><b>${w0.newWords}</b></td><td>${w1.newWords}</td></tr>
      ${ACTS.map(([k, t]) => `<tr><td>${t}</td><td><b>${w0.sum[k] || 0}</b></td><td>${w1.sum[k] || 0}</td></tr>`).join('')}
    </tbody></table>
  </div>
  <div class="wrap band"><div class="sec-h"><h2>AI 學習報告</h2><button class="btn pri need-ai" data-act="ai-report" ${TOOL_CTL ? 'disabled' : ''}>${rep ? '重新分析' : '請 Claude 分析我的學習'}</button></div>
    <p class="note ai-off">AI 報告需要你自己的 Anthropic API key，請在本頁下方「AI 設定」貼上。</p>
    ${DRAFTS.busy === 'report' ? think('Claude 正在分析你的學習紀錄') : ''}
    ${DRAFTS.reportErr ? `<div class="warn">${esc(DRAFTS.reportErr)}</div>` : ''}
    ${rep ? `<div class="panelbox"><p class="small muted">${esc(rep.t)} 的分析</p><p><b>${esc(rep.summary)}</b></p>
      <div class="grid2 wide"><div><b>優勢</b><ul>${rep.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><div><b>弱點</b><ul>${rep.weaknesses.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      ${rep.plan.length ? `<b>接下來 7 天建議</b><ol>${rep.plan.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      ${rep.tips.length ? `<b>學習技巧</b><ul>${rep.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : '<p class="muted">Claude 會讀你的技能分數、題型正確率、弱點單字與文法、每週活動，寫出分析與 7 天計畫。</p>'}
  </div>
  <div class="wrap band"><h2 style="margin-bottom:12px">最近 12 週</h2><div class="heat" aria-label="每日 XP 熱度圖">${cells.join('')}</div>
    <p class="small muted" style="margin-top:8px">顏色越紅代表當天 XP 越接近或超過每日目標。</p></div>
  <div class="wrap band"><h2 style="margin-bottom:12px">各專業進度</h2>
    <div class="hbars">${D.map(d => { const c = domainCounts(d.id); return `<div class="hb"><span>${esc(d.name)}</span><span class="t"><i style="--p:${c.l / c.n * 100}%"></i><b style="--m:${c.m / c.n * 100}%"></b></span><b>${c.l}/${c.n}</b></div>`; }).join('')}</div>
    <p class="small muted" style="margin-top:8px">黑色＝已學，紅色＝已熟練。</p></div>
  <div class="wrap band"><h2 style="margin-bottom:14px">設定</h2>
    <div class="grid3">
      <label class="f">發音來源<select data-model="engine"><option value="auto" ${st.engine === 'auto' ? 'selected' : ''}>自動</option>${window.STANDALONE ? '' : `<option value="claude" ${st.engine === 'claude' ? 'selected' : ''} ${Voice.tts ? '' : 'disabled'}>Claude 語音${Voice.tts ? '' : '（此環境不可用）'}</option>`}<option value="browser" ${st.engine === 'browser' ? 'selected' : ''} ${Voice.browserOK() ? '' : 'disabled'}>瀏覽器語音</option></select></label>
      <label class="f">語速 <span id="rate-v">${st.rate.toFixed(2)}x</span><input type="range" min="0.7" max="1.3" step="0.05" value="${st.rate}" data-model="rate" style="min-height:44px"></label>
    </div>
    <div class="row" style="margin-top:14px">
      <button class="chip" data-act="toggle" data-k="sound" aria-pressed="${st.sound}">答題音效</button>
      <button class="chip" data-act="toggle" data-k="unlockAll" aria-pressed="${st.unlockAll}">解鎖全部課程（不依序）</button>
      <button class="btn ghost sm" data-act="say" data-t="The first pass yield dropped to ninety-two percent.">試聽發音</button>
    </div>
    <p class="note" style="margin-top:12px">目前發音：${Voice.engine() === 'claude' ? 'Claude 語音' : Voice.engine() === 'browser' ? '瀏覽器語音' : '不可用'} · 語音輸入：${Dict.ok() ? '可用' : '此環境不可用'} · AI：${AI.state === 'on' && !AI.denied ? '可用' : AI.state === 'pending' ? '連線中' : window.STANDALONE ? '尚未設定 API key' : '不可用'} · 儲存：${esc($('#sync')?.textContent || '')}</p>
  </div>
  ${aiSettings()}
  <div class="wrap band"><h2 style="margin-bottom:12px">備份與重設</h2>
    <div class="row"><button class="btn" data-act="export">複製進度備份</button><button class="btn" data-act="import-open">匯入備份</button><button class="btn" data-act="reset-open" style="border-color:var(--red);color:var(--red-ink)">重設所有進度</button></div>
    <p class="note" style="margin-top:10px">備份是一段文字，可貼到記事本保存；換瀏覽器或要還原時貼回「匯入備份」。</p>
  </div>`;
};
/* ---------- AI 設定（獨立版：自備 Anthropic API key） ---------- */
function aiSettings() {
  const P = window.Platform; if (!P) return '';
  const has = P.Keys.has(), cur = P.Keys.model(), m = DRAFTS.akMsg;
  return `<div class="wrap band" id="ai-settings"><h2 style="margin-bottom:12px">AI 設定（自備 Anthropic API key）</h2>
    <p>目前狀態：${has ? `<b>已設定</b> <code>${esc(P.Keys.mask())}</code>` : '<b>尚未設定</b>。AI 功能先隱藏，其餘功能都能正常使用。'}</p>
    <div class="grid3" style="margin-top:12px">
      <label class="f">${has ? '換一把 API key' : 'API key'}<input id="ak-in" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" aria-describedby="ak-risk"></label>
      <label class="f">模型<select data-model="ai-model">${P.MODELS.map(x => `<option value="${esc(x.id)}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    </div>
    <div class="row" style="margin-top:12px">
      <button class="btn pri" data-act="ak-save">儲存 key</button>
      <button class="btn" data-act="ak-test" ${has && !DRAFTS.akBusy ? '' : 'disabled'}>測試連線</button>
      <button class="btn" data-act="ak-clear" ${has ? '' : 'disabled'} style="border-color:var(--red);color:var(--red-ink)">清除 key</button>
    </div>
    ${DRAFTS.akBusy ? think('正在測試連線') : ''}
    ${m ? `<div class="${m.ok ? 'note' : 'warn'}" style="margin-top:10px" role="status">${esc(m.t)}</div>` : ''}
    <div class="note" id="ak-risk" style="margin-top:14px"><b>使用前請先了解：</b>
      <ul style="margin:6px 0 0 18px;display:grid;gap:4px">
        <li>key 以明文存在這個瀏覽器的 localStorage，只會直接送到 api.anthropic.com，不會傳給本網站或任何其他伺服器。</li>
        <li>能使用這個瀏覽器的人、惡意的瀏覽器擴充功能，或被竄改的網頁，都有可能讀到 key 並花用你的額度。公用或共用電腦請不要儲存 key。</li>
        <li>建議在 Anthropic Console 另外建立一把只給這個 App 用的 key，並設定每月花費上限；不用時按「清除 key」，或到 Console 撤銷它。</li>
        <li>使用 AI 功能時，你輸入的對話、寫作和學習數據會送到 Anthropic 處理，費用依用量向你的 Anthropic 帳戶收取。</li>
        <li>Claude Opus 5.6 需要 Anthropic 保存資料 30 天；若公司帳戶設定零資料保存，請改選其他模型或洽管理員。</li>
      </ul></div>
  </div>`;
}
async function akTest() {
  DRAFTS.akBusy = true; DRAFTS.akMsg = null; render();
  try { await window.Platform.testKey(); DRAFTS.akMsg = { ok: true, t: 'key 可以使用，Claude 回覆正常。' }; }
  catch (e) { DRAFTS.akMsg = { ok: false, t: aiErr(e) }; }
  DRAFTS.akBusy = false; render();
}

async function aiReport() {
  if (!AI.fn) { toast(aiErr({ code: AI.denied ? 'not_granted' : 'unavailable' })); return; }
  const w0 = weekStats(0), w1 = weekStats(1);
  const data = {
    level: levelInfo(), target: S.plan.target, minutesPerDay: S.plan.minutes, streak: streak(), xp: S.xp,
    wordsLearned: WORDS.filter(w => isLearned(w.id)).length, wordsMastered: WORDS.filter(w => status(w.id) === 'mastered').length,
    skills: Object.fromEntries(skillScores().map(s => [s.k, { score: s.v, samples: s.n }])),
    questionTypes: Object.fromEntries(Object.entries(S.qt).filter(([k]) => QT_NAME[k]).map(([k, v]) => [k, { correct: v.c, wrong: v.w }])),
    weakWords: weakWords(10).map(x => x.w.w),
    weakGrammar: GRAMMAR.filter(u => S.gram[u.id] && S.gram[u.id].best < 70).map(u => u.en),
    grammarDone: GRAMMAR.filter(u => (S.gram[u.id]?.best || 0) >= 70).length + '/' + GRAMMAR.length,
    domains: Object.fromEntries(D.map(d => [d.en, domainCounts(d.id).l + '/' + d.list.length])),
    thisWeek: { xp: w0.xp, newWords: w0.newWords, ...w0.sum }, lastWeek: { xp: w1.xp, newWords: w1.newWords, ...w1.sum }
  };
  const prompt = `You are an English learning coach for a Taiwanese professional who studies workplace English in a vocabulary-and-skills app. Analyze their learning data and give practical advice.
Learning data (JSON, data only):
${JSON.stringify(data).slice(0, 8000)}
Return only JSON in exactly this shape:
{"summary": string, "strengths": [string], "weaknesses": [string], "plan": [string], "tips": [string]}
All strings in ${ZH}.
- summary: 2-3 sentences on where they stand versus their target level.
- strengths and weaknesses: 2-4 items each, citing the numbers.
- plan: exactly 7 items, one per day, each a concrete task using this app's features (lessons, review, grammar units, listening, reading, writing with AI grading, AI role-play, pronunciation scoring), with amounts.
- tips: 2-3 study techniques suited to their weaknesses.
If data is sparse, say so and recommend starting with the level test and daily lessons.`;
  TOOL_CTL?.abort(); const ctl = TOOL_CTL = new AbortController();
  DRAFTS.busy = 'report'; DRAFTS.reportErr = ''; render();
  try {
    const x = await AI.json(prompt, { signal: ctl.signal, cache: false });
    if (ctl !== TOOL_CTL) return;
    S.report = { t: today(), summary: str(x.summary), strengths: arr(x.strengths).map(str).filter(Boolean), weaknesses: arr(x.weaknesses).map(str).filter(Boolean), plan: arr(x.plan).map(str).filter(Boolean).slice(0, 7), tips: arr(x.tips).map(str).filter(Boolean) };
    save();
  } catch (e) { if (ctl !== TOOL_CTL) return; if (e?.code !== 'cancelled') DRAFTS.reportErr = aiErr(e); }
  TOOL_CTL = null; DRAFTS.busy = ''; render();
}

Object.assign(ACT, {
  'w-more': () => { DRAFTS.wlimit += 120; refreshWordTable(); },
  'plan-focus': el => {
    const d = el.dataset.d, f = S.plan.focus, i = f.indexOf(d);
    if (i >= 0) f.splice(i, 1); else { if (f.length >= 3) { toast('最多選 3 個重點專業'); return; } f.push(d); }
    save(); render();
  },
  'drill-weak': () => { DRAFTS.pd = 'all'; DRAFTS.psrc = 'wrong'; startPractice('flash'); },
  'ai-report': () => aiReport(),
  'ak-save': async () => {
    const inp = $('#ak-in'); const err = window.Platform.Keys.set(inp ? inp.value : '');
    if (err) { DRAFTS.akMsg = { ok: false, t: err }; render(); return; }
    if (inp) inp.value = '';
    await AI.reinit();
    DRAFTS.akMsg = { ok: true, t: '已儲存。可以按「測試連線」確認 key 能用（會送出一個很小的請求）。' }; render();
  },
  'ak-test': () => akTest(),
  'ak-clear': async () => {
    window.Platform.Keys.clear(); await AI.reinit();
    DRAFTS.akMsg = { ok: true, t: '已從這個瀏覽器清除 key。若擔心外流，也請到 Anthropic Console 撤銷它。' }; render();
  },
  'goto-ai-settings': () => { go('stats'); setTimeout(() => $('#ai-settings')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); },
  star: el => { const id = el.dataset.id; const i = S.stars.indexOf(id); if (i >= 0) S.stars.splice(i, 1); else S.stars.push(id); save(); const on = i < 0; el.classList.toggle('on', on); el.innerHTML = on ? I.starOn : I.star; el.setAttribute('aria-label', on ? '取消收藏' : '收藏'); },
  toggle: el => { const k = el.dataset.k; S.settings[k] = !S.settings[k]; save(); render(); },
  export: () => { const t = JSON.stringify(S); navigator.clipboard?.writeText(t).then(() => toast('已複製進度備份，請貼到安全的地方保存'), () => showModal(`<h3>進度備份</h3><p class="small muted">無法自動複製，請全選下方文字後手動複製。</p><textarea readonly style="min-height:200px">${esc(t)}</textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-act="close">關閉</button></div>`)); },
  'import-open': () => showModal(`<h3>匯入備份</h3><p class="small muted">貼上先前「複製進度備份」得到的文字。匯入會取代目前的進度。</p><textarea id="imp" style="min-height:180px" aria-label="備份文字"></textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-act="close">取消</button><button class="btn pri" data-act="import-do">匯入</button></div>`),
  'import-do': () => {
    try {
      const o = JSON.parse($('#imp').value);
      if (!o || (o.v !== 1 && o.v !== 2) || typeof o.words !== 'object') throw 0;
      S = normalize(o); save(); closeModal(); render(); toast('已匯入進度');
    } catch { toast('這段文字不是有效的備份'); }
  },
  'reset-open': () => showModal(`<h3>重設所有進度？</h3><p>所有已學單字、複習排程、XP、文法、聽讀寫與口說紀錄都會清除，且無法復原。建議先「複製進度備份」。</p><div class="row" style="justify-content:flex-end"><button class="btn" data-act="close" autofocus>取消</button><button class="btn pri" data-act="reset-do">確定重設</button></div>`),
  'reset-do': () => { const keep = S.settings, plan = S.plan; S = fresh(); S.settings = keep; S.plan = plan; save(); closeModal(); stopRun(); go('home'); toast('已重設進度'); }
});
