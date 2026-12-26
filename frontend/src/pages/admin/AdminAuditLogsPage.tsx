import { useState } from 'react'
import { Card, DataTable, Input, Spinner } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { useLiveData } from '../../hooks/useLiveData'
import { api } from '../../lib/api'
import { formatDateTime } from '../../lib/format'

export function AdminAuditLogsPage() {
  const [search, setSearch] = useState('')
  const { data, loading } = useLiveData(() => api.users.auditLogs(200), [])
  const items = (data ?? []).filter(
    (log) =>
      !search ||
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      (log.actor_name ?? '').toLowerCase().includes(search.toLowerCase()) ||
      log.entity_type.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Immutable record of bookings, check-ins, QR scans, dock overrides and access events."
      />
      <Card>
        <div className="mb-4">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by action, actor or entity..."
            className="max-w-sm"
            aria-label="Search audit logs"
          />
        </div>
        {loading ? (
          <Spinner />
        ) : (
          <DataTable
            headers={['Timestamp', 'Actor', 'Action', 'Entity', 'Details']}
            empty={items.length === 0}
          >
            {items.map((log) => (
              <tr key={log.id}>
                <td className="tabular whitespace-nowrap text-xs text-muted">
                  {formatDateTime(log.created_at)}
                </td>
                <td className="whitespace-nowrap text-[13px] font-medium text-ink">
                  {log.actor_name ?? `User #${log.actor_id ?? '—'}`}
                </td>
                <td>
                  <span className="mono rounded bg-subtle px-2 py-0.5 text-[11.5px] font-medium text-ink ring-1 ring-inset ring-line">
                    {log.action}
                  </span>
                </td>
                <td className="whitespace-nowrap text-xs text-charcoal">
                  {log.entity_type} {log.entity_id ? `#${log.entity_id}` : ''}
                </td>
                <td className="mono max-w-sm truncate text-xs text-muted">
                  {Object.keys(log.details).length ? JSON.stringify(log.details) : '—'}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>
    </>
  )
}
