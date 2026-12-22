#!/usr/bin/env python3
"""Validate hardware module YAML definitions for schema, units, and cross-links."""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections.abc import Hashable
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

try:
    import yaml
except ImportError:
    print(
        "PyYAML is required. On Debian install with: sudo apt install python3-yaml",
        file=sys.stderr,
    )
    sys.exit(2)


class UniqueKeySafeLoader(yaml.SafeLoader):
    """Safe YAML loader that rejects duplicate mapping keys."""


def _construct_mapping_no_duplicates(
    loader: yaml.SafeLoader, node: yaml.MappingNode, deep: bool = False
) -> dict[Any, Any]:
    mapping: dict[Any, Any] = {}
    for key_node, value_node in node.value:
        key = loader.construct_object(key_node, deep=deep)
        if not isinstance(key, Hashable):
            raise yaml.constructor.ConstructorError(
                "while constructing a mapping",
                node.start_mark,
                f"unhashable key {key!r} at line {key_node.start_mark.line + 1}",
                key_node.start_mark,
            )
        if key in mapping:
            raise yaml.constructor.ConstructorError(
                "while constructing a mapping",
                node.start_mark,
                f"duplicate key {key!r} at line {key_node.start_mark.line + 1}",
                key_node.start_mark,
            )
        mapping[key] = loader.construct_object(value_node, deep=deep)
    return mapping


UniqueKeySafeLoader.add_constructor(
    yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG,
    _construct_mapping_no_duplicates,
)

# Patterns & allowed vocabularies
ID_RE = re.compile(r"^[a-z][a-z0-9_]*$")
SCHEMA_VER_RE = re.compile(r"^\d+\.\d+(?:\.\d+)?$")
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$")
UNIT_RE = re.compile(
    r"^\s*([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)"
    r"\s*([pnumµkKMG]?)"
    r"\s*(V|A|Hz|F|H|ohm|ohms|Ω|W|mm|mil)?\s*$"
)
RANGE_SPLIT_RE = re.compile(r"\s*(?:\.\.|(?<=[0-9A-Za-zΩ])\s*-\s*)\s*")

SI_PREFIX = {
    "": 1.0,
    "p": 1e-12,
    "n": 1e-9,
    "u": 1e-6,
    "µ": 1e-6,
    "m": 1e-3,
    "k": 1e3,
    "K": 1e3,
    "M": 1e6,
    "G": 1e9,
}

REQUIRED_TOP_KEYS = {
    "schema_version",
    "module",
    "power_domains",
    "interfaces",
    "visual",
    "exports",
}
ALLOWED_TOP_KEYS = REQUIRED_TOP_KEYS | {
    "parameters",
    "physical_variants",
    "constraints",
    "changelog",
}
VALID_DOMAIN_DIRS = {"consumer", "provider", "passthrough", "bidirectional", "ground"}
VALID_IFACE_DIRS = {"input", "output", "bidirectional", "power", "ground"}
VALID_PARAM_TYPES = {"enum", "string", "number", "unit", "boolean"}
VALID_SIDES = {"top", "bottom", "left", "right"}
VALID_LIB_SOURCES = {"local", "standard", "hybrid"}
UI_ONLY_KEYS = {"color", "svg_icon", "pin_anchors", "canvas_pos"}


def parse_unit(value: Any) -> tuple[float, str] | None:
    if not isinstance(value, str):
        return None
    m = UNIT_RE.match(value)
    if not m:
        return None
    num_str, prefix, unit = m.groups()
    return float(num_str) * SI_PREFIX[prefix], unit or ""


def is_valid_unit_or_range(value: Any) -> tuple[bool, str]:
    if not isinstance(value, str) or not value.strip():
        return False, "expected non-empty unit string (e.g., '3.3V', '2.9V-5.5V')"
    parts = RANGE_SPLIT_RE.split(value.strip())
    if len(parts) == 1:
        parsed = parse_unit(parts[0])
        if parsed is None:
            return False, f"invalid unit format {value!r}"
        return True, ""
    if len(parts) == 2:
        low = parse_unit(parts[0])
        high = parse_unit(parts[1])
        if low is None or high is None:
            return False, f"invalid range format {value!r}"
        if low[1] and high[1] and low[1] != high[1]:
            return False, f"mismatched range units in {value!r}"
        if low[0] > high[0]:
            return False, f"range min exceeds max in {value!r}"
        return True, ""
    return False, f"malformed range {value!r}"


