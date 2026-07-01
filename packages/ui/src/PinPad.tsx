import { useState } from 'react'

interface PinPadProps {
  onConfirm: (pin: string) => void
  onCancel?: () => void
  loading?: boolean
  error?: string
  label?: string
  digits?: number
}

export function PinPad({ onConfirm, onCancel, loading, error, label = 'Introduza o PIN', digits = 4 }: PinPadProps) {
  const [pin, setPin] = useState('')

  const push = (d: string) => {
    if (pin.length >= digits) return
    const next = pin + d
    setPin(next)
    if (next.length === digits) {
      onConfirm(next)
      setPin('')
    }
  }

  const pop = () => setPin((p) => p.slice(0, -1))
  const clear = () => setPin('')

  return (
    <div className="flex flex-col items-center gap-4 select-none">
      <p className="text-sm text-gray-500">{label}</p>

      {/* Indicadores de dígitos */}
      <div className="flex gap-3">
        {Array.from({ length: digits }).map((_, i) => (
          <div
            key={i}
            className={`w-4 h-4 rounded-full border-2 transition-colors ${i < pin.length ? 'bg-primary border-primary' : 'border-gray-300'}`}
          />
        ))}
      </div>

      {error && <p className="text-red-500 text-sm">{error}</p>}

      {/* Teclado numérico */}
      <div className="grid grid-cols-3 gap-2">
        {['1','2','3','4','5','6','7','8','9'].map((d) => (
          <button
            key={d}
            onClick={() => push(d)}
            disabled={loading}
            className="w-16 h-16 rounded-xl text-xl font-semibold bg-gray-100 hover:bg-gray-200 active:scale-95 transition-all disabled:opacity-50"
          >
            {d}
          </button>
        ))}
        {onCancel ? (
          <button onClick={onCancel} className="w-16 h-16 rounded-xl text-sm text-gray-500 hover:bg-gray-100 active:scale-95 transition-all">
            Cancelar
          </button>
        ) : (
          <div />
        )}
        <button onClick={() => push('0')} disabled={loading} className="w-16 h-16 rounded-xl text-xl font-semibold bg-gray-100 hover:bg-gray-200 active:scale-95 transition-all disabled:opacity-50">
          0
        </button>
        <button onClick={pop} className="w-16 h-16 rounded-xl text-xl bg-gray-100 hover:bg-gray-200 active:scale-95 transition-all">
          ⌫
        </button>
      </div>
    </div>
  )
}
