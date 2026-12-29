import type { Role } from '../../types'

const DESTINATIONS: Record<Role, { name: string; detail: string }> = {
  admin: { name: 'Admin workspace', detail: 'Your warehouse, in one clear view.' },
  staff: { name: 'Staff workspace', detail: 'Your next arrival is on its way.' },
  driver: { name: 'Driver workspace', detail: 'A smoother journey starts here.' },
}

export function WorkspaceLoader({
  role,
  fullScreen = false,
  signingIn = false,
}: {
  role?: Role
  fullScreen?: boolean
  signingIn?: boolean
}) {
  const destination = role ? DESTINATIONS[role] : null
  const title = signingIn
    ? 'Signing you in'
    : destination
      ? `Opening ${destination.name.toLowerCase()}`
      : 'Getting your workspace ready'

  return (
    <div
      className={`journey-loader ${fullScreen ? 'journey-fullscreen' : ''}`}
      data-role={role ?? 'admin'}
    >
      <div className="journey-card" role="status" aria-live="polite" aria-atomic="true">
        <div className="journey-heading">
          <span className="journey-brand">
            Dockline<span>.</span>
          </span>
          <span className="journey-destination">{destination?.name ?? 'Your next stop'}</span>
        </div>
        <div className="journey-scene" aria-hidden="true">
          <span className="journey-cloud journey-cloud-one" />
          <span className="journey-cloud journey-cloud-two" />
          <svg className="journey-warehouse" viewBox="0 0 160 100" fill="none">
            <path d="M8 36 80 8l72 28v57H8Z" fill="#e1e7da" />
            <path d="m3 37 77-30 77 30" stroke="#9daa91" strokeWidth="5" strokeLinejoin="round" />
            <rect x="23" y="50" width="35" height="43" rx="3" fill="#9aa990" />
            <rect x="69" y="50" width="35" height="43" rx="3" fill="#bdc8b3" />
            <path
              d="M27 60h27M27 69h27M27 78h27M73 60h27M73 69h27M73 78h27"
              stroke="#e8eddf"
              strokeWidth="2"
            />
            <rect x="117" y="57" width="20" height="36" rx="2" fill="#b0bea5" />
            <circle cx="132" cy="75" r="2" fill="#75856b" />
          </svg>
          <div className="journey-lorry">
            <svg viewBox="0 0 210 110" fill="none">
              <ellipse cx="105" cy="99" rx="91" ry="5" fill="#20271f" opacity=".09" />
              <g className="journey-chassis">
                <rect x="14" y="19" width="119" height="62" rx="7" fill="currentColor" />
                <path
                  d="M27 32h57M27 40h36"
                  stroke="white"
                  strokeOpacity=".25"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path d="M143 40h28l24 28v20h-59V47a7 7 0 0 1 7-7Z" fill="currentColor" />
                <path d="M149 47h18l17 21h-35Z" fill="#dcece4" />
                <path d="M151 49h14l9 12" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <rect x="10" y="79" width="189" height="9" rx="3" fill="#394535" />
                <rect x="185" y="73" width="10" height="5" rx="2" fill="#ffe7a5" />
                <rect x="12" y="70" width="4" height="8" rx="1" fill="#ffb988" />
                <path d="M149 75h8" stroke="#394535" strokeWidth="3" strokeLinecap="round" />
                <text
                  x="37"
                  y="64"
                  fill="white"
                  fontSize="16"
                  fontWeight="700"
                  fontFamily="sans-serif"
                >
                  dockline.
                </text>
              </g>
              {[45, 112, 170].map((x) => (
                <g key={x} transform={`translate(${x} 88)`}>
                  <circle r="13" fill="#283227" />
                  <circle r="7" fill="#cbd3c4" />
                  <g className="journey-wheel">
                    <path d="M-5 0H5M0-5V5" stroke="#708267" strokeWidth="2" />
                  </g>
                  <circle r="2" fill="#edf1e8" />
                </g>
              ))}
            </svg>
          </div>
          <div className="journey-road">
            <span />
          </div>
        </div>
        <h2 className="journey-title">
          {title}
          <span className="journey-dots" aria-hidden="true">
            ...
          </span>
        </h2>
        <p className="journey-detail">
          {destination?.detail ?? 'Connecting your people, trucks and docks.'}
        </p>
        <div className="journey-stops" aria-hidden="true">
          <span>Gate</span>
          <i />
          <span>Yard</span>
          <i />
          <span>Dock</span>
        </div>
        <span className="sr-only">Please wait. This screen closes when loading finishes.</span>
      </div>
    </div>
  )
}
