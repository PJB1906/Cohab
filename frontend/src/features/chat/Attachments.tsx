import { useEffect, useRef, useState } from 'react'
import { Mic, ImagePlus, Square } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { api } from '@/api/client'

export function Attachments({ mid, done }: { mid: string; done: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const recording = useRef<MediaRecorder>()
  const [requesting, setRequesting] = useState(false)
  const [active, setActive] = useState(false)
  const [file, setFile] = useState<File>()
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const alive = useRef(true)
  const client = useQueryClient()
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      const current = recording.current
      if (current) current.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])
  useEffect(() => {
    if (!file) return
    const src = URL.createObjectURL(file)
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [file])
  const send = useMutation({
    mutationFn: () => {
      const data = new FormData()
      data.append('file', file!)
      return api.postForm('/member/' + mid + '/media', data)
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['chat', mid, 'messages'] })
      client.invalidateQueries({ queryKey: ['threads'] })
      done()
    },
  })
  async function record() {
    setError('')
    const mime =
      typeof MediaRecorder !== 'undefined' &&
      ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t))
    if (!mime || !navigator.mediaDevices) return setError('Voice recording isn’t available in this browser.')
    setRequesting(true)
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const recorder = new MediaRecorder(stream, { mimeType: mime })
      recording.current = recorder
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => chunks.push(e.data)
      const timer = window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 60000)
      recorder.onstop = () => {
        window.clearTimeout(timer)
        recorder.stream.getTracks().forEach((t) => t.stop())
        if (!alive.current) return
        setActive(false)
        setFile(new File(chunks, 'voice.' + mime.split('/')[1], { type: mime }))
      }
      recorder.start()
      setActive(true)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      setError('Unable to record. Check your microphone permissions.')
    } finally {
      if (alive.current) setRequesting(false)
    }
  }
  return (
    <div className="space-y-3 text-sm">
      <p>
        Review before sending. Avoid personal documents, contact details and private addresses. Up to 5 MB per
        attachment.
      </p>
      {!file && (
        <div className="flex flex-wrap gap-2">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            ref={input}
            hidden
            onChange={(e) => {
              setError('')
              setFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {!active && !requesting && (
            <Button variant="secondary" onClick={() => input.current?.click()}>
              <ImagePlus size={18} />
              Photo
            </Button>
          )}
          <Button disabled={requesting} onClick={() => (active ? recording.current?.stop() : record())}>
            {active ? (
              <>
                <Square size={16} />
                Stop recording
              </>
            ) : (
              <>
                <Mic size={16} />
                Voice note
              </>
            )}
          </Button>
        </div>
      )}
      {active && <p role="status">Recording · 60 seconds maximum</p>}
      {file && (
        <>
          {file.type.startsWith('image/') ? (
            <img alt="Photo preview" className="max-h-72 rounded-xl" src={url} />
          ) : (
            <audio controls className="max-w-full" src={url} />
          )}
          {file.size > 5242880 && <p role="alert">Choose a smaller attachment.</p>}
          <div className="flex gap-2">
            <Button disabled={file.size > 5242880} loading={send.isPending} onClick={() => send.mutate()}>
              Send
            </Button>
            <Button
              disabled={send.isPending}
              variant="secondary"
              onClick={() => {
                setFile(undefined)
                send.reset()
              }}
            >
              Discard
            </Button>
          </div>
        </>
      )}
      {(error || send.error) && (
        <p role="alert" className="text-cohab-accent">
          {error || send.error?.message}
        </p>
      )}
    </div>
  )
}
