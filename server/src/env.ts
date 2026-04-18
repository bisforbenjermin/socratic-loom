// env.ts — load .env from project root before any other module reads process.env.
// Must be the first import in index.ts. Uses import.meta.url so it works
// regardless of which directory the server is started from.

import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url)) // server/src/
config({ path: resolve(here, '../../.env') })         // → project root/.env
