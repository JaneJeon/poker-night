import { useWords } from '../table/words.ts'
import { TextButton } from '../ui/TextButton.tsx'
import { Menu, type MenuProps } from './Menu.tsx'

interface RoomStripProps {
  round?: 1 | 2 | 3
  showLink: boolean
  menu: MenuProps
}

/** On phones the round stands beside the room's link and menu. */
export function RoomStrip({ round, showLink, menu }: RoomStripProps) {
  const words = useWords().room
  return (
    <>
      {round && <Round round={round} />}
      {showLink && menu.onSendLink && (
        <TextButton onPress={menu.onSendLink}>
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
