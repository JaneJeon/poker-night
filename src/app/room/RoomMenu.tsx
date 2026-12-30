import { useLayout } from '../table/context.ts'
import type { OpenNow } from '../talk/room.ts'
import { between, seatOf } from '../things/said.ts'
import type { Language } from '../words/words.ts'
import type { ReactNode } from 'react'
import { Menu } from './Menu.tsx'
import type { PaperLine } from './Paper.tsx'
import type { Visit } from './visit.ts'
import './solo-menu.css'

interface RoomMenuProps {
  now: OpenNow
  visit: Visit
  language: Language
  /** Before you sit down the languages stand beside your name, and nothing here sends the link. */
  onLanguage?: (language: Language) => void
  onSendLink?: () => Promise<void>
  isLinkCopied?: boolean
  /** What else stands at the end of the strip. */
  children?: ReactNode
}
/** The menu of a room at the end of the strip, with its paper. */
export function RoomMenu({ now, visit, children, ...menu }: RoomMenuProps) {
  const { strip } = useLayout()
  const you = now.players.find(p => p.id === now.me)
  return (
    <div
      className="strip-end"
      style={{ left: strip.x, width: strip.width, height: strip.height }}
    >
      {children}
      <Menu
        lines={paper(now)}
        yourName={you?.name}
        onNotMe={() => visit.ask({ t: 'notme' })}
        onSendLink={menu.onSendLink}
        linkCopied={!!menu.isLinkCopied}
        language={menu.language}
        onLanguage={menu.onLanguage}
        holdsCards={now.needed}
        onLeave={() => visit.leave(now.needed)}
      />
    </div>
  )
}

/** How everybody who sat down in the room stands. */
function paper(now: OpenNow): PaperLine[] {
  function placeOf(id: string | null): PaperLine['place'] {
    const person = now.players.find(p => p.id === id)
    if (!person) return 'got up'
    if (!person.on) return 'away'
    return between(now) || seatOf(now, person.id) ? 'here' : 'next hand'
  }
  return now.paper.map(({ id, name, net, chips }) => ({
    name,
    net,
    chips,
    place: placeOf(id),
    borrowed: now.loans.filter(loan => loan.to === name)
  }))
}
