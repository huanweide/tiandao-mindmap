/**
 * classroom-figures.mjs · 真交互可视化（Web Coding，不是标签切换）
 *
 * 高斯面演示：拖动滑块改变观测半径 r，实时显示
 *   - 高斯面（圆）随 r 扩大/缩小
 *   - 均匀带电球壳（半径 R）内外的场强 E(r) 与电势 V(r)
 *   - 曲线上当前 r 的光标与数值
 *   - 分区结论当场写出来（不是「已知结论」）
 *
 * 物理前提全部写在图下方：仅均匀球壳 + 球对称成立；破掉前提（半球壳/非均匀）结论失效。
 * 零值当场论证，不写「已知为 0」。
 */

import { el } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) {
  const n = document.createElementNS(NS, tag);
  if (attrs) Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k]));
  return n;
}

/** 归一化到 [0,1] 的滑块值 → r（0.2R 到 2.2R） */
function rOf(t) { return 0.2 + t * 2.0; }

/** E(r)：壳内 0，壳外 kQ/r²。取 kQ=1, R=1 归一化。 */
function Eof(r) { return r < 1 ? 0 : 1 / (r * r); }
/** V(r)：壳内常数 1，壳外 1/r。取 V(∞)=0。 */
function Vof(r) { return r < 1 ? 1 : 1 / r; }

