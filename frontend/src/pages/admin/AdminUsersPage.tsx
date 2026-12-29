import { useState } from 'react'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { Plus } from 'lucide-react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  Field,
  Input,
  Modal,
  Select,
  Spinner,
} from '../../components/ui'
import { PageHeader } from '../../components/domain/PageHeader'
import { useLiveData } from '../../hooks/useLiveData'
import { useToast } from '../../context/ToastContext'
import { api, ApiError } from '../../lib/api'
import { formatDateTime, roleLabel } from '../../lib/format'
import type { User } from '../../types'

export function AdminUsersPage() {
  const { toast } = useToast()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search)
  const [role, setRole] = useState('')
  const { data, loading, refresh } = useLiveData(
    () => api.users.list({ search: debouncedSearch || undefined, role: role || undefined, page_size: 100 }),
    [debouncedSearch, role],
  )
  const { data: warehouses } = useLiveData(() => api.warehouses.list(), [], [])
  const [open, setOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<User | null>(null)
  const [form, setForm] = useState({
    email: '',
    full_name: '',
    phone: '',
    password: '',
    role: 'driver',
    warehouse_id: '',
    employee_code: '',
    license_number: '',
    is_active: true,
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const openCreate = () => {
    setEditTarget(null)
    setForm({
      email: '',
      full_name: '',
      phone: '',
      password: '',
      role: 'driver',
      warehouse_id: '',
      employee_code: '',
      license_number: '',
      is_active: true,
    })
    setError(null)
    setOpen(true)
  }

  const openEdit = (user: User) => {
    setEditTarget(user)
    setForm({
      email: user.email,
      full_name: user.full_name,
      phone: user.phone ?? '',
      password: '',
      role: user.role,
      warehouse_id: user.warehouse_id ? String(user.warehouse_id) : '',
      employee_code: '',
      license_number: user.license_number ?? '',
      is_active: user.is_active,
    })
    setError(null)
    setOpen(true)
  }

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      if (editTarget) {
        await api.users.update(editTarget.id, {
          full_name: form.full_name,
          phone: form.phone || undefined,
          is_active: form.is_active,
          password: form.password || undefined,
          ...(form.role === 'staff' && form.warehouse_id
            ? { warehouse_id: Number(form.warehouse_id) }
            : {}),
        })
        toast('User updated', 'success')
      } else {
        await api.users.create({
          email: form.email,
          full_name: form.full_name,
          phone: form.phone || undefined,
          password: form.password,
          role: form.role,
          warehouse_id:
            form.role === 'staff' && form.warehouse_id ? Number(form.warehouse_id) : undefined,
          employee_code: form.role === 'staff' ? form.employee_code : undefined,
          license_number: form.role === 'driver' ? form.license_number : undefined,
        })
        toast('User created', 'success')
      }
      setOpen(false)
      await refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save user')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Users & roles"
        description="The right access for every driver, team member, and administrator."
        actions={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add user
          </Button>
        }
      />
      <Card>
        <div className="mb-4 flex flex-wrap gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="max-w-xs"
            aria-label="Search users"
          />
          <Select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-44"
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            <option value="driver">Driver</option>
            <option value="staff">Staff</option>
            <option value="admin">Administrator</option>
          </Select>
        </div>
        {loading ? (
          <Spinner />
        ) : (
          <DataTable
            headers={['Name', 'Email', 'Role', 'Phone', 'Status', 'Last login', 'Actions']}
            empty={!data?.items.length}
          >
            {data?.items.map((user) => (
              <tr key={user.id}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <Avatar name={user.full_name} size="sm" />
                    <span className="font-medium text-ink">{user.full_name}</span>
                  </div>
                </td>
                <td className="mono text-xs text-charcoal">{user.email}</td>
                <td>
                  <Badge value={user.role} text={roleLabel(user.role)} tone="neutral" />
                </td>
                <td className="tabular text-xs text-charcoal">{user.phone ?? '—'}</td>
                <td>
                  <Badge
                    value={user.is_active ? 'available' : 'disabled'}
                    text={user.is_active ? 'Active' : 'Disabled'}
                    dot
                  />
                </td>
                <td className="tabular text-xs text-muted">{formatDateTime(user.last_login_at)}</td>
                <td>
                  <Button size="sm" variant="secondary" onClick={() => openEdit(user)}>
                    Edit
                  </Button>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>

      <Modal
        open={open}
        title={editTarget ? `Edit ${editTarget.full_name}` : 'Create user'}
        onClose={() => setOpen(false)}
        width="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={busy} onClick={() => void submit()}>
              Save user
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <Alert type="error">{error}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field labelText="Full name">
              <Input
                value={form.full_name}
                onChange={(e) => setForm((c) => ({ ...c, full_name: e.target.value }))}
              />
            </Field>
            {!editTarget && (
              <Field labelText="Email">
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))}
                />
              </Field>
            )}
            <Field labelText="Phone">
              <Input
                value={form.phone}
                onChange={(e) => setForm((c) => ({ ...c, phone: e.target.value }))}
              />
            </Field>
            {!editTarget && (
              <Field labelText="Role">
                <Select
                  value={form.role}
                  onChange={(e) => setForm((c) => ({ ...c, role: e.target.value }))}
                >
                  <option value="driver">Driver</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Administrator</option>
                </Select>
              </Field>
            )}
            <Field labelText={editTarget ? 'New password (optional)' : 'Password'}>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm((c) => ({ ...c, password: e.target.value }))}
              />
            </Field>
            {form.role === 'staff' && (
              <>
                <Field labelText="Assigned warehouse">
                  <Select
                    value={form.warehouse_id}
                    onChange={(e) => setForm((c) => ({ ...c, warehouse_id: e.target.value }))}
                  >
                    <option value="">Select warehouse...</option>
                    {warehouses?.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                {!editTarget && (
                  <Field labelText="Employee code">
                    <Input
                      value={form.employee_code}
                      onChange={(e) => setForm((c) => ({ ...c, employee_code: e.target.value }))}
                      placeholder="STF-201"
                    />
                  </Field>
                )}
              </>
            )}
            {form.role === 'driver' && !editTarget && (
              <Field labelText="Driver licence">
                <Input
                  value={form.license_number}
                  onChange={(e) => setForm((c) => ({ ...c, license_number: e.target.value }))}
                />
              </Field>
            )}
          </div>
          {editTarget && (
            <label className="flex items-center gap-2 text-[13px] text-charcoal">
              <input
                type="checkbox"
                className="rounded border-line-strong text-accent focus:ring-accent"
                checked={form.is_active}
                onChange={(e) => setForm((c) => ({ ...c, is_active: e.target.checked }))}
              />{' '}
              Account active
            </label>
          )}
        </div>
      </Modal>
    </>
  )
}
