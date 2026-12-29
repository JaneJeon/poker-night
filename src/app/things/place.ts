// Every place a thing can lie in. A place means one thing only (the tables of places in MODEL.md), and a thing is in exactly one.
// A place is written as text, "heap" or "stacks:ID", so two places are the same when their text is.

/** Places that belong to a person, said and seen by everyone. */
export type Theirs<At extends string> = `${At}:${string}`

export type ChipPlace =
  | 'case'
  | Theirs<'stacks'>
  | 'fingers' // yours, being carried
  | 'cloth' // yours, laid out and not said: on your bet spot, on top of what you've bet already
  | Theirs<'bet'>
  | 'heap'
  | Theirs<'won'>

export type CardPlace =
  | 'deck'
  | Theirs<'hand'>
  | 'spots' // yours: the first two places of your open row, chosen and not said
  | Theirs<'open'>
  | Theirs<'hidden'>
  | Theirs<'folded'>

export type Place = ChipPlace | CardPlace

/** What sort of place it is: "stacks" for "stacks:ID". */
export type At<P extends Place = Place> =
  P extends Theirs<infer A> ? A : P extends string ? P : never

export const at = (place: Place) => place.split(':', 1)[0] as At
/** Whose it is, or '' when it's nobody's or only ever yours. */
export const whose = (place: Place) => place.slice(at(place).length + 1)

/** The same for two places that share their ground. You have one bet spot: what you lay out lies there before you say it and after, so
 * saying it moves nothing. */
export const groundOf = (place: ChipPlace, me: string | null): ChipPlace =>
  place === 'cloth' ? `bet:${me}` : place
