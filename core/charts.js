/**
 * Charts drawn with D3, for a library with no chart of its own, and for the
 * forms a library's chart cannot draw. It reads the same props as ui-chart:
 * data is { labels, datasets }, and options hold the axes' titles and limits.
 * A quadrant chart's data is { points, corners, x, y }. pieces.js loads this
 * the first time a page needs it.
 */

import { arc, axisBottom, axisLeft, curveLinearClosed, line, lineRadial, max, min, pie, pointer, scaleBand, scaleLinear, select } from 'd3';

const COLORS = 6;
const BAR = 24;
const FONT = 6.6;

const CSS = `
:host{display:block;color:var(--telos-color-content-default);font-family:inherit}
.frame{position:relative}
svg{display:block;width:100%;overflow:visible;outline:none}
svg:focus-visible{outline:2px solid var(--telos-focus-ring-color,var(--telos-color-border-active-outline));outline-offset:2px}
text{font-size:12px;font-family:inherit;fill:var(--telos-color-content-subtle)}
.strong{fill:var(--telos-color-content-default);font-weight:500}
.tick text{font-variant-numeric:tabular-nums}
.grid,.tick line{stroke:var(--telos-color-border-default);fill:none}
.domain{stroke:var(--telos-color-border-default)}
.base{stroke:var(--telos-color-border-strong)}
.series{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.dot,.slice{stroke:var(--telos-color-bg-default);stroke-width:2}
.guide{stroke:var(--telos-color-border-strong);opacity:0}.guide.on{opacity:1}
.dim{opacity:.35}
.field{fill:var(--telos-color-bg-subtle)}
.key{display:flex;flex-wrap:wrap;gap:4px 16px;margin:0 0 8px;padding:0;list-style:none;font-size:12px}
.key li{display:inline-flex;align-items:center;gap:6px}.key i{width:10px;height:10px;border-radius:2px}.key i.line{height:2px;width:14px}
.tip{position:absolute;top:0;left:0;z-index:2;max-width:240px;padding:8px 12px;font-size:13px;line-height:1.45;pointer-events:none;background:var(--telos-color-bg-default);border:1px solid var(--telos-color-border-default);border-radius:var(--telos-border-radius-small);opacity:0}
.tip.on{opacity:1}.tip b{display:block;font-weight:600}.tip div{font-variant-numeric:tabular-nums}
.note{margin:8px 0 0;font-size:12px;color:var(--telos-color-content-subtle)}.note:empty{display:none}
.table{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
`;

let made = 0;
const number = (n) => (n === null || n === undefined || n === '' ? NaN : Number(n));
const shown = (n) => (Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : 'No value');
const compact = (n) => (Math.abs(n) >= 10000 ? n.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 }) : n.toLocaleString(undefined, { maximumFractionDigits: 6 }));
const cut = (s, room) => (s.length * FONT <= room ? s : `${s.slice(0, Math.max(1, Math.floor(room / FONT) - 1))}…`);
/** After the sixth, a colour would repeat; grey says "one of the rest" instead. */
const color = (i) => (i < COLORS ? `var(--telos-chart-${i + 1})` : 'var(--telos-color-border-strong)');

/** Where values start and end: what the source says, else from zero to a round number. */
export function limits(values, axis = {}) {
  const real = values.filter(Number.isFinite);
  const [low, high] = [number(axis.min), number(axis.max)];
  const start = Number.isFinite(low) ? low : Math.min(0, min(real) ?? 0);
  let end = Number.isFinite(high) ? high : Math.max(0, max(real) ?? 0);
  if (!(end > start)) end = start + 1;
  const round = scaleLinear([start, end], [0, 1]).nice(5).domain();
  return [Number.isFinite(low) ? low : round[0], Number.isFinite(high) ? high : round[1]];
}

