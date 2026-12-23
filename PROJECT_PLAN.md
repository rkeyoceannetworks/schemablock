# SchemaBlock — Project Plan & Roadmap

**`schemablock`** (`schemablock.ca`) is a web-based, local-first, interactive block-diagram editor for hardware module configuration. It decouples **logical hardware intent** (YAML) from **physical layout and CAD output** (KiCad + Python), designed to run cleanly on Debian Linux or a Raspberry Pi and integrate tightly with Git workflows. Serving as a systems-level configuration, validation, and bring-up layer in front of KiCad, SchemaBlock catches electrical and interface conflicts (such as I2C address collisions, overloaded power buses, or missing UART peripherals) before physical schematic entry begins, and bridges the gap all the way through block discovery, BOM sourcing, Linux bring-up, hardware verification, and community sharing.

## Core Architecture & Guiding Principles

* **Frontend:** React + `@xyflow/react` (React Flow) for visual block-diagramming, drag-and-drop manipulation, dynamic wire routing, side-panel configuration, searchable block discovery, and guided import/export wizards.
* **Data Layer:** Plain-text, Git-diffable **YAML** module and sheet definitions that strictly separate *visual-only metadata* from *electrical, mechanical, BOM, documentation, discovery tags, and Linux bring-up intent*, supporting inheritance and mixins for board variants.
* **Backend (Top Priority):** **Python glue & tooling** (e.g., Jinja2 templates, schema validation, CLI utilities) for deterministic generation, template creation, Linux Device Tree Overlay synthesis, BOM enrichment, and bidirectional round-tripping with **KiCad**.
* **Local-First & Git-Native:** Zero vendor lock-in, no mandatory cloud accounts, local verification via Git hooks, self-hostable execution, and approachable Git workflows for saving and sharing hardware projects.

## Priority Features & Borrowed Ideas to Integrate

### 1. KiCad & Python Backend (Highest Priority)

* **Native KiCad Generation:** Use Python + Jinja2 templates to compile YAML module definitions and React Flow netlists directly into clean, editable KiCad schematics, symbols, and project files.
* **KiCad Block Template Generator:** Parse YAML pin definitions, bus rules, and parameter constraints to output structured starter KiCad schematic sheets or symbols. This allows engineers to freely design or swap internal circuit implementations later, provided they adhere to the outer interface contract enforced by the YAML file.
* **Inverse KiCad-to-YAML Parser:** Build an exporter/ingestion tool that parses existing KiCad schematic files (mapping hierarchical sheet labels and component hierarchies) back into SchemaBlock YAML module definitions, feeding legacy or hand-crafted designs directly into the validator pipeline.
* **Automated KiCad CLI SVG/PDF Exports:** Leverage `kicad-cli` in the Python backend to export static SVG and PDF views of schematics and boards for clean web visualization alongside interactive React Flow nodes.
* **Hierarchical Mirroring:** Align the canvas's block structure with KiCad’s hierarchical sheet architecture so complex systems stay manageable and netlist integrity is preserved.
* **Strict Visual vs. Electrical Separation:** Unlike DigiKey Scheme-it’s beta KiCad export (which drops non-electronic "System Blocks"), keep visual annotations clearly separated from electrical intent so exporters never leave dangling abstractions.
* **Local Pre-Push Git Hooks & CI Validation:** Provide lightweight Python validation scripts integrated into local pre-push Git hooks (for fast, local-first verification) as well as GitHub Actions CI to check YAML schemas, pin/power domain compatibility, and regression tests before code is pushed or merged.

### 2. Board Inheritance, Mixins & Variant Management

* **YAML Inheritance (`extends` / `mixins`):** Support non-breaking schema inheritance so common physical interfaces (such as a base 40-pin Raspberry Pi header) are defined once and selectively overridden by derived board files rather than duplicating full pinouts.
* **Development Platform Variant Library:** Capture popular development platforms and their subtle hardware differences—such as Raspberry Pi Zero vs. Raspberry Pi 3 peripheral limits (e.g., available UARTs) and boards like the NXP FRDM i.MX93 that share a 40-pin form factor but expose expanded alternate pin functions.
* **Pre-Validation Resolution:** Resolve inherited properties and mixin overrides in the Python validator prior to executing electrical rule checks.

### 3. Linux Bring-Up, Device Tree Overlays & Functional Test Generation

