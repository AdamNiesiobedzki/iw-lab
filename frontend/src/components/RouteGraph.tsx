import { scaleLinear } from 'd3-scale';
import { useMemo, useRef, useState } from 'react';
import type { Address, Parcel, SimulationResult } from '../types';
import { OVERFLOW_COLOR, TRIP_COLORS, fmtClock, fmtKm, fmtMoney, tripColor } from '../format';

interface Props {
  result: SimulationResult;
  addresses: Address[];
  parcels: Parcel[];
}

const WIDTH = 760;
const HEIGHT = 640;
const M = { top: 34, right: 24, bottom: 48, left: 56 };
const NODE_R = 11;
const DEPOT = 14;

interface Edge {
  key: string;
  step: number;
  trip: number;
  path: string;
  label: { x: number; y: number };
  from: string;
  to: string;
  km: number;
}

interface Hover {
  x: number;
  y: number;
  title: string;
  lines: string[];
}

/** Graf skierowany kolejności dostaw narysowany w układzie współrzędnych X/Y (F-G1…F-G7). */
export function RouteGraph({ result, addresses, parcels }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);

  const geo = useMemo(() => {
    // wspólna skala dla X i Y – 1 km ma tę samą długość w obu osiach
    const maxCoord = Math.max(1, ...addresses.map((a) => Math.max(a.x, a.y)));
    const domainMax = Math.ceil(maxCoord * 1.08 + 0.5);
    const plotW = WIDTH - M.left - M.right;
    const plotH = HEIGHT - M.top - M.bottom;
    const side = Math.min(plotW, plotH);
    const x = scaleLinear().domain([0, domainMax]).range([M.left, M.left + side]);
    const y = scaleLinear().domain([0, domainMax]).range([M.top + side, M.top]);
    const tickCount = Math.min(domainMax, 12);
    return { x, y, side, ticks: x.ticks(tickCount).filter(Number.isInteger) };
  }, [addresses]);

  const { x, y, side, ticks } = geo;
  const visited = new Map<number, { trip: number; step: number; arrival: number; parcels: number[] }[]>();
  result.trips.forEach((t, ti) =>
    t.stops.forEach((s) => {
      const list = visited.get(s.addressId) ?? [];
      list.push({ trip: ti, step: s.step, arrival: s.arrivalMinute, parcels: s.parcelIds });
      visited.set(s.addressId, list);
    }),
  );

  const edges: Edge[] = [];
  let step = 0;
  result.trips.forEach((trip, ti) => {
    const points = [
      { id: 'M', x: 0, y: 0, r: DEPOT },
      ...trip.stops.map((s) => ({ id: `#${s.addressId}`, x: s.x, y: s.y, r: NODE_R })),
      { id: 'M', x: 0, y: 0, r: DEPOT },
    ];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      step++;
      edges.push({
        key: `${ti}-${i}`,
        step,
        trip: ti,
        ...curve(x(a.x), y(a.y), x(b.x), y(b.y), a.r, b.r + 3, 14 + 7 * ti),
        from: a.id === 'M' ? 'Magazyn' : a.id,
        to: b.id === 'M' ? 'Magazyn' : b.id,
        km: Math.hypot(a.x - b.x, a.y - b.y),
      });
    }
  });

  const parcelsByAddress = (id: number) => parcels.filter((p) => p.addressId === id);
  const showHover = (ev: React.MouseEvent, title: string, lines: string[]) => {
    const box = svgRef.current!.getBoundingClientRect();
    setHover({ x: ev.clientX - box.left, y: ev.clientY - box.top, title, lines });
  };

  const usedColors = Math.min(result.trips.length, TRIP_COLORS.length);

  return (
    <div className="graph-wrap">
      <div className="graph-toolbar">
        <ul className="legend" aria-label="Legenda kursów">
          <li><span className="swatch depot" /> Magazyn (0, 0)</li>
          {result.trips.slice(0, usedColors).map((t, i) => (
            <li key={t.no}>
              <span className="swatch" style={{ background: tripColor(i) }} /> Kurs {t.no}{' '}
              <span className="muted">({t.parcels} paczek, {fmtKm(t.distanceKm)})</span>
            </li>
          ))}
          {result.trips.length > TRIP_COLORS.length && (
            <li><span className="swatch" style={{ background: OVERFLOW_COLOR }} /> Kursy {TRIP_COLORS.length + 1}–{result.trips.length}</li>
          )}
          <li><span className="swatch unvisited" /> Adres nieodwiedzony</li>
        </ul>
        <div className="export">
          <button type="button" className="btn-secondary small" onClick={() => exportSvg(svgRef.current!)}>SVG</button>
          <button type="button" className="btn-secondary small" onClick={() => exportPng(svgRef.current!)}>PNG</button>
        </div>
      </div>
      <div className="graph-canvas">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${M.left + side + M.right} ${M.top + side + M.bottom}`}
          role="img"
          aria-label="Graf skierowany kolejności dostaw"
          onMouseLeave={() => setHover(null)}
        >
          <rect x={0} y={0} width="100%" height="100%" fill="#ffffff" />
          <defs>
            {[...TRIP_COLORS, OVERFLOW_COLOR].map((c) => (
              <marker key={c} id={`arrow-${c.slice(1)}`} viewBox="0 0 10 10" refX={8} refY={5} markerWidth={7} markerHeight={7} orient="auto-start-reverse">
                <path d="M0,1 L9,5 L0,9 z" fill={c} />
              </marker>
            ))}
          </defs>

          {/* siatka i osie */}
          <g className="grid-lines">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y.range()[1]} />
                <line x1={x(0)} x2={x.range()[1]} y1={y(t)} y2={y(t)} />
              </g>
            ))}
          </g>
          <g className="axis">
            <line x1={x(0)} x2={x.range()[1]} y1={y(0)} y2={y(0)} />
            <line x1={x(0)} x2={x(0)} y1={y(0)} y2={y.range()[1]} />
            {ticks.map((t) => (
              <g key={t}>
                <text x={x(t)} y={y(0) + 18} textAnchor="middle">{t}</text>
                <text x={x(0) - 8} y={y(t) + 4} textAnchor="end">{t}</text>
              </g>
            ))}
            <text x={x.range()[1]} y={y(0) + 38} textAnchor="end" className="axis-title">X [km]</text>
            <text x={x(0)} y={y.range()[1] - 18} textAnchor="middle" className="axis-title">Y [km]</text>
          </g>

          {/* krawędzie */}
          <g>
            {edges.map((e) => {
              const color = tripColor(e.trip);
              return (
                <path
                  key={e.key}
                  d={e.path}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  markerEnd={`url(#arrow-${color.slice(1)})`}
                  onMouseMove={(ev) => showHover(ev, `Przejazd ${e.step}: ${e.from} → ${e.to}`, [`Kurs ${e.trip + 1}`, fmtKm(e.km)])}
                  className="edge"
                />
              );
            })}
          </g>

          {/* adresy */}
          <g>
            {addresses.map((a) => {
              const visits = visited.get(a.id);
              const delivered = visits?.reduce((s, v) => s + v.parcels.length, 0) ?? 0;
              const own = parcelsByAddress(a.id);
              return (
                <g
                  key={a.id}
                  transform={`translate(${x(a.x)},${y(a.y)})`}
                  className={visits ? 'node' : 'node unvisited'}
                  onMouseMove={(ev) =>
                    showHover(ev, `Adres #${a.id} (${a.x}, ${a.y})`, [
                      ...own.map((p) => `Paczka ${p.id}: ${fmtMoney(p.premium)}${visits?.some((v) => v.parcels.includes(p.id)) ? '' : ' – niedostarczona'}`),
                      ...(visits ?? []).map((v) => `Kurs ${v.trip + 1}, przejazd ${v.step}: przyjazd ${fmtClock(v.arrival)}, ${v.parcels.length} szt.`),
                      ...(own.length === 0 ? ['Brak paczek'] : []),
                    ])
                  }
                >
                  <circle r={NODE_R + 6} fill="transparent" />
                  <circle r={NODE_R} className="node-circle" style={visits ? { stroke: tripColor(visits[0].trip) } : undefined} />
                  <text y={4} textAnchor="middle" className="node-label">{a.id}</text>
                  {delivered > 0 && (
                    <g transform={`translate(${NODE_R - 1},${-NODE_R + 1})`}>
                      <circle r={7} className="badge" />
                      <text y={3.5} textAnchor="middle" className="badge-text">{delivered}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* magazyn */}
          <g transform={`translate(${x(0)},${y(0)})`} onMouseMove={(ev) => showHover(ev, 'Magazyn (0, 0)', [`Kursów: ${result.trips.length}`])}>
            <rect x={-DEPOT} y={-DEPOT} width={DEPOT * 2} height={DEPOT * 2} rx={3} className="depot" />
            <text y={4} textAnchor="middle" className="depot-label">M</text>
          </g>

          {/* numery kolejności przejazdów */}
          <g>
            {edges.map((e) => (
              <g key={e.key} transform={`translate(${e.label.x},${e.label.y})`} className="edge-label">
                <circle r={8.5} style={{ stroke: tripColor(e.trip) }} />
                <text y={3.5} textAnchor="middle">{e.step}</text>
              </g>
            ))}
          </g>
        </svg>
        {hover && (
          <div className="tooltip" style={{ left: hover.x + 14, top: hover.y + 14 }}>
            <strong>{hover.title}</strong>
            {hover.lines.map((l, i) => <div key={i}>{l}</div>)}
          </div>
        )}
      </div>
      {result.trips.length === 0 && <p className="muted center">Plan jest pusty – żadna paczka się nie opłaca lub nie mieści w czasie.</p>}
    </div>
  );
}

/**
 * Łuk z A do B wygięty w prawo o `bend` px. Krawędzie A→B i B→A wyginają się w przeciwne strony,
 * a kolejne kursy coraz mocniej, więc wspólne odcinki z magazynu się nie nakładają.
 */
function curve(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, bend: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const b = Math.min(bend, len * 0.35);
  const cx = (x1 + x2) / 2 - (dy / len) * b;
  const cy = (y1 + y2) / 2 + (dx / len) * b;
  const trim = (px: number, py: number, r: number) => {
    const ux = cx - px;
    const uy = cy - py;
    const l = Math.hypot(ux, uy) || 1;
    return [px + (ux / l) * r, py + (uy / l) * r];
  };
  const [sx, sy] = trim(x1, y1, r1);
  const [ex, ey] = trim(x2, y2, r2);
  return {
    path: `M${sx},${sy} Q${cx},${cy} ${ex},${ey}`,
    label: { x: 0.25 * sx + 0.5 * cx + 0.25 * ex, y: 0.25 * sy + 0.5 * cy + 0.25 * ey },
  };
}

function serialize(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = EXPORT_CSS;
  clone.insertBefore(style, clone.firstChild);
  return new XMLSerializer().serializeToString(clone);
}

function download(href: string, name: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
}

function exportSvg(svg: SVGSVGElement) {
  const url = URL.createObjectURL(new Blob([serialize(svg)], { type: 'image/svg+xml' }));
  download(url, 'trasa-kuriera.svg');
  URL.revokeObjectURL(url);
}

function exportPng(svg: SVGSVGElement) {
  const vb = svg.viewBox.baseVal;
  const scale = 2;
  const img = new Image();
  const url = URL.createObjectURL(new Blob([serialize(svg)], { type: 'image/svg+xml' }));
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = vb.width * scale;
    canvas.height = vb.height * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    download(canvas.toDataURL('image/png'), 'trasa-kuriera.png');
  };
  img.src = url;
}

/** Style osadzane w eksportowanym pliku (plik nie ma dostępu do CSS aplikacji). */
const EXPORT_CSS = `
  text { font-family: system-ui, sans-serif; font-size: 11px; fill: #191919; }
  .grid-lines line { stroke: #ececec; }
  .axis line { stroke: #9a9a9a; }
  .axis text { fill: #666; }
  .axis-title { font-weight: 600; }
  .node-circle { fill: #fff; stroke-width: 2.5; }
  .node.unvisited .node-circle { stroke: #b5b5b5; stroke-dasharray: 3 2; }
  .node.unvisited .node-label { fill: #9a9a9a; }
  .node-label { font-weight: 600; }
  .badge { fill: #191919; }
  .badge-text { fill: #fff; font-size: 9px; font-weight: 700; }
  .depot { fill: #191919; }
  .depot-label { fill: #fff; font-weight: 700; }
  .edge-label circle { fill: #fff; stroke-width: 1.5; }
  .edge-label text { font-size: 9.5px; font-weight: 700; }
`;
