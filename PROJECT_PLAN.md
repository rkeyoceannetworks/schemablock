# SchemaBlock — Project Plan & Roadmap

**`schemablock`** (`schemablock.ca`) is a web-based, local-first, interactive block-diagram editor for hardware module configuration. It decouples **logical hardware intent** (YAML) from **physical layout and CAD output** (KiCad + Python), designed to run cleanly on Debian Linux or a Raspberry Pi and integrate tightly with Git workflows. Serving as a systems-level configuration, validation, and bring-up layer in front of KiCad, SchemaBlock catches electrical, bus, and galvanic isolation conflicts (such as I2C address collisions, overloaded power rails, 5V-on-3.3V logic violations, or copper paths bridging an isolated barrier) before physical schematic entry begins, and bridges the gap all the way through block discovery, BOM sourcing, Linux bring-up, hardware verification, and community sharing.

## Core Architecture & Guiding Principles

* **Frontend (`web/`):** React + Vite + Tailwind interactive schematic block-diagram editor featuring drag-and-drop placement, planar obstacle-avoiding 90° wire routing with solder junction dots, multi-sheet workspaces, live ERC & galvanic isolation checks, pin-order/side customization, searchable block discovery, and zero-dependency `.zip` project archiving.
* **Data Layer (`library/`, `demos/`, `projects/`):** Plain-text, Git-diffable **YAML** module and sheet definitions that strictly separate *visual-only metadata* from *electrical, mechanical, BOM, documentation, discovery tags, and Linux bring-up intent*, with clean separation between shared library blocks (`library/modules/`), read-only reference designs (`demos/`), and writable user workspaces (`projects/<name>/`) supporting project-local overrides (`local_modules/`).
* **Backend (`tools/` — Top Priority):** **Python glue & tooling** (stdlib + PyYAML validators, `tools/local_api.py` HTTP disk bridge, `tools/seed_demos.py`, and Jinja2 templates) for deterministic KiCad schematic/symbol generation, Linux Device Tree Overlay synthesis, BOM enrichment, and bidirectional round-tripping with **KiCad**.
* **Local-First, Safe & Git-Native:** Zero vendor lock-in, no mandatory cloud accounts, browser + rolling disk auto-backups (`.backups/`), read-only demo protection with conflict-checked project cloning (`409 Conflict`), local verification via Git hooks, and approachable Git workflows.

## Priority Features & Borrowed Ideas to Integrate

### 1. KiCad & Python Backend (Highest Priority)

* **Native KiCad Generation:** Use Python + Jinja2 templates to compile validated YAML module definitions and sheet netlists directly into clean, editable KiCad schematics, symbols, and project files.
* **KiCad Block Template Generator:** Parse YAML pin definitions, bus rules, and parameter constraints to output structured starter KiCad schematic sheets or symbols so engineers can freely design or swap internal circuit implementations while adhering to the YAML outer interface contract.
* **Inverse KiCad-to-YAML Parser:** Build an ingestion tool that parses existing KiCad schematic files (mapping hierarchical sheet labels and component hierarchies) back into SchemaBlock YAML module definitions.
* **Automated KiCad CLI SVG/PDF Exports:** Leverage `kicad-cli` in the Python backend to export static SVG and PDF views of schematics and boards for clean web visualization alongside interactive canvas blocks.
* **Hierarchical Mirroring:** Align multi-sheet canvas structures with KiCad’s hierarchical sheet architecture so complex systems stay manageable and netlist integrity is preserved.
* **Strict Visual vs. Electrical Separation:** Keep visual annotations (`visual.size`, `visual.pin_anchors`, `canvas_pos`) strictly isolated from electrical intent so exporters never drop blocks or leave dangling abstractions.
* **Local Pre-Push Git Hooks & CI Validation:** Provide lightweight Python validation scripts integrated into local pre-push Git hooks as well as GitHub Actions CI to run `unittest` and `--strict` YAML validation before code is pushed or merged.

### 2. Galvanic Isolation, Ground Domains & Intentional EMC Joints