* **Linux Device Tree Overlay (DTO) Generation:** Automatically generate Linux Device Tree Overlay source files (`.dts`) and optional compiled blobs (`.dtbo` via `dtc`) directly from validated board/module YAML pin-mux, bus, and peripheral definitions (such as I2C addresses, 1-Wire GPIOs, SPI chip-selects, and UART assignments).
* **Sample Python Test Scripts:** Generate or bundle ready-to-run sample Python programs tailored to the configured sensors and interfaces on a sheet (e.g., reading a DS18B20 via 1-Wire, scanning an I2C bus, or toggling GPIOs) using the exact bus numbers and addresses resolved by SchemaBlock.
* **Basic Functional Test Instructions:** Output human-readable Markdown/HTML bring-up checklists and step-by-step instructions explaining how to apply overlays, probe power rails, run the sample Python scripts, and verify expected hardware behavior.

### 4. Test Procedures, Verification Tracking & Issue/Change Control

* **User Config Files & Custom Test Procedures:** Allow users to author, version, and attach custom configuration files and structured test procedures to individual blocks or full carrier boards.
* **Test Management & Execution Tracking:** Provide a lightweight tool to manage test procedures, record pass/fail verification results per board serial or revision, and attach logs or measurement notes.
* **Board Revision & Issue-Driven Change Tracking:** Link discovered hardware bugs, test failures, and rework notes directly to specific board revisions so engineering changes (ECOs) and fixes remain traceable in Git alongside the YAML and KiCad files.
* **Error Reporting & New Block Requests:** Provide a structured workflow (e.g., pre-filled issue templates or an integrated UI submission form) for users to report validation errors, block inaccuracies, or bugs, and to request new hardware building blocks for the library.

### 5. BOM Management & Documentation Linking

* **Block-Level & Full-Board BOM Manager:** Maintain a Bill of Materials for each individual building block and automatically aggregate them into a deduplicated, full-board BOM when blocks are combined onto a sheet.
* **KiCad-Integrated Sourcing & Costing:** Manage BOM metadata directly alongside KiCad schematic fields (MPN, Manufacturer, Footprint, Value) and enrich exported BOMs with supplier links (e.g., DigiKey, Mouser, LCSC), unit/volume pricing, stock availability, and direct datasheet links.
* **Centralized Documentation Links:** Support structured documentation URLs and local reference paths at every level—full boards, individual blocks, and the specific ICs used inside each block (datasheets, application notes, reference designs, and errata)—accessible directly from the React Flow sidebar and generated docs.

### 6. Block Import/Export & Conversion Wizards

* **Multi-Format Import & Export:** Allow users to import and export blocks natively as SchemaBlock YAML files as well as other common formats (e.g., JSON, CSV pin tables, KiCad symbols/hierarchical sheets).
* **Interactive Conversion Wizards:** Provide guided step-by-step wizards in the web UI and CLI to map columns, pin roles, power domains, and metadata when converting external formats into validated SchemaBlock YAML definitions.

### 7. Block Search, Discovery & Related Blocks

* **Searchable Block Catalog:** Provide fast search and filtering across local and shared block libraries by name, interface type (I2C, SPI, UART, 1-Wire, CAN), voltage domain, isolation rating, IC part number, or functional category.
* **Related & Alternative Block Recommendations:** Surface contextually related blocks whenever a user inspects or selects a component—for example, viewing a non-isolated I2C mux automatically lists related options such as an isolated I2C mux, level-shifted variants, or different channel counts.
* **Taxonomy & Relationship Metadata:** Support optional `category`, `tags`, and explicit `related_blocks` fields in the YAML schema so relationships can be both author-curated and automatically inferred from shared bus/function tags.

### 8. Community Wiki & Git Repository Sharing

* **Community-Editable Documentation Wiki:** Establish a dedicated wiki (e.g., Git-backed Markdown wiki or Wiki.js/MediaWiki) for SchemaBlock documentation, hardware design patterns, block-specific notes, and troubleshooting guides that the community can collaboratively edit and expand.
* **Save & Share Projects via Git:** Enable users to save their SchemaBlock projects directly to a Git repository (GitHub, GitLab, Gitea, or self-hosted Git) and share repository links so others can clone, fork, or load complete designs and custom block libraries.
* **Guided Git Workflows & Instructions:** Include clear, beginner-friendly instructions and optional UI/CLI helpers covering how to initialize a project repository, commit YAML and KiCad files cleanly, push updates to a remote host, and share or import someone else's repository.

### 9. Visual Bus-Satisfaction & Validation *(Borrowed from Upverter / Geppetto)*

