import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Lock, Radio, ScanLine } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { WorkspaceLoader } from '../components/ui/WorkspaceLoader'
import { DEMO_ACCOUNTS } from '../lib/constants'
import { ApiError } from '../lib/api'
import { Alert, BrandMark, Button, Card, Field, Input } from '../components/ui'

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

  if (submitting) {
    const role = DEMO_ACCOUNTS.find((account) => account.email === email)?.role
    return <WorkspaceLoader role={role} fullScreen signingIn />
  }

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.15fr_1fr]">
      <div className="auth-visual flex min-h-[320px] flex-col justify-between p-7 text-white sm:p-10 lg:min-h-screen lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark className="h-10 w-10" />
            <div>
              <p className="text-2xl font-bold tracking-[-0.06em]">
                Dockline<span className="text-orange-400">.</span>
              </p>
              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/60">
                Connected logistics
              </p>
            </div>
          </div>
          <span className="rounded-full border border-white/25 px-3 py-1.5 text-[10px] text-white/80">
            Built for the road ahead
          </span>
        </div>
        <div className="mt-16 max-w-lg lg:mt-64">
          <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.25em] text-orange-200">
            Less waiting. More moving.
          </p>
          <h1 className="text-[34px] font-semibold leading-[1.06] tracking-[-0.045em] sm:text-5xl lg:text-[56px]">
            Great journeys
            <br />
            start with a<br />
            <span className="text-orange-300">better arrival.</span>
          </h1>
          <p className="mt-5 max-w-sm text-[13px] leading-relaxed text-white/75">
            One connected workspace for your drivers, your docks, and everything in between.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-2 text-[10px] text-white/80 lg:mt-12">
          <span className="auth-feature flex items-center gap-2">
            <Lock className="h-3 w-3" /> Secure access
          </span>
          <span className="auth-feature flex items-center gap-2">
            <ScanLine className="h-3 w-3" /> QR check-in
          </span>
          <span className="auth-feature flex items-center gap-2">
            <Radio className="h-3 w-3" /> Live yard updates
          </span>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-[420px] animate-fade-in">
          <div className="mb-8 hidden items-center gap-2.5">
            <BrandMark />
            <span className="text-[15.5px] font-semibold tracking-tight text-ink">Dockline</span>
          </div>

          <p className="overline mb-3">Welcome to your workspace</p>
          <h2 className="text-[32px] font-semibold tracking-[-0.025em] text-ink">Sign in</h2>
          <p className="mt-1.5 text-[13.5px] text-muted">Sign in and keep your day moving.</p>

          <Card className="mt-7" bodyClassName="p-6 sm:p-7">
            <form onSubmit={(event) => void submit(event)} className="space-y-5">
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
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                className="w-full !min-h-12"
              >
                Sign in <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </Card>

          <div className="mt-5 rounded-lg border border-line bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink">Demo accounts</p>
              <span className="mono rounded bg-subtle px-2 py-0.5 text-[11px] text-muted ring-1 ring-inset ring-line">
                DemoPass123!
              </span>
            </div>
            <div className="mt-3 divide-y divide-gray-100 overflow-hidden rounded-md border border-line">
              {DEMO_ACCOUNTS.map((account) => {
                const selected = email === account.email
                return (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => {
                      setEmail(account.email)
                      setPassword('DemoPass123!')
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-xs transition-colors ${
                      selected ? 'bg-accent-soft text-ink' : 'bg-surface hover:bg-subtle'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-medium text-ink">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-accent bg-accent text-white'
                            : 'border-line-strong bg-surface'
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      </span>
                      {account.label}
                    </span>
                    <span className="hidden font-mono text-[10px] text-muted min-[380px]:inline">
                      {account.email}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <p className="mt-6 text-center text-[13px] text-muted">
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