* **Galvanic Isolation Barrier Modeling:** Model dual-domain blocks (such as isolated DC-DC converters and isolated I2C multiplexers) with explicit primary (`side1`) and secondary (`side2`) interface assignments and a visual isolation barrier indicator.
* **Automatic Isolation Breach Detection:** Trace copper connectivity graphs across all power, ground, and signal nets to immediately flag accidental primary-to-secondary shorts across any isolated barrier.
* **Intentional EMC Ground Joints:** Allow engineers to explicitly annotate intentional cross-domain ties (Ferrite Bead, `0Ω` Net-Tie Jumper, Y2 RC Snubber, or Single-Point Star Ground Bond) or place dedicated ground-tie blocks, converting hard isolation errors into documented EMC advisories for BOM and KiCad net-tie export.

### 3. Board Inheritance, Mixins & Variant Management

* **YAML Inheritance (`extends` / `mixins`):** Support non-breaking schema inheritance so common physical interfaces (such as a base 40-pin Raspberry Pi header) are defined once and selectively overridden by derived board files rather than duplicating full pinouts.
* **Development Platform Variant Library:** Capture popular development platforms and their subtle hardware differences—such as Raspberry Pi Zero 2W vs. Raspberry Pi 3B+/4/5 current budgets and UART counts, or boards like the NXP FRDM i.MX93 that share a 40-pin form factor with expanded alternate pin functions.
* **Pre-Validation Resolution:** Resolve inherited properties, mixin overrides, and `projects/<name>/local_modules/` overrides in the Python validator prior to executing electrical rule checks.

### 4. Linux Bring-Up, Device Tree Overlays & Functional Test Generation

* **Linux Device Tree Overlay (DTO) Generation:** Automatically synthesize Linux Device Tree Overlay source files (`.dts`)—and optional compiled `.dtbo` blobs via `dtc`—directly from validated board/module YAML pin-mux, bus, and peripheral definitions (I2C addresses, 1-Wire bridges, SPI chip-selects, UARTs).
* **Sample Python Test Scripts:** Generate ready-to-run Python bring-up programs tailored to the configured buses and addresses on a sheet (e.g., `smbus2` I2C device verification, DS18B20 1-Wire reads, GPIO checks).
* **Basic Functional Test Instructions:** Output human-readable Markdown/HTML bring-up checklists explaining how to apply overlays, verify power rails, run the generated Python scripts, and confirm expected hardware behavior.

### 5. Test Procedures, Verification Tracking & Issue/Change Control

* **User Config Files & Custom Test Procedures:** Allow users to author, version, and attach custom configuration files and structured test procedures to individual blocks or full carrier boards.
* **Test Management & Execution Tracking:** Provide a lightweight tool to manage test procedures, record pass/fail verification results per board serial or revision, and attach logs or measurement notes.
* **Board Revision & Issue-Driven Change Tracking:** Link discovered hardware bugs, test failures, and rework notes directly to specific board revisions so engineering changes (ECOs) remain traceable in Git.
* **Error Reporting & New Block Requests:** Provide pre-filled issue templates or an integrated UI workflow for reporting validation bugs and requesting new hardware building blocks.

### 6. BOM Management & Documentation Linking

* **Block-Level & Full-Board BOM Manager:** Maintain a Bill of Materials on each building block and automatically aggregate them into a deduplicated, costed full-board BOM CSV (`build/*_bom.csv`) per sheet.
* **KiCad-Integrated Sourcing & Costing:** Manage BOM metadata alongside KiCad schematic fields (MPN, Manufacturer, Footprint, Value) and enrich exported BOMs with supplier links (DigiKey, Mouser, LCSC), pricing, and datasheet URLs.
* **Centralized Documentation Links:** Support structured documentation URLs and local reference paths across boards, blocks, and ICs, accessible directly from the Inspector's **Datasheets & Docs** panel.

### 7. Block Import/Export, Workspace Safety & Conversion Wizards

