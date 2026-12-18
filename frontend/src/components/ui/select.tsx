import * as Menu from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Select({
  id,
  label,
  options,
  value,
  onChange,
  placeholder,
  required,
  className,
  icon,
}: {
  id?: string
  label?: string
  options: { value: string; label: string; icon?: ReactNode }[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  className?: string
  icon?: ReactNode
}) {
  return (
    <Menu.Root value={value} required={required} onValueChange={onChange}>
      <Menu.Trigger
        id={id}
        aria-label={label}
        className={cn(
          'group flex w-full items-center justify-between gap-2 min-h-11 rounded-xl border border-cohab-border bg-cohab-card px-3 text-left text-sm font-medium text-cohab-ink cursor-pointer data-[placeholder]:text-cohab-muted data-[state=open]:border-cohab-primary data-[state=open]:outline-none [&>span:first-child]:truncate',
          className,
        )}
      >
        {icon ?? (
          <>
            <Menu.Value placeholder={placeholder} />
            <Menu.Icon asChild>
              <ChevronDown
                aria-hidden
                className="size-4 shrink-0 text-cohab-muted group-data-[state=open]:rotate-180"
              />
            </Menu.Icon>
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          position="popper"
          sideOffset={5}
          collisionPadding={12}
          align={icon ? 'end' : 'start'}
          className="select-popup z-[120] w-[var(--radix-select-trigger-width)] min-w-52 max-w-[calc(100vw-24px)] max-h-[var(--radix-select-content-available-height)] rounded-2xl border border-cohab-border bg-cohab-card text-cohab-ink shadow-lg overflow-hidden"
        >
          <Menu.Viewport className="p-1.5">
            {options.map((option) => (
              <Menu.Item
                key={option.value}
                value={option.value}
                className="flex items-center gap-3 rounded-[10px] px-3 py-2 min-h-11 cursor-pointer text-[15px] outline-none data-[highlighted]:bg-cohab-row-tint data-[state=checked]:bg-cohab-tint data-[state=checked]:font-semibold data-[state=checked]:text-cohab-primary"
              >
                {option.icon}
                <Menu.ItemText>{option.label}</Menu.ItemText>
                <Menu.ItemIndicator className="ml-auto">
                  <Check aria-hidden size={17} />
                </Menu.ItemIndicator>
              </Menu.Item>
            ))}
          </Menu.Viewport>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
