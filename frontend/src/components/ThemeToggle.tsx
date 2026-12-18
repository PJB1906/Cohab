import { useEffect, useState } from 'react'
import { Check, Sun, Moon, Monitor } from 'lucide-react'
import { getStoredChoice, setTheme, watchSystemTheme, type ThemeChoice } from '@/lib/theme'
import { Select } from './ui/select'
import { cn } from '@/lib/utils'

const options = [
  { value: 'light', label: 'Light', icon: <Sun size={18} aria-hidden /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={18} aria-hidden /> },
  { value: 'system', label: 'Use device theme', icon: <Monitor size={18} aria-hidden /> },
] as const

export function ThemeToggle({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  const [choice, setChoice] = useState<ThemeChoice>(getStoredChoice)
  useEffect(() => watchSystemTheme(), [])
  useEffect(() => {
    const observer = new MutationObserver(() => setChoice(getStoredChoice()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])
  function pick(value: string) {
    const next = options.find((o) => o.value === value)
    if (next) {
      setChoice(next.value)
      setTheme(next.value)
    }
  }
  const current = options.find((o) => o.value === choice)!
  if (iconOnly)
    return (
      <Select
        label={'Appearance · ' + current.label}
        value={choice}
        onChange={pick}
        icon={current.icon}
        options={[...options]}
        className={cn(
          'w-11 h-11 justify-center bg-transparent border-transparent rounded-full hover:bg-cohab-tint',
          className,
        )}
      />
    )
  return (
    <div role="group" aria-label="Appearance" className={className}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="menuitemradio"
          aria-checked={choice === option.value}
          onClick={() => pick(option.value)}
          className="w-full flex items-center gap-3 min-h-11 text-left px-4 text-sm hover:bg-cohab-row-tint aria-checked:font-semibold"
        >
          <span className="text-cohab-muted">{option.icon}</span>
          {option.label}
          {choice === option.value && <Check size={17} className="ml-auto text-cohab-primary" aria-hidden />}
        </button>
      ))}
    </div>
  )
}