* **Live Local Disk Sync + Browser ZIP Fallback:** Connect the web UI directly to `library/`, `demos/`, and `projects/` on disk via `tools/local_api.py`, while retaining full offline Browser Mode with zero-dependency multi-sheet `.zip` export/import and single-block YAML/JSON import/export.
* **Workspace Safety Nets:** Protect reference designs in read-only `demos/`, prevent directory name collisions (`409 Conflict`), require explicit confirmation before deleting sheets, and maintain automatic recovery snapshots in both browser `localStorage` and `projects/<slug>/.backups/`.
* **Interactive Conversion Wizards:** Provide guided wizards in the web UI and CLI to convert CSV pin tables, JSON descriptions, and KiCad symbols/sheets into validated SchemaBlock YAML modules.

### 8. Block Search, Discovery & Related Blocks

* **Searchable Scoped Block Catalog:** Filter across `All`, shared `Library`, and project `Local` (`local_modules/`) catalogs by name, bus protocol, isolation rating, IC part number, or category.
* **Related & Alternative Block Recommendations:** Surface compatible alternatives in the **Related** inspector tab (e.g., swapping between a non-isolated `TCA9548A` I2C mux and a `2.5kV` galvanically isolated `ADuM1250 + TCA9548A` mux on the canvas in one click).
* **Taxonomy & Relationship Metadata:** Standardize `category`, `tags`, and `related_blocks` in the canonical YAML schema.

### 9. Community Wiki & Git Repository Sharing

* **Community-Editable Documentation Wiki:** Establish a Git-backed Markdown or Wiki.js documentation hub for SchemaBlock design patterns, block authoring guides, and bring-up troubleshooting.
* **Save & Share Projects via Git:** Keep every folder under `projects/<project_name>/` self-contained and Git-ready so users can initialize, commit, push, clone, or share complete multi-sheet hardware designs.
* **Guided Git Workflows & Instructions:** Provide beginner-friendly CLI/UI helpers for committing YAML and KiCad artifacts cleanly while ignoring transient `build/` and `.backups/` directories.

### 10. Visual Bus-Satisfaction, Versioning & Ergonomics *(Borrowed from Upverter, Flux & CircuitLab)*

* **Red/Amber/Green Bus Feedback:** Drive block borders and sheet tab status dots directly from live ERC checks—turning **red** on bus/voltage/I2C/isolation errors, **amber** on intentional EMC joints, and **green** when all rules pass.
* **Pin Layout & Schematic Routing Control:** Let users reorder pins or flip pins between left/right block edges per instance, toggle Power/GND/Signal wire layers (`Signals Only` mode), and switch between obstacle-avoiding 90° Smart Route and Direct Elbow views.
* **Human-Friendly Unit Parsing & Math Notes:** Accept SI unit strings (`3.3V`, `4.7kΩ`, `400kHz`, `1.5A`) in module/sheet parameters and support LaTeX math annotations (`visual.annotations`) on blocks.
* **Versioned, Forkable Modules & Agent-Friendly YAML:** Support clean module forking from `library/modules/` into `projects/<name>/local_modules/` with deterministic YAML formatting suitable for future AI/MCP tooling.

### 11. Custom Graphics, Mechanical Constraints & SPICE Compatibility *(Later Phases)*

* **Custom SVG Overlays:** Embed lightweight connector SVGs or `kicad-cli` previews inside canvas blocks.
* **Mechanical & Standoff Metadata:** Extend YAML schemas with mounting holes, standoff coordinates, board outlines, and keep-out zones for enclosure alignment.
* **SPICE Netlist Export/Import:** Utilize `exports.spice` metadata (`.subckt`, `pin_order`, behavioral pull-up/rail models) to export `.cir`/`.spice` netlists for LTspice/ngspice verification.

---

## Phased Implementation Task List

### Phase 1: Repository Architecture, Strict Schemas, Disk API & Interactive Web Editor

