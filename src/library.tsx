import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { Tone } from './core/types'
import { MantineProvider, Button as ButtonControl, Badge } from '@mantine/core'
import '@mantine/core/styles.css'

const classes = (primary: boolean, existing?: string) => ['app-button', primary ? 'primary' : 'secondary', existing ?? ''].join(' ')
type ButtonProps = Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onClick' | 'disabled' | 'aria-label' | 'className'> & {
  primary?: boolean
  children: ReactNode
}

export function Button({ primary = false, className, children, ...props }: ButtonProps) {
  return <ButtonControl {...props} className={classes(primary, className)}>{children}</ButtonControl>
}

export function StatusPill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <Badge size="sm" className={"pill " + tone}>{children}</Badge>
}

export function LibraryRoot({ children }: { children: ReactNode }) {
  return <MantineProvider>{children}</MantineProvider>
}
