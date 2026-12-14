import { liveStore } from './live.ts'
import { localStore } from './local.ts'
import type { Store } from './types.ts'

const url = import.meta.env.AMPLIFY_BACKEND_URL as string
const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY as string

/** The live backend whenever the build carries one; the local stand in only for development. */
export const store: Store | null = url && key ? liveStore(url, key) : import.meta.env.DEV ? localStore() : null