* [x] Choose project name (`schemablock` / `schemablock.ca`) and initialize Git repository with `.gitignore` and `README.md` (including Kate, Emacs `eglot`, and VS Code `yaml-language-server` setup).
* [x] Define baseline YAML schema (`schema_version: "1.0"`) and pin-by-pin `library/templates/module_template.yaml`.
* [x] Add JSON Schemas (`schemas/module.schema.json`, `schemas/sheet.schema.json`) for live editor autocomplete and inline validation.
* [x] Reorganize repository into shared `library/` (`modules/`, `templates/`, `spice/`, `icons/`), read-only `demos/`, and writable `projects/<name>/` (`project.json`, `sheets/`, `local_modules/`, `build/`).
* [x] Build Python validators (`tools/validate_module.py`, `tools/validate_sheet.py`) with `UniqueKeySafeLoader`, cross-module electrical checks (voltage domains, current budgets, I2C pull-ups, unique bus params, reserved pins), canvas overlap warnings, and automatic `local_modules/` override resolution.
* [x] Create initial shared library modules (`library/modules/rpi_40pin_host.yaml`, `library/modules/i2c_1wire_bridge.yaml`) and seed 4 strict-valid read-only reference projects in `demos/` via `tools/seed_demos.py`.
* [x] Build zero-dependency local Python Disk API (`tools/local_api.py`) supporting live `library/` + `projects/` sync, strict YAML round-tripping, validation on save, read-only `demos/` browsing/cloning, `409 Conflict` directory protection, and rolling `.backups/`.
* [x] Scaffold and build the interactive React + Vite + Tailwind web editor (`web/`) featuring:
  * [x] Multi-sheet tabs, pan/zoom-to-extents (`F`), Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), and collapsible/resizable sidebars.
  * [x] Planar obstacle-avoiding 90° schematic wire router with T-junction solder dots and Power/GND/Signal layer visibility toggles.
  * [x] Live red/amber/green ERC engine with I2C address collision detection, galvanic isolation barrier breach detection, and intentional EMC ground joint modes.
  * [x] Context-aware Inspector with board variants, ground domains, I2C address picker, drag-and-drop pin side/order layout, datasheets/docs links, and 1-click Related Block swapping.
  * [x] Zero-dependency Project `.zip` export/import, block YAML/JSON import/export, sheet-delete confirmation modal, and browser + disk auto-backup recovery.
  * [x] Live Outputs preview drawer (Sheet YAML, aggregated BOM CSV, Linux `.dts` overlay, and Python `smbus2` bring-up script) saved automatically to `projects/<slug>/build/`.
* [x] Expand automated regression test suite to **26 passing tests** across `tests/test_validators.py` and `tests/test_local_api.py`.
* [ ] Set up local pre-push Git hook (`tools/install_hooks.sh` / `.githooks/pre-push`) to run `unittest` and `--strict` schema validation locally before pushing.
* [ ] Add GitHub Actions CI workflow (`.github/workflows/validate.yml`) to run `unittest`, `validate_module.py --strict`, and `validate_sheet.py --strict` on every push and PR.
* [ ] Extend JSON Schemas and Python CLI validators (`validate_module.py` / `validate_sheet.py`) to formally validate galvanic isolation barriers, EMC ground joints, `bom` / `docs` / `related_blocks` metadata, and YAML inheritance (`extends` / `mixins`).

### Phase 2: Expanded Shared Library, KiCad Jinja2 Exporters & CLI BOM Tooling

* [ ] Promote demo-local blocks (`onewire_terminal`, `bme280_sensor`, `tca9548a_mux`, `iso_i2c_mux`, `iso_dcdc_5v_3v3`, `ground_joint_bridge`) into full pin-mapped shared modules under `library/modules/`.
* [ ] Add a **buck/LDO voltage regulator module** to exercise chained `consumer` → `provider` non-isolated power rails in `validate_sheet.py`.
* [ ] Add development platform variant definitions using YAML inheritance (`extends`): Raspberry Pi Zero 2W, Raspberry Pi 4/5, and NXP FRDM i.MX93 (40-pin header with expanded UART/SPI/CAN muxing).
* [ ] Build KiCad block template generator (`tools/generate_kicad_template.py`) to output starter `.kicad_sym` symbols and hierarchical `.kicad_sch` sheets adhering to each module's YAML pin contract.
* [ ] Create Jinja2 templates under `library/templates/` and build `tools/export_kicad.py` (plus a `/api/projects/<slug>/export-kicad` endpoint in `local_api.py`) to compile validated project sheets into a complete KiCad project (`build/kicad/`).
* [ ] Automate static schematic/board SVG & PDF generation via `kicad-cli` when installed locally, exposing previews in the web Outputs drawer.
* [ ] Build standalone Python CLI BOM manager (`tools/bom_manager.py`) to aggregate multi-sheet BOMs from canonical YAML files, sync KiCad symbol fields, and attach distributor/datasheet links.
* [ ] Add an interactive CSV / JSON pin-table conversion wizard in the web UI and CLI for rapid custom block authoring.

