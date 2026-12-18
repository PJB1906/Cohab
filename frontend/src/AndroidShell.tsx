import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { App } from '@capacitor/app'
import { Network } from '@capacitor/network'
import { device } from './device'
import { onlineManager, useQueryClient } from '@tanstack/react-query'
import { site } from './android'
import { installTapMotion } from './lib/tapMotion'

export function DeviceSettings() {
  const [locked, setLocked] = useState<boolean>()
  const [haptics, setHaptics] = useState<boolean>()
  const [changing, setChanging] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    void device.lockStatus().then(result => setLocked(result.enabled))
    void device.tapFeedback().then(result => setHaptics(result.enabled))
      .catch(() => setError('Could not read your vibration setting.'))
  }, [])
  return <div>
    <label className="flex gap-3 items-center py-2">
      <input type="checkbox" className="size-5" disabled={locked === undefined} checked={!!locked}
        onChange={async () => {
          setError('')
          try { setLocked((await device.toggleLock()).enabled) }
          catch { setError('Set up a screen lock on your phone and confirm it to change this setting.') }
        }} />
      Lock Cohab when I leave the app
    </label>
    <p className="text-xs text-cohab-muted">Unlock with your fingerprint, face or device screen lock.</p>
    <label className="mt-3 flex gap-3 items-center py-2">
      <input type="checkbox" className="size-5" disabled={haptics === undefined || changing}
        checked={!!haptics} onChange={async e => {
          setChanging(true)
          setError('')
          try {
            setHaptics((await device.tapFeedback({ enabled: e.target.checked })).enabled)
          } catch {
            setError('Could not change tap feedback. Try again.')
          } finally {
            setChanging(false)
          }
        }} />
      Vibrate on tap
    </label>
    <p className="text-xs text-cohab-muted">Uses your phone’s touch vibration settings.</p>
    {error && <p role="alert">{error}</p>}
  </div>
}

export function AndroidShell() {
  useEffect(installTapMotion, [])
  const navigate = useNavigate()
  const route = useRef(navigate)
  route.current = navigate
  const client = useQueryClient()
  const [offline, setOffline] = useState(!navigator.onLine)
  const [update, setUpdate] = useState('')
  useEffect(() => {
    let alive = true
    function link({url}: {url:string}) {
      if (!alive) return
      const {origin, pathname} = new URL(url)
      if (origin === site && /^\/(?:matches(?:\/[\w-]+(?:\/(?:chat|contact-share))?)?|chats|saved|profile)$/.test(pathname)) {
        route.current(pathname)
      }
    }
    function connection({connected}: {connected:boolean}) {
      if (!alive) return
      setOffline(!connected)
      onlineManager.setOnline(connected)
      if (connected) void client.refetchQueries({type:'active', predicate: q => q.state.status === 'error'})
    }
    const subscriptions = [
      App.addListener('backButton', () => {
        const overlay = document.querySelector('[role="dialog"][aria-modal="true"], [aria-haspopup="menu"][aria-expanded="true"], [role="listbox"]')
        if (overlay) {
          document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}))
        } else if (history.state?.idx > 0) history.back()
        else if (location.pathname.startsWith('/matches/')) route.current('/matches', {replace:true})
        else void App.minimizeApp()
      }),
      App.addListener('appUrlOpen', link),
      Network.addListener('networkStatusChange', connection)
    ]
    void App.getLaunchUrl().then(value => { if (value) link(value) })
    void Network.getStatus().then(connection)
    const abort = new AbortController()
    void Promise.all([
      App.getInfo(),
      fetch('/android-release.json', {cache:'no-store', signal:abort.signal}).then(r => r.json())
    ]).then(([installed, latest]) => {
      if (alive && Number.isInteger(latest.code) && latest.code > Number(installed.build)
          && /^\d+\.\d+\.\d+$/.test(latest.version)) setUpdate(latest.version)
    }).catch(() => {})
    return () => {
      alive = false
      abort.abort()
      subscriptions.forEach(sub => void sub.then(handle => handle.remove()))
    }
  }, [client])
  if (!offline && !update) return null
  return <div className="fixed bottom-24 left-3 right-3 mx-auto max-w-sm z-[45] rounded-2xl shadow-lg bg-cohab-ink text-white px-4 py-2 text-sm flex gap-3 items-center" role="status" style={{pointerEvents:offline?'none':undefined}}>
    {offline ? 'Offline · Reconnecting automatically…' : <>
      <button className="font-semibold py-2 flex-1 text-left" onClick={() => void device.openDownload()}>Get Cohab {update} ↗</button>
      <button className="p-2" onClick={() => setUpdate('')}>Later</button>
    </>}
  </div>
}
