import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { mail } from '@/features/landing/publicInfo'

export function DeletionRequest({ pending }: { pending: boolean }) {
  const [open, show] = useState(false)
  const passwordInput = useRef<HTMLInputElement>(null)
  const client = useQueryClient()
  // Keep the password out of mutation keys, variables and component state.
  const send = useMutation({
    mutationFn: () => {
      const input = passwordInput.current
      if (!input) throw Error('Reopen the request and try again.')
      const password = input.value
      input.value = ''
      return api.post('/member/deletion-request', { password, confirm: true })
    },
    retry: false,
    networkMode: 'always',
    onSuccess: () => {
      show(false)
      void client.invalidateQueries({ queryKey: ['member-settings'] })
    },
  })
  return <section className="space-y-3 border-t border-cohab-border pt-4">
    <h3 className="font-bold">Account and privacy</h3>
    <p><a className="underline" href="/delete-account">What happens to my data?</a></p>
    {pending || send.isSuccess
      ? <p role="status">Request received. Contact <a className="underline" href={mail('Account Deletion Request')}>support</a> immediately to cancel before processing.</p>
      : <Button variant="secondary" onClick={() => { send.reset(); show(true) }}>Request account deletion</Button>}
    <Dialog title="Request account deletion?" open={open} onClose={() => { if (!send.isPending) show(false) }}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); send.mutate() }}>
        <p>This sends a request for team review. Once verified, access will close and eligible data will be removed. Erasure is permanent. Some messages and safety records may remain.</p>
        <label className="block">Current password
          <input ref={passwordInput} required className="mt-2 block w-full rounded-xl border p-3" type="password" id="closure-password" autoComplete="current-password" />
        </label>
        {send.isError && <p role="alert">{send.error.message}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={send.isPending} onClick={() => show(false)}>Cancel</Button>
          <Button type="submit" variant="destructive" loading={send.isPending}>Confirm request</Button>
        </div>
      </form>
    </Dialog>
  </section>
}
