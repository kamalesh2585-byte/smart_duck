import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Lock, Radio, ScanLine } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEMO_ACCOUNTS } from '../lib/constants'
import { ApiError } from '../lib/api'
import { Alert, BrandMark, Button, Card, Field, Input } from '../components/ui'

const DOCK_BAYS = ['D-01', 'D-02', 'D-03', 'D-04', 'D-05', 'D-06']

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
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <div className="dock-grid relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <BrandMark inverted className="h-9 w-9" />
          <div className="leading-none">
            <p className="text-[15.5px] font-semibold tracking-[-0.02em]">Dockline</p>
            <p className="mt-1 text-[11px] text-white/50">Warehouse operations</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <h1 className="text-[36px] font-semibold leading-[1.15] tracking-[-0.03em] text-white">
            Calm, predictable dock scheduling for busy yards.
          </h1>
          <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-white/60">
            Book carrier time slots without double-booking, allocate compatible bays automatically,
            and move trucks through the gate with single-use QR passes.
          </p>

          {/* Subtle architectural dock bay diagram */}
          <div className="mt-10 rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-3 flex items-center justify-between text-[11px] text-white/45">
              <span>Yard bay layout</span>
              <span className="mono">Loading &amp; unloading</span>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {DOCK_BAYS.map((bay, index) => (
                <div
                  key={bay}
                  className="flex flex-col items-center gap-2 rounded-md border border-white/10 bg-white/[0.02] px-1.5 py-3"
                >
                  <span
                    className={`h-10 w-full rounded-[3px] ${
                      index === 1 || index === 4
                        ? 'bg-[#3B82F6]/35 ring-1 ring-inset ring-[#60A5FA]/40'
                        : index === 3
                          ? 'bg-amber-400/20 ring-1 ring-inset ring-amber-300/35'
                          : 'bg-emerald-400/20 ring-1 ring-inset ring-emerald-300/30'
                    }`}
                  />
                  <span className="mono text-[10px] text-white/55">{bay}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/10 pt-6 text-xs text-white/55">
          <span className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-white/40" /> Role-based consoles
          </span>
          <span className="flex items-center gap-2">
            <ScanLine className="h-3.5 w-3.5 text-white/40" /> Single-use QR check-in
          </span>
          <span className="flex items-center gap-2">
            <Radio className="h-3.5 w-3.5 text-white/40" /> Live WebSocket queue
          </span>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-[420px] animate-fade-in">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <BrandMark />
            <span className="text-[15.5px] font-semibold tracking-tight text-ink">Dockline</span>
          </div>

          <h2 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Sign in</h2>
          <p className="mt-1.5 text-[13.5px] text-muted">
            Enter your credentials to open your warehouse console.
          </p>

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
                    <span className="mono text-[11px] text-muted">{account.email}</span>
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