/** A bar with its far end rounded. */
function barPath(from, to, across, thick, sideways) {
  const r = Math.min(4, thick / 2, Math.abs(to - from));
  const s = to > from ? 1 : -1;
  return sideways
    ? `M${from},${across}H${to - s * r}Q${to},${across} ${to},${across + r}V${across + thick - r}Q${to},${across + thick} ${to - s * r},${across + thick}H${from}Z`
    : `M${across},${from}V${to - s * r}Q${across},${to} ${across + r},${to}H${across + thick - r}Q${across + thick},${to} ${across + thick},${to - s * r}V${from}Z`;
}

/** @param {ShadowRoot} root */
export function drawChart(root) {
  root.innerHTML = `<style>${CSS}</style><ul class="key"></ul><div class="frame"><svg role="img" tabindex="0"></svg><div class="tip" aria-hidden="true"></div></div><p class="note"></p><div class="table"></div>`;
  const $ = (/** @type {string} */ s) => /** @type {any} */ (root.querySelector(s));
  const svg = select(root).select('svg');
  const host = root.host;
  const clip = `telos-clip-${++made}`;
  let now;
  let width = 0;
  /** What can be pointed at or stepped through with the arrow keys. */
  let spots = [];
  let at = -1;
  let mark = (_) => {};

  function point(i) {
    at = i;
    const spot = spots[i];
    $('.tip').classList.toggle('on', !!spot);
    mark(spot ? i : -1);
    if (!spot) return;
    const title = document.createElement('b');
    title.textContent = spot.title;
    $('.tip').replaceChildren(title, ...spot.rows.map((row) => Object.assign(document.createElement('div'), { textContent: row })));
    const { offsetWidth: w = 0, offsetHeight: h = 0 } = $('.tip');
    const x = spot.x + 12 + w > width ? spot.x - 12 - w : spot.x + 12;
    $('.tip').style.transform = `translate(${Math.max(0, x)}px,${Math.max(0, spot.y - h / 2)}px)`;
  }
  svg.on('pointerleave', () => point(-1)).on('blur', () => point(-1)).on('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (event.key === 'Escape') point(-1);
    if (!step || !spots.length) return;
    event.preventDefault();
    point(at < 0 ? (step > 0 ? 0 : spots.length - 1) : (at + step + spots.length) % spots.length);
  });

  function key(items) {
    $('.key').replaceChildren(...items.map(({ label, fill, form }) => {
      const li = document.createElement('li');
      const swatch = document.createElement('i');
      swatch.className = form ?? '';
      swatch.style.background = fill;
      li.append(swatch, label);
      return li;
    }));
    $('.key').hidden = !items.length;
    $('.key').style.display = items.length ? '' : 'none';
  }
  function table(head, rows) {
    const make = (tag, kids) => {
      const el = document.createElement(tag);
      el.append(...kids);
      return el;
    };
    const line = (tag, cells) => make('tr', cells.map((c) => make(tag, [String(c)])));
    $('.table').replaceChildren(make('table', [make('thead', [line('th', head)]), make('tbody', rows.map((r) => line('td', r)))]));
  }

  function axes(height) {
    const { labels, sets, options } = now;
    const sideways = options.indexAxis === 'y';
    const scales = options.scales ?? {};
    const [along, value] = sideways ? [scales.y, scales.x] : [scales.x, scales.y];
    const domain = limits(sets.flatMap((s) => s.data), value);
    const wide = sideways ? Math.min(width * 0.35, (max(labels, (l) => l.length) ?? 0) * FONT + 12) : (max(scaleLinear(domain, [0, 1]).ticks(5), (t) => compact(t).length) ?? 1) * FONT + 14;
    const [left, right, top] = [wide, 12, value?.title?.text && !sideways ? 26 : 10];
    const bottom = 26 + ((sideways ? value : along)?.title?.text ? 20 : 0);
    const [w, h] = [Math.max(20, width - left - right), Math.max(20, height - top - bottom)];
    const band = scaleBand(labels.map((_, i) => i), sideways ? [0, h] : [0, w]).paddingInner(0.2).paddingOuter(0.1);
    const scale = scaleLinear(domain, sideways ? [0, w] : [h, 0]);
    const plot = svg.append('g').attr('transform', `translate(${left},${top})`);
    const ticks = scale.ticks(Math.max(2, Math.min(5, Math.floor((sideways ? w : h) / 45)))).filter((t) => value?.ticks?.precision !== 0 || Number.isInteger(t));
    const every = sideways ? Math.ceil(16 / band.step()) : Math.max(1, Math.ceil((Math.min(max(labels, (l) => l.length) ?? 0, 14) * FONT + 10) / band.step()));
    const names = (axis) => axis.tickValues(band.domain().filter((i) => i % every === 0)).tickFormat((i) => cut(labels[i], sideways ? left - 10 : Math.max(14 * FONT, band.step() * every))).tickSize(0).tickPadding(8);
    const amounts = (axis) => axis.tickValues(ticks).tickFormat(compact).tickSize(sideways ? -h : -w).tickPadding(8);
    plot.append('g').attr('transform', `translate(0,${h})`).call(sideways ? amounts(axisBottom(scale)) : names(axisBottom(band)));
    plot.append('g').call(sideways ? names(axisLeft(band)) : amounts(axisLeft(scale)));
    plot.selectAll('.domain').remove();
    svg.selectAll('.tick text').attr('font-size', null);
    const zero = scale(Math.max(domain[0], Math.min(domain[1], 0)));
    plot.append('line').attr('class', 'base').attr(sideways ? 'x1' : 'y1', zero).attr(sideways ? 'x2' : 'y2', zero).attr(sideways ? 'y2' : 'x2', sideways ? h : w);
    if (value?.title?.text) svg.append('text').attr('class', 'title').text(value.title.text).attr('x', sideways ? left + w / 2 : 0).attr('y', sideways ? height - 4 : 12).attr('text-anchor', sideways ? 'middle' : 'start');
    if (along?.title?.text && !sideways) svg.append('text').attr('class', 'title').text(along.title.text).attr('x', left + w / 2).attr('y', height - 4).attr('text-anchor', 'middle');

    plot.append('clipPath').attr('id', clip).append('rect').attr('x', -6).attr('y', -6).attr('width', w + 12).attr('height', h + 12);
    const guide = plot.append('line').attr('class', 'guide');
    const inner = plot.append('g').attr('clip-path', `url(#${clip})`);
    const bars = sets.filter((s) => s.form === 'bar');
    const thick = Math.max(1, Math.min(BAR, band.bandwidth() / Math.max(1, bars.length) - 2));
    const pack = bars.length * (thick + 2) - 2;
    bars.forEach((s, k) => {
      inner.append('g').attr('fill', s.fill).selectAll('path').data(s.data).join('path').attr('class', 'bar').attr('d', (v, i) => {
        if (!Number.isFinite(v) || band(i) === undefined) return null;
        return barPath(zero, scale(v), band(i) + (band.bandwidth() - pack) / 2 + k * (thick + 2), thick, sideways);
      });
    });
    const middle = (i) => band(i) + band.bandwidth() / 2;
    for (const s of sets.filter((x) => x.form === 'line')) {
      const spots = s.data.slice(0, labels.length);
      const path = line().defined(Number.isFinite).x((v, i) => (sideways ? scale(v) : middle(i))).y((v, i) => (sideways ? middle(i) : scale(v)));
      inner.append('path').attr('class', 'series').attr('stroke', s.fill).attr('d', path(spots));
      const alone = (v, i) => Number.isFinite(v) && (spots.length <= 24 || (!Number.isFinite(spots[i - 1]) && !Number.isFinite(spots[i + 1])));
      inner.append('g').attr('fill', s.fill).selectAll('circle').data(spots.map((v, i) => ({ v, i })).filter(({ v, i }) => alone(v, i))).join('circle').attr('class', 'dot').attr('r', 4).attr('cx', ({ v, i }) => (sideways ? scale(v) : middle(i))).attr('cy', ({ v, i }) => (sideways ? middle(i) : scale(v)));
    }
    spots = labels.map((title, i) => ({ title, rows: sets.map((s) => `${s.label}: ${shown(s.data[i])}`), x: sideways ? left + w / 2 : left + middle(i), y: sideways ? top + middle(i) : top + h / 3 }));
    mark = (i) => {
      guide.classed('on', i >= 0);
      if (i >= 0) guide.attr(sideways ? 'y1' : 'x1', middle(i)).attr(sideways ? 'y2' : 'x2', middle(i)).attr(sideways ? 'x2' : 'y2', sideways ? w : h);
    };
    plot.append('rect').attr('width', w).attr('height', h).attr('fill', 'transparent').on('pointermove pointerdown', (event) => {
      const place = pointer(event)[sideways ? 1 : 0];
      point(Math.max(0, Math.min(labels.length - 1, Math.floor((place - band.step() * 0.05) / band.step()))));
    });
    key(sets.length > 1 ? sets : []);
    table(['', ...sets.map((s) => s.label)], labels.map((l, i) => [l, ...sets.map((s) => shown(s.data[i]))]));
  }

  function slices(height) {
    const [first] = now.sets;
    const parts = now.labels.map((label, i) => ({ label, value: first?.data[i], i })).filter((p) => p.value > 0);
    const total = parts.reduce((s, p) => s + p.value, 0);
    const radius = Math.max(20, Math.min(width, height) / 2 - 32);
    const g = svg.append('g').attr('transform', `translate(${width / 2},${height / 2})`);
    const laid = pie().sort(null).value((p) => p.value)(parts);
    const shape = arc().innerRadius(0).outerRadius(radius);
    const edge = arc().innerRadius(radius + 20).outerRadius(radius + 20);
    const share = (p) => `${Math.round((p.value / total) * 100)}%`;
    const drawn = g.selectAll('path').data(laid).join('path').attr('class', 'slice').attr('d', shape).attr('fill', (d) => color(d.data.i)).on('pointerenter pointerdown', (_, d) => point(d.index));
    g.selectAll('text').data(laid.filter((d) => d.data.value / total >= 0.04)).join('text').attr('class', 'strong').attr('transform', (d) => `translate(${edge.centroid(d)})`).attr('text-anchor', 'middle').attr('dy', '.35em').text((d) => share(d.data));
    spots = laid.map((d) => {
      const [x, y] = shape.centroid(d);
      return { title: d.data.label, rows: [`${shown(d.data.value)} (${share(d.data)})`], x: width / 2 + x, y: height / 2 + y };
    });
    mark = (i) => drawn.classed('dim', (_, k) => i >= 0 && k !== i);
    key(parts.map((p) => ({ label: p.label, fill: color(p.i) })));
    table(['', first?.label ?? 'Amount', 'Share'], parts.map((p) => [p.label, shown(p.value), share(p)]));
  }

  function radar(height) {
    const { labels, sets, options } = now;
    const domain = limits(sets.flatMap((s) => s.data), options.scales?.r);
    const radius = Math.max(20, Math.min(width / 2 - 70, height / 2 - 26));
    const out = scaleLinear(domain, [0, radius]).clamp(true);
    const angle = (i) => (i / labels.length) * Math.PI * 2;
    const place = (i, r) => [Math.sin(angle(i)) * r, -Math.cos(angle(i)) * r];
    const g = svg.append('g').attr('transform', `translate(${width / 2},${height / 2})`);
    const ring = lineRadial().angle((_, i) => angle(i)).radius((v) => out(v)).curve(curveLinearClosed);
    const rings = out.ticks(4).filter((t) => t > domain[0]);
    g.selectAll('.ring').data(rings).join('path').attr('class', 'grid ring').attr('d', (t) => ring(labels.map(() => t)));
    g.selectAll('.spoke').data(labels).join('line').attr('class', 'grid spoke').attr('x2', (_, i) => place(i, radius)[0]).attr('y2', (_, i) => place(i, radius)[1]);
    g.selectAll('.name').data(labels).join('text').attr('class', 'strong name').attr('x', (_, i) => place(i, radius + 12)[0]).attr('y', (_, i) => place(i, radius + 12)[1]).attr('dy', '.35em')
      .attr('text-anchor', (_, i) => (Math.abs(place(i, 1)[0]) < 0.1 ? 'middle' : place(i, 1)[0] > 0 ? 'start' : 'end')).text((l) => cut(l, 74));
    for (const s of sets) {
      const values = labels.map((_, i) => (Number.isFinite(s.data[i]) ? s.data[i] : domain[0]));
      g.append('path').attr('class', 'series area').attr('stroke', s.fill).attr('fill', s.fill).attr('d', ring(values)).style('fill', s.fill).style('fill-opacity', 0.1);
      g.append('g').attr('fill', s.fill).selectAll('circle').data(values).join('circle').attr('class', 'dot').attr('r', 4).attr('cx', (v, i) => place(i, out(v))[0]).attr('cy', (v, i) => place(i, out(v))[1]);
    }
    g.selectAll('.amount').data(rings.filter((t) => out(t) < radius - 12)).join('text').attr('class', 'amount').attr('x', 4).attr('y', (t) => -out(t)).attr('dy', '-.2em').text(compact);
    const guide = g.append('line').attr('class', 'guide');
    spots = labels.map((title, i) => ({ title, rows: sets.map((s) => `${s.label}: ${shown(s.data[i])}`), x: width / 2 + place(i, radius)[0], y: height / 2 + place(i, radius)[1] }));
    mark = (i) => {
      guide.classed('on', i >= 0);
      if (i >= 0) guide.attr('x2', place(i, radius)[0]).attr('y2', place(i, radius)[1]);
    };
    g.append('circle').attr('r', radius).attr('fill', 'transparent').on('pointermove pointerdown', (event) => {
      const [x, y] = pointer(event);
      point(Math.round(((Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / labels.length)) % labels.length);
    });
    key(sets.length > 1 ? sets : []);
    table(['', ...sets.map((s) => s.label)], labels.map((l, i) => [l, ...sets.map((s) => shown(s.data[i]))]));
  }

  function quadrant(height) {
    const { points = [], corners = [], x: across = [], y: up = [] } = now.data;
    const inside = (n) => n >= 0 && n <= 1;
    const all = points.map((p) => ({ label: String(p.label ?? ''), x: number(p.x), y: number(p.y) }));
    const real = all.filter((p) => inside(p.x) && inside(p.y));
    const [left, top, bottom] = [up.some(Boolean) ? 24 : 4, 4, across.some(Boolean) ? 24 : 4];
    const [w, h] = [Math.max(20, width - left - 4), Math.max(20, height - top - bottom)];
    const g = svg.append('g').attr('transform', `translate(${left},${top})`);
    const [half, tall] = [w / 2, h / 2];
    // Mermaid counts them from the top right, against the clock.
    [[1, 0], [0, 0], [0, 1], [1, 1]].forEach(([cx, cy], i) => {
      g.append('rect').attr('class', 'field').attr('x', cx * half + 1).attr('y', cy * tall + 1).attr('width', half - 2).attr('height', tall - 2);
      g.append('text').attr('class', 'corner').attr('x', cx * half + half / 2).attr('y', cy * tall + 20).attr('text-anchor', 'middle').text(cut(corners[i] ?? '', half - 12));
    });
    const side = (text, x, y, anchor, turned) => text && svg.append('text').text(cut(text, (turned ? h : w) / 2 - 8)).attr('text-anchor', anchor).attr('transform', `translate(${x},${y})${turned ? ' rotate(-90)' : ''}`);
    side(across[0], left, height - 6, 'start');
    side(across[1], left + w, height - 6, 'end');
    side(up[0], 14, top + h, 'start', true);
    side(up[1], 14, top, 'end', true);
    const taken = [];
    const dots = g.selectAll('.point').data(real).join('g').attr('class', 'point').attr('transform', (p) => `translate(${p.x * w},${(1 - p.y) * h})`).on('pointerenter pointerdown', (_, p) => point(real.indexOf(p)));
    dots.append('circle').attr('r', 14).attr('fill', 'transparent');
    dots.append('circle').attr('class', 'dot').attr('r', 5).attr('fill', color(0));
    dots.each(function (p) {
      // A name goes where it touches no other name; failing that, pointing at the dot tells it.
      const long = p.label.length * FONT;
      const [px, py] = [p.x * w, (1 - p.y) * h];
      const spot = [[10, 0, 'start', 0], [-10, 0, 'end', -long], [0, -14, 'middle', -long / 2], [0, 16, 'middle', -long / 2]]
        .map(([dx, dy, anchor, shift]) => ({ dx, dy, anchor, box: [px + dx + shift, py + dy - 7, px + dx + shift + long, py + dy + 7] }))
        .find(({ box: [a, b, c, d] }) => a >= 0 && c <= w && b >= 0 && d <= h && !taken.some((t) => a < t[2] && c > t[0] && b < t[3] && d > t[1]) && !real.some((o) => o !== p && o.x * w > a - 5 && o.x * w < c + 5 && (1 - o.y) * h > b - 3 && (1 - o.y) * h < d + 3));
      if (!spot) return;
      taken.push(spot.box);
      select(this).append('text').attr('class', 'strong').attr('x', spot.dx).attr('y', spot.dy).attr('dy', '.35em').attr('text-anchor', spot.anchor).text(p.label);
    });
    const name = (ends, other) => (ends[0] && ends[1] ? `${ends[0]} to ${ends[1]}` : ends[0] || ends[1] || other);
    const names = [name(across, 'Across'), name(up, 'Up')];
    spots = real.map((p) => ({ title: p.label, rows: [`${names[0]}: ${shown(p.x)}`, `${names[1]}: ${shown(p.y)}`], x: left + p.x * w, y: top + (1 - p.y) * h }));
    mark = (i) => dots.classed('dim', (_, k) => i >= 0 && k !== i);
    key([]);
    table(['', ...names], real.map((p) => [p.label, shown(p.x), shown(p.y)]));
    const lost = all.length - real.length;
    $('.note').textContent = lost ? `${lost} ${lost === 1 ? 'point is' : 'points are'} not shown: positions run from 0 to 1.` : '';
  }

  function draw() {
    if (!now || !width) return;
    point(-1);
    svg.selectAll('*').remove();
    spots = [];
    mark = () => {};
    $('.note').textContent = '';
    svg.attr('height', now.height).attr('viewBox', `0 0 ${width} ${now.height}`).attr('aria-label', now.label ?? 'Chart').attr('data-form', now.form);
    (now.form === 'quadrant' ? quadrant : now.form === 'pie' ? slices : now.form === 'radar' ? radar : axes)(now.height);
  }

  const measure = () => {
    const next = Math.round(host.clientWidth) || width || 600;
    if (next === width) return;
    width = next;
    draw();
  };
  const watch = new ResizeObserver(measure);
  watch.observe(host);
  return {
    update({ form, height, label, data, options }) {
      const sets = (data?.datasets ?? []).map((s, i) => ({ label: String(s.label ?? ''), data: (Array.isArray(s.data) ? s.data : []).map(number), form: s.type ?? (form === 'bar' ? 'bar' : 'line'), fill: color(i) }));
      now = { form, height: Number(height) || 300, label, data: data ?? {}, labels: (Array.isArray(data?.labels) ? data.labels : []).map((l) => String(l ?? '')), sets, options: options ?? {} };
      width = Math.round(host.clientWidth) || width || 600;
      draw();
    },
    close: () => watch.disconnect(),
  };
}
