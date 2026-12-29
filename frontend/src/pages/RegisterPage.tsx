import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { WorkspaceLoader } from '../components/ui/WorkspaceLoader'
import { ApiError } from '../lib/api'
import { Alert, BrandMark, Button, Card, Field, Input } from '../components/ui'

export function RegisterPage() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    license_number: '',
    password: '',
    confirm: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={`/${user.role}`} replace />

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (form.password !== form.confirm) {
      setError('Passwords do not match')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const created = await register({
        full_name: form.full_name,
        email: form.email,
        phone: form.phone || undefined,
        license_number: form.license_number || undefined,
        password: form.password,
      })
      navigate(`/${created.role}`, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account')
    } finally {
      setSubmitting(false)
    }
  }

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }))

  if (submitting) return <WorkspaceLoader role="driver" fullScreen signingIn />

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 py-10 auth-register">
      <div className="w-full max-w-[440px] animate-fade-in">
        <Link to="/login" className="mb-7 inline-flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[15.5px] font-semibold tracking-tight text-ink">Dockline</span>
        </Link>
        <p className="overline mb-3">Your journey starts here</p>
        <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-ink">
          Create a driver account
        </h1>
        <p className="mt-1.5 text-[13.5px] text-muted">
          Register to book delivery and collection slots at the warehouse.
        </p>
        <Card className="mt-6">
          <form onSubmit={(event) => void submit(event)} className="space-y-4">
            {error && <Alert type="error">{error}</Alert>}
            <Field labelText="Full name">
              <Input value={form.full_name} onChange={update('full_name')} required minLength={2} />
            </Field>
            <Field labelText="Work email">
              <Input type="email" value={form.email} onChange={update('email')} required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field labelText="Phone">
                <Input value={form.phone} onChange={update('phone')} placeholder="555-0100" />
              </Field>
              <Field labelText="Driver licence">
                <Input
                  value={form.license_number}
                  onChange={update('license_number')}
                  placeholder="DL-000000"
                />
              </Field>
            </div>
            <Field labelText="Password" hint="Minimum 8 characters.">
              <Input
                type="password"
                value={form.password}
                onChange={update('password')}
                required
                minLength={8}
              />
            </Field>
            <Field labelText="Confirm password">
              <Input
                type="password"
                value={form.confirm}
                onChange={update('confirm')}
                required
                minLength={8}
              />
            </Field>
            <Button type="submit" variant="primary" loading={submitting} className="w-full">
              Create account
            </Button>
          </form>
        </Card>
        <p className="mt-6 text-center text-[13px] text-muted">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
