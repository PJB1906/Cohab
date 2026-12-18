import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Entry = { id: string; category: string; date: string; amount: number; mine: boolean; settled: boolean }
type Board = {
  chores: { name: string; taken: boolean; mine: boolean }[]
  categories: string[]
  expenses: Entry[]
  balance: number
}
const money = (amount: number) => '₹' + Math.abs(amount).toLocaleString('en-IN')
export function Household({ mid }: { mid: string }) {
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('Rent')
  const [remove, setRemove] = useState('')
  const path = '/member/' + mid + '/home'
  const key = ['chat', mid, 'home']
  const qc = useQueryClient()
  const { data, isError } = useQuery({
    queryKey: key,
    queryFn: () => api.get<Board>(path),
    refetchInterval: 10000,
    gcTime: 0,
  })
  const change = useMutation({
    mutationFn: (body: { action: string; name?: string; amount?: number; entry?: string }) =>
      api.put<Board>(path, body),
    onSuccess: (value, body) => {
      qc.setQueryData(key, value)
      if (body.action === 'expense') setAmount('')
      setRemove('')
    },
  })
  if (isError || !data) return <p role="status">{isError ? 'Household unavailable.' : 'Loading household…'}</p>
  const busy = change.isPending
  return (
    <div className="space-y-4 text-sm">
      <div className="p-4 bg-cohab-tint rounded-2xl">
        <h3 className="font-bold text-xl">
          {data.balance === 0
            ? 'All square'
            : (data.balance > 0 ? 'You’re owed ' : 'You owe ') + money(data.balance)}
        </h3>
        <p className="mt-1">
          Split each bill equally. This is a shared record only. No money moves through Cohab.
        </p>
      </div>
      {change.error && <p role="alert">{change.error.message}</p>}
      <form
        className="flex flex-wrap gap-2 items-end"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) change.mutate({ action: 'expense', name: category, amount: Number(amount) })
        }}
      >
        <label className="flex-1 min-w-32 font-semibold">
          Bill
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="block w-full border border-cohab-border rounded-xl bg-cohab-card px-2 h-11"
          >
            {data.categories.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="flex-1 min-w-28 font-semibold">
          I paid (₹)
          <Input
            className="h-11"
            required
            type="number"
            inputMode="numeric"
            min="1"
            max="10000000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <Button type="submit" className="h-11" disabled={busy || !amount}>
          Add bill
        </Button>
      </form>
      <ul>
        {data.expenses.map((e) => (
          <li key={e.id} className="py-3 flex flex-wrap items-center gap-3 border-t border-cohab-border">
            <div className="mr-auto">
              <strong>
                {e.category} · {money(e.amount)}
              </strong>
              <p className="text-xs">
                {e.mine ? 'You paid' : 'They paid'} · {e.date} · {e.settled ? 'Settled' : 'Open'}
              </p>
            </div>
            {e.mine && (
              <>
                {remove === e.id ? (
                  <>
                    <button className="font-semibold min-h-10" onClick={() => setRemove('')}>
                      Cancel
                    </button>
                    <button
                      className="font-semibold min-h-10 text-cohab-accent"
                      disabled={busy}
                      onClick={() => change.mutate({ action: 'remove', entry: e.id })}
                    >
                      Confirm removal
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      disabled={busy}
                      className="font-bold text-cohab-primary min-h-10"
                      onClick={() => change.mutate({ action: e.settled ? 'reopen' : 'settle', entry: e.id })}
                    >
                      {e.settled ? 'Reopen' : 'Mark settled'}
                    </button>
                    <button className="min-h-10" onClick={() => setRemove(e.id)}>
                      Remove
                    </button>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      <h3 className="font-bold text-lg">Shared chores</h3>
      <p>Take a task, then mark it done to free it up for the next round.</p>
      {data.chores.map((c) => (
        <div key={c.name} className="flex items-center gap-2 justify-between border-t pt-2 border-cohab-border">
          <strong>{c.name}</strong>
          {c.taken && !c.mine ? (
            <span>They’re on it</span>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              aria-label={(c.mine ? 'Finish ' : 'Claim ') + c.name}
              disabled={busy}
              onClick={() => change.mutate({ name: c.name, action: c.mine ? 'finish' : 'claim' })}
            >
              {c.mine ? 'Done' : 'I’ll do it'}
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}
