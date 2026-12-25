import { useState } from 'react'
import { Plus } from 'lucide-react'
import { DockBoard } from '../staff/StaffDockBoard'
import { Alert, Button, Card, Field, Input, Modal, Select } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { TRUCK_TYPES } from '../../lib/constants'
import { formatDateTime } from '../../lib/format'

export function AdminDocksPage() {
  const { toast } = useToast()
  const { data: warehouses } = useLiveData(() => api.warehouses.list(), [])
  const { refresh: refreshDocks } = useLiveData(() => api.docks.list(), [])
  const { data: maintenances } = useLiveData(() => api.docks.maintenances(), [])
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    warehouse_id: 1,
    dock_number: '',
    dock_type: 'Standard',
    max_capacity_kg: '25000',
    supports_loading: true,
    supports_unloading: true,
    supported_truck_types: [] as string[],
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const create = async () => {
    setError(null)
    setBusy(true)
    try {
      await api.docks.create({
        warehouse_id: Number(form.warehouse_id),
        dock_number: form.dock_number.trim(),
        dock_type: form.dock_type,
        max_capacity_kg: Number(form.max_capacity_kg),
        supports_loading: form.supports_loading,
        supports_unloading: form.supports_unloading,
        supported_truck_types: form.supported_truck_types,
      })
      toast('Dock created', 'success')
      setCreateOpen(false)
      setForm((c) => ({ ...c, dock_number: '' }))
      await refreshDocks()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create dock')
    } finally {
      setBusy(false)
    }
  }

  const toggleTruckType = (type: string) => {
    setForm((current) => ({
      ...current,
      supported_truck_types: current.supported_truck_types.includes(type)
        ? current.supported_truck_types.filter((item) => item !== type)
        : [...current.supported_truck_types, type],
    }))
  }

  return (
    <>
      <PageHeader
        title="Docks & capacity"
        description="Manage dock inventory, compatibility rules and maintenance."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Add dock
          </Button>
        }
      />
      <DockBoard canManageDocks />
      <Card className="mt-6" title="Scheduled maintenance">
        {maintenances && maintenances.length > 0 ? (
          <div className="space-y-2 text-sm">
            {maintenances.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-line px-3 py-2"
              >
                <span className="font-medium text-ink">Dock #{item.dock_id}</span>
                <span className="text-xs text-charcoal">{item.reason}</span>
                <span className="mono text-xs text-muted">
                  {formatDateTime(item.start_at)} – {formatDateTime(item.end_at)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No maintenance windows scheduled.</p>
        )}
      </Card>

      <Modal
        open={createOpen}
        title="Add dock"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={!form.dock_number.trim()}
              onClick={() => void create()}
            >
              Create dock
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <Alert type="error">{error}</Alert>}
          <Field labelText="Warehouse">
            <Select
              value={form.warehouse_id}
              onChange={(e) => setForm((c) => ({ ...c, warehouse_id: Number(e.target.value) }))}
            >
              {warehouses?.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field labelText="Dock number">
              <Input
                value={form.dock_number}
                onChange={(e) => setForm((c) => ({ ...c, dock_number: e.target.value }))}
                placeholder="D-06"
              />
            </Field>
            <Field labelText="Dock type">
              <Input
                value={form.dock_type}
                onChange={(e) => setForm((c) => ({ ...c, dock_type: e.target.value }))}
              />
            </Field>
            <Field labelText="Max capacity (kg)">
              <Input
                type="number"
                value={form.max_capacity_kg}
                onChange={(e) => setForm((c) => ({ ...c, max_capacity_kg: e.target.value }))}
              />
            </Field>
          </div>
          <div className="flex gap-5 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.supports_loading}
                onChange={(e) => setForm((c) => ({ ...c, supports_loading: e.target.checked }))}
              />{' '}
              Supports loading
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.supports_unloading}
                onChange={(e) => setForm((c) => ({ ...c, supports_unloading: e.target.checked }))}
              />{' '}
              Supports unloading
            </label>
          </div>
          <Field
            labelText="Supported truck types"
            hint="Leave unselected to allow all truck types."
          >
            <div className="flex flex-wrap gap-2">
              {TRUCK_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleTruckType(type)}
                  className={`rounded border px-2.5 py-1 text-xs ${form.supported_truck_types.includes(type) ? 'border-accent bg-accent-soft text-accent' : 'border-line text-charcoal'}`}
                >
                  {type}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Modal>
    </>
  )
}
