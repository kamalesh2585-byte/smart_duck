import { ArrowDownLeft, ArrowUpRight, Boxes, MoveUpRight, ScanLine, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useRealtime } from '../../context/RealtimeContext'

const COPY = {
  admin: {
    title: 'Every arrival. In sync.',
    description: 'A clear view of your yard, from the first arrival to the last dispatch.',
    action: 'Explore analytics',
    path: '/admin/analytics',
  },
  staff: {
    title: 'Keep the yard moving.',
    description: 'Your next check-in, available dock, and active operation. All in one place.',
    action: 'Open dock board',
    path: '/staff/docks',
  },
  driver: {
    title: 'Your next stop, simplified.',
    description: 'Find your window. Book your arrival. Get back on the road.',
    action: 'Book your next slot',
    path: '/driver/book',
  },
}

export function FleetHero() {
  const { user } = useAuth()
  const { status } = useRealtime()
  const copy = COPY[user?.role ?? 'driver']
  return (
    <section className="fleet-hero mb-7" aria-label="Your logistics workspace">
      <div className="fleet-route" aria-hidden="true" />
      <div className="relative z-10 grid gap-5 px-6 pt-6 sm:grid-cols-3 sm:px-8">
        {(user?.role === 'driver'
          ? [{ label: '01 / Reserve', text: 'Choose your arrival date', icon: Truck },
             { label: '02 / Arrive', text: 'One date. One gate pass.', icon: ScanLine },
             { label: '03 / Follow', text: 'Watch your live queue', icon: Boxes }]
          : user?.role === 'admin'
            ? [{ label: 'Capacity', text: 'Plan your dock availability', icon: Boxes },
               { label: 'Flow', text: 'Track inbound and outbound', icon: Truck },
               { label: 'Insights', text: 'Turn activity into decisions', icon: ArrowUpRight }]
            : [{ label: 'Inbound / Unloading', text: 'Truck ? dock ? warehouse', icon: ArrowDownLeft },
               { label: 'Gate control', text: 'Verify today?s arrivals', icon: ScanLine },
               { label: 'Outbound / Loading', text: 'Warehouse ? dock ? truck', icon: ArrowUpRight }]
        ).map(({ label, text, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-white/15 bg-white/5 p-4">
            <Icon className="mb-3 h-5 w-5 text-orange-200" />
            <p className="text-xs font-semibold text-white">{label}</p>
            <p className="mt-1 text-[11px] text-white/60">{text}</p>
          </div>
        ))}
      </div>
      <div className="relative z-10 max-w-lg px-6 py-8 sm:px-8 sm:py-10">
        <div className="mb-5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-orange-200">
          <Truck className="h-3.5 w-3.5" /> The road ahead, connected
        </div>
        <h2 className="max-w-sm text-3xl font-semibold leading-[1.08] tracking-[-0.045em] text-white sm:text-[40px]">
          {copy.title}
        </h2>
        <p className="mt-3 max-w-[310px] text-[13px] leading-relaxed text-white/70">
          {copy.description}
        </p>
        <Link
          to={copy.path}
          className="hero-action mt-6 inline-flex items-center gap-3 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-ink"
        >
          {copy.action}
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="absolute bottom-5 right-6 z-10 hidden items-center gap-2 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-[10px] text-white backdrop-blur-sm sm:flex">
        <span
          className={`h-1.5 w-1.5 rounded-full ${status === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'}`}
        />
        {status === 'connected' ? 'Connected to your yard' : 'Your logistics workspace'}
        <MoveUpRight className="ml-2 h-3 w-3 text-white/50" />
      </div>
    </section>
  )
}
