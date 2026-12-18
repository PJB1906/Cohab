import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { studyApi, studyToken } from '@/api/v2'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import { StudyShell } from './StudyShell'

/** Public entry to both v2 studies. Linked from posters and class groups;
 * needs no Cohab account. */
export function StudyLanding() {
  return (
    <StudyShell>
      <h1 className="poster text-[52px] cohab-desktop:text-[72px] mb-3 max-w-[16ch]">Help Cohab learn what makes roommates work</h1>
      <p className="text-[15px] leading-[1.6] text-cohab-muted max-w-[680px] mb-8">
        Cohab ranks possible roommates by how their habits fit together. Its weights came from published conflict
        statistics. These two short studies replace that guess with evidence from real people. Both are voluntary for adults aged 18+ and use random study IDs:
        no name, email, phone or account.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link to="/study/lab" className="block surface rounded-[22px] p-5 hover:border-cohab-primary transition-colors cohab-lift">
          <p className="text-[12px] uppercase tracking-wide text-cohab-subtle mb-1">About 20 minutes · adults</p>
          <h2 className="text-lg font-semibold mb-1.5">Cohab Lab</h2>
          <p className="text-[14px] text-cohab-muted">Compare pairs of made-up roommates and pick who you'd rather live with.</p>
        </Link>
        <Link to="/study/pair" className="block surface rounded-[22px] p-5 hover:border-cohab-primary transition-colors cohab-lift">
          <p className="text-[12px] uppercase tracking-wide text-cohab-subtle mb-1">About 10 minutes each · two roommates</p>
          <h2 className="text-lg font-semibold mb-1.5">Roommate pairs</h2>
          <p className="text-[14px] text-cohab-muted">You and someone you live with each answer separately about home life.</p>
        </Link>
      </div>
      <p className="mt-6">Participation is separate from membership. Read the <a className="underline" href="/privacy#study">research notice</a>. Keep your resume code private.</p>
      <Withdraw />
    </StudyShell>
  )
}

function Withdraw() {
  const [kind, setKind] = useState<'lab' | 'pair'>('lab')
  const [code, setCode] = useState('')
  const [confirmed, confirm] = useState(false)
  const remove = useMutation({
    mutationFn: () => kind === 'lab' ? studyApi.withdraw(code) : studyApi.withdrawPair(code),
    onSuccess: () => {
      if (studyToken.get(kind) === code) {
        studyToken.clear(kind)
        if (kind === 'pair') studyToken.clear('pair-invite')
      }
      setCode('')
      confirm(false)
    },
  })
  return <details className="my-6">
    <summary className="cursor-pointer font-bold py-3">Withdraw and delete my study answers</summary>
    <fieldset disabled={remove.isPending} className="space-y-4 max-w-lg">
      <p>This permanently removes your own linked responses, even after collection closes. It cannot undo irreversible aggregates. Earlier exports need separate review.</p>
      <label className="block">Study
        <select className="p-2 ml-2" value={kind} onChange={e => {
          setKind(e.target.value === 'lab' ? 'lab' : 'pair')
          setCode('')
          confirm(false)
          remove.reset()
        }}>
          <option value="lab">Cohab Lab</option><option value="pair">Roommate pairs</option>
        </select>
      </label>
      <input aria-label="Private resume code" className="block border rounded-xl p-3 w-full" placeholder="Private resume code"
        type="password" autoComplete="off" value={code} onChange={e => { setCode(e.target.value.trim()); confirm(false); remove.reset() }} />
      {studyToken.get(kind) && <Button variant="secondary" onClick={() => { setCode(studyToken.get(kind) || ''); confirm(false) }}>Use this session’s code</Button>}
      <label className="block"><input type="checkbox" checked={confirmed} onChange={e => confirm(e.target.checked)} /> Delete my linked answers permanently.</label>
      <Button variant="destructive" disabled={!code || !confirmed} onClick={() => remove.mutate()}>Withdraw</Button>
      {remove.isError && <p role="alert">Check your study and code, then try again.</p>}
      {remove.isSuccess && <p role="status">Your linked responses have been removed.</p>}
    </fieldset>
  </details>
}
