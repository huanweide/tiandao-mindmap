/**
 * search-index.mjs · 前端倒排索引（借鉴 CS-Notes/website/builder/site_assets.py 的 write_search_index）
 *
 * CS-Notes 在构建期把 194 篇 md 扫成 search-index-<hash>.json，前端预加载；
 * 我们的数据在内存里（book.analysis），改为运行时建索引，不新增构建步骤、不落盘。
 *
 * 索引对象：{ id, type, title, text, pointId, chapter }
 * 检索：中文按 2-gram + 英文按词；命中标题权重 3，正文权重 1。
 */

function tokens(text) {
  const s = String(text || '').toLowerCase();
  const out = [];
  const words = s.match(/[a-z0-9]+/g) || [];
  words.forEach((w) => { if (w.length > 1) out.push(w); });
  const cjk = s.replace(/[a-z0-9\s\p{P}\p{S}]/gu, '');
  for (let i = 0; i + 1 < cjk.length; i++) out.push(cjk.slice(i, i + 2));
  return out;
}

export function buildIndex(analysis) {
  const docs = [];
  const chapters = (analysis && analysis.tree && analysis.tree.children) || [];
  chapters.forEach((ch) => {
    (ch.children || []).forEach((sec) => {
      (sec.children || []).forEach((pt) => {
        if (!pt || pt.type !== 'point') return;
        docs.push({
          id: pt.id,
          type: '知识点',
          title: pt.title || '',
          text: pt.desc || '',
          pointId: pt.id,
          chapter: ch.title || '',
        });
      });
    });
  });
  ((analysis && analysis.questionIndex) || []).forEach((g) => {
    ((g && g.items) || []).forEach((it) => {
      ((it && it.questions) || []).forEach((q) => {
        if (!q) return;
        docs.push({
          id: q.id || ('q-' + docs.length),
          type: '题目',
          title: String(q.stem || '').slice(0, 80),
          text: [q.rationale, q.pitfalls, (q.solution || []).join(' ')].filter(Boolean).join(' '),
          pointId: q.pointId || '',
          chapter: (q.pointPath || [])[0] || '',
        });
      });
    });
  });

  const inv = new Map();
  docs.forEach((doc, i) => {
    const t = new Set(tokens(doc.title));
    const b = new Set(tokens(doc.text));
    t.forEach((k) => { if (!inv.has(k)) inv.set(k, []); inv.get(k).push({ i, w: 3 }); });
    b.forEach((k) => { if (!inv.has(k)) inv.set(k, []); inv.get(k).push({ i, w: 1 }); });
  });
  return { docs, inv };
}

export function search(index, query, limit) {
  const q = tokens(query);
  if (!q.length) return [];
  const score = new Map();
  q.forEach((k) => {
    (index.inv.get(k) || []).forEach(({ i, w }) => score.set(i, (score.get(i) || 0) + w));
  });
  return Array.from(score.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit || 20)
    .map(([i, s]) => Object.assign({ score: s }, index.docs[i]));
}

export default { buildIndex, search };
