# SchemaBlock (`schemablock`)

**`schemablock`** is a local-first, open-source hardware block-diagram configurator built around plain-text YAML. It separates **electrical intent** (power domains, interfaces, pin roles, and constraints) from **visual layout** (React Flow nodes and SVG icons) and uses Python + Jinja2 to export clean, version-controllable projects to **KiCad** and **SPICE**.

> *Disclaimer: `schemablock` is an independent project and is not affiliated with, endorsed by, or sponsored by the KiCad project.*

## Directory Structure

```
schemablock/
├── modules/     # YAML hardware module definitions (electrical intent + UI metadata)
├── tools/       # Python validator, schema helpers, and future CLI/API tools
├── templates/   # Jinja2 templates for KiCad / SPICE generation
├── sheets/      # Generated or reference KiCad hierarchical sheets
├── spice/       # SPICE subcircuit models and exported netlists
├── icons/       # Lightweight SVG icons for React Flow blocks
└── web/         # React + React Flow frontend editor

```

## Prerequisites (Debian Linux / Raspberry Pi)

Install Python YAML support and Node.js/npm:

```
sudo apt update
sudo apt install -y python3 python3-yaml nodejs npm

```

## Quick Start

### 1. Validate Module YAML Files

```
python3 tools/validate_module.py modules/i2c_1wire_bridge.yaml
# Or validate all modules strictly with JSON output:
python3 tools/validate_module.py modules/ --strict --json

```

### 2. Set Up & Run the Web Frontend

Dependencies (`node_modules/`) are excluded from Git to keep the repository lightweight. After cloning or pulling changes, install packages inside `web/` and start the dev server:

```
cd web
npm install
npm start

```

*(If `web/` has not been scaffolded yet, initialize it from the repo root with `npx create-react-app web`, then run `cd web && npm install @xyflow/react`.)*

## Roadmap & Documentation

See [`PROJECT_PLAN.md`](PROJECT_PLAN.md) for the full feature roadmap, borrowed EDA concepts, KiCad/Python backend priorities, and phased task checklist.