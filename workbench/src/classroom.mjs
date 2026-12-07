/**
 * classroom.mjs · 课堂模式（上网课看 PPT 式学习流）
 *
 * 判据（对着用户指令逐条落）：
 *   一屏一个知识点；讲解 → 方法 → 示例 → 写作 → 闯关 → 章测 → 模拟考，顺序推进。
 *   有互动（翻页/展开/选项）、有 HTML、有交互（图示可点）、有写作（笔记）、
 *   有知识点（真实 analysis.tree）、有对应题目（questionIndex 按 pointId 匹配）。
 *   页面单列居中、留白充足。
 *
 * 数据来源红线：全部来自 host.action('get') 的真实分析；不现编知识点与题目。
 * localStorage 只存学生自己的进度与笔记，不覆盖 SRS（独立 key）。
 */

import { el } from './ui.js';
import { splitDesc, answerLetter, optionLetter, judge } from './study-hint.mjs';
import { buildMethodology, figureSpec } from './classroom-methods.mjs';
import { gaussFigure } from './classroom-figures.mjs';
import { buildIndex, search } from './search-index.mjs';

const LS = 'wb-classroom-v1';

function store(bookId) {
  const key = LS + ':' + bookId;
  let s = {};
  try { s = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { s = {}; }
  return {
    data: s,
    save() { try { localStorage.setItem(key, JSON.stringify(s)); } catch (e) { /* 隐私模式 */ } },
  };
}

/** 展平知识点：章 → 节 → 点，只取 point 层作为一屏。 */
function flattenPoints(analysis) {
  const out = [];
  const chapters = (analysis && analysis.tree && analysis.tree.children) || [];
  chapters.forEach((ch, ci) => {
    const sections = ch.children || [];
    sections.forEach((sec, si) => {
      (sec.children || []).forEach((pt) => {
        if (!pt || pt.type !== 'point') return;
        out.push({
          id: pt.id,
          title: pt.title || '',
          desc: pt.desc || '',
          types: pt.questionTypes || [],
          chapter: ch.title || '第 ' + (ci + 1) + ' 章',
          chapterIndex: ci,
          section: sec.title || '',
        });
      });
    });
  });
  return out;
}

/** 题目按 pointId 建索引；老数据没有 pointId 时用 pointPath 末段标题兜底。 */
function indexQuestions(analysis) {
  const byPoint = new Map();
  const byChapter = new Map();
  ((analysis && analysis.questionIndex) || []).forEach((g) => {
    ((g && g.items) || []).forEach((it) => {
      ((it && it.questions) || []).forEach((q) => {
        if (!q) return;
        const key = q.pointId || '';
        if (key && !byPoint.has(key)) byPoint.set(key, []);
        if (key) byPoint.get(key).push(q);
        const path = (q.pointPath || it.path || []);
        const ch = path[0] || '';
        if (ch && !byChapter.has(ch)) byChapter.set(ch, []);
        if (ch) byChapter.get(ch).push(q);
      });
    });
  });
  return { byPoint, byChapter };
}

/** 章节列表（真实树，不用题目反推）。 */
function chaptersOf(analysis) {
  return ((analysis && analysis.tree && analysis.tree.children) || []).map((ch, i) => ({
    title: ch.title || '第 ' + (i + 1) + ' 章',
    index: i,
    count: (ch.children || []).reduce((n, s) => n + ((s.children || []).length), 0),
  }));
}

/** 题卡（示例 / 闯关共用）：先答后揭。 */
function questionCard(q, opts) {
  const o = opts || {};
  const wrap = el('div', { class: 'cl-q' + (o.naked ? ' naked' : '') });
  const stem = el('div', { class: 'cl-q-stem', text: q.stem || '' });
  wrap.appendChild(stem);
  const source = q.source || {};
  const origin = q.origin || (typeof q.quoteVerified === 'boolean' ? (q.quoteVerified ? 'material' : 'model') : '');
  if (source.file || source.anchor || origin) {
    wrap.appendChild(el('div', {
      class: 'cl-q-src',
      text: [origin === 'material' ? '原题·原文已核' : origin === 'model' ? '模型生成题' : '',
        source.anchor ? '出处 ' + source.anchor : ''].filter(Boolean).join(' · '),
    }));
  }
  const options = (q.options || []).map(String);
  const chosen = { v: '' };
  const optionsEl = el('div', { class: 'cl-q-options' });
  const revealed = el('div', { class: 'cl-q-reveal hidden' });

  options.forEach((text) => {
    const letter = optionLetter(text) || String.fromCharCode(65 + options.indexOf(text));
    optionsEl.appendChild(el('button', {
      class: 'cl-q-option',
      text: text,
      onclick: (e) => {
        if (revealed.classList.contains('hidden') === false) return;
        chosen.v = letter;
        optionsEl.querySelectorAll('.cl-q-option').forEach((b) => b.classList.remove('on'));
        e.currentTarget.classList.add('on');
      },
    }));
  });
  wrap.appendChild(optionsEl);

  if (!o.readOnly) {
    const act = el('div', { class: 'cl-q-acts' });
    act.appendChild(el('button', {
      class: 'cl-btn small', text: '提交作答',
      onclick: () => {
        if (!chosen.v) { wrap.classList.add('shake'); setTimeout(() => wrap.classList.remove('shake'), 400); return; }
        const verdict = judge(q, chosen.v);
        revealed.classList.remove('hidden');
        revealed.innerHTML = '';
        revealed.appendChild(el('div', {
          class: 'cl-verdict ' + (verdict === 'correct' ? 'ok' : verdict === 'wrong' ? 'bad' : ''),
          text: verdict === 'correct' ? '答对了' : verdict === 'wrong' ? '再看看思路' : '答案无标准判分，自评对照',
        }));
        const answer = String(q.answer || '');
        revealed.appendChild(el('div', { class: 'cl-ans', text: answer }));
        const steps = q.solution || [];
        if (steps.length) {
          revealed.appendChild(el('div', { class: 'cl-steps-h', text: '分步解法' }));
          const ol = el('ol', { class: 'cl-steps' });
          steps.forEach((s) => ol.appendChild(el('li', { text: String(s) })));
          revealed.appendChild(ol);
        }
        if (q.rationale) revealed.appendChild(el('div', { class: 'cl-why', text: '思路：' + q.rationale }));
        if (q.pitfalls) revealed.appendChild(el('div', { class: 'cl-trap', text: '易错：' + q.pitfalls }));
        optionsEl.querySelectorAll('.cl-q-option').forEach((b) => {
          const letter = optionLetter(b.textContent) || '';
          b.classList.add(letter === answerLetter(q.answer) ? 'right' : 'muted');
        });
        if (typeof o.onAnswered === 'function') o.onAnswered(verdict);
      },
    }));
    wrap.appendChild(act);
  }
  wrap.appendChild(revealed);
  return wrap;
}

/**
 * 挂载课堂。
 * @param root 容器
 * @param ctx { bookId, analysis, book, onExit }
 */
export function mountClassroom(root, ctx) {
  const C = ctx || {};
  const bookId = String(C.bookId || '');
  const analysis = C.analysis || {};
  const st = store(bookId);
  const points = flattenPoints(analysis);
  const searchIdx = buildIndex(analysis);
  const qi = indexQuestions(analysis);
  const chapters = chaptersOf(analysis);
  if (!st.data.cur) st.data.cur = { chapter: 0, point: 0, kind: 'slide' };
  if (!st.data.mastery) st.data.mastery = {};
  if (!st.data.notes) st.data.notes = {};
  if (!st.data.attempts) st.data.attempts = {};

  const shell = el('div', { class: 'cl' });
  const top = el('div', { class: 'cl-top' });
  const progress = el('div', { class: 'cl-progress' });
  const stage = el('div', { class: 'cl-stage' });
  const nav = el('div', { class: 'cl-nav' });
  shell.appendChild(top);
  shell.appendChild(progress);
  shell.appendChild(stage);
  shell.appendChild(nav);
  root.appendChild(shell);

  const cur = () => st.data.cur;

  function chapterPoints(ci) { return points.filter((p) => p.chapterIndex === ci); }

  function masteryOf(chapterIndex) {
    const ps = chapterPoints(chapterIndex);
    if (!ps.length) return 0;
    const done = ps.filter((p) => st.data.mastery[p.id] === 'pass').length;
    return Math.round((done / ps.length) * 100);
  }

  function jumpTo(pointId) {
    const i = points.findIndex((p) => p.id === pointId);
    if (i < 0) return;
    const ci = points[i].chapterIndex;
    const inChapter = points.slice(0, i).filter((p) => p.chapterIndex === ci).length;
    st.data.cur = { chapter: ci, point: inChapter, kind: 'slide' };
    st.save(); paint();
  }

  function paintTop() {
    top.innerHTML = '';
    top.appendChild(el('div', { class: 'cl-brand', text: '课堂' }));
    top.appendChild(el('div', { class: 'cl-booktitle', text: (C.book && C.book.title) || analysis.tree?.title || '这本书' }));

    // 搜索：借鉴 CS-Notes 的构建期索引，改为运行时索引；输入即查知识点与题目
    const input = el('input', { class: 'cl-search', type: 'search', placeholder: '搜知识点 / 题目…' });
    const results = el('div', { class: 'cl-search-results hidden' });
    input.addEventListener('input', () => {
      const q = input.value.trim();
      results.innerHTML = '';
      if (!q) { results.classList.add('hidden'); return; }
      const hits = search(searchIdx, q, 8);
      results.classList.remove('hidden');
      if (!hits.length) {
        results.appendChild(el('div', { class: 'cl-search-empty', text: '没有找到匹配的知识点或题目' }));
        return;
      }
      hits.forEach((hit) => {
        results.appendChild(el('button', {
          class: 'cl-search-item',
          onclick: () => {
            if (hit.pointId) jumpTo(hit.pointId);
            results.classList.add('hidden');
            input.value = '';
          },
        }, [
          el('span', { class: 'cl-search-type', text: hit.type }),
          el('span', { class: 'cl-search-title', text: hit.title }),
          el('span', { class: 'cl-search-ch', text: hit.chapter }),
        ]));
      });
    });
    top.appendChild(el('div', { class: 'cl-search-wrap' }, [input, results]));
    top.appendChild(el('button', {
      class: 'cl-btn ghost small', text: '返回工作台',
      onclick: () => { if (typeof C.onExit === 'function') C.onExit(); },
    }));
  }

  function paintProgress() {
    progress.innerHTML = '';
    chapters.forEach((ch, i) => {
      const pct = masteryOf(i);
      progress.appendChild(el('button', {
        class: 'cl-chapter' + (i === cur().chapter ? ' on' : ''),
        onclick: () => { st.data.cur = { chapter: i, point: 0, kind: 'slide' }; st.save(); paint(); },
      }, [
        el('span', { class: 'cl-ch-title', text: ch.title.replace(/^习题\d+\s*/, '第 ' + (i + 1) + ' 讲 · ') }),
        el('span', { class: 'cl-ch-meta', text: ch.count + ' 个知识点' }),
        el('span', { class: 'cl-ch-bar' }, [el('i', { style: { width: pct + '%' } })]),
        el('span', { class: 'cl-ch-pct', text: pct + '%' }),
      ]));
    });
  }

  function slideOf(point) {
    const d = splitDesc(point.desc);
    const box = el('div', { class: 'cl-slide' });
    box.appendChild(el('div', { class: 'cl-kicker', text: point.section + ' · 知识点' }));
    box.appendChild(el('h2', { class: 'cl-h2', text: point.title }));

    const method = buildMethodology(point);
    const fig = figureSpec(method);

    // 有真交互时先放图：上网课先看态势，再读文字；图在首屏，不埋在下面。
    if (fig === 'gauss') {
      box.appendChild(gaussFigure());
    }

    const grid = el('div', fig ? 'cl-grid single' : 'cl-grid');
    const left = el('div', { class: 'cl-maincol' });
    // 概念四样：精确是什么 / 不引入会怎样 / 边界反例 / 易混成对（教学提示词 v8.1 第五节）
    left.appendChild(el('div', { class: 'cl-label', text: '概念 · 精确是什么' }));
    left.appendChild(el('div', { class: 'cl-para', text: d.what || point.desc || '（本知识点讲解缺失，回看原文核对）' }));
    if (d.exam) {
      left.appendChild(el('div', { class: 'cl-label mt', text: '在卷面上怎么出现' }));
      left.appendChild(el('div', { class: 'cl-para', text: d.exam }));
    }
    if (d.trap) {
      left.appendChild(el('div', { class: 'cl-label mt', text: '边界 · 什么时候不成立' }));
      left.appendChild(el('div', { class: 'cl-para', text: d.trap }));
    }
    if (method && method.contrast) {
      left.appendChild(el('div', { class: 'cl-label mt', text: '易混成对 · 划清区别' }));
      left.appendChild(el('div', { class: 'cl-para', text: method.contrast }));
    }
    grid.appendChild(left);

    box.appendChild(grid);

    // 专属方法论：大圆模型（核心→触发→边界→失效）；没得写就只给记忆技巧
    if (method) {
      const meth = el('div', { class: 'cl-method' });
      meth.appendChild(el('div', { class: 'cl-label', text: method.fallback ? '记忆技巧' : '方法论 · ' + method.name }));
      if (method.core) meth.appendChild(el('div', { class: 'cl-method-core', text: method.core }));
      if (!method.fallback) {
        const rows = [
          ['触发信号', method.trigger],
          ['失效边界', method.fail],
          ['成立条件', method.boundary],
        ].filter((x) => x[1]);
        rows.forEach(([k, v], i) => meth.appendChild(el('div', { class: 'cl-method-row' }, [
          el('span', { class: 'cl-method-i', text: String(i + 1) }),
          el('span', {}, [el('strong', { text: k + '：' }), el('span', { text: v })]),
        ])));
      }
      if (method.memory) meth.appendChild(el('div', { class: 'cl-method-memory', text: '记忆：' + method.memory }));
      box.appendChild(meth);
    }

    // 示例题（做题前先看一道真实题，不揭答案）
    const qs = qi.byPoint.get(point.id) || [];
    if (qs.length) {
      const ex = el('div', { class: 'cl-example' });
      ex.appendChild(el('div', { class: 'cl-label', text: '做题前的示例' }));
      ex.appendChild(el('div', { class: 'cl-example-hint', text: '先自己想 30 秒，再看下面的题解。' }));
      ex.appendChild(questionCard(qs[0], {
        onAnswered: () => { st.data.attempts[point.id] = (st.data.attempts[point.id] || 0) + 1; st.save(); },
      }));
      box.appendChild(ex);
    } else {
      // 题库没有这个知识点时不编造题目：用真实 desc 的三层，改成三道自问。
      // 学生先写自己的回答，点开才看资料里的标准三层。这是教学自测，不冒充题库题。
      const self = el('div', { class: 'cl-example' });
      self.appendChild(el('div', { class: 'cl-label', text: '自问自答 · 本知识点暂无题库原题' }));
      const prompts = [
        { k: '是什么', q: '用自己的话说清楚：它是什么？' },
        { k: '怎么考', q: '它在卷面上以什么形式出现？考记忆还是应用？' },
        { k: '易错点', q: '最容易错在哪一步？为什么会错？' },
      ];
      prompts.forEach((p) => {
        const row = el('div', { class: 'cl-self' });
        row.appendChild(el('div', { class: 'cl-self-q', text: p.q }));
        const ta = el('textarea', { class: 'cl-self-input', placeholder: '先写下你的回答…' });
        const key = point.id + ':' + p.k;
        ta.value = st.data.notes[key] || '';
        ta.addEventListener('input', () => { st.data.notes[key] = ta.value; st.save(); });
        row.appendChild(ta);
        row.appendChild(el('button', {
          class: 'cl-btn small', text: '对照资料',
          onclick: () => {
            const a = el('div', { class: 'cl-self-answer', text: (splitDesc(point.desc)[p.k === '是什么' ? 'what' : p.k === '怎么考' ? 'exam' : 'trap'] || '（资料未给这一层）') });
            if (!row.querySelector('.cl-self-answer')) row.appendChild(a);
          },
        }));
        self.appendChild(row);
      });
      box.appendChild(self);
    }

    // 写作区
    const noteKey = point.id;
    const ta = el('textarea', { class: 'cl-note', placeholder: '把你自己想通的那一步写下来…（自动保存）' });
    ta.value = st.data.notes[noteKey] || '';
    ta.addEventListener('input', () => { st.data.notes[noteKey] = ta.value; st.save(); });
    const noteWrap = el('div', { class: 'cl-writing' });
    noteWrap.appendChild(el('div', { class: 'cl-label', text: '写作 · 我的笔记' }));
    noteWrap.appendChild(ta);
    box.appendChild(noteWrap);

    return box;
  }

  function challengeOf(ci) {
    const ps = chapterPoints(ci);
    const ch = chapters[ci];
    const box = el('div', { class: 'cl-slide' });
    box.appendChild(el('div', { class: 'cl-kicker', text: '知识点整体闯关' }));
    box.appendChild(el('h2', { class: 'cl-h2', text: (ch && ch.title) || '本章闯关' }));
    const stat = el('div', { class: 'cl-challenge-stat' });
    const list = el('div', { class: 'cl-challenge-list' });
    let correct = 0, total = 0;

    ps.forEach((p) => {
      const qs = qi.byPoint.get(p.id) || [];
      const item = el('div', { class: 'cl-ch-item' });
      item.appendChild(el('div', { class: 'cl-ch-item-h', text: p.title }));
      if (!qs.length) {
        item.appendChild(el('div', { class: 'cl-noq', text: '题库无对应题，记一个「已读」即可。' }));
        item.appendChild(el('button', {
          class: 'cl-btn small', text: '标记已读',
          onclick: () => { st.data.mastery[p.id] = 'pass'; st.save(); paint(); },
        }));
      } else {
        qs.forEach((q) => {
          total++;
          item.appendChild(questionCard(q, {
            onAnswered: (v) => {
              if (v === 'correct') { correct++; st.data.mastery[p.id] = 'pass'; }
              else st.data.mastery[p.id] = 'review';
              st.save();
              stat.textContent = '本次答对 ' + correct + ' / ' + total + ' 题';
            },
          }));
        });
      }
      list.appendChild(item);
    });

    stat.textContent = '本次答对 0 / ' + total + ' 题';
    box.appendChild(stat);
    box.appendChild(list);
    box.appendChild(el('button', {
      class: 'cl-btn primary', text: '完成本章闯关',
      onclick: () => { st.data.cur = { chapter: ci, point: 0, kind: 'result' }; st.save(); paint(); },
    }));
    return box;
  }

  function resultOf(ci) {
    const ch = chapters[ci];
    const pct = masteryOf(ci);
    const box = el('div', { class: 'cl-slide' });
    box.appendChild(el('div', { class: 'cl-kicker', text: '本章掌握度' }));
    box.appendChild(el('h2', { class: 'cl-h2', text: (ch && ch.title) || '本章' }));
    const ring = el('div', { class: 'cl-ring', text: pct + '%' });
    box.appendChild(ring);
    box.appendChild(el('div', { class: 'cl-result-note', text: pct >= 100
      ? '本章知识点全部通过。可以生成整套模拟卷了。'
      : '还有 ' + chapterPoints(ci).filter((p) => st.data.mastery[p.id] !== 'pass').length + ' 个知识点没通过，回去再过一遍。' }));
    const acts = el('div', { class: 'cl-result-acts' });
    acts.appendChild(el('button', {
      class: 'cl-btn', text: '重闯本章',
      onclick: () => { st.data.cur = { chapter: ci, point: 0, kind: 'challenge' }; st.save(); paint(); },
    }));
    if (pct >= 100) {
      acts.appendChild(el('button', {
        class: 'cl-btn primary', text: '生成期末模拟卷',
        onclick: () => { st.data.cur = { chapter: ci, point: 0, kind: 'mock' }; st.save(); paint(); },
      }));
    }
    if (ci < chapters.length - 1) {
      acts.appendChild(el('button', {
        class: 'cl-btn primary', text: '进入下一讲',
        onclick: () => { st.data.cur = { chapter: ci + 1, point: 0, kind: 'slide' }; st.save(); paint(); },
      }));
    }
    box.appendChild(acts);
    return box;
  }

  function mockOf(ci) {
    const box = el('div', { class: 'cl-slide' });
    const ch = chapters[ci];
    const qs = qi.byChapter.get((ch && ch.title) || '') || [];
    box.appendChild(el('div', { class: 'cl-kicker', text: '模拟考评' }));
    box.appendChild(el('h2', { class: 'cl-h2', text: '期末模拟卷 · 按本章原题组卷' }));
    box.appendChild(el('div', { class: 'cl-mock-note', text:
      '本卷只从书里真实原题复制组卷，共 ' + qs.length + ' 题。题库不足时不编造题目。' }));
    const list = el('div', { class: 'cl-challenge-list' });
    qs.forEach((q, i) => {
      const item = el('div', { class: 'cl-ch-item' });
      item.appendChild(el('div', { class: 'cl-ch-item-h', text: '第 ' + (i + 1) + ' 题' }));
      item.appendChild(questionCard(q));
      list.appendChild(item);
    });
    box.appendChild(list);
    box.appendChild(el('button', {
      class: 'cl-btn', text: '返回本章结果',
      onclick: () => { st.data.cur = { chapter: ci, point: 0, kind: 'result' }; st.save(); paint(); },
    }));
    return box;
  }

  function introOf() {
    const box = el('div', { class: 'cl-slide cl-intro' });
    box.appendChild(el('div', { class: 'cl-kicker', text: '上课' }));
    box.appendChild(el('h1', { class: 'cl-h1', text: (analysis.tree && analysis.tree.title) || '这门课' }));
    box.appendChild(el('p', { class: 'cl-intro-sum', text: analysis.summary || '' }));
    box.appendChild(el('div', { class: 'cl-intro-stats' }, [
      el('div', {}, [el('strong', { text: String(chapters.length) }), el('span', { text: '讲' })]),
      el('div', {}, [el('strong', { text: String(points.length) }), el('span', { text: '知识点' })]),
      el('div', {}, [el('strong', { text: String(qi.byPoint.size && Array.from(qi.byPoint.values()).reduce((n, a) => n + a.length, 0)) }), el('span', { text: '道原题' })]),
    ]));
    box.appendChild(el('div', { class: 'cl-flow' }, [
      ['1', '概念讲解', '一屏一个知识点，先理解'],
      ['2', '方法论', '核心动作与失效边界'],
      ['3', '逐题闯关', '先答后揭，答完才看解析'],
      ['4', '模拟考评', '全章通过才解锁整套卷'],
    ].map(([n, t, d]) => el('div', { class: 'cl-flow-i' }, [
      el('span', { class: 'cl-flow-n', text: n }),
      el('strong', { text: t }), el('span', { text: d }),
    ]))));
    box.appendChild(el('button', {
      class: 'cl-btn primary big', text: '开始上课',
      onclick: () => { st.data.cur = { chapter: cur().chapter, point: 0, kind: 'slide' }; st.save(); paint(); },
    }));
    return box;
  }

  function paintNav() {
    nav.innerHTML = '';
    const c = cur();
    const ci = c.chapter;
    const ps = chapterPoints(ci);
    if (c.kind === 'intro') {
      nav.appendChild(el('span', { class: 'cl-nav-hint', text: '按上面的步骤，一个知识点一个知识点过。' }));
      return;
    }
    nav.appendChild(el('button', {
      class: 'cl-btn', text: '← 上一屏',
      onclick: () => {
        if (c.kind === 'slide' && c.point > 0) c.point--;
        else if (c.kind === 'slide') c.kind = 'intro';
        else if (c.kind === 'challenge') c.kind = 'slide', c.point = Math.max(0, ps.length - 1);
        else if (c.kind === 'result') c.kind = 'challenge';
        else if (c.kind === 'mock') c.kind = 'result';
        st.save(); paint();
      },
    }));
    const label = c.kind === 'slide'
      ? ('知识点 ' + (c.point + 1) + ' / ' + ps.length)
      : c.kind === 'challenge' ? '本章闯关' : c.kind === 'result' ? '本章结果' : '模拟卷';
    nav.appendChild(el('span', { class: 'cl-nav-mid', text: label }));
    nav.appendChild(el('button', {
      class: 'cl-btn primary', text: c.kind === 'slide' && c.point < ps.length - 1 ? '下一个知识点 →' : '本章闯关 →',
      onclick: () => {
        if (c.kind === 'slide' && c.point < ps.length - 1) c.point++;
        else c.kind = 'challenge';
        st.save(); paint();
      },
    }));
  }

  function paint() {
    paintTop();
    paintProgress();
    stage.innerHTML = '';
    stage.scrollTop = 0;
    const c = cur();
    if (c.kind === 'intro') stage.appendChild(introOf());
    else if (c.kind === 'slide') {
      const ps = chapterPoints(c.chapter);
      if (!ps.length) stage.appendChild(el('div', { class: 'cl-noq', text: '这一讲没有可讲的知识点。' }));
      else stage.appendChild(slideOf(ps[Math.min(c.point, ps.length - 1)]));
    } else if (c.kind === 'challenge') stage.appendChild(challengeOf(c.chapter));
    else if (c.kind === 'result') stage.appendChild(resultOf(c.chapter));
    else if (c.kind === 'mock') stage.appendChild(mockOf(c.chapter));
    paintNav();
  }

  paint();
  return { render: paint };
}

export default { mountClassroom };
