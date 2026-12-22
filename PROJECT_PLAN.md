# SchemaBlock — Project Plan & Roadmap

**`schemablock`** (`schemablock.ca`) is a web-based, local-first, interactive block-diagram editor for hardware module configuration. It decouples **logical hardware intent** (YAML) from **physical layout and CAD output** (KiCad + Python), designed to run cleanly on Debian Linux or a Raspberry Pi and integrate tightly with Git workflows.

## Core Architecture & Guiding Principles

* **Frontend:** React + `@xyflow/react` (React Flow) for visual block-diagramming, drag-and-drop manipulation, dynamic wire routing, and side-panel configuration.
* **Data Layer:** Plain-text, Git-diffable **YAML** module definitions that strictly separate *visual-only metadata* from *electrical intent*.
* **Backend (Top Priority):** **Python glue & tooling** (e.g., Jinja2 templates, schema validation, CLI utilities) for deterministic generation and round-tripping with **KiCad**.
* **Local-First & Offline Ready:** Zero vendor lock-in, no mandatory cloud accounts, and designed for self-hosting or local execution.

## Priority Features & Borrowed Ideas to Integrate

### 1. KiCad & Python Backend (Highest Priority)

* **Native KiCad Generation:** Use Python + Jinja2 templates to compile YAML module definitions and React Flow netlists directly into clean, editable KiCad schematics, symbols, and project files.
* **Hierarchical Mirroring:** Align the canvas's block structure with KiCad’s hierarchical sheet architecture so complex systems stay manageable and netlist integrity is preserved.
* **Strict Visual vs. Electrical Separation:** Unlike DigiKey Scheme-it’s beta KiCad export (which drops non-electronic "System Blocks"), keep visual annotations clearly separated from electrical intent so exporters never leave dangling abstractions.
* **Python Validation CLI:** Provide lightweight Python scripts to validate YAML schemas, check pin/power domain compatibility, and automate builds in Git hooks or CI.

### 2. Visual Bus-Satisfaction & Validation *(Borrowed from Upverter / Geppetto)*

* **Red/Green Bus Feedback:** Drive React Flow node border colors directly from YAML required-vs-connected interface checks—turning blocks **red** when required power or data buses are missing, and **green** once valid links are attached.
* **Carrier-Board Framing:** Support dropping core compute modules (e.g., Raspberry Pi CM, ESP32, Grove blocks) onto host carrier boards while resolving underlying pin-to-pin wiring automatically.

### 3. Versioning, Forking & AI Agent Ergonomics *(Borrowed from Flux & EasyEDA)*

* **Versioned, Forkable Modules:** Include a `version` field and diff-friendly YAML formatting so modules can be forked like Git repositories.
* **Upstream Update Alerts:** Notify users when a base module definition updates, allowing them to **accept or reject** changes explicitly.
* **Agent-Friendly Schema / MCP Interface:** Keep YAML deterministic and layout-free so local or cloud AI agents can generate/edit hardware blocks reliably. Later, expose a local read/write schema interface (inspired by Flux’s MCP server and EasyEDA Pro’s agent skills).

### 4. Ergonomic UI & Human-Friendly Configuration *(Borrowed from CircuitLab & Scheme-it)*

* **Context-Aware Sidebars:** Clicking any block opens a tailored configuration panel mapped directly to its YAML fields.
* **Human-Friendly Unit Parsing:** Allow users to type `3.3V`, `4.7k`, or `100uF` in config inputs rather than forcing raw floats.
* **Easy-Wire & Remixing:** Low-click edge connections and copy/paste support for remixing sub-blocks across diagrams.
* **Math & Design Notes:** Support optional **LaTeX math annotations** directly on blocks/diagrams to document pull-up calculations, voltage dividers, or current budgets.

### 5. Lightweight Custom Graphics & Hybrid Libraries *(Borrowed from SchemaLite & EasyEDA)*

* **Custom SVG Overlays:** Embed lightweight SVGs inside React Flow nodes to show connector graphics, pinouts, or schematic previews without turning the canvas into a heavy CAD tool.
* **Paired Icon/Block Builder (Later Phase):** Provide a simple utility to import/normalize SVGs into reusable YAML-backed components.
* **Hybrid Offline/Online Library Mode:** Store all user designs and custom YAMLs locally in Git while optionally pulling standard footprints or KiCad part metadata when online.

### 6. SPICE Compatibility (Import / Export — Future Focus)

* **Netlist Export:** Export YAML/schematic connectivity into SPICE-compatible netlists (`.cir` / `.net` / `.spice`) so users can run external simulations in **LTspice**, ngspice, or similar tools.
* **SPICE Import:** Plan a Python parser to import basic SPICE subcircuits/netlists back into YAML block metadata or reference simulations.
* **Simulation Metadata:** Reserve optional fields in the YAML schema for SPICE model references (`.subckt`, value/tolerance tags) without building a built-in browser simulation engine.

## Phased Implementation Task List

### Phase 1: Repository Setup & Minimal Prototype

* [x] Choose project name (`schemablock` / `schemablock.ca`).
* [ ] Initialize Git repository with `.gitignore` (excluding `node_modules`) and a setup `README.md`.
* [ ] Scaffold React app (`create-react-app` or Vite) and install `@xyflow/react` + YAML parser.
* [x] Define the baseline YAML schema (metadata, pin roles, power domains, `version`, optional SPICE/KiCad tags).
* [x] Draft Python validator script (`tools/validate_module.py`) with `UniqueKeySafeLoader`.
* [ ] Render YAML-driven custom nodes with draggable handles and dynamic wire routing in React Flow.
* [ ] Build a basic context-aware sidebar editor to modify block fields in React state.

### Phase 2: Validation & KiCad / Python Glue

* [ ] Implement **Upverter-style red/green bus-satisfaction** indicators on React Flow nodes.
* [ ] Create Jinja2 templates to export YAML blocks and connections into a valid KiCad project (hierarchical sheets + netlist).
* [ ] Add human-friendly unit parsing (`3.3V`, `4.7k`) in the frontend config sidebar.

### Phase 3: Polish, Graphics & Ecosystem

* [ ] Support embedded SVG overlays and custom connector views inside React Flow nodes.
* [ ] Add optional LaTeX annotation fields for engineering notes on blocks.
* [ ] Implement module versioning / update-diff checks in the UI or Python CLI.
* [ ] Add a clean local schema interface / MCP server for AI agents to safely read/write YAML.

### Phase 4: SPICE Import/Export & Advanced Workflows

* [ ] Build Python exporter to generate LTspice/ngspice-compatible netlists from YAML definitions.
* [ ] Build basic SPICE subcircuit/netlist importer to pull external simulation blocks into the YAML library.
* [ ] Explore hybrid online metadata lookup (optional footprints, datasheets, or part stock info).

## Immediate Next Step

Build a **companion host module YAML** (e.g., Raspberry Pi / ESP32 carrier block) to test cross-module voltage matching and red/green bus validation in React Flow, then scaffold the `web/` frontend.