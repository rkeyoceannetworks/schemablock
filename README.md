# SchemaBlock (`schemablock`)

**`schemablock`** is a local-first, open-source hardware block-diagram configurator built around plain-text, Git-diffable YAML. It separates **electrical intent** (power domains, bus protocols, pin roles, I2C addresses, and galvanic isolation barriers) from **visual layout** (canvas coordinates, pin side/order overrides, and icons) and uses Python tooling to validate cross-module electrical rules and export clean artifacts for **KiCad**, **Linux bring-up** (`.dts` Device Tree Overlays + Python test scripts), **BOMs**, and **SPICE**.

> *Disclaimer: `schemablock` is an independent project and is not affiliated with, endorsed by, or sponsored by the KiCad project.*

## Directory Structure

```text
schemablock/
├── library/             # Shared reusable hardware blocks, templates & assets
│   ├── modules/         # Canonical YAML hardware module definitions (schema_version "1.0")
│   ├── templates/       # Module starter template & Jinja2 export templates
│   ├── spice/           # Reusable SPICE subcircuit models
│   └── icons/           # Lightweight SVG icons for canvas blocks
├── demos/               # Read-only reference demo projects (cannot be overwritten in UI)
│   ├── rpi_1wire_carrier/
│   ├── isolated_sensor_bus/
│   ├── isolation_breach_demo/
│   └── ground_joint_demo/
├── projects/            # Active writable working directory for user hardware projects
│   └── <project_name>/  # Self-contained Git-friendly project folder (matches ZIP export)
│       ├── project.json     # Multi-sheet workspace layout, pin overrides & EMC joints
│       ├── sheets/          # Canonical YAML hardware sheet definitions (*.yaml)
│       ├── local_modules/   # Project-specific or forked blocks overriding library/modules/
│       ├── build/           # Generated BOM CSVs, Linux .dts/.py & KiCad outputs (gitignored)
│       └── .backups/        # Rolling timestamped auto-backup snapshots (gitignored)
├── schemas/             # JSON Schemas (Draft-07) for live IDE autocomplete & diagnostics
│   ├── module.schema.json
│   └── sheet.schema.json
├── tools/               # Zero-extra-dependency Python validators, Disk API & demo seeder
│   ├── validate_module.py
│   ├── validate_sheet.py
│   ├── local_api.py
│   └── seed_demos.py
├── tests/               # Automated regression suite (unittest)
│   ├── test_validators.py
│   └── test_local_api.py
└── web/                 # Interactive React + Vite + Tailwind schematic block editor
```

## Prerequisites (Debian Linux / Raspberry Pi)

Install Python 3 with `PyYAML` and Node.js/npm (no Python virtual environment or external `pip` packages required):

```bash
sudo apt update
sudo apt install -y python3 python3-yaml nodejs npm
```

## Quick Start

### 1. Run the Automated Test Suite & CLI Validators

```bash
# Run all 26 validator and Local Disk API regression tests
python3 -m unittest discover -s tests

# Strictly validate shared library templates and modules
python3 tools/validate_module.py --strict library/templates/module_template.yaml library/modules/

# Strictly validate all reference demo sheets (auto-resolves demos/*/local_modules/ + library/modules/)
python3 tools/validate_sheet.py --strict demos/*/sheets/*.yaml
```

*(If `demos/` has not been populated yet, run `python3 tools/seed_demos.py` once from the repository root.)*

### 2. Launch the Interactive Web Editor + Local Disk API

Run the local Python Disk API and the Vite dev server in two terminals:

```bash
# Terminal 1 (from repo root): start the Local Disk API on http://127.0.0.1:8765
python3 tools/local_api.py
```

```bash
# Terminal 2 (inside web/): install frontend packages once and start Vite
cd web
npm install
npm run dev
```

Open **`http://localhost:5173/`** in your browser:

* **Disk API Connected (`● Disk API` badge):** Loads blocks directly from `library/modules/`, opens/creates/renames working projects under `projects/<name>/` (with `409 Conflict` overwrite protection), browses read-only reference designs from `demos/` with one-click **Clone to Working Project**, runs live Python `validate_sheet.py` checks on every **Save to Disk**, and stores rolling recovery snapshots in `projects/<name>/.backups/`.
* **Standalone Browser Mode:** If `local_api.py` is not running, the editor still works offline using `localStorage` auto-backups and zero-dependency **Export ZIP** / **Import ZIP** archives that mirror the exact `projects/<name>/` directory structure.

### Recommended `.gitignore` Entries

Keep `library/`, `demos/`, and your working `projects/<name>/sheets/`, `local_modules/`, and `project.json` tracked in Git while ignoring generated artifacts and rolling backups:

