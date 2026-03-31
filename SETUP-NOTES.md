# SETUP-NOTES.md — Day 0 Technical Setup

## Shared types path alias configuration

The `shared/` directory needs to be importable from both client and server.
This is the fiddly part — do it now so Day 1 starts clean.

### 1. Root tsconfig (create `tsconfig.base.json` at repo root)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "paths": {
      "@shared/*": ["./shared/*"]
    }
  }
}
```

### 2. Server tsconfig (`server/tsconfig.json`)

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "..",
    "baseUrl": "..",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "paths": {
      "@shared/*": ["./shared/*"]
    }
  },
  "include": ["src/**/*", "../shared/**/*"]
}
```

For the server, you'll want `tsx` for dev (runs TypeScript directly):
```bash
cd server
npm install -D tsx
```

Add to server/package.json scripts:
```json
{
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/server/src/index.js"
  }
}
```

### 3. Client tsconfig (update `client/tsconfig.json`)

Vite's React-TS template creates this — extend it:

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "baseUrl": "..",
    "paths": {
      "@shared/*": ["./shared/*"]
    },
    "jsx": "react-jsx"
  },
  "include": ["src/**/*", "../shared/**/*"]
}
```

### 4. Vite alias config (`client/vite.config.ts`)

TypeScript paths are for type checking only — Vite needs its own alias:

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
})
```

The proxy config means the client can call `/api/prompt` and it routes to the Hono server — no CORS issues.

### 5. Create the shared directory

```bash
mkdir shared
touch shared/types.ts
```

Put a placeholder in types.ts so imports don't fail:
```typescript
// Core types for The Socratic Loom
// Full schemas will be defined on Day 1

export type PlaceholderType = never;
```

### 6. Verify the setup

From repo root:
```bash
# Server compiles
cd server && npx tsc --noEmit && echo "Server OK"

# Client compiles
cd ../client && npx tsc --noEmit && echo "Client OK"

# Client dev server starts
npm run dev
# Should see Vite running on http://localhost:5173

# Server dev starts
cd ../server
npm run dev
# Should see Hono running on http://localhost:3001
```

If both compile and both dev servers start, Day 0 is done.

---

## Recommended dev layout

Terminal 1: `cd server && npm run dev` (auto-restarts on save)
Terminal 2: `cd client && npm run dev` (HMR on save)
Terminal 3: git operations, file editing, test scripts

Browser: http://localhost:5173 (client, proxies API calls to :3001)

---

## Claude Code / Cursor specific notes

### If using Claude Code:
- Set the working directory to the repo root
- Claude Code can read your entire project — no need to paste file contents
- Still paste HANDOFF.md at session start for architectural context
- Use `/compact` periodically to manage context length

### If using Cursor:
- Open the repo root as workspace
- Add `.cursorrules` at repo root with the agent session prompt
- Cursor reads your files automatically — HANDOFF.md gives it the strategy layer
- Use Composer for multi-file changes, Chat for questions/debugging
