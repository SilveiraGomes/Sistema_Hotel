import type { JwtPayload } from '@kilsystem/types'
import { api } from './api.js'

interface LoginResponse {
  token: string
  utilizador: {
    id: string
    nome: string
    perfil: string
    ver_precos: boolean
    estabelecimento_id: string
  }
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>('/auth/login', { username, password })
  localStorage.setItem('ks_token', res.token)
  localStorage.setItem('ks_user', JSON.stringify(res.utilizador))
  return res
}

export async function loginPin(pin: string, estabelecimento_id: string): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>('/auth/login', { pin, estabelecimento_id })
  localStorage.setItem('ks_token', res.token)
  localStorage.setItem('ks_user', JSON.stringify(res.utilizador))
  return res
}

export function logout(): void {
  localStorage.removeItem('ks_token')
  localStorage.removeItem('ks_user')
  window.location.href = '/login'
}

export function getUser(): LoginResponse['utilizador'] | null {
  try {
    const raw = localStorage.getItem('ks_user')
    return raw ? (JSON.parse(raw) as LoginResponse['utilizador']) : null
  } catch {
    return null
  }
}

export function isAuthenticated(): boolean {
  return !!localStorage.getItem('ks_token')
}
