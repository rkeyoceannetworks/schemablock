#!/usr/bin/env bash
set -euo pipefail

# Run this from your schemablock/ repository root
mkdir -p web
cd web

# 1. Scaffold a clean React + Vite project (if package.json doesn't exist yet)
if [ ! -f package.json ]; then
  npm create vite@latest . -- --template react --yes
fi

# 2. Install Lucide icons + Tailwind CSS v4 Vite plugin
npm install lucide-react tailwindcss @tailwindcss/vite

# 3. Configure vite.config.js to enable Tailwind CSS
cat << 'EOF' > vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
EOF

# 4. Enable Tailwind in src/index.css
cat << 'EOF' > src/index.css
@import "tailwindcss";
EOF

#5. Enable Tailwind in src/index.css

cat << 'EOF' > src/index.css
@import "tailwindcss";
@source "./";
EOF

echo ""
echo "Setup complete! Now copy SchemaBlockApp.jsx into web/src/App.jsx and run:"
echo "  cd web && npm run dev"