def is_real_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


@dataclass
class Issue:
    level: str  # "ERROR" or "WARNING"
    path: str
    message: str


class ModuleValidator:
    def __init__(self) -> None:
        self.errors: list[Issue] = []
        self.warnings: list[Issue] = []

    def error(self, path: str, message: str) -> None:
        self.errors.append(Issue("ERROR", path, message))

    def warn(self, path: str, message: str) -> None:
        self.warnings.append(Issue("WARNING", path, message))

    def validate(self, data: Any) -> bool:
        if not isinstance(data, dict):
            self.error("<root>", "YAML root must be a mapping (key: value object)")
            return False

        for req in sorted(REQUIRED_TOP_KEYS):
            if req not in data:
                self.error("<root>", f"missing required top-level key '{req}'")

        for key in data:
            if key not in ALLOWED_TOP_KEYS:
                self.warn(key, f"unknown top-level key '{key}'")

        self._check_schema_version(data.get("schema_version"))
        self._check_module(data.get("module"))
        domain_ids = self._check_power_domains(data.get("power_domains"))
        iface_ids, all_signals, required_signals = self._check_interfaces(
            data.get("interfaces"), domain_ids
        )
        variant_ids = self._check_physical_variants(
            data.get("physical_variants"), all_signals, required_signals
        )
        self._check_parameters(data.get("parameters"), variant_ids)
        self._check_visual(data.get("visual"), iface_ids)
        self._check_exports(data.get("exports"), all_signals, variant_ids)
        self._check_electrical_isolation(data)

        return len(self.errors) == 0

    def _check_schema_version(self, val: Any) -> None:
        if not isinstance(val, str) or not SCHEMA_VER_RE.match(val):
            self.error("schema_version", f"expected quoted 'MAJOR.MINOR' string, got {val!r}")

    def _check_module(self, mod: Any) -> None:
        if not isinstance(mod, dict):
            self.error("module", "must be a mapping")
            return
        mod_id = mod.get("id")
        if not isinstance(mod_id, str) or not ID_RE.match(mod_id):
            self.error("module.id", f"expected snake_case identifier, got {mod_id!r}")
        if not isinstance(mod.get("name"), str) or not mod["name"].strip():
            self.error("module.name", "must be a non-empty string")
        ver = mod.get("version")
        if not isinstance(ver, str) or not SEMVER_RE.match(ver):
            self.error("module.version", f"expected semantic version (e.g., '0.1.0'), got {ver!r}")
        if not isinstance(mod.get("category"), str) or not mod["category"].strip():
            self.warn("module.category", "recommended to set a non-empty category")
        upstream = mod.get("upstream")
        if upstream is not None and not isinstance(upstream, dict):
            self.error("module.upstream", "must be a mapping or null")

    def _check_power_domains(self, domains: Any) -> set[str]:
        if not isinstance(domains, dict) or not domains:
            self.error("power_domains", "must be a non-empty mapping")
            return set()
        valid_ids: set[str] = set()
        for dom_id, cfg in domains.items():
            p = f"power_domains.{dom_id}"
            if not isinstance(dom_id, str) or not ID_RE.match(dom_id):
                self.error(p, "domain id must be snake_case")
            if not isinstance(cfg, dict):
                self.error(p, "domain definition must be a mapping")
                continue
            valid_ids.add(dom_id)
            direction = cfg.get("direction")
            if direction not in VALID_DOMAIN_DIRS:
                self.error(f"{p}.direction", f"must be one of {sorted(VALID_DOMAIN_DIRS)}")
            for field in ("voltage", "nominal", "max_current"):
                if field in cfg:
                    ok, msg = is_valid_unit_or_range(cfg[field])
                    if not ok:
                        self.error(f"{p}.{field}", msg)
            if "voltage" not in cfg:
                self.error(f"{p}.voltage", "missing required voltage field")
        return valid_ids

    def _check_interfaces(
        self, interfaces: Any, domain_ids: set[str]
    ) -> tuple[set[str], set[str], set[str]]:
        if not isinstance(interfaces, dict) or not interfaces:
            self.error("interfaces", "must be a non-empty mapping")
            return set(), set(), set()

        iface_ids: set[str] = set()
        all_signals: set[str] = set()
        required_signals: set[str] = set()

        for iface_id, cfg in interfaces.items():
            p = f"interfaces.{iface_id}"
            if not isinstance(iface_id, str) or not ID_RE.match(iface_id):
                self.error(p, "interface id must be snake_case")
            if not isinstance(cfg, dict):
                self.error(p, "interface definition must be a mapping")
                continue
            iface_ids.add(iface_id)

            if not isinstance(cfg.get("protocol"), str) or not cfg["protocol"].strip():
                self.error(f"{p}.protocol", "must be a non-empty string")
            if cfg.get("direction") not in VALID_IFACE_DIRS:
                self.error(f"{p}.direction", f"must be one of {sorted(VALID_IFACE_DIRS)}")
            is_req = cfg.get("required")
            if not isinstance(is_req, bool):
                self.error(f"{p}.required", "must be a boolean (true/false)")

            dom = cfg.get("power_domain")
            if dom not in domain_ids and dom not in {"external", "none"}:
                self.error(
                    f"{p}.power_domain",
                    f"unknown power domain {dom!r} (defined: {sorted(domain_ids)})",
                )

            if "bus_speed" in cfg:
                ok, msg = is_valid_unit_or_range(cfg["bus_speed"])
                if not ok:
                    self.error(f"{p}.bus_speed", msg)

            signals = cfg.get("signals")
            if not isinstance(signals, dict) or not signals:
                self.error(f"{p}.signals", "must be a non-empty mapping of signal names")
                continue
            for sig_name, sig_cfg in signals.items():
                sp = f"{p}.signals.{sig_name}"
                if not isinstance(sig_name, str) or not ID_RE.match(sig_name):
                    self.error(sp, "signal name must be snake_case")
                if not isinstance(sig_cfg, dict) or not sig_cfg.get("role"):
                    self.warn(sp, "recommended to specify a signal 'role'")
                full_sig = f"{iface_id}.{sig_name}"
                all_signals.add(full_sig)
                if is_req is True:
                    required_signals.add(full_sig)

        return iface_ids, all_signals, required_signals

    def _check_physical_variants(
        self, variants: Any, all_signals: set[str], required_signals: set[str]
    ) -> set[str]:
        if variants is None:
            self.warn("physical_variants", "no physical_variants defined yet")
            return set()
        if not isinstance(variants, dict) or not variants:
            self.error("physical_variants", "must be a non-empty mapping")
            return set()

        variant_ids: set[str] = set()
        for var_id, cfg in variants.items():
            p = f"physical_variants.{var_id}"
            if not isinstance(var_id, str) or not ID_RE.match(var_id):
                self.error(p, "variant id must be snake_case")
            if not isinstance(cfg, dict):
                self.error(p, "variant definition must be a mapping")
                continue
            variant_ids.add(var_id)

            fp = cfg.get("kicad_footprint")
            if fp is not None and (not isinstance(fp, str) or ":" not in fp):
                self.warn(f"{p}.kicad_footprint", f"expected 'Library:Footprint' format, got {fp!r}")

            dims = cfg.get("dimensions_mm")
            if dims is not None:
                if not isinstance(dims, dict):
                    self.error(f"{p}.dimensions_mm", "must be a mapping with width/height")
                else:
                    for axis in ("width", "height"):
                        val = dims.get(axis)
                        if not is_real_number(val) or val <= 0:
                            self.error(f"{p}.dimensions_mm.{axis}", "must be a positive number")

            pin_map = cfg.get("pin_map")
            if not isinstance(pin_map, dict) or not pin_map:
                self.error(f"{p}.pin_map", "must be a non-empty mapping of pin -> interface.signal")
                continue

            seen_pins: set[str] = set()
            mapped_signals: set[str] = set()
            for pin, sig_ref in pin_map.items():
                pin_key = str(pin)
                if pin_key in seen_pins:
                    self.error(f"{p}.pin_map.{pin_key}", f"duplicate physical pin '{pin_key}'")
                seen_pins.add(pin_key)
                if not isinstance(sig_ref, str) or sig_ref not in all_signals:
                    self.error(
                        f"{p}.pin_map.{pin_key}",
                        f"unknown signal reference {sig_ref!r}",
                    )
                else:
                    mapped_signals.add(sig_ref)

            missing_req = sorted(required_signals - mapped_signals)
            if missing_req:
                self.warn(
                    f"{p}.pin_map",
                    f"variant omits required interface signal(s): {missing_req}",
                )

        return variant_ids

    def _check_parameters(self, params: Any, variant_ids: set[str]) -> None:
        if params is None:
            return
        if not isinstance(params, dict):
            self.error("parameters", "must be a mapping")
            return

        param_names = set(params.keys())
        for name, cfg in params.items():
            p = f"parameters.{name}"
            if not isinstance(cfg, dict):
                self.error(p, "parameter definition must be a mapping")
                continue
            ptype = cfg.get("type")
            if ptype not in VALID_PARAM_TYPES:
                self.error(f"{p}.type", f"must be one of {sorted(VALID_PARAM_TYPES)}")
                continue
            if "default" not in cfg:
                self.error(f"{p}.default", "missing required default value")
                continue

            default = cfg["default"]
            if ptype == "enum":
                opts = cfg.get("options")
                if not isinstance(opts, list) or not opts:
                    self.error(f"{p}.options", "enum requires a non-empty list of options")
                elif default not in opts:
                    self.error(f"{p}.default", f"default {default!r} not in options {opts!r}")
                if name == "physical_variant" and variant_ids and isinstance(opts, list):
                    for opt in opts:
                        if opt not in variant_ids:
                            self.error(
                                f"{p}.options",
                                f"option {opt!r} not defined in physical_variants",
                            )
            elif ptype == "boolean":
                if not isinstance(default, bool):
                    self.error(f"{p}.default", f"expected boolean, got {default!r}")
            elif ptype == "number":
                if not is_real_number(default):
                    self.error(f"{p}.default", f"expected number, got {default!r}")
                else:
                    if "min" in cfg and is_real_number(cfg["min"]) and default < cfg["min"]:
                        self.error(f"{p}.default", "default is below min")
                    if "max" in cfg and is_real_number(cfg["max"]) and default > cfg["max"]:
                        self.error(f"{p}.default", "default exceeds max")
            elif ptype == "unit":
                ok, msg = is_valid_unit_or_range(default)
                if not ok:
                    self.error(f"{p}.default", msg)
            elif ptype == "string":
                if not isinstance(default, str):
                    self.error(f"{p}.default", f"expected string, got {default!r}")

            depends = cfg.get("depends_on")
            if isinstance(depends, dict):
                for dep_key in depends:
                    if dep_key not in param_names:
                        self.error(
                            f"{p}.depends_on.{dep_key}",
                            f"references unknown parameter '{dep_key}'",
                        )

    def _check_visual(self, visual: Any, iface_ids: set[str]) -> None:
        if not isinstance(visual, dict):
            self.error("visual", "must be a mapping")
            return
        size = visual.get("size")
        if not isinstance(size, dict):
            self.error("visual.size", "must define numeric width and height")
        else:
            for axis in ("width", "height"):
                val = size.get(axis)
                if not is_real_number(val) or val <= 0:
                    self.error(f"visual.size.{axis}", "must be a positive number")

        anchors = visual.get("pin_anchors")
        if not isinstance(anchors, dict):
            self.error("visual.pin_anchors", "must be a mapping keyed by interface id")
            return

        for anchor_id, cfg in anchors.items():
            ap = f"visual.pin_anchors.{anchor_id}"
            if anchor_id not in iface_ids:
                self.error(ap, f"anchor references unknown interface '{anchor_id}'")
            if not isinstance(cfg, dict):
                self.error(ap, "anchor must be a mapping with side and offset")
                continue
            if cfg.get("side") not in VALID_SIDES:
                self.error(f"{ap}.side", f"must be one of {sorted(VALID_SIDES)}")
            offset = cfg.get("offset")
            if not is_real_number(offset) or not (0.0 <= float(offset) <= 1.0):
                self.error(f"{ap}.offset", "must be a number between 0.0 and 1.0")

        missing_anchors = sorted(iface_ids - set(anchors.keys()))
        if missing_anchors:
            self.warn("visual.pin_anchors", f"interface(s) missing canvas anchors: {missing_anchors}")

    def _check_exports(
        self, exports: Any, all_signals: set[str], variant_ids: set[str]
    ) -> None:
        if not isinstance(exports, dict):
            self.error("exports", "must be a mapping")
            return

        kicad = exports.get("kicad")
        if not isinstance(kicad, dict):
            self.error("exports.kicad", "must be a mapping")
        else:
            lib_src = kicad.get("lib_source")
            if lib_src not in VALID_LIB_SOURCES:
                self.error(
                    "exports.kicad.lib_source",
                    f"must be one of {sorted(VALID_LIB_SOURCES)}",
                )
            symbol = kicad.get("symbol")
            if not isinstance(symbol, str) or ":" not in symbol:
                self.warn("exports.kicad.symbol", f"expected 'Library:Symbol' format, got {symbol!r}")
            def_var = kicad.get("default_variant")
            if def_var is not None and variant_ids and def_var not in variant_ids:
                self.error(
                    "exports.kicad.default_variant",
                    f"references unknown physical variant {def_var!r}",
                )

        spice = exports.get("spice")
        if isinstance(spice, dict) and spice.get("enabled") is True:
            if not isinstance(spice.get("subckt_name"), str) or not spice["subckt_name"].strip():
                self.error("exports.spice.subckt_name", "required when SPICE export is enabled")
            pin_order = spice.get("pin_order")
            if not isinstance(pin_order, list) or not pin_order:
                self.error("exports.spice.pin_order", "must be a non-empty list of signals")
            else:
                for idx, sig_ref in enumerate(pin_order):
                    if sig_ref not in all_signals:
                        self.error(
                            f"exports.spice.pin_order[{idx}]",
                            f"unknown signal reference {sig_ref!r}",
                        )

    def _check_electrical_isolation(self, data: dict[str, Any]) -> None:
        for section in ("power_domains", "interfaces", "physical_variants", "exports"):
            if section in data:
                self._scan_for_ui_keys(data[section], section)

    def _scan_for_ui_keys(self, node: Any, path: str) -> None:
        if isinstance(node, dict):
            for k, v in node.items():
                kp = f"{path}.{k}"
                if k in UI_ONLY_KEYS:
                    self.warn(kp, f"UI-only key '{k}' belongs under 'visual', not '{path.split('.')[0]}'")
                self._scan_for_ui_keys(v, kp)
        elif isinstance(node, list):
            for idx, item in enumerate(node):
                self._scan_for_ui_keys(item, f"{path}[{idx}]")