* **Red/Green Bus Feedback:** Drive React Flow node border colors directly from YAML required-vs-connected interface checks—turning blocks **red** when required power or data buses are missing or conflicted, and **green** once valid links are attached.
* **Carrier-Board Framing:** Support dropping core compute modules (e.g., Raspberry Pi CM, ESP32, Grove blocks) onto host carrier boards while resolving underlying pin-to-pin wiring automatically.

### 10. Versioning, Forking & AI Agent Ergonomics *(Borrowed from Flux & EasyEDA)*

* **Versioned, Forkable Modules:** Include a `version` field and diff-friendly YAML formatting so modules can be forked like Git repositories.
* **Upstream Update Alerts:** Notify users when a base module definition updates, allowing them to **accept or reject** changes explicitly.
* **Agent-Friendly Schema / MCP Interface:** Keep YAML deterministic and layout-free so local or cloud AI agents can generate/edit hardware blocks reliably. Later, expose a local read/write schema interface (inspired by Flux’s MCP server and EasyEDA Pro’s agent skills).

### 11. Ergonomic UI & Human-Friendly Configuration *(Borrowed from CircuitLab & Scheme-it)*

* **Context-Aware Sidebars:** Clicking any block opens a tailored configuration panel mapped directly to its YAML fields, documentation links, related blocks, and React Flow node properties.
* **Human-Friendly Unit Parsing:** Allow users to type `3.3V`, `4.7k`, or `100uF` in config inputs rather than forcing raw floats.
* **Easy-Wire & Remixing:** Low-click edge connections and copy/paste support for remixing sub-blocks across diagrams.
* **Math & Design Notes:** Support optional **LaTeX math annotations** directly on blocks/diagrams to document pull-up calculations, voltage dividers, or current budgets.

### 12. Lightweight Custom Graphics & Hybrid Libraries *(Borrowed from SchemaLite & EasyEDA)*

* **Custom SVG Overlays:** Embed lightweight SVGs (including `kicad-cli` generated views) inside React Flow nodes to show connector graphics, pinouts, or schematic previews without turning the canvas into a heavy CAD tool.
* **Paired Icon/Block Builder (Later Phase):** Provide a simple utility to import/normalize SVGs into reusable YAML-backed components.
* **Hybrid Offline/Online Library Mode:** Store all user designs and custom YAMLs locally in Git while optionally pulling standard footprints or KiCad part metadata when online.

### 13. Mechanical & Physical Constraints

* **Mounting & Standoff Metadata:** Extend the YAML schema to define physical mounting holes, standoff locations, board outlines, and mechanical keep-out zones alongside electrical interfaces.
* **Enclosure Export Goals:** Enable downstream export of mechanical coordinates and board envelopes to streamline enclosure design and alignment checks across stacked or carrier-mounted boards.

### 14. SPICE Compatibility (Import / Export — Future Focus)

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
* [ ] Set up local pre-push Git hook to run `unittest` and `--strict` schema validation locally before pushing (supporting the local-first workflow).
* [ ] Add GitHub Actions CI workflow (`.github/workflows/validate.yml`) to run `unittest` and `--strict` validation on `templates/`, `modules/`, and `sheets/` on every push and PR.
* [ ] Implement YAML inheritance (`extends` / `mixins`), structured documentation link fields (boards, blocks, ICs), and discovery metadata (`category`, `tags`, `related_blocks`) in JSON Schemas and the Python validator.
* [ ] Scaffold React app (`web/` with Vite), install `@xyflow/react` + YAML parser, and define React Flow node property mappings.
* [ ] Render YAML-driven custom nodes with draggable handles and dynamic wire routing in React Flow.
* [ ] Build a basic context-aware sidebar editor to modify block fields and display board/block/IC documentation links in React state.

### Phase 2: Expanded Module Library, Search, BOM Foundations & KiCad / Python Glue

* [ ] Expand module library with popular development platform variants using YAML inheritance (e.g., Raspberry Pi Zero, Raspberry Pi 3, and NXP FRDM i.MX93 extending the base 40-pin header with alternate pin functions).
* [ ] Expand module library to complete the carrier signal chain:
  * [ ] Add a **1-Wire sensor terminal block** (e.g., 3-pin screw terminal / RJ11 for DS18B20 probes with optional ESD/pull-up).
  * [ ] Add a **buck/LDO voltage regulator module** to exercise chained `consumer` → `provider` power rails in `validate_sheet.py`.
