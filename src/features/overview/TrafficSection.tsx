// Traffic section (G10 — server aggregates, never the whole analytics tree).
//
// Plan §4.1: no per-app download time-series endpoint exists, so the charts
// come from G10's by-source / by-landing / conversion aggregates. G10 has no
// daily series, so there is no per-day downloads/views chart here — the only
// per-day series the API exposes is G6g's daily impressions (AdStatsSection).
// The shared LineChart also assumes YYYY-MM-DD labels (it slices them at
// index 5), so by-source series use the BarChart, whose labels render whole.

import type { ChartPoint } from '../../components/charts/Charts'
import { BarChart } from '../../components/charts/Charts'
import { Table } from '../../components/ui/Table'
import { InfoNote } from '../../components/ui/States'
import type { TrafficData } from '../../api/types'
import { formatNumber } from '../../lib/format'
import { SectionCard } from './SectionCard'
import type { SectionState } from './useSection'
import type { DashboardRange } from './DashboardPage'

function bySourcePoints(record: Record<string, number>): ChartPoint[] {
  return Object.entries(record)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
}

export function TrafficSection({
  section,
  range,
}: {
  section: SectionState<TrafficData>
  range: DashboardRange
}) {
  const data = section.data
  const views = data ? bySourcePoints(data.visits.bySource) : []
  const downloads = data ? bySourcePoints(data.visits.downloadsBySource) : []
  return (
    <SectionCard
      title="Traffic"
      subtitle={
        data
          ? `${data.label} · ${formatNumber(data.visits.total)} visits · ${formatNumber(data.visits.downloads)} downloads · ${formatNumber(data.signups.inRangeCount)} signups`
          : undefined
      }
      section={section}
      emptyTitle="No traffic in this range"
      emptyDescription="No visits or signups were recorded in the selected range."
    >
      {data && (
        <>
          {data.range !== range && (
            <div style={{ marginBottom: 12 }}>
              <InfoNote>
                The backend returned its {data.range} aggregate for this selection instead of the
                selected range.
              </InfoNote>
            </div>
          )}
          <div className="grid-2">
            <div>
              <h3 className="card__title">Views by source</h3>
              {views.length > 0 ? (
                <BarChart data={views} ariaLabel="Views by traffic source" />
              ) : (
                <p>No views by source in this range.</p>
              )}
            </div>
            <div>
              <h3 className="card__title">Downloads by source</h3>
              {downloads.length > 0 ? (
                <BarChart data={downloads} ariaLabel="Downloads by traffic source" color="#ffa25e" />
              ) : (
                <p>No downloads by source in this range.</p>
              )}
            </div>
          </div>
          {data.conversion.length > 0 ? (
            <>
              <h3 className="card__title" style={{ marginTop: 16 }}>
                Conversion by source
              </h3>
              <Table ariaLabel="Conversion by traffic source">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th className="table__num">Visits</th>
                    <th className="table__num">Signups</th>
                    <th className="table__num">Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.conversion.map((row) => (
                    <tr key={row.source}>
                      <td className="table__cell-main">{row.source}</td>
                      <td className="table__num">{formatNumber(row.visits)}</td>
                      <td className="table__num">{formatNumber(row.signups)}</td>
                      <td className="table__num">{row.rate.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          ) : (
            <div style={{ marginTop: 12 }}>
              <InfoNote>No conversion data in this range.</InfoNote>
            </div>
          )}
        </>
      )}
    </SectionCard>
  )
}
