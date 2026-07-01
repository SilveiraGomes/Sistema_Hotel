import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { api } from '../../lib/api.js'
import { DataTable, Button, Modal } from '@kilsystem/ui'
import type { Column } from '@kilsystem/ui'

interface Hospede { id: string; nome: string; email: string; telefone: string; nacionalidade: string; empresa: string }

const columns: Column<Hospede>[] = [
  { key: 'nome', header: 'Nome' },
  { key: 'telefone', header: 'Telefone' },
  { key: 'email', header: 'Email' },
  { key: 'nacionalidade', header: 'Nac.' },
  { key: 'empresa', header: 'Empresa' },
]

export function HospedesPage() {
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const { register, handleSubmit, reset } = useForm()

  const { data = [], isLoading } = useQuery<Hospede[]>({
    queryKey: ['hospedes', q],
    queryFn: () => api.get<Hospede[]>(`/hotel/hospedes${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  })

  const criar = useMutation({
    mutationFn: (body: unknown) => api.post('/hotel/hospedes', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['hospedes'] }); setOpen(false); reset() },
  })

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Hóspedes</h1>
        <Button onClick={() => setOpen(true)}>Novo hóspede</Button>
      </div>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Pesquisar por nome…"
        className="w-full max-w-sm border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
      />

      <DataTable columns={columns} data={data} keyField="id" loading={isLoading} emptyMessage="Sem hóspedes" />

      <Modal open={open} onClose={() => setOpen(false)} title="Novo Hóspede"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" form="form-hospede" loading={criar.isPending}>Guardar</Button></>}
      >
        <form id="form-hospede" onSubmit={handleSubmit((d) => criar.mutate(d))} className="space-y-3">
          {[
            { name: 'nome', label: 'Nome completo', required: true },
            { name: 'email', label: 'Email' },
            { name: 'telefone', label: 'Telefone' },
            { name: 'telefone_whatsapp', label: 'WhatsApp' },
            { name: 'nacionalidade', label: 'Nacionalidade' },
            { name: 'empresa', label: 'Empresa' },
            { name: 'nif', label: 'NIF' },
          ].map((f) => (
            <div key={f.name}>
              <label className="text-sm font-medium">{f.label}</label>
              <input {...register(f.name, { required: f.required })} className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
          ))}
        </form>
      </Modal>
    </div>
  )
}
