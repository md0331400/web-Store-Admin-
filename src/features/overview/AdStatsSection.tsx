// Ad performance (G6g).
//
// Spec note: G6g reports impressions only — there are no clicks and no CTR
// in the schema, so the section shows impressions (total, per-day, per-slot,
// leaders) and says plainly that clicks/CTR are not available, instead of
// inventing them. The daily series is the only per-day series the API
// exposes, so it is the line chart here (date labels, which the shared
// LineChart expects).

import { LineChart } from '../../components/charts/Charts'
import { Table } from '../../components/ui/Table'
import { InfoNote } from '../../components/ui/States'
import type { AdStats } from '../../api/types'
import { formatNumber } from '../../lib/format'
import { SectionCard } from './SectionCard'
import type { SectionState } from './useSection'

export function AdStatsSection({ section }: { section: SectionState<AdStats> }) {
  const data = section.data
  return (
    <SectionCard
      title="Ad performance"
      subtitle={data ? `${formatNumber(data.total)} total impressions` : undefined}
      section={section}
      emptyTitle="No ad impressions in this range"
      emptyDescription="Ads recorded no impressions in the selected range."
    >
      {data && (
        <>
          <h3 className="card__title">Impressions per day</h3>
          {data.daily.length > 0 ? (
            <LineChart
              data={data.daily.map((d) => ({ label: d.day, value: d.impressions }))}
              ariaLabel="Ad impressions per day"
            />
          ) : (
            <p>No daily impression data in this range.</p>
          )}
          {data.perSlot.length > 0 && (
            <>
              <h3 className="card__title" style={{ marginTop: 16 }}>
                Impressions by slot
              </h3>
              <Table ariaLabel="Ad impressions by slot">
                <thead>
                  <tr>
                    <th>Slot</th>
                    <th className="table__num">Impressions</th>
                    <th className="table__num">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {data.perSlot.map((row) => (
                    <tr key={row.slot}>
                      <td className="table__cell-main">{row.slot}</td>
                      <td className="table__num">{formatNumber(row.impressions)}</td>
                      <td className="table__num">
                        {data.total > 0 ? `${((row.impressions / data.total) * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
          {data.leaders.length > 0 && (
            <>
              <h3 className="card__title" style={{ marginTop: 16 }}>
                Top ads
              </h3>
              <div className="kv-list">
                {data.leaders.map((leader) => (
                  <div className="kv-list__row" key={leader.adKey}>
                    <span>{leader.name}</span>
                    <span>{formatNumber(leader.impressions)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <div style={{ marginTop: 12 }}>
            <InfoNote>
              The backend reports impressions only — clicks and CTR are not available from the
              ad-stats endpoint, so they are not shown here.
            </InfoNote>
          </div>
        </>
      )}
    </SectionCard>
  )
}
