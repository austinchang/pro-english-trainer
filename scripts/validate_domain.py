#!/usr/bin/env python3
"""驗證單一專業內容檔 content/<id>.json。
用法：python3 scripts/validate_domain.py content/biz.json
（會讀取同一個 repo 的 words.js 取得第一版的 36 個字，確認仍保留且順序不變）"""
import json, re, sys, os
p = sys.argv[1]
did = os.path.basename(p).split('.')[0]
errs = []
def E(m): errs.append(m)
try:
    d = json.load(open(p, encoding='utf-8'))
except Exception as e:
    print('JSON parse error:', e); sys.exit(1)
# 讀原本 36 字
WORDS_JS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'words.js')
src = open(WORDS_JS, encoding='utf-8').read()
js = src[src.index('['):src.rindex('];', 0, src.index('window.LEVELS'))+1]
# 粗略抽出這個 domain 的 words：用 node 會更穩，這裡呼叫 node
import subprocess
old = json.loads(subprocess.check_output(['node', '-e', "global.window={};require(process.argv[2]);const d=window.DOMAINS.find(x=>x.id===process.argv[1]);console.log(JSON.stringify(d?d.words:null))", did, WORDS_JS]))
if old is None: E('unknown domain id ' + did); old = []
CEFR = {'A1','A2','B1','B2','C1','C2'}
POS = {'n.','v.','adj.','adv.','prep.','conj.','phr.','phr. v.','idiom','abbr.'}
SIMP = set(c for c in ('这们个为发时实进过对产动关说网络数据业务电话质设计级测试应该联系开问题报表单节点频带传输宽负载软硬启现会议长岗价资讯译订贷账户汇币税银钱证书项预计划组织员审批签确认发货运输仓储库存检验标准规范达标损坏维修护换货'
           .replace('长','').replace('会','').replace('议','').replace('准','').replace('范','').replace('划','').replace('表','').replace('系','')) if c not in '修批存硬庫')
BAN = ['信息','軟件','硬件','網絡','服務器','默認','視頻','數據庫','鼠標','屏幕','打印','內存','芯片','激活','質量問題','程序員','數據']
def has_simp(s): return [c for c in s if c in SIMP]
def span(word, ex, abbr=''):
    forms = [word] + ([abbr] if abbr else [])
    for f in forms:
        b = re.escape(f.lower())
        pats = [r'\b' + b + r"(?:s|es|ed|d|ing|[bdgklmnprt](?:ed|ing))?\b"]
        if f.lower().endswith('y'): pats.append(r'\b' + re.escape(f.lower()[:-1]) + r'ies\b'); pats.append(r'\b' + re.escape(f.lower()[:-1]) + r'ied\b')
        if f.lower().endswith('e'): pats.append(r'\b' + re.escape(f.lower()[:-1]) + r'ing\b')
        for pt in pats:
            if re.search(pt, ex, re.I): return True
    return False
if d.get('id') != did: E('id field must be ' + did)
oc = d.get('old_cefr')
if not (isinstance(oc, list) and len(oc) == len(old) and all(x in CEFR for x in oc)): E('old_cefr must be %d CEFR codes' % len(old))
words = d.get('words')
if not isinstance(words, list): E('words missing'); words = []
seen = {w[0].lower() for w in old}
dist = {}
for i, w in enumerate(words):
    tag = 'words[%d]' % i
    if not (isinstance(w, list) and len(w) in (5, 6) and all(isinstance(x, str) and x.strip() for x in w)):
        E(tag + ' must be [word,pos,zh,example,cefr(,abbr)] non-empty strings: %r' % (w,)); continue
    word, pos, zh, ex, cefr = w[:5]; abbr = w[5] if len(w) == 6 else ''
    if word.lower() in seen: E(tag + ' duplicate word: ' + word)
    seen.add(word.lower())
    if pos not in POS: E(tag + ' bad pos %r (allowed %s)' % (pos, sorted(POS)))
    if cefr not in CEFR: E(tag + ' bad cefr ' + cefr)
    dist[cefr] = dist.get(cefr, 0) + 1
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 \-'/.&]*", word): E(tag + ' word has odd characters: ' + word)
    if not span(word, ex, abbr): E(tag + ' example does not contain the word (or regular inflection / abbr): %s | %s' % (word, ex))
    n = len(ex.split())
    if n < 5 or n > 24: E(tag + ' example should be 5-24 words: ' + ex)
    if not re.search(r'[\u4e00-\u9fff]', zh): E(tag + ' zh must be Chinese: ' + zh)
    s = has_simp(zh)
    if s: E(tag + ' simplified chars %s in %s' % (''.join(s), zh))
    for b in BAN:
        if b in zh: E(tag + ' mainland term %s in %s' % (b, zh))
