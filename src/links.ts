// A room's link is the only key to it. The store only knows a fingerprint of it, so nobody can read links there.
import { createHash, randomBytes } from 'node:crypto'

export const newKey = () => randomBytes(16).toString('base64url')

const fingerprint = (text: string) => createHash('sha256').update(text).digest()

// Its name in the store.
export const idOf = (key: string) =>
  fingerprint(key).toString('hex').slice(0, 40)

// The link of the room after it. Being worked out, it is the same on every server and stored nowhere.
export const keyAfter = (key: string) =>
  fingerprint(`after ${key}`).subarray(0, 16).toString('base64url')
