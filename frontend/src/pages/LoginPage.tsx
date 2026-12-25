import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Warehouse } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEMO_ACCOUNTS } from '../lib/constants'
import { ApiError } from '../lib/api'
import { Alert, Button, Card, Field, Input } from '../components/ui'

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('admin@warehouse.demo')
  const [password, setPassword] = useState('DemoPass123!')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={`/${user.role}`} replace />

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const loggedIn = await login(email, password)
      navigate(`/${loggedIn.role}`, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-ink p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded border border-white/25 bg-white/5">
            <Warehouse className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight">Dockline</p>
            <p className="text-[10px] uppercase tracking-widest text-white/45">
              Warehouse Operations
            </p>
          </div>
        </div>
        <div className="max-w-md">
          <h1 className="text-3xl font-semibold tracking-tight leading-tight">
            Slot booking and dock management, without the radio chatter.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/60">
            Coordinate carrier appointments, allocate compatible docks automatically, and track
            every truck in the live queue with QR check-in.
          </p>
          <div className="mt-8 space-y-3 border-t border-white/15 pt-6 text-xs text-white/70">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-white/50" /> Role-based access control
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-white/50" /> Atomic capacity &amp; conflict
              protection
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-white/50" /> Real-time queue and dock updates
            </p>
          </div>
        </div>
        <p className="text-xs text-white/40">Northgate Distribution Center · NGD-01</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-ink text-white">
              <Warehouse className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold">Dockline</span>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Access your role-specific operations console.</p>

          <Card className="mt-6">
            <form onSubmit={(event) => void submit(event)} className="space-y-4">
              {error && <Alert type="error">{error}</Alert>}
              <Field labelText="Work email">
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                />
              </Field>
              <Field labelText="Password">
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                />
              </Field>
              <Button type="submit" variant="primary" loading={submitting} className="w-full">
                Sign in <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </Card>

          <div className="mt-6 rounded-md border border-line bg-surface p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Demo accounts
            </p>
            <p className="mt-1 text-xs text-muted">
              Password for all seeded accounts: <span className="mono text-ink">DemoPass123!</span>
            </p>
            <div className="mt-3 grid gap-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email)
                    setPassword('DemoPass123!')
                  }}
                  className="flex items-center justify-between rounded border border-line px-3 py-2 text-left text-xs hover:border-accent hover:bg-accent-soft/40"
                >
                  <span className="font-medium text-ink">{account.label}</span>
                  <span className="mono text-muted">{account.email}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="mt-5 text-center text-xs text-muted">
            New carrier?{' '}
            <Link to="/register" className="font-medium text-accent hover:underline">
              Create a driver account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