```gitignore
web/node_modules/
web/dist/
projects/*/build/
projects/*/.backups/
__pycache__/
*.pyc
```

## Roadmap & Architecture

See [`PROJECT_PLAN.md`](PROJECT_PLAN.md) for the full architecture, borrowed EDA concepts, galvanic isolation & EMC joint design, KiCad/Linux bring-up priorities, and phased implementation checklist.

## YAML Schemas & Editor Integration (LSP)

Module and sheet definitions follow `schemas/module.schema.json` and `schemas/sheet.schema.json` (JSON Schema Draft-07) alongside the deeper electrical and cross-module checks in `tools/validate_module.py` and `tools/validate_sheet.py`.

Include the matching `yaml-language-server` modeline on line 1 depending on folder depth:

* **`library/modules/*.yaml`** and **`library/templates/*.yaml`**:
  ```yaml
  # yaml-language-server: $schema=../../schemas/module.schema.json
  ```
* **`projects/<name>/local_modules/*.yaml`**:
  ```yaml
  # yaml-language-server: $schema=../../../schemas/module.schema.json
  ```
* **`projects/<name>/sheets/*.yaml`** and **`demos/<name>/sheets/*.yaml`**:
  ```yaml
  # yaml-language-server: $schema=../../../schemas/sheet.schema.json
  ```

### Live Autocomplete & Inline Validation (Kate, Emacs, VS Code, nano)

Check whether `yaml-language-server` is installed (`which yaml-language-server`). If not, install it globally via npm:

```bash
npm install -g yaml-language-server
```

* **Kate:**
  1. Open **Settings → Configure Kate… → Plugins**, check **LSP Client**, and click **Apply**.
  2. Recent Kate releases configure `yaml-language-server` by default—reopen any `.yaml` file to get autocomplete, hover tooltips, and inline **Diagnostics**.
  3. On older Kate versions where YAML does not attach automatically, add this under **LSP Client → User Server Settings** (or `~/.config/kate/lspclient/settings.json`) and restart Kate:
     ```json
     {
       "servers": {
         "yaml": {
           "command": ["yaml-language-server", "--stdio"],
           "highlightingModeRegex": "^YAML$"
         }
       }
     }
     ```

* **Emacs (GUI and terminal `emacs -nw`, Emacs 29+ on Debian):**
  1. Install Debian's YAML mode (`eglot` is built into Emacs 29+):
     ```bash
     sudo apt install elpa-yaml-mode
     ```
  2. Add the following to `~/.emacs.d/init.el` so `elpa-yaml-mode` loads automatically and Eglot attaches `yaml-language-server` whenever you open a `.yaml`/`.yml` file:
     ```elisp
     ;; SchemaBlock: load Debian elpa-yaml-mode and auto-start Eglot
     (setq inhibit-startup-screen t)

     (dolist (dir (append (file-expand-wildcards "/usr/share/emacs/site-lisp/elpa-src/yaml-mode-*")
                          (file-expand-wildcards "/usr/share/emacs/site-lisp/elpa/yaml-mode-*")))
       (when (file-directory-p dir)
         (add-to-list 'load-path dir)))

     (require 'yaml-mode)
     (add-to-list 'auto-mode-alist '("\\.ya?ml\\'" . yaml-mode))

     (with-eval-after-load 'eglot
       (add-to-list 'eglot-server-programs
                    '((yaml-mode yaml-ts-mode) . ("yaml-language-server" "--stdio"))))
     (add-hook 'yaml-mode-hook #'eglot-ensure)
     (setq confirm-kill-processes nil)
     ```
  3. Open any file with `emacs library/modules/rpi_40pin_host.yaml &` (or `emacs -nw` over SSH). In terminal mode, use `C-h .` for hover docs, `M-x flymake-show-buffer-diagnostics` for the error list, and `Esc` then `Tab` for completion.

* **VS Code / VSCodium:** Install the Red Hat **YAML** extension; it honors the line-1 `$schema` modeline automatically.

* **nano / Plain Terminal Workflow:** Edit normally and run the strict CLI validators after saving:
  ```bash
  python3 tools/validate_module.py --strict library/modules/
  python3 tools/validate_sheet.py --strict projects/<your_project>/sheets/
  ```

> **Why both JSON Schema and Python validators?** JSON Schema powers instant editor autocomplete and syntax checks, while `validate_module.py` and `validate_sheet.py` enforce physical and electrical rules JSON Schema cannot express: rejecting duplicate YAML keys, resolving `local_modules/` overrides, verifying SI unit ranges and rail current budgets, checking parallel I2C pull-up resistance and logic-level tolerance, catching duplicate bus addresses, and warning on overlapping canvas blocks.