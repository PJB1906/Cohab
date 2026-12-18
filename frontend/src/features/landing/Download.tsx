import { useQuery } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Download as Arrow, ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { Roofline } from '@/components/Roofline'
import { site } from '@/android'

type Release = {version:string; code:number; bytes:number; sha256:string}

export default function Download() {
  const {data, isPending, refetch} = useQuery({
    queryKey: ['android-release'],
    queryFn: async () => {
      const response = await fetch('/android-release.json', {cache:'no-store'})
      const release: Release = await response.json()
      if (!response.ok || !/^\d+\.\d+\.\d+$/.test(release.version) || !/^[a-f0-9]{64}$/.test(release.sha256)) {
        throw Error('Release unavailable')
      }
      return release
    },
  })
  return <div className="min-h-dvh flex flex-col">
    <header className="w-full max-w-5xl mx-auto flex items-center justify-between px-5 py-6">
      <Logo />
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold min-h-11"><ArrowLeft size={16}/> Home</Link>
    </header>
    <main className="w-full max-w-5xl px-5 mx-auto my-auto py-8 grid md:grid-cols-[1fr_330px] gap-10 md:gap-16 items-center">
      <div className="min-w-0">
        <h1 className="poster text-[clamp(48px,7vw,86px)] leading-[.97]">Cohab for<br/><span className="text-cohab-primary">Android.</span></h1>
        <p className="mt-5 text-lg leading-relaxed text-cohab-muted max-w-md">Browse rooms, compare matches and pick up your chats with the same Cohab account.</p>
        {data ? <>
          <a href={`https://github.com/PJB1906/Cohab/releases/download/android-v${data.version}/Cohab-v${data.version}.apk`}
            className="btn-ink cohab-press inline-flex items-center justify-center gap-4 mt-7 px-6 min-h-14 rounded-full font-bold">
            Download APK <Arrow size={20} className="text-cohab-sun" aria-hidden />
          </a>
          <p className="mt-3 text-sm text-cohab-muted">v{data.version} · {(data.bytes/1048576).toFixed(1)} MB · Android 7+ with an up-to-date WebView</p>
          <details className="mt-3 text-sm text-cohab-muted">
            <summary className="cursor-pointer font-semibold">Release details</summary>
            <p className="my-2">Tap feedback, quick transitions, camera and gallery uploads, voice notes, offline drafts and optional app lock. An internet connection is required for live matches and chat.</p>
            <p>SHA-256 checksum</p><code className="break-all text-xs">{data.sha256}</code>
          </details>
        </> : isPending ? <p className="mt-6" role="status">Checking the latest version…</p> :
          <button className="mt-6 text-cohab-primary font-semibold" onClick={() => refetch()}>Download unavailable. Try again</button>}
      </div>
      <section className="surface rounded-3xl p-6 sm:p-8">
        <div className="hidden md:flex flex-col items-center pb-6 mb-5 border-b border-cohab-border">
          <QRCodeSVG value={site+'/download'} size={152} marginSize={2} />
          <p className="text-sm mt-3 font-semibold">Scan to open on your phone</p>
        </div>
        <h2 className="font-bold text-xl">Install on your phone</h2>
        <ol className="list-decimal pl-5 space-y-3 text-sm mt-4 text-cohab-muted leading-relaxed marker:font-bold marker:text-cohab-primary">
          <li>Download the APK and open it from your browser’s downloads.</li>
          <li>If Android asks, allow this browser to install unknown apps.</li>
          <li>Tap Install, then Open. You can turn that permission off again.</li>
        </ol>
        <p className="flex gap-2 text-xs mt-5 text-cohab-muted"><ShieldCheck size={17} className="text-cohab-ok shrink-0"/>Only install Cohab from this page or its official GitHub releases.</p>
      </section>
    </main>
    <Roofline seed={3} className="w-full h-24" />
  </div>
}
