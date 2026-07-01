import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { login } from '../lib/auth.js'

interface FormData { username: string; password: string }

export function LoginPage() {
  const { register, handleSubmit, formState: { isSubmitting } } = useForm<FormData>()
  const [erro, setErro] = useState('')
  const nav = useNavigate()

  const onSubmit = async (data: FormData) => {
    setErro('')
    try {
      await login(data.username, data.password)
      nav('/', { replace: true })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Credenciais inválidas')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary to-blue-800">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm">
        <h1 className="text-2xl font-bold text-center text-primary mb-1">KilSystem</h1>
        <p className="text-center text-gray-500 text-sm mb-6">Gestão Hotel & Restaurante</p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Utilizador</label>
            <input
              {...register('username', { required: true })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              placeholder="nome.utilizador"
              autoComplete="username"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Senha</label>
            <input
              {...register('password', { required: true })}
              type="password"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>

          {erro && <p className="text-red-500 text-sm text-center">{erro}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-primary text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'A entrar…' : 'Entrar'}
          </button>
        </form>

        <p className="text-center text-xs text-gray-400 mt-6">KilSystem © {new Date().getFullYear()}</p>
      </div>
    </div>
  )
}