total = len(words) + len(old)
if total < 300: E('need at least 300 words in total incl. the %d existing, have %d' % (len(old), total))
def mcq(q, tag):
    if not (isinstance(q, dict) and isinstance(q.get('q'), str) and q['q'].strip() and isinstance(q.get('opts'), list) and len(q['opts']) == 4
            and all(isinstance(o, str) and o.strip() for o in q['opts']) and isinstance(q.get('a'), int) and 0 <= q['a'] < 4 and isinstance(q.get('why'), str) and q['why'].strip()):
        E(tag + ' question must be {q, opts[4], a:0-3, why(zh)}'); return
    if len(set(o.strip().lower() for o in q['opts'])) != 4: E(tag + ' options not unique')
    if has_simp(q['why']): E(tag + ' simplified chars in why')
L = d.get('listening', [])
if not (isinstance(L, list) and len(L) >= 3): E('listening needs >=3 items')
types = set()
for i, x in enumerate(L):
    tag = 'listening[%d]' % i
    try:
        types.add(x['type'])
        assert x['type'] in ('meeting', 'phone', 'presentation')
        assert x['cefr'] in CEFR and isinstance(x['title'], str) and re.search(r'[\u4e00-\u9fff]', x['title'])
        sp = x['speakers']; assert isinstance(sp, dict) and 1 <= len(sp) <= 4
        lines = x['lines']; assert isinstance(lines, list) and 8 <= len(lines) <= 18
        for ln in lines: assert isinstance(ln, list) and len(ln) == 2 and ln[0] in sp and isinstance(ln[1], str) and ln[1].strip()
        if x['type'] == 'presentation': assert len(sp) >= 1
        else: assert len(sp) >= 2
        qs = x['questions']; assert isinstance(qs, list) and len(qs) >= 4
        for j, q in enumerate(qs): mcq(q, tag + '.questions[%d]' % j)
        wc = sum(len(l[1].split()) for l in lines); assert 120 <= wc <= 420, 'word count %d' % wc
    except Exception as e: E(tag + ' invalid: %r' % (e,))
if types != {'meeting', 'phone', 'presentation'}: E('listening must include meeting, phone and presentation')
R = d.get('reading', [])
if not (isinstance(R, list) and len(R) >= 3): E('reading needs >=3 items')
rt = set()
for i, x in enumerate(R):
    tag = 'reading[%d]' % i
    try:
        rt.add(x['type']); assert x['type'] in ('spec', 'email', 'report')
        assert x['cefr'] in CEFR and re.search(r'[\u4e00-\u9fff]', x['title'])
        wc = len(x['text'].split()); assert 140 <= wc <= 360, 'word count %d' % wc
        qs = x['questions']; assert len(qs) >= 4
        for j, q in enumerate(qs): mcq(q, tag + '.questions[%d]' % j)
        g = x['glossary']; assert 4 <= len(g) <= 10 and all(isinstance(e, dict) and e.get('en') and e.get('zh') and not has_simp(e['zh']) for e in g)
    except Exception as e: E(tag + ' invalid: %r' % (e,))
if rt != {'spec', 'email', 'report'}: E('reading must include spec, email and report')
W = d.get('writing', [])
if not (isinstance(W, list) and len(W) >= 3): E('writing needs >=3 items')
for i, x in enumerate(W):
    tag = 'writing[%d]' % i
    try:
        assert x['type'] in ('email', 'report', 'summary', 'message')
        assert x['cefr'] in CEFR and re.search(r'[\u4e00-\u9fff]', x['title']) and re.search(r'[\u4e00-\u9fff]', x['task'])
        assert not has_simp(x['task'] + x['title'] + ''.join(x['points']))
        assert 3 <= len(x['points']) <= 6 and isinstance(x['minWords'], int) and 40 <= x['minWords'] <= 250
        assert len(x['sample'].split()) >= x['minWords'] * 0.8
    except Exception as e: E(tag + ' invalid: %r' % (e,))
print('words: %d new + %d existing = %d; CEFR %s' % (len(words), len(old), total, dict(sorted(dist.items()))))
print('listening %d, reading %d, writing %d' % (len(L), len(R), len(W)))
if errs:
    print('%d ERRORS:' % len(errs))
    for e in errs[:80]: print(' -', e)
    sys.exit(1)
print('OK')
