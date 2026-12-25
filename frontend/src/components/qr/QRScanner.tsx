import { useCallback, useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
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
    const video = videoRef.current
    const canvas = canvasRef.current
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height)
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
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
      <div className="relative overflow-hidden rounded-md border border-line bg-ink">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`mx-auto max-h-80 w-full object-cover ${cameraOn ? 'block' : 'hidden'}`}
        />
        <canvas ref={canvasRef} className="hidden" />
        {!cameraOn && (
          <div className="flex flex-col items-center justify-center py-12 text-center text-white/70">
            <ScanLine className="mb-2 h-7 w-7 text-white/50" />
            <p className="text-sm">Camera scanner is off</p>
            <p className="mt-1 text-xs text-white/45">
              Enable your camera or enter the QR token manually.
            </p>
          </div>
        )}
        {cameraOn && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-ink/60 py-2 text-xs text-white">
            Align the QR code within the frame
          </div>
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