* [ ] Implement block search, filtering, and "Related Blocks" discovery in the UI (e.g., showing an isolated I2C mux as a related alternative when viewing a non-isolated I2C mux).
* [ ] Build KiCad block template generator (`tools/generate_kicad_template.py`) to output starter KiCad schematic sheets and symbols from YAML pin/parameter definitions so internal circuits remain flexible and swappable.
* [ ] Create Jinja2 templates and `tools/export_kicad.py` to export validated sheet YAMLs into a KiCad project (hierarchical sheets + netlist + BOM fields).
* [ ] Automate SVG/PDF exports via `kicad-cli` to render static schematic and board views inside the web interface alongside interactive React Flow nodes.
* [ ] Build block-level and full-board BOM manager (`tools/bom_manager.py`) integrated with KiCad BOM exports, supporting MPNs, supplier links, cost rollups, and IC datasheet links.
* [ ] Implement native YAML block import/export, an initial conversion wizard for CSV/JSON pin tables, and guided Git project save/share workflows with step-by-step instructions.
* [ ] Implement **Upverter-style red/green bus-satisfaction** indicators on React Flow nodes and human-friendly unit parsing (`3.3V`, `4.7k`) in the frontend config sidebar.

### Phase 3: Linux Bring-Up, Community Wiki, Reverse-Engineering & Mechanicals

* [ ] Build Linux Device Tree Overlay generator (`tools/export_dto.py`) to produce `.dts` / `.dtbo` overlays from validated board and block YAML definitions.
* [ ] Add sample Python sensor/interface test script generation and step-by-step functional bring-up instructions tied to each block and sheet configuration.
* [ ] Set up a community-editable documentation wiki (linked with SchemaBlock board/block/IC docs) and expand Git repository sharing with guided remote repository import/export.
* [ ] Build inverse KiCad-to-YAML parser (`tools/import_kicad.py`) and expand the import/export conversion wizard to handle KiCad schematics, symbols, and external block formats.
* [ ] Add mechanical feature support to YAML schemas (standoff locations, mounting holes, board outlines) and define enclosure export targets.
* [ ] Support embedded SVG overlays, custom connector views, and optional LaTeX engineering notes inside React Flow nodes.
* [ ] Implement module versioning / update-diff checks in the UI or Python CLI and add a clean local schema interface / MCP server for AI agents to safely read/write YAML.

### Phase 4: Test Management, Issue Tracking, SPICE & Advanced Workflows

* [ ] Build a configuration & test procedure management tool allowing users to create custom config files, run functional test checklists, and track verification results per board build.
* [ ] Add board change and issue tracking linking hardware test failures and rework notes directly to board revisions and Git commits.
* [ ] Implement an error/problem reporting workflow and a structured "Request a New Building Block" submission mechanism (GitHub issue templates and/or in-app form).
* [ ] Build Python exporter (`tools/export_spice.py`) and basic SPICE subcircuit/netlist importer for LTspice/ngspice simulations (e.g., I2C pull-up rise-time checks).
* [ ] Explore hybrid online metadata lookup (live distributor pricing, stock/obsolescence checks, footprints, and datasheets).

## Immediate Next Steps

With baseline schemas, strict module/sheet validators, editor LSP integration, and the 16-test regression suite in place, the priority next tracks are:

1. **Local Pre-Push Git Hook & GitHub Actions CI:** Implement local pre-push validation hooks alongside `.github/workflows/validate.yml` to lock in automated strict validation and unit tests.
2. **YAML Schema Extensions:** Add inheritance (`extends` / `mixins`), board/block/IC documentation links, and block discovery metadata (`category`, `tags`, `related_blocks`) to the JSON Schemas and Python validator.
3. **React Flow Frontend (`web/`) & Block Discovery:** Scaffold the Vite + `@xyflow/react` prototype, define node property mappings, and visualize `sheets/rpi_1wire_carrier.yaml` with live red/green bus status, sidebar documentation links, and block search/related-block suggestions.
4. **KiCad Template Generator, Exporter, BOM & CLI Previews:** Build `tools/generate_kicad_template.py`, `tools/export_kicad.py`, and `tools/bom_manager.py` to generate compliant KiCad block templates, hierarchical projects, enriched BOMs, and automated `kicad-cli` SVG/PDF previews.
5. **Linux Bring-Up Prototype:** Draft the first Device Tree Overlay (`.dts`) and sample Python test script template for the Raspberry Pi + 1-Wire bridge carrier sheet to validate the end-to-end hardware-to-software workflow.