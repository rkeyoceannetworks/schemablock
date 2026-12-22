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

## Module Schema & Editor Integration

Module definitions under `modules/` follow `schemas/module.schema.json` (JSON Schema Draft-07) alongside the deeper semantic checks in `tools/validate_module.py`.

Start every module YAML (and `templates/module_template.yaml`) with this modeline on line 1:

```yaml
# yaml-language-server: $schema=../schemas/module.schema.json
```

### Live Autocomplete & Inline Validation (Kate, Emacs, VS Code)

First check whether `yaml-language-server` is already installed (`which yaml-language-server`). If not, install it via your package manager or npm:

```bash
npm install -g yaml-language-server
```

* **Kate:**
  1. Open **Settings → Configure Kate… → Plugins**, check **LSP Client**, and click **Apply** (the **LSP Client** sidebar entry appears only after clicking Apply).
  2. Recent Kate versions already include `yaml-language-server` in **Default Server Settings**, so reopening a module YAML file usually activates autocomplete, hover docs, and **Diagnostics** immediately.
  3. On older Kate versions where YAML does not attach automatically, add the following under **LSP Client → User Server Settings** (or save it directly to `~/.config/kate/lspclient/settings.json`) and restart Kate:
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
* **Emacs (GUI or terminal `emacs -nw`):** With `yaml-mode` (or built-in `yaml-ts-mode`) and `eglot` (built into Emacs 29+) or `lsp-mode`, ensure `yaml-language-server` is on your `PATH` and run `M-x eglot` in any module YAML buffer. Works identically over SSH with `emacs -nw`.
* **
* *** **Emacs (GUI and terminal `emacs -nw`, Emacs 29+):**
  1. Install YAML mode on Debian (`eglot` is built into Emacs 29+):
     ```bash
     sudo apt install elpa-yaml-mode
     ```
  2. Add the following to `~/.emacs.d/init.el` so Debian's `elpa-yaml-mode` loads automatically and Eglot attaches `yaml-language-server` whenever you open a `.yaml`/`.yml` file:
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
  3. Open any module file with `emacs modules/rpi_40pin_host.yaml &` (or `emacs -nw modules/rpi_40pin_host.yaml` over SSH/terminal). In GUI mode, hover over keys/errors for schema tooltips; in terminal mode, use `C-h .` for docs, `M-x flymake-show-buffer-diagnostics` for the error list, and `Esc` then `Tab` for completion.
* **VS Code / VSCodium:** Install the Red Hat **YAML** extension; it honors the line-1 modeline automatically (or maps `modules/*.yaml` via `.vscode/settings.json`).
* **nano / Plain Terminal Workflow:** `nano` does not support LSP or JSON Schema. Edit normally and run the CLI validator after saving:
  ```bash
  python3 tools/validate_module.py --strict templates/module_template.yaml modules/
  ```

> **Why both JSON Schema and `validate_module.py`?** JSON Schema powers instant editor feedback (keys, types, enums, regexes), while `tools/validate_module.py` enforces checks JSON Schema cannot express: rejecting duplicate YAML keys, verifying internal `pin_map`/`power_domain`/`depends_on` cross-references, and validating SI unit ranges.
