# SchemaBlock — Project Plan & Roadmap

**`schemablock`** (`schemablock.ca`) is a web-based, local-first, interactive block-diagram editor for hardware module configuration. It decouples **logical hardware intent** (YAML) from **physical layout and CAD output** (KiCad + Python), designed to run cleanly on Debian Linux or a Raspberry Pi and integrate tightly with Git workflows.

## Core Architecture & Guiding Principles

* **Frontend:** React + `@xyflow/react` (React Flow) for visual block-diagramming, drag-and-drop manipulation, dynamic wire routing, and side-panel configuration.
* **Data Layer:** Plain-text, Git-diffable **YAML** module and sheet definitions that strictly separate *visual-only metadata* from *electrical intent*.
* **Backend (Top Priority):** **Python glue & tooling** (e.g., Jinja2 templates, schema validation, CLI utilities) for deterministic generation and round-tripping with **KiCad**.
* **Local-First & Offline Ready:** Zero vendor lock-in, no mandatory cloud accounts, and designed for self-hosting or local execution.

## Priority Features & Borrowed Ideas to Integrate

### 1. KiCad & Python Backend (Highest Priority)

* **Native KiCad Generation:** Use Python + Jinja2 templates to compile YAML module definitions and React Flow netlists directly into clean, editable KiCad schematics, symbols, and project files.
* **Hierarchical Mirroring:** Align the canvas's block structure with KiCad’s hierarchical sheet architecture so complex systems stay manageable and netlist integrity is preserved.
* **Strict Visual vs. Electrical Separation:** Unlike DigiKey Scheme-it’s beta KiCad export (which drops non-electronic "System Blocks"), keep visual annotations clearly separated from electrical intent so exporters never leave dangling abstractions.
* **Python Validation CLI & CI:** Provide lightweight Python scripts to validate YAML schemas, check pin/power domain compatibility, and automate builds in Git hooks or GitHub Actions CI.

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

### Phase 1: Repository Setup, Schemas & Minimal Prototype

* [x] Choose project name (`schemablock` / `schemablock.ca`).
* [x] Initialize Git repository with `.gitignore` and setup `README.md` (including Kate & Debian Emacs `yaml-language-server` integration).
* [x] Define baseline YAML schema (metadata, pin roles, power domains, `version`, optional SPICE/KiCad tags) and pin-by-pin `templates/module_template.yaml`.
* [x] Add JSON Schemas (`schemas/module.schema.json`, `schemas/sheet.schema.json`) for live editor autocomplete and inline validation.
* [x] Build Python validators (`tools/validate_module.py`, `tools/validate_sheet.py`) with `UniqueKeySafeLoader`, cross-module electrical checks (voltage domains, current budgets, I2C pull-ups, unique bus params, reserved pins), and canvas bounding-box overlap warnings.
* [x] Create initial hardware modules (`modules/rpi_40pin_host.yaml`, `modules/i2c_1wire_bridge.yaml`) and carrier sheet (`sheets/rpi_1wire_carrier.yaml`).
* [x] Add automated regression test suite (`tests/test_validators.py`).
* [ ] Add GitHub Actions CI workflow (`.github/workflows/validate.yml`) to run `unittest` and `--strict` validation on `templates/`, `modules/`, and `sheets/` on every push and PR.
* [ ] Scaffold React app (`web/` with Vite) and install `@xyflow/react` + YAML parser.
* [ ] Render YAML-driven custom nodes with draggable handles and dynamic wire routing in React Flow.
* [ ] Build a basic context-aware sidebar editor to modify block fields in React state.

### Phase 2: Expanded Module Library, Validation & KiCad / Python Glue

* [ ] Expand module library to complete the carrier signal chain:
  * [ ] Add a **1-Wire sensor terminal block** (e.g., 3-pin screw terminal / RJ11 for DS18B20 probes with optional ESD/pull-up).
  * [ ] Add a **buck/LDO voltage regulator module** to exercise chained `consumer` → `provider` power rails in `validate_sheet.py`.
* [ ] Create Jinja2 templates and `tools/export_kicad.py` to export validated sheet YAMLs into a KiCad project (hierarchical sheets + netlist).
* [ ] Implement **Upverter-style red/green bus-satisfaction** indicators on React Flow nodes.
* [ ] Add human-friendly unit parsing (`3.3V`, `4.7k`) in the frontend config sidebar.

### Phase 3: Polish, Graphics & Ecosystem

* [ ] Support embedded SVG overlays and custom connector views inside React Flow nodes.
* [ ] Add optional LaTeX annotation fields for engineering notes on blocks.
* [ ] Implement module versioning / update-diff checks in the UI or Python CLI.
* [ ] Add a clean local schema interface / MCP server for AI agents to safely read/write YAML.

### Phase 4: SPICE Import/Export & Advanced Workflows

* [ ] Build Python exporter (`tools/export_spice.py`) to generate LTspice/ngspice-compatible netlists from validated sheet YAMLs (e.g., for I2C pull-up rise-time checks).
* [ ] Build basic SPICE subcircuit/netlist importer to pull external simulation blocks into the YAML library.
* [ ] Explore hybrid online metadata lookup (optional footprints, datasheets, or part stock info).

## Immediate Next Steps

With schemas, strict module/sheet validators, editor LSP integration, and the 16-test regression suite in place, pick the next priority track:

1. **GitHub Actions CI (`.github/workflows/validate.yml`):** Lock in automated strict validation and unit tests on every push and PR.
2. **Third Hardware Module:** Add a 1-Wire sensor terminal block (finishing the Pi → bridge → probe chain) or a buck/LDO regulator (exercising chained `consumer` → `provider` power rails).
3. **First Exporter (`tools/export_kicad.py` or `tools/export_spice.py`):** Compile a validated sheet YAML into KiCad hierarchical sheets/netlist (Phase 2) or a runnable ngspice/LTspice netlist (Phase 4).
4. **React Flow Frontend (`web/`):** Scaffold the Vite + `@xyflow/react` prototype to visualize `sheets/rpi_1wire_carrier.yaml` with live red/green bus status.
