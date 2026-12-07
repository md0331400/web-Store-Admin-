// Hand-rolled SVG charts (plan §2: no chart library).
// Each chart carries role="img" + an aria-label and a visually hidden data
// list, so the values are available to screen readers.

export interface ChartPoint {
  label: string
  value: number
}

function useChartId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`
}

export function BarChart({
  data,
  height = 180,
  ariaLabel,
  color = '#ff8c42',
}: {
  data: ChartPoint[]
  height?: number
  ariaLabel: string
  color?: string
}) {
  const id = useChartId('bar')
  const width = 560
  const pad = { top: 12, right: 8, bottom: 26, left: 36 }
  const max = Math.max(1, ...data.map((d) => d.value))
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const slot = innerW / Math.max(1, data.length)
  const barW = Math.min(28, slot * 0.6)
  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        aria-describedby={`${id}-data`}
        className="chart__svg"
      >
        {[0, 0.5, 1].map((f) => {
          const y = pad.top + innerH * (1 - f)
          return (
            <g key={f}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart__grid" />
              <text x={pad.left - 6} y={y + 4} textAnchor="end" className="chart__axis">
                {Math.round(max * f)}
              </text>
            </g>
          )
        })}
        {data.map((d, i) => {
          const h = (d.value / max) * innerH
          const x = pad.left + i * slot + (slot - barW) / 2
          const y = pad.top + innerH - h
          return (
            <g key={d.label}>
              <rect x={x} y={y} width={barW} height={Math.max(h, 1)} rx={3} fill={color}>
                <title>{`${d.label}: ${d.value}`}</title>
              </rect>
              <text x={x + barW / 2} y={height - 8} textAnchor="middle" className="chart__axis">
                {d.label}
              </text>
            </g>
          )
        })}
      </svg>
      <ul id={`${id}-data`} className="sr-only">
        {data.map((d) => (
          <li key={d.label}>
            {d.label}: {d.value}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function LineChart({
  data,
  height = 180,
  ariaLabel,
  color = '#ff8c42',
}: {
  data: ChartPoint[]
  height?: number
  ariaLabel: string
  color?: string
}) {
  const id = useChartId('line')
  const width = 560
  const pad = { top: 12, right: 8, bottom: 26, left: 36 }
  const max = Math.max(1, ...data.map((d) => d.value))
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const stepX = data.length > 1 ? innerW / (data.length - 1) : innerW
  const points = data.map((d, i) => ({
    x: pad.left + i * stepX,
    y: pad.top + innerH - (d.value / max) * innerH,
  }))
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `${path} L${points[points.length - 1]?.x ?? 0},${pad.top + innerH} L${points[0]?.x ?? 0},${pad.top + innerH} Z`
  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        aria-describedby={`${id}-data`}
        className="chart__svg"
      >
        {[0, 0.5, 1].map((f) => {
          const y = pad.top + innerH * (1 - f)
          return (
            <g key={f}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart__grid" />
              <text x={pad.left - 6} y={y + 4} textAnchor="end" className="chart__axis">
                {Math.round(max * f)}
              </text>
            </g>
          )
        })}
        <path d={area} fill={color} opacity={0.12} />
        <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={data[i]?.label} cx={p.x} cy={p.y} r={3} fill={color}>
            <title>{`${data[i]?.label}: ${data[i]?.value}`}</title>
          </circle>
        ))}
        {data.map((d, i) => (
          <text
            key={d.label}
            x={pad.left + i * stepX}
            y={height - 8}
            textAnchor="middle"
            className="chart__axis"
          >
            {i % Math.ceil(data.length / 7) === 0 ? d.label.slice(5) : ''}
          </text>
        ))}
      </svg>
      <ul id={`${id}-data`} className="sr-only">
        {data.map((d) => (
          <li key={d.label}>
            {d.label}: {d.value}
          </li>
        ))}
      </ul>
    </div>
  )
}
