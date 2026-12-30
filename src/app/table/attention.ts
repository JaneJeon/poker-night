import { useEffect } from 'react'
import { useStore } from 'zustand'
import { onButton } from '../words/button-words.ts'
import { text, type Words } from '../words/words.ts'
import { dealerAway, lit, youChoose } from '../signs/lit.ts'
import { choices } from '../signs/choices.ts'
import type { PlayedTable } from '../state/play.ts'
import type { TableState } from '../state/state.ts'
import { isYourTurn } from '../things/said.ts'
import { useWords } from './words.ts'
import { nameTab } from '../room/tab.ts'

/** For whoever isn't looking at the table: the name of the tab says when it waits for you, a phone buzzes once, and the screen stays on. */
export function useAttention(table: PlayedTable) {
  const words = useWords()
  const awaited = useStore(table.store, s => awaitedOfYou(s, words))
  const available = useStore(
    table.store,
    s => !s.quiet && !!s.table?.deal && dealerAway(s.table)
  )
  const isAwaited = !!awaited
  useEffect(() => {
    document.documentElement.lang = words.language
    nameTab(
      words.room.title,
      awaited,
      available ? text(words, { say: 'youCanDeal' }) : null
    )
  }, [awaited, available, words])
  useEffect(() => {
    if (isAwaited && navigator.userActivation?.hasBeenActive)
      navigator.vibrate?.(60)
  }, [isAwaited])
  useEffect(keepScreenOn, [])
}

function awaitedOfYou(s: TableState, words: Words): string | null {
  const { table, quiet } = s
  if (!table?.me || !lit(table, quiet).includes(table.me)) return null
  if (isYourTurn(table)) return text(words, { say: 'yourTurn' })
  const [choice] = choices(s)
  if (choice) return [onButton(words.button, choice.says)].flat().join('')
  return youChoose(table) ? text(words, { say: 'pickTwo' }) : null
}

function keepScreenOn() {
  let lock: WakeLockSentinel | null = null
  function ask() {
    if (document.hidden) return
    navigator.wakeLock?.request('screen').then(
      given => (lock = given),
      () => undefined // the phone is short of battery
    )
  }
  ask()
  document.addEventListener('visibilitychange', ask)
  return () => {
    document.removeEventListener('visibilitychange', ask)
    void lock?.release()
  }
}
