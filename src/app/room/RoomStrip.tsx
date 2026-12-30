import { useWords } from '../table/words.ts'
import type { Act } from '../ui/act.ts'
import { TextButton } from '../ui/TextButton.tsx'
import { Menu, type MenuProps } from './Menu.tsx'

interface RoomStripProps {
  round?: 1 | 2 | 3
  onInvite?: Act
  menu: MenuProps
}

/** On phones the round stands beside the room's link and menu. */
export function RoomStrip({ round, onInvite, menu }: RoomStripProps) {
  const words = useWords().room
  return (
    <>
      {round && <Round round={round} />}
      {onInvite && (
        <TextButton onPress={onInvite}>
          {menu.linkCopied ? words.linkCopied : words.sendLink}
        </TextButton>
      )}
      <Menu {...menu} />
    </>
  )
}

/** The same round name also stands under the pile on a laptop. */
export function Round({ round }: { round: 1 | 2 | 3 }) {
  return <p className="round">{useWords().round({ say: 'round', round })}</p>
}
