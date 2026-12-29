import { useEffect, useState } from 'react'
import { Alert, Button, Card, Field, Input, KeyValue, Select, Spinner } from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'

export function AdminSettingsPage() {
  const { toast } = useToast()
  const { data: warehouses, loading, refresh } = useLiveData(() => api.warehouses.list(), [], [])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const warehouse = warehouses?.find((w) => w.id === selectedId) ?? warehouses?.[0]
  const [form, setForm] = useState({
    name: '',
    address: '',
    timezone: '',
    opening_time: '',
    closing_time: '',
    slot_duration_minutes: 60,
    default_capacity: 3,
    advance_booking_days: 14,
    default_loading_minutes: 45,
    default_unloading_minutes: 40,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!warehouse) return
    const config = warehouse.slot_configuration
    setForm({
      name: warehouse.name,
      address: warehouse.address,
      timezone: warehouse.timezone,
      opening_time: warehouse.opening_time.slice(0, 5),
      closing_time: warehouse.closing_time.slice(0, 5),
      slot_duration_minutes: config?.slot_duration_minutes ?? 60,
      default_capacity: config?.default_capacity ?? 3,
      advance_booking_days: config?.advance_booking_days ?? 14,
      default_loading_minutes: config?.default_loading_minutes ?? 45,
      default_unloading_minutes: config?.default_unloading_minutes ?? 40,
    })
  }, [warehouse])

  const save = async () => {
    if (!warehouse) return
    setBusy(true)
    setError(null)
    try {
      await api.warehouses.update(warehouse.id, {
        name: form.name,
        address: form.address,
        timezone: form.timezone,
        opening_time: form.opening_time,
        closing_time: form.closing_time,
      })
      await api.warehouses.updateSlotConfig(warehouse.id, {
        slot_duration_minutes: Number(form.slot_duration_minutes),
        default_capacity: Number(form.default_capacity),
        advance_booking_days: Number(form.advance_booking_days),
        default_loading_minutes: Number(form.default_loading_minutes),
        default_unloading_minutes: Number(form.default_unloading_minutes),
      })
      toast('Warehouse settings saved', 'success')
      await refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save settings')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Warehouse settings"
        description="Operating hours, local timezone and slot configuration."
      />
      {loading ? (
        <Spinner />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Warehouse">
            <Field labelText="Location">
              <Select
                value={warehouse?.id ?? ''}
                onChange={(e) => setSelectedId(Number(e.target.value))}
              >
                {warehouses?.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </Select>
            </Field>
            {warehouse && (
              <div className="mt-5 border-t border-line pt-4">
                <KeyValue
                  items={[
                    { label: 'Code', value: <span className="mono">{warehouse.code}</span> },
                    { label: 'Timezone', value: warehouse.timezone },
                    {
                      label: 'Operating days',
                      value: warehouse.operating_days.length ? 'Configured' : 'None',
                    },
                  ]}
                />
              </div>
            )}
          </Card>
          {warehouse && (
            <Card title="General & slot rules" className="lg:col-span-2">
              <div className="space-y-5">
                {error && <Alert type="error">{error}</Alert>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field labelText="Name">
                    <Input
                      value={form.name}
                      onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
                    />
                  </Field>
                  <Field labelText="Timezone" hint="IANA timezone, e.g. America/New_York">
                    <Input
                      value={form.timezone}
                      onChange={(e) => setForm((c) => ({ ...c, timezone: e.target.value }))}
                    />
                  </Field>
                  <Field labelText="Address">
                    <Input
                      value={form.address}
                      onChange={(e) => setForm((c) => ({ ...c, address: e.target.value }))}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field labelText="Opens">
                      <Input
                        type="time"
                        value={form.opening_time}
                        onChange={(e) => setForm((c) => ({ ...c, opening_time: e.target.value }))}
                      />
                    </Field>
                    <Field labelText="Closes">
                      <Input
                        type="time"
                        value={form.closing_time}
                        onChange={(e) => setForm((c) => ({ ...c, closing_time: e.target.value }))}
                      />
                    </Field>
                  </div>
                </div>
                <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-3">
                  <Field labelText="Slot duration (min)">
                    <Input
                      type="number"
                      min={15}
                      max={480}
                      value={form.slot_duration_minutes}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, slot_duration_minutes: Number(e.target.value) }))
                      }
                    />
                  </Field>
                  <Field labelText="Default slot capacity">
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={form.default_capacity}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, default_capacity: Number(e.target.value) }))
                      }
                    />
                  </Field>
                  <Field labelText="Advance booking (days)">
                    <Input
                      type="number"
                      min={1}
                      max={90}
                      value={form.advance_booking_days}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, advance_booking_days: Number(e.target.value) }))
                      }
                    />
                  </Field>
                  <Field labelText="Default loading (min)">
                    <Input
                      type="number"
                      min={5}
                      max={480}
                      value={form.default_loading_minutes}
                      onChange={(e) =>
                        setForm((c) => ({ ...c, default_loading_minutes: Number(e.target.value) }))
                      }
                    />
                  </Field>
                  <Field labelText="Default unloading (min)">
                    <Input
                      type="number"
                      min={5}
                      max={480}
                      value={form.default_unloading_minutes}
                      onChange={(e) =>
                        setForm((c) => ({
                          ...c,
                          default_unloading_minutes: Number(e.target.value),
                        }))
                      }
                    />
                  </Field>
                </div>
                <div className="flex justify-end border-t border-line pt-4">
                  <Button variant="primary" loading={busy} onClick={() => void save()}>
                    Save changes
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </>
  )
}
