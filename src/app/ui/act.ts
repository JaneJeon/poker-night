import { useTransition } from 'react'

/** What something to press does. If that takes a while it returns a promise. */
export type Act = () => void | Promise<void>

/** Props for something to press that stays down until what it does can be seen. */
export function useAct(act: Act) {
  const [isPending, start] = useTransition()
  return { isPending, onPress: () => start(async () => await act()) }
}