def collect_yaml_files(targets: list[str]) -> list[Path]:
    files: list[Path] = []
    for raw in targets:
        p = Path(raw)
        if p.is_dir():
            files.extend(sorted(p.rglob("*.yaml")))
            files.extend(sorted(p.rglob("*.yml")))
        else:
            files.append(p)
    return files


def validate_file(path: Path) -> dict[str, Any]:
    try:
        raw_text = path.read_text(encoding="utf-8")
        data = yaml.load(raw_text, Loader=UniqueKeySafeLoader)
    except (OSError, yaml.YAMLError) as exc:
        return {
            "file": str(path),
            "valid": False,
            "errors": [asdict(Issue("ERROR", "<yaml>", str(exc)))],
            "warnings": [],
        }

    validator = ModuleValidator()
    is_valid = validator.validate(data)
    return {
        "file": str(path),
        "valid": is_valid,
        "errors": [asdict(i) for i in validator.errors],
        "warnings": [asdict(i) for i in validator.warnings],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate hardware module YAML files.")
    parser.add_argument("paths", nargs="+", help="YAML file(s) or directory paths to check")
    parser.add_argument("--strict", action="store_true", help="Treat warnings as failures")
    parser.add_argument("--json", action="store_true", help="Output results as JSON")
    args = parser.parse_args()

    files = collect_yaml_files(args.paths)
    if not files:
        print("No YAML files found.", file=sys.stderr)
        return 1

    results = [validate_file(f) for f in files]
    failed = any(
        (not r["valid"]) or (args.strict and bool(r["warnings"]))
        for r in results
    )

    if args.json:
        print(json.dumps(results, indent=2))
    else:
        for r in results:
            status = "PASS" if r["valid"] and (not args.strict or not r["warnings"]) else "FAIL"
            print(f"[{status}] {r['file']}")
            for err in r["errors"]:
                print(f"  ERROR   {err['path']}: {err['message']}")
            for warn in r["warnings"]:
                print(f"  WARNING {warn['path']}: {warn['message']}")

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())