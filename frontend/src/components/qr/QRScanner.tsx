import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, ScanLine } from 'lucide-react'
import { Alert, Button, Field, Input } from '../ui'

interface QRScannerProps {
  onScan: (value: string) => void
  scanningLabel?: string
}

export function QRScanner({ onScan, scanningLabel = 'Start camera' }: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const frameRef = useRef<number | null>(null)
  const activeRef = useRef(false)
  const decoderRef = useRef<typeof import('jsqr').default | null>(null)
  const lastScanRef = useRef(0)
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [manual, setManual] = useState('')

  const stopCamera = useCallback(() => {
    activeRef.current = false
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraOn(false)
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  useEffect(() => stopCamera, [stopCamera])

  const scanFrame = useCallback(() => {
    if (!activeRef.current) return
    const now = performance.now()
    if (document.hidden || now - lastScanRef.current < 125) {
      frameRef.current = requestAnimationFrame(scanFrame)
      return
    }
    lastScanRef.current = now
    const video = videoRef.current
    const canvas = canvasRef.current
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight))
      const width = Math.max(1, Math.round(video.videoWidth * scale))
      const height = Math.max(1, Math.round(video.videoHeight * scale))
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height)
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
        const decoded = decoderRef.current?.(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        })
        if (decoded?.data) {
          stopCamera()
          onScan(decoded.data.trim())
          return
        }
      }
    }
    frameRef.current = requestAnimationFrame(scanFrame)
  }, [onScan, stopCamera])

  const startCamera = async () => {
    setCameraError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is unavailable in this browser. Use manual entry below.')
      return
    }
    try {
      decoderRef.current ??= (await import('jsqr')).default
      lastScanRef.current = 0
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      activeRef.current = true
      setCameraOn(true)
      frameRef.current = requestAnimationFrame(scanFrame)
    } catch {
      setCameraError('Camera permission denied or no camera detected. Use manual entry below.')
      stopCamera()
    }
  }

  const submitManual = (event: React.FormEvent) => {
    event.preventDefault()
    const value = manual.trim()
    if (!value) return
    stopCamera()
    onScan(value)
    setManual('')
  }

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-lg border border-line bg-navy">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`mx-auto max-h-80 w-full object-cover ${cameraOn ? 'block' : 'hidden'}`}
        />
        <canvas ref={canvasRef} className="hidden" />
        {!cameraOn && (
          <div className="dock-grid flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white/75">
              <ScanLine className="h-6 w-6" strokeWidth={1.6} />
            </div>
            <p className="text-[13.5px] font-medium text-white/90">Camera scanner is off</p>
            <p className="mt-1 max-w-xs text-xs text-white/50">
              Enable your camera to scan a driver QR pass, or enter the token manually below.
            </p>
          </div>
        )}
        {cameraOn && (
          <>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative h-44 w-44">
                <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-md border-l-2 border-t-2 border-white/90" />
                <span className="absolute right-0 top-0 h-5 w-5 rounded-tr-md border-r-2 border-t-2 border-white/90" />
                <span className="absolute bottom-0 left-0 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-white/90" />
                <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br-md border-b-2 border-r-2 border-white/90" />
              </div>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-navy/70 py-2 text-xs text-white/90 backdrop-blur-sm">
              Align the QR code inside the frame
            </div>
          </>
        )}
      </div>

      {cameraError && <Alert type="warning">{cameraError}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        {cameraOn ? (
          <Button type="button" variant="secondary" onClick={stopCamera}>
            <CameraOff className="h-4 w-4" /> Stop camera
          </Button>
        ) : (
          <Button type="button" variant="primary" onClick={() => void startCamera()}>
            <Camera className="h-4 w-4" /> {scanningLabel}
          </Button>
        )}
      </div>

      <form onSubmit={submitManual} className="border-t border-line pt-4">
        <Field
          labelText="Manual token or booking reference"
          hint="Paste a SWQ- token or enter a booking reference (e.g. SW-20261225-0001)."
        >
          <div className="flex gap-2">
            <Input
              value={manual}
              onChange={(event) => setManual(event.target.value)}
              placeholder="SWQ-... or SW-..."
              aria-label="QR token or booking reference"
              className="mono"
            />
            <Button type="submit" variant="primary" disabled={!manual.trim()}>
              Verify
            </Button>
          </div>
        </Field>
      </form>
    </div>
  )
}
