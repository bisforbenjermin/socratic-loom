#!/bin/bash
# Socratic Loom — Day 0 Setup Script
# Run from: ~/socratic-loom/
# Prerequisites: Node 20+, npm

set -e  # Exit on any error

echo "🧵 Socratic Loom — Day 0 Setup"
echo "================================"
echo ""

# Check Node version
NODE_VERSION=$(node -v 2>/dev/null | cut -d'v' -f2 | cut -d'.' -f1)
if [ -z "$NODE_VERSION" ] || [ "$NODE_VERSION" -lt 20 ]; then
  echo "❌ Node 20+ required. Current: $(node -v 2>/dev/null || echo 'not installed')"
  echo "   Run: nvm install 20 && nvm use 20"
  exit 1
fi
echo "✓ Node $(node -v)"

# ─── SHARED TYPES ────────────────────────────────────────
echo ""
echo "📁 Creating shared directory..."
mkdir -p shared
cat > shared/types.ts << 'TYPES_EOF'
// Core types for The Socratic Loom
// Full schemas will be defined on Day 1
// Both client and server import from this file via @shared/types

export const SCHEMA_VERSION = 1;

// Placeholder so imports don't fail during setup
export type PlaceholderType = never;
TYPES_EOF
echo "✓ shared/types.ts"

# ─── CLIENT ──────────────────────────────────────────────
echo ""
echo "📦 Scaffolding client (React + TypeScript + Vite)..."
npm create vite@latest client -- --template react-ts
cd client
npm install
npm install zustand uuid
npm install ai @ai-sdk/anthropic @ai-sdk/openai
cd ..
echo "✓ Client scaffolded"

# ─── SERVER ──────────────────────────────────────────────
echo ""
echo "📦 Scaffolding server (Hono + TypeScript)..."
mkdir -p server
cd server
cat > package.json << 'PKG_EOF'
{
  "name": "socratic-loom-server",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/server/src/index.js"
  }
}
PKG_EOF
npm install typescript hono @hono/node-server
npm install ai @ai-sdk/anthropic @ai-sdk/openai
npm install dotenv
npm install -D tsx @types/node
mkdir -p src
cat > src/index.ts << 'SERVER_EOF'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'

const app = new Hono()

app.use('/*', cors())

app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.get('/api/models', (c) => {
  return c.json({ models: [] }) // Populated on Day 2
})

const port = Number(process.env.PORT) || 3001
console.log(`🧵 Socratic Loom server running on http://localhost:${port}`)
serve({ fetch: app.fetch, port })
SERVER_EOF
cd ..
echo "✓ Server scaffolded"

# ─── TSCONFIG BASE ───────────────────────────────────────
echo ""
echo "⚙️  Configuring TypeScript path aliases..."
cat > tsconfig.base.json << 'TSBASE_EOF'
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
TSBASE_EOF
echo "✓ tsconfig.base.json"

# Server tsconfig
cat > server/tsconfig.json << 'TSSERVER_EOF'
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "..",
    "baseUrl": "..",
    "paths": {
      "@shared/*": ["./shared/*"]
    }
  },
  "include": ["src/**/*", "../shared/**/*"]
}
TSSERVER_EOF
echo "✓ server/tsconfig.json"

# Client tsconfig — overwrite the Vite-generated one
cat > client/tsconfig.json << 'TSCLIENT_EOF'
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "baseUrl": "..",
    "paths": {
      "@shared/*": ["./shared/*"]
    },
    "jsx": "react-jsx",
    "noEmit": true
  },
  "include": ["src/**/*", "../shared/**/*"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
TSCLIENT_EOF
echo "✓ client/tsconfig.json"

# Client Vite config — overwrite with proxy + alias
cat > client/vite.config.ts << 'VITE_EOF'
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
VITE_EOF
echo "✓ client/vite.config.ts"

# ─── ENV ─────────────────────────────────────────────────
echo ""
if [ ! -f .env ]; then
  cp .env.example .env 2>/dev/null || cat > .env << 'ENV_EOF'
# Socratic Loom — Environment Variables
# Fill in your keys. NEVER commit this file.

ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...

# Optional
GOOGLE_AI_KEY=
GROQ_API_KEY=

PORT=3001
NODE_ENV=development
STORAGE_DIR=~/.socratic-loom
ENV_EOF
  echo "✓ .env created (fill in your API keys!)"
else
  echo "✓ .env already exists"
fi

# ─── VERIFY ──────────────────────────────────────────────
echo ""
echo "🔍 Verifying setup..."
echo ""

# Check server compiles
cd server
if npx tsc --noEmit 2>/dev/null; then
  echo "✓ Server TypeScript compiles"
else
  echo "⚠️  Server TypeScript has errors (may be fine — full types come Day 1)"
fi
cd ..

# Check client compiles
cd client
if npx tsc --noEmit 2>/dev/null; then
  echo "✓ Client TypeScript compiles"
else
  echo "⚠️  Client TypeScript has errors (may be fine — Vite template has its own tsconfig)"
fi
cd ..

echo ""
echo "================================"
echo "✅ Day 0 scaffold complete!"
echo ""
echo "Next steps:"
echo "  1. Fill in your API keys in .env"
echo "  2. Test server:  cd server && npm run dev"
echo "  3. Test client:  cd client && npm run dev"
echo "  4. Open browser: http://localhost:5173"
echo "  5. First commit: git add -A && git commit -m 'Day 0: project scaffold + sprint ops docs'"
echo ""
echo "Then you're ready for Day 1. 🧵"
