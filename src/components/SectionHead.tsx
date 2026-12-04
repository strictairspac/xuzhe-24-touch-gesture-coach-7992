import type { ReactNode } from 'react'

export default function SectionHead({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) {
  return <header className="page-heading"><div><h1>{title}</h1><p>{hint}</p></div>{children}</header>
}