/** 画高斯面交互图。返回 DOM 节点。 */
export function gaussFigure() {
  const wrap = el('div', { class: 'cl-viz' });
  const head = el('div', { class: 'cl-viz-head' }, [
    el('span', { class: 'cl-viz-title', text: '交互演示 · 拖动半径看 E 和 V' }),
    el('span', { class: 'cl-viz-tag', text: '均匀带电球壳 R=1' }),
  ]);
  const svg = svgEl('svg', { viewBox: '0 0 660 260', width: '100%', height: '230' });
  const left = svgEl('g');
  const right = svgEl('g');
  svg.appendChild(left);
  svg.appendChild(right);
  wrap.appendChild(head);
  wrap.appendChild(svg);

  // 左：球壳截面 + 高斯面
  const cx = 110, cy = 130, R = 78;
  const shell = svgEl('circle', { cx, cy, r: R, fill: 'none', stroke: '#5f6b85', 'stroke-width': 2 });
  const gauss = svgEl('circle', { cx, cy, r: 40, fill: 'rgba(52,87,213,.08)', stroke: '#3457d5', 'stroke-width': 2, 'stroke-dasharray': '5 4' });
  const charge = svgEl('circle', { cx, cy, r: 4, fill: '#d1483d' });
  left.appendChild(shell);
  left.appendChild(gauss);
  left.appendChild(charge);
  const shellLabel = svgEl('text', { x: cx + R + 6, y: cy - 60, fill: '#5f6b85', 'font-size': 11 });
  shellLabel.textContent = '带电球壳 R=1';
  const rLine = svgEl('line', { x1: cx, y1: cy, x2: cx + 40, y2: cy, stroke: '#3457d5', 'stroke-width': 1.5 });
  const rLabel = svgEl('text', { x: cx + 20, y: cy - 8, fill: '#3457d5', 'font-size': 12 });
  left.appendChild(shellLabel);
  left.appendChild(rLine);
  left.appendChild(rLabel);

  // 右：E(r) 与 V(r) 曲线，横轴 r/R 0→2.2，纵轴归一化
  const ox = 300, oy = 225, gw = 320, gh = 170, scaleR = gw / 2.2;
  const axisX = svgEl('line', { x1: ox, y1: oy, x2: ox + gw, y2: oy, stroke: '#cbd6e8', 'stroke-width': 1 });
  const axisY = svgEl('line', { x1: ox, y1: oy, x2: ox, y2: oy - gh, stroke: '#cbd6e8', 'stroke-width': 1 });
  right.appendChild(axisX);
  right.appendChild(axisY);
  const rTick = svgEl('text', { x: ox + scaleR - 8, y: oy + 16, fill: '#5f6b85', 'font-size': 11 });
  rTick.textContent = 'R';
  right.appendChild(rTick);
  const xLabel = svgEl('text', { x: ox + gw - 40, y: oy + 16, fill: '#5f6b85', 'font-size': 11 });
  xLabel.textContent = 'r/R';
  right.appendChild(xLabel);

  function pathFor(fn, maxY) {
    let d = '';
    for (let i = 0; i <= 220; i++) {
      const r = i / 100;
      const x = ox + r * scaleR;
      const y = oy - (fn(r) / maxY) * gh;
      d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
    }
    return d.trim();
  }
  const ePath = svgEl('path', { d: pathFor(Eof, 1), fill: 'none', stroke: '#d1483d', 'stroke-width': 2.5 });
  const vPath = svgEl('path', { d: pathFor(Vof, 1), fill: 'none', stroke: '#159b6c', 'stroke-width': 2.5 });
  right.appendChild(vPath);
  right.appendChild(ePath);
  const eLabel = svgEl('text', { x: ox + 150, y: oy - 150, fill: '#d1483d', 'font-size': 12 });
  eLabel.textContent = 'E(r)';
  const vLabel = svgEl('text', { x: ox + 150, y: oy - 120, fill: '#159b6c', 'font-size': 12 });
  vLabel.textContent = 'V(r)';
  right.appendChild(eLabel);
  right.appendChild(vLabel);

  // 游标：随 r 移动
  const cursor = svgEl('line', { x1: ox, y1: oy, x2: ox, y2: oy - gh, stroke: '#3457d5', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' });
  const dotE = svgEl('circle', { cx: ox, cy: oy, r: 4, fill: '#d1483d' });
  const dotV = svgEl('circle', { cx: ox, cy: oy, r: 4, fill: '#159b6c' });
  right.appendChild(cursor);
  right.appendChild(dotE);
  right.appendChild(dotV);

  const slider = el('input', { type: 'range', min: '0', max: '100', value: '40', class: 'cl-viz-range' });
  const readout = el('div', { class: 'cl-viz-readout' });
  const verdict = el('div', { class: 'cl-viz-verdict' });

  function update() {
    const t = Number(slider.value) / 100;
    const r = rOf(t);
    const px = R * r;
    gauss.setAttribute('r', px.toFixed(1));
    rLine.setAttribute('x2', (cx + px).toFixed(1));
    rLabel.textContent = 'r=' + r.toFixed(2);
    rLabel.setAttribute('x', cx + px / 2 - 12);
    const x = ox + r * scaleR;
    const yE = oy - Eof(r) * gh;
    const yV = oy - Vof(r) * gh;
    cursor.setAttribute('x1', x.toFixed(1));
    cursor.setAttribute('x2', x.toFixed(1));
    dotE.setAttribute('cx', x.toFixed(1));
    dotE.setAttribute('cy', yE.toFixed(1));
    dotV.setAttribute('cx', x.toFixed(1));
    dotV.setAttribute('cy', yV.toFixed(1));
    readout.innerHTML = '';
    readout.appendChild(el('span', { class: 'cl-viz-num red', text: 'E=' + Eof(r).toFixed(3) }));
    readout.appendChild(el('span', { class: 'cl-viz-num green', text: 'V=' + Vof(r).toFixed(3) }));
    readout.appendChild(el('span', { class: 'cl-viz-num', text: 'r/R=' + r.toFixed(2) }));
    verdict.innerHTML = '';
    if (r < 1) {
      verdict.appendChild(el('div', { class: 'cl-viz-line', text: '高斯面在壳内：面内净电荷 q内=0 ⇒ 通量=0。' }));
      verdict.appendChild(el('div', { class: 'cl-viz-line', text: '由球对称，面上 E 处处相等且沿径向 ⇒ E·4πr²=0 ⇒ E=0。' }));
      verdict.appendChild(el('div', { class: 'cl-viz-line', text: 'V 是常数 1=kQ/R：壳内移动电荷不做功，电势不随 r 变。' }));
    } else {
      verdict.appendChild(el('div', { class: 'cl-viz-line', text: '高斯面在壳外：面内净电荷 q内=Q ⇒ 通量=Q/ε0。' }));
      verdict.appendChild(el('div', { class: 'cl-viz-line', text: '球对称 ⇒ E·4πr²=Q/ε0 ⇒ E=kQ/r²（图中 kQ=1）。' }));
      verdict.appendChild(el('div', { class: 'cl-viz-line', text: 'V 从壳面积累：V(r)=∫ᵣ^∞E dl=kQ/r，随 r 增大而减小。' }));
    }
  }
  slider.addEventListener('input', update);

  const ctrl = el('div', { class: 'cl-viz-ctrl' }, [
    el('span', { text: '观测半径 r' }), slider,
  ]);
  wrap.appendChild(ctrl);
  wrap.appendChild(readout);
  wrap.appendChild(verdict);

  const caveat = el('div', { class: 'cl-viz-caveat', text:
    '前提：均匀带电 + 完整球壳 + 球对称。半球壳或电荷分布不均时，面上 E 不再等值，E=0 不成立——通量仍可为 0，但场强不为 0。' });
  wrap.appendChild(caveat);

  update();
  return wrap;
}

export default { gaussFigure };