### Phase 3: Standalone Linux Bring-Up CLI, Community Sharing, Reverse-Engineering & Mechanicals

* [ ] Promote the web editor's `.dts` and Python bring-up generators into standalone Python CLI tools (`tools/export_dto.py`, `tools/export_bringup.py`) supporting SPI, UART, 1-Wire, I2C mux trees (`i2c-mux-pca954x`), optional `dtc` `.dtbo` compilation, and Markdown bring-up checklists.
* [ ] Build inverse KiCad-to-YAML parser (`tools/import_kicad.py`) to ingest existing KiCad symbols and hierarchical sheets into `local_modules/`.
* [ ] Add guided Git workflow helpers (repository init, clean commit Instructions, remote sharing) and establish the community documentation wiki structure.
* [ ] Add mechanical constraint fields to YAML schemas (mounting holes, standoffs, board outline dimensions, keep-outs) and mechanical DXF/STEP-coordinate summary export.
* [ ] Render embedded SVG connector graphics and KaTeX/LaTeX engineering formulas (`visual.annotations`) directly on canvas blocks.
* [ ] Add upstream version-diff alerts when a forked module in `projects/<name>/local_modules/` diverges from `library/modules/`, plus a local MCP / agent schema interface.

### Phase 4: Test Execution Tracking, ECO Traceability & SPICE Simulation

* [ ] Build a hardware test procedure & verification tracker to record pass/fail bring-up logs per board revision and serial number.
* [ ] Link hardware issues, rework notes, and ECOs to specific board revisions in Git.
* [ ] Add in-app & GitHub template workflows for reporting block errors and requesting new library blocks.
* [ ] Build `tools/export_spice.py` (and basic `.subckt` importer) using module `exports.spice` metadata for LTspice/ngspice bus rise-time and power-rail checks.
* [ ] Explore optional online distributor pricing/stock lookup plugins while keeping core workflows 100% offline-capable.

## Immediate Next Steps

With the `library/` + `demos/` + `projects/` workspace architecture, interactive React schematic editor, live Disk API, auto-backup safety nets, and 26-test regression suite complete, the top priority next steps are:

1. **Pre-Push Git Hook & GitHub Actions CI:** Add a one-command local Git hook installer (`tools/install_hooks.sh`) and `.github/workflows/validate.yml` so `unittest` and `--strict` YAML validation run automatically before every push and pull request.
2. **KiCad Template Generator & Project Exporter (`tools/export_kicad.py`):** Build the Jinja2 templates and Python exporter to compile validated `projects/<name>/sheets/*.yaml` designs into real, openable KiCad 7/8/9 hierarchical `.kicad_pro` / `.kicad_sch` / `.kicad_sym` files under `projects/<name>/build/kicad/`.
3. **Unify Isolation, BOM & Inheritance in Canonical YAML Schemas:** Bring galvanic isolation barriers (`isolated_barrier`, `iso_side`), EMC ground joints, BOM line items, documentation links, and `extends` inheritance into `schemas/*.schema.json` and `validate_sheet.py` so Python CLI checks match the web ERC engine 1-for-1.
4. **Promote Full Shared Module Library:** Upgrade the seeded demo blocks (`onewire_terminal`, `bme280_sensor`, `iso_i2c_mux`, `iso_dcdc_5v_3v3`) and add a buck/LDO regulator + RPi/i.MX93 variants into `library/modules/` with complete physical footprints and pin maps.