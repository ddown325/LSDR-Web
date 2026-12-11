/* LSDR-Web — the Upper/Downer graph, drawn on a 2D canvas.
 *
 * x: static (left) .. dynamic (right); y: downer (bottom) .. upper
 * (top). Points are colored by the zone the dream started in. The
 * kanji accents mirror the original chart's spirit.
 */

import { ZONE_COLORS } from '../meta/graph.js';

export function drawGraph(canvas, data, opts = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const mini = !!opts.mini;
  ctx.clearRect(0, 0, w, h);

  // background
  ctx.fillStyle = '#070707';
  ctx.fillRect(0, 0, w, h);

  const pad = mini ? 10 : 34;
  const x0 = pad;
  const y0 = h - pad;
  const x1 = w - pad;
  const y1 = pad;

  // axes
  ctx.strokeStyle = '#3a3833';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo((x0 + x1) / 2, y0);
  ctx.lineTo((x0 + x1) / 2, y1);
  ctx.moveTo(x0, (y0 + y1) / 2);
  ctx.lineTo(x1, (y0 + y1) / 2);
  ctx.stroke();

  ctx.strokeStyle = '#232120';
  ctx.strokeRect(x0, y1, x1 - x0, y0 - y1);

  // labels
  ctx.fillStyle = '#8a8478';
  ctx.font = mini ? '9px Georgia, serif' : '11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('UPPER 上', (x0 + x1) / 2, y1 - (mini ? 2 : 8));
  ctx.fillText('DOWNER 下', (x0 + x1) / 2, y0 + (mini ? 10 : 16));
  ctx.textAlign = 'left';
  ctx.fillText('STATIC 静', x0 + 2, (y0 + y1) / 2 - 6);
  ctx.textAlign = 'right';
  ctx.fillText('DYNAMIC 動', x1 - 2, (y0 + y1) / 2 - 6);
  ctx.textAlign = 'left';

  // points
  const pts = data.points || [];
  for (const p of pts) {
    const px = x0 + ((p.dyn + 1) / 2) * (x1 - x0);
    const py = y0 - ((p.up + 1) / 2) * (y0 - y1);
    const isLast = p.day === (data.dayLast ?? (pts.length ? pts[pts.length - 1].day : -1));
    ctx.fillStyle = ZONE_COLORS[p.zone] || '#cfc9bd';
    const s = isLast && !mini ? 5 : 3;
    ctx.globalAlpha = isLast ? 1 : 0.75;
    ctx.fillRect(px - s / 2, py - s / 2, s, s);
    ctx.globalAlpha = 1;
    if (isLast && !mini) {
      ctx.strokeStyle = '#e8e4da';
      ctx.strokeRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = '#e8e4da';
      ctx.font = '10px Georgia, serif';
      ctx.fillText(`day ${p.day}`, px + 7, py - 5);
    }
  }
}
