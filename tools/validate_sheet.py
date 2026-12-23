#!/usr/bin/env python3
"""Validate schemablock sheet YAML files and enforce cross-module electrical rules."""

from __future__ import annotations

import argparse
import json
import math
import sys
from dataclasses import asdict
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

try:
    import yaml
except ImportError:
    print(
        "PyYAML is required. On Debian install with: sudo apt install python3-yaml",
        file=sys.stderr,
    )
    sys.exit(2)

from validate_module import (  # noqa: E402
    ID_RE,
    Issue,
    ModuleValidator,
    RANGE_SPLIT_RE,
    SCHEMA_VER_RE,
    SEMVER_RE,
    UniqueKeySafeLoader,
    is_real_number,
    parse_unit,
)

REQUIRED_SHEET_KEYS = {"schema_version", "sheet", "instances", "nets"}
ALLOWED_SHEET_KEYS = REQUIRED_SHEET_KEYS | {"notes", "changelog"}

UNIT_ALIASES = {
    "ohm": "Ω",
    "ohms": "Ω",
    "Ω": "Ω",
}


def normalize_unit_symbol(unit: str) -> str:
    """Normalize equivalent resistance unit labels to the canonical Ω symbol."""
    return UNIT_ALIASES.get(unit, unit)


def parse_unit_si(value: Any) -> tuple[float, str] | None:
    """Parse an SI unit string into (si_value, normalized_unit)."""
    parsed = parse_unit(value)
    if parsed is None:
        return None
    return parsed[0], normalize_unit_symbol(parsed[1])


def parse_unit_scale(unit_spec: str) -> tuple[float, str] | None:
    """Parse a bare unit spec like 'mA', 'kHz', or 'ohm' into (si_scale, base_unit)."""
    if not unit_spec:
        return 1.0, ""
    return parse_unit_si(f"1{unit_spec}")


def parse_unit_range_si(value: Any) -> tuple[float, float, str] | None:
    """Parse a single SI value or min..max / min-max range into (min_si, max_si, unit)."""
    if not isinstance(value, str) or not value.strip():
        return None
    parts = RANGE_SPLIT_RE.split(value.strip())
    if len(parts) == 1:
        parsed = parse_unit_si(parts[0])
        if parsed is None:
            return None
        return parsed[0], parsed[0], parsed[1]
    if len(parts) == 2:
        low = parse_unit_si(parts[0])
        high = parse_unit_si(parts[1])
        if low is None or high is None:
            return None
        u_low, u_high = low[1], high[1]
        if u_low and u_high and u_low != u_high:
            return None
        if low[0] > high[0]:
            return None
        return low[0], high[0], (u_low or u_high)
    return None


def format_si(value: float, unit: str) -> str:
    """Format an SI float value into a human-readable string with SI prefix."""
    abs_val = abs(value)
    if unit == "V":
        return f"{value:.2f}V"
    if abs_val >= 1e6:
        return f"{value / 1e6:.2f}M{unit}"
    if abs_val >= 1e3:
        return f"{value / 1e3:.2f}k{unit}"
    if abs_val == 0 or abs_val >= 1.0:
        return f"{value:.1f}{unit}"
    if abs_val >= 1e-3:
        return f"{value * 1e3:.1f}m{unit}"
    if abs_val >= 1e-6:
        return f"{value * 1e6:.1f}µ{unit}"
    return f"{value:g}{unit}"


def resolve_default_modules_dir() -> Path:
    """Resolve the default shared modules directory, preferring library/modules/."""
    repo_root = SCRIPT_DIR.parent
    library_modules = repo_root / "library" / "modules"
    if library_modules.is_dir():
        return library_modules
    # Graceful fallback while a repo is still using the legacy top-level modules/ layout
    legacy_modules = repo_root / "modules"
    if legacy_modules.is_dir():
        return legacy_modules
    return library_modules


def find_project_local_modules_dir(sheet_path: Path) -> Path | None:
    """Locate projects/<name>/local_modules/ relative to a sheet YAML path, if present."""
    resolved = sheet_path.resolve()
    search_dir = resolved if resolved.is_dir() else resolved.parent

    for parent in (search_dir, *search_dir.parents):
        # Standard layout: projects/<name>/sheets/<sheet>.yaml -> projects/<name>/local_modules/
        if parent.name == "sheets":
            candidate = parent.parent / "local_modules"
            if candidate.is_dir():
                return candidate
        # Direct project root marker (e.g., sheet placed next to project.json)
        if (parent / "project.json").is_file() and (parent / "local_modules").is_dir():
            return parent / "local_modules"
        # Stop climbing once we reach the repository root
        if (parent / "library").is_dir() and (parent / "projects").is_dir():
            break
    return None


def load_module_library(modules_dir: Path) -> tuple[dict[str, dict[str, Any]], dict[str, Path]]:
    """Load all module YAML definitions recursively from a single directory."""
    modules: dict[str, dict[str, Any]] = {}
    paths: dict[str, Path] = {}
    if not modules_dir.is_dir():
        return modules, paths
    for ext in ("*.yaml", "*.yml"):
        for path in sorted(modules_dir.rglob(ext)):
            try:
                data = yaml.load(path.read_text(encoding="utf-8"), Loader=UniqueKeySafeLoader)
            except (OSError, yaml.YAMLError):
                continue
            if isinstance(data, dict) and isinstance(data.get("module"), dict):
                mod_id = data["module"].get("id")
                if isinstance(mod_id, str):
                    modules[mod_id] = data
                    paths[mod_id] = path
    return modules, paths


def merge_module_libraries(
    base_modules: dict[str, dict[str, Any]],
    base_paths: dict[str, Path],
    override_dir: Path | None,
) -> tuple[dict[str, dict[str, Any]], dict[str, Path]]:
    """Overlay project-local module overrides on top of the shared library."""
    if override_dir is None or not override_dir.is_dir():
        return base_modules, base_paths
    local_modules, local_paths = load_module_library(override_dir)
    if not local_modules:
        return base_modules, base_paths
    # Local module definitions override any shared library module with the same module.id
    return {**base_modules, **local_modules}, {**base_paths, **local_paths}


class SheetValidator:
    """Validates a single SchemaBlock sheet against resolved module definitions."""

    def __init__(self, modules: dict[str, dict[str, Any]], module_paths: dict[str, Path]) -> None:
        self.modules = modules
        self.module_paths = module_paths
        self.errors: list[Issue] = []
        self.warnings: list[Issue] = []
        self._validated_modules: set[str] = set()

    def error(self, path: str, message: str) -> None:
        self.errors.append(Issue("ERROR", path, message))

    def warn(self, path: str, message: str) -> None:
        self.warnings.append(Issue("WARNING", path, message))

    def emit(self, severity: str, path: str, message: str) -> None:
        if severity == "error":
            self.error(path, message)
        else:
            self.warn(path, message)

    def validate(self, data: Any) -> bool:
        if not isinstance(data, dict):
            self.error("<root>", "sheet YAML root must be a mapping")
            return False

        for req in sorted(REQUIRED_SHEET_KEYS):
            if req not in data:
                self.error("<root>", f"missing required top-level key '{req}'")
        for key in data:
            if key not in ALLOWED_SHEET_KEYS:
                self.warn(key, f"unknown top-level key '{key}'")

        self._check_header(data)
        instances = self._check_instances(data.get("instances"))
        nets = self._check_nets(data.get("nets"), instances)

        if instances:
            self._check_canvas_layout(instances)
        if instances and nets:
            effective_domains = self._check_power_nets(nets, instances)
            self._check_unconnected_power_consumers(nets, instances)
            self._check_signal_nets(nets, instances, effective_domains)
            self._check_reserved_interfaces(nets, instances)

        return len(self.errors) == 0

    def _check_header(self, data: dict[str, Any]) -> None:
        sver = data.get("schema_version")
        if not isinstance(sver, str) or not SCHEMA_VER_RE.match(sver):
            self.error("schema_version", f"expected quoted 'MAJOR.MINOR' string, got {sver!r}")

        sheet = data.get("sheet")
        if not isinstance(sheet, dict):
            self.error("sheet", "must be a mapping")
            return
        sid = sheet.get("id")
        if not isinstance(sid, str) or not ID_RE.match(sid):
            self.error("sheet.id", f"expected snake_case identifier, got {sid!r}")
        if not isinstance(sheet.get("name"), str) or not sheet["name"].strip():
            self.error("sheet.name", "must be a non-empty string")
        ver = sheet.get("version")
        if not isinstance(ver, str) or not SEMVER_RE.match(ver):
            self.error("sheet.version", f"expected semantic version (e.g., '0.1.0'), got {ver!r}")

    def _validate_referenced_module(self, mod_id: str, path: str) -> dict[str, Any] | None:
        if mod_id not in self.modules:
            self.error(path, f"unknown module '{mod_id}' (available: {sorted(self.modules)})")
            return None
        mod_data = self.modules[mod_id]
        if mod_id not in self._validated_modules:
            mv = ModuleValidator()
            if not mv.validate(mod_data):
                self.error(
                    path,
                    f"referenced module '{mod_id}' failed module validation "
                    f"({self.module_paths.get(mod_id)})",
                )
            self._validated_modules.add(mod_id)
        return mod_data

    def _resolve_param(
        self,
        param_name: str,
        param_def: dict[str, Any],
        raw_val: Any,
        path: str,
    ) -> dict[str, Any]:
        """Validate a parameter value and return {'raw', 'si_value', 'unit'}."""
        ptype = param_def.get("type")
        declared_unit = param_def.get("unit", "")
        scale_info = parse_unit_scale(declared_unit) if declared_unit else (1.0, "")
        scale = scale_info[0] if scale_info else 1.0
        base_unit = scale_info[1] if scale_info else ""

        if ptype == "boolean":
            if not isinstance(raw_val, bool):
                self.error(path, f"expected boolean for '{param_name}', got {raw_val!r}")
            return {"raw": raw_val, "si_value": None, "unit": ""}

        if ptype == "string":
            if not isinstance(raw_val, str):
                self.error(path, f"expected string for '{param_name}', got {raw_val!r}")
            return {"raw": raw_val, "si_value": None, "unit": ""}

        if ptype == "number":
            if is_real_number(raw_val):
                native_val = float(raw_val)
                si_val = native_val * scale
            elif isinstance(raw_val, str):
                parsed = parse_unit_si(raw_val)
                if parsed is None:
                    self.error(path, f"invalid numeric/unit override {raw_val!r} for '{param_name}'")
                    return {"raw": raw_val, "si_value": None, "unit": base_unit}
                si_val, got_unit = parsed
                if base_unit and got_unit and got_unit != base_unit:
                    self.error(
                        path,
                        f"incompatible unit '{got_unit}' in {raw_val!r} for '{param_name}' "
                        f"(expected '{base_unit}')",
                    )
                    return {"raw": raw_val, "si_value": None, "unit": base_unit}
                native_val = si_val / scale
            else:
                self.error(path, f"expected number or compatible unit string, got {raw_val!r}")
                return {"raw": raw_val, "si_value": None, "unit": base_unit}

            if "min" in param_def and is_real_number(param_def["min"]) and native_val < param_def["min"]:
                self.error(
                    path,
                    f"value {raw_val!r} ({native_val:g}{declared_unit}) is below min "
                    f"{param_def['min']}{declared_unit}",
                )
            if "max" in param_def and is_real_number(param_def["max"]) and native_val > param_def["max"]:
                self.error(
                    path,
                    f"value {raw_val!r} ({native_val:g}{declared_unit}) exceeds max "
                    f"{param_def['max']}{declared_unit}",
                )
            return {"raw": raw_val, "si_value": si_val, "unit": base_unit}

        if ptype == "unit":
            default_parsed = parse_unit_si(param_def.get("default"))
            expected_unit = default_parsed[1] if default_parsed else base_unit
            if isinstance(raw_val, str):
                parsed = parse_unit_si(raw_val)
                if parsed is None:
                    self.error(path, f"invalid unit value {raw_val!r} for '{param_name}'")
                    return {"raw": raw_val, "si_value": None, "unit": expected_unit}
                si_val, got_unit = parsed
                if expected_unit and got_unit and got_unit != expected_unit:
                    self.error(
                        path,
                        f"incompatible unit '{got_unit}' in {raw_val!r} for '{param_name}' "
                        f"(expected '{expected_unit}')",
                    )
                return {"raw": raw_val, "si_value": si_val, "unit": got_unit or expected_unit}
            if is_real_number(raw_val) and declared_unit:
                return {"raw": raw_val, "si_value": float(raw_val) * scale, "unit": base_unit}
            self.error(path, f"expected SI unit string for '{param_name}', got {raw_val!r}")
            return {"raw": raw_val, "si_value": None, "unit": expected_unit}

        if ptype == "enum":
            opts = param_def.get("options", [])
            if raw_val in opts:
                si_val = float(raw_val) * scale if is_real_number(raw_val) else None
                return {"raw": raw_val, "si_value": si_val, "unit": base_unit}
            # Allow compatible unit-string overrides for numeric enums with a declared unit
            if isinstance(raw_val, str) and declared_unit:
                parsed = parse_unit_si(raw_val)
                if parsed is not None:
                    si_val, got_unit = parsed
                    if base_unit and got_unit and got_unit != base_unit:
                        self.error(
                            path,
                            f"incompatible unit '{got_unit}' in {raw_val!r} for '{param_name}' "
                            f"(expected '{base_unit}')",
                        )
                        return {"raw": raw_val, "si_value": None, "unit": base_unit}
                    native_val = si_val / scale
                    for opt in opts:
                        if is_real_number(opt) and math.isclose(float(opt), native_val, rel_tol=1e-9):
                            return {"raw": opt, "si_value": si_val, "unit": base_unit}
            self.error(path, f"value {raw_val!r} not in allowed options {opts!r}")
            return {"raw": raw_val, "si_value": None, "unit": base_unit}

        return {"raw": raw_val, "si_value": None, "unit": ""}

    def _check_instances(self, raw_instances: Any) -> dict[str, dict[str, Any]]:
        if not isinstance(raw_instances, dict):
            self.error("instances", "must be a mapping of instance_id -> definition")
            return {}
        if not raw_instances:
            self.warn("instances", "sheet has no instances yet (blank draft)")
            return {}

        resolved: dict[str, dict[str, Any]] = {}
        for inst_id, cfg in raw_instances.items():
            p = f"instances.{inst_id}"
            if not isinstance(inst_id, str) or not ID_RE.match(inst_id):
                self.error(p, "instance id must be snake_case")
            if not isinstance(cfg, dict):
                self.error(p, "instance definition must be a mapping")
                continue

            mod_id = cfg.get("module")
            if not isinstance(mod_id, str) or not mod_id.strip():
                self.error(f"{p}.module", "missing required module id")
                continue
            mod_data = self._validate_referenced_module(mod_id, f"{p}.module")
            if mod_data is None:
                continue

            mod_params = mod_data.get("parameters") or {}
            overrides = cfg.get("parameters") or {}
            if not isinstance(overrides, dict):
                self.error(f"{p}.parameters", "must be a mapping")
                overrides = {}

            for param_name in overrides:
                if param_name not in mod_params:
                    self.error(
                        f"{p}.parameters.{param_name}",
                        f"unknown parameter '{param_name}' for module '{mod_id}'",
                    )

            effective_params: dict[str, dict[str, Any]] = {}
            for param_name, param_def in mod_params.items():
                if param_name in overrides:
                    val = overrides[param_name]
                    path = f"{p}.parameters.{param_name}"
                else:
                    val = param_def.get("default")
                    path = f"{p}.parameters.{param_name} (default)"
                effective_params[param_name] = self._resolve_param(param_name, param_def, val, path)

            variants = mod_data.get("physical_variants") or {}
            chosen_variant = cfg.get("variant")
            if (
                chosen_variant is not None
                and "physical_variant" in overrides
                and "physical_variant" in effective_params
                and chosen_variant != effective_params["physical_variant"]["raw"]
            ):
                self.error(
                    f"{p}.variant",
                    f"variant {chosen_variant!r} conflicts with parameters.physical_variant "
                    f"{effective_params['physical_variant']['raw']!r}",
                )
            if chosen_variant is None and "physical_variant" in effective_params:
                chosen_variant = effective_params["physical_variant"]["raw"]
            if chosen_variant is None:
                chosen_variant = (mod_data.get("exports", {}).get("kicad", {}) or {}).get(
                    "default_variant"
                )
            if chosen_variant is not None and variants and chosen_variant not in variants:
                self.error(
                    f"{p}.variant",
                    f"unknown physical variant {chosen_variant!r} for module '{mod_id}' "
                    f"(available: {sorted(variants)})",
                )

            canvas_pos = cfg.get("canvas_pos")
            parsed_pos: tuple[float, float] | None = None
            if canvas_pos is not None:
                if not isinstance(canvas_pos, dict):
                    self.error(f"{p}.canvas_pos", "must be a mapping with numeric 'x' and 'y'")
                else:
                    cx, cy = canvas_pos.get("x"), canvas_pos.get("y")
                    if not is_real_number(cx) or not is_real_number(cy):
                        self.error(f"{p}.canvas_pos", "must specify numeric 'x' and 'y'")
                    else:
                        parsed_pos = (float(cx), float(cy))

            resolved[inst_id] = {
                "id": inst_id,
                "module_id": mod_id,
                "module": mod_data,
                "variant": chosen_variant,
                "params": effective_params,
                "canvas_pos": parsed_pos,
            }
        return resolved

    def _check_canvas_layout(self, instances: dict[str, dict[str, Any]]) -> None:
        """Warn when two instances' UI canvas bounding boxes overlap."""
        boxes: list[tuple[str, float, float, float, float]] = []
        for inst_id, inst in instances.items():
            pos = inst.get("canvas_pos")
            if pos is None:
                continue
            size = (inst["module"].get("visual") or {}).get("size") or {}
            w, h = size.get("width"), size.get("height")
            if not is_real_number(w) or not is_real_number(h):
                continue
            x, y = pos
            boxes.append((inst_id, x, y, x + float(w), y + float(h)))

        for i in range(len(boxes)):
            id_a, ax1, ay1, ax2, ay2 = boxes[i]
            for j in range(i + 1, len(boxes)):
                id_b, bx1, by1, bx2, by2 = boxes[j]
                overlap_x = min(ax2, bx2) - max(ax1, bx1)
                overlap_y = min(ay2, by2) - max(ay1, by1)
                if overlap_x > 0 and overlap_y > 0:
                    self.warn(
                        f"instances.{id_b}.canvas_pos",
                        f"canvas bounding box of '{id_b}' "
                        f"({bx1:g},{by1:g} -> {bx2:g},{by2:g}) overlaps '{id_a}' "
                        f"({ax1:g},{ay1:g} -> {ax2:g},{ay2:g})",
                    )

    def _check_nets(
        self, raw_nets: Any, instances: dict[str, dict[str, Any]]
    ) -> dict[str, list[tuple[str, str]]]:
        if not isinstance(raw_nets, dict):
            self.error("nets", "must be a mapping of net_id -> definition")
            return {}
        if not raw_nets:
            self.warn("nets", "sheet has no nets yet (unwired draft)")
            return {}

        resolved_nets: dict[str, list[tuple[str, str]]] = {}
        iface_usage: dict[tuple[str, str], list[str]] = {}

        for net_id, cfg in raw_nets.items():
            p = f"nets.{net_id}"
            if not isinstance(net_id, str) or not ID_RE.match(net_id):
                self.error(p, "net id must be snake_case")
            if not isinstance(cfg, dict):
                self.error(p, "net definition must be a mapping")
                continue

            endpoints = cfg.get("endpoints")
            if not isinstance(endpoints, list) or not endpoints:
                self.error(f"{p}.endpoints", "must be a non-empty list of 'instance.interface'")
                continue

            parsed_eps: list[tuple[str, str]] = []
            seen_eps: set[tuple[str, str]] = set()
            for idx, ep in enumerate(endpoints):
                ep_path = f"{p}.endpoints[{idx}]"
                if not isinstance(ep, str) or ep.count(".") != 1:
                    self.error(ep_path, f"expected 'instance.interface', got {ep!r}")
                    continue
                inst_id, iface_id = ep.split(".", 1)
                if inst_id not in instances:
                    self.error(ep_path, f"unknown instance '{inst_id}'")
                    continue
                ifaces = instances[inst_id]["module"].get("interfaces", {})
                if iface_id not in ifaces:
                    self.error(
                        ep_path,
                        f"unknown interface '{iface_id}' on instance '{inst_id}' "
                        f"(module '{instances[inst_id]['module_id']}')",
                    )
                    continue
                pair = (inst_id, iface_id)
                if pair in seen_eps:
                    self.error(ep_path, f"duplicate endpoint '{ep}' in net '{net_id}'")
                    continue
                seen_eps.add(pair)
                parsed_eps.append(pair)
                iface_usage.setdefault(pair, []).append(net_id)

            if len(parsed_eps) < 2:
                self.warn(f"{p}.endpoints", "net has fewer than 2 valid endpoints (unconnected)")
            resolved_nets[net_id] = parsed_eps

        for (inst_id, iface_id), net_list in iface_usage.items():
            if len(net_list) > 1:
                iface_cfg = instances[inst_id]["module"]["interfaces"][iface_id]
                allow_mult = (iface_cfg.get("connection_rules") or {}).get("allow_multiple", True)
                if allow_mult is False:
                    self.error(
                        f"instances.{inst_id}.{iface_id}",
                        f"interface does not allow multiple connections (used in nets: {net_list})",
                    )

        return resolved_nets

    def _get_domain_voltage_info(
        self, inst: dict[str, Any], dom_id: str
    ) -> tuple[float, float, float] | None:
        dom = inst["module"].get("power_domains", {}).get(dom_id)
        if not isinstance(dom, dict):
            return None
        v_range = parse_unit_range_si(dom.get("voltage"))
        if v_range is None:
            return None
        v_min, v_max, _ = v_range
        nom_parsed = parse_unit_si(dom.get("nominal")) if "nominal" in dom else None
        v_nom = nom_parsed[0] if nom_parsed else (v_min + v_max) / 2.0
        return v_min, v_max, v_nom

    def _get_domain_current_a(self, inst: dict[str, Any], dom_id: str) -> float | None:
        dom = inst["module"].get("power_domains", {}).get(dom_id)
        if not isinstance(dom, dict):
            return None
        param_name = dom.get("max_current_param")
        if param_name and param_name in inst["params"]:
            si_val = inst["params"][param_name].get("si_value")
            if si_val is not None:
                return float(si_val)
        if "max_current" in dom:
            parsed = parse_unit_si(dom["max_current"])
            if parsed is not None:
                return parsed[0]
        return None

    def _check_power_nets(
        self,
        nets: dict[str, list[tuple[str, str]]],
        instances: dict[str, dict[str, Any]],
    ) -> dict[tuple[str, str], dict[str, Any]]:
        """Validate power_rail nets and return effective operating voltage per (inst_id, dom_id)."""
        effective_domains: dict[tuple[str, str], dict[str, Any]] = {}

        for net_id, endpoints in nets.items():
            if not endpoints:
                continue
            protocols = {
                instances[i]["module"]["interfaces"][iface]["protocol"]
                for i, iface in endpoints
            }
            if "power_rail" not in protocols:
                continue

            if len(protocols) > 1:
                self.error(
                    f"nets.{net_id}",
                    f"protocol mismatch on power net: mixed {sorted(protocols)}",
                )
                continue

            directions = {
                instances[i]["module"]["interfaces"][iface]["direction"]
                for i, iface in endpoints
            }
            if "ground" in directions and "power" in directions:
                self.error(
                    f"nets.{net_id}",
                    "power-to-ground short: net connects both 'power' and 'ground' interfaces",
                )
                continue

            if directions == {"ground"}:
                continue

            providers: list[tuple[str, str, str]] = []
            consumers: list[tuple[str, str, str]] = []
            for inst_id, iface_id in endpoints:
                iface_cfg = instances[inst_id]["module"]["interfaces"][iface_id]
                dom_id = iface_cfg["power_domain"]
                dom_cfg = instances[inst_id]["module"]["power_domains"].get(dom_id, {})
                dom_dir = dom_cfg.get("direction")
                if dom_dir == "provider":
                    providers.append((inst_id, iface_id, dom_id))
                elif dom_dir == "consumer":
                    consumers.append((inst_id, iface_id, dom_id))

            if len(providers) > 1:
                prov_names = [f"{i}.{f}" for i, f, _ in providers]
                self.error(
                    f"nets.{net_id}",
                    f"multiple power providers shorted on the same rail: {prov_names}",
                )
                continue
            if len(providers) == 0:
                self.warn(f"nets.{net_id}", "power rail net has no provider source")
                continue

            prov_inst_id, prov_iface_id, prov_dom_id = providers[0]
            prov_inst = instances[prov_inst_id]
            prov_v = self._get_domain_voltage_info(prov_inst, prov_dom_id)
            if prov_v is None:
                continue
            prov_min, prov_max, prov_nom = prov_v

            effective_domains[(prov_inst_id, prov_dom_id)] = {
                "min": prov_min,
                "max": prov_max,
                "nom": prov_nom,
                "source_net": net_id,
                "source_endpoint": f"{prov_inst_id}.{prov_iface_id}",
            }

            total_load_a = 0.0
            load_details: list[str] = []

            for cons_inst_id, cons_iface_id, cons_dom_id in consumers:
                cons_inst = instances[cons_inst_id]
                cons_v = self._get_domain_voltage_info(cons_inst, cons_dom_id)
                if cons_v is not None:
                    cons_min, cons_max, _ = cons_v
                    if prov_min < cons_min - 1e-9 or prov_max > cons_max + 1e-9:
                        self.error(
                            f"nets.{net_id}",
                            f"rail voltage mismatch: {prov_inst_id}.{prov_iface_id} provides "
                            f"{format_si(prov_min, 'V')}-{format_si(prov_max, 'V')}, outside "
                            f"{cons_inst_id}.{cons_iface_id} accepted range "
                            f"{format_si(cons_min, 'V')}-{format_si(cons_max, 'V')}",
                        )
                effective_domains[(cons_inst_id, cons_dom_id)] = {
                    "min": prov_min,
                    "max": prov_max,
                    "nom": prov_nom,
                    "source_net": net_id,
                    "source_endpoint": f"{prov_inst_id}.{prov_iface_id}",
                }

                cons_curr = self._get_domain_current_a(cons_inst, cons_dom_id)
                if cons_curr is not None:
                    total_load_a += cons_curr
                    load_details.append(f"{cons_inst_id}.{cons_dom_id}={format_si(cons_curr, 'A')}")

            prov_budget_a = self._get_domain_current_a(prov_inst, prov_dom_id)
            if prov_budget_a is not None and total_load_a > prov_budget_a + 1e-12:
                self.error(
                    f"nets.{net_id}",
                    f"current budget exceeded on {prov_inst_id}.{prov_iface_id}: "
                    f"total load {format_si(total_load_a, 'A')} ({', '.join(load_details)}) "
                    f"exceeds budget {format_si(prov_budget_a, 'A')}",
                )

        return effective_domains

    def _check_unconnected_power_consumers(
        self,
        nets: dict[str, list[tuple[str, str]]],
        instances: dict[str, dict[str, Any]],
    ) -> None:
        connected = {ep for eps in nets.values() for ep in eps}
        for inst_id, inst in instances.items():
            domains = inst["module"].get("power_domains", {})
            has_consumer_domain = any(
                d.get("direction") == "consumer" for d in domains.values()
            )
            if not has_consumer_domain:
                continue
            for iface_id, iface_cfg in inst["module"].get("interfaces", {}).items():
                if iface_cfg.get("protocol") != "power_rail" or not iface_cfg.get("required"):
                    continue
                if (inst_id, iface_id) not in connected:
                    self.warn(
                        f"instances.{inst_id}.{iface_id}",
                        "required power/ground interface is not connected to any net",
                    )

    def _effective_voltage_for_interface(
        self,
        inst_id: str,
        iface_id: str,
        instances: dict[str, dict[str, Any]],
        effective_domains: dict[tuple[str, str], dict[str, Any]],
    ) -> tuple[float, float, float, float, float] | None:
        """Return (op_min, op_max, op_nom, dom_min, dom_max) for an interface."""
        inst = instances[inst_id]
        dom_id = inst["module"]["interfaces"][iface_id].get("power_domain")
        if dom_id in (None, "external", "none"):
            return None
        dom_v = self._get_domain_voltage_info(inst, dom_id)
        if dom_v is None:
            return None
        dom_min, dom_max, dom_nom = dom_v
        eff = effective_domains.get((inst_id, dom_id))
        if eff is not None:
            return eff["min"], eff["max"], eff["nom"], dom_min, dom_max
        return dom_min, dom_max, dom_nom, dom_min, dom_max

    def _is_five_volt_tolerant(self, inst: dict[str, Any], iface_cfg: dict[str, Any]) -> bool | None:
        if "five_volt_tolerant" in iface_cfg:
            return bool(iface_cfg["five_volt_tolerant"])
        if "five_volt_tolerant" in inst["module"].get("module", {}):
            return bool(inst["module"]["module"]["five_volt_tolerant"])
        return None

    def _check_signal_nets(
        self,
        nets: dict[str, list[tuple[str, str]]],
        instances: dict[str, dict[str, Any]],
        effective_domains: dict[tuple[str, str], dict[str, Any]],
    ) -> None:
        for net_id, endpoints in nets.items():
            if not endpoints:
                continue
            protocols = {
                instances[i]["module"]["interfaces"][iface]["protocol"]
                for i, iface in endpoints
            }
            if "power_rail" in protocols:
                continue

            if len(protocols) > 1:
                self.error(
                    f"nets.{net_id}",
                    f"protocol mismatch on signal net: mixed {sorted(protocols)}",
                )
                continue

            protocol = next(iter(protocols))

            # Pairwise voltage compatibility checks
            for idx_a in range(len(endpoints)):
                for idx_b in range(idx_a + 1, len(endpoints)):
                    self._check_interface_voltage_pair(
                        net_id, endpoints[idx_a], endpoints[idx_b], instances, effective_domains
                    )

            # Shared-bus unique parameter constraints (e.g., I2C addresses)
            self._check_unique_bus_params(net_id, endpoints, instances)

            # I2C-specific pull-up resistance & pull-up rail checks
            if protocol == "i2c":
                self._check_i2c_pullups(net_id, endpoints, instances, effective_domains)

    def _check_interface_voltage_pair(
        self,
        net_id: str,
        ep_a: tuple[str, str],
        ep_b: tuple[str, str],
        instances: dict[str, dict[str, Any]],
        effective_domains: dict[tuple[str, str], dict[str, Any]],
    ) -> None:
        va = self._effective_voltage_for_interface(ep_a[0], ep_a[1], instances, effective_domains)
        vb = self._effective_voltage_for_interface(ep_b[0], ep_b[1], instances, effective_domains)
        if va is None or vb is None:
            return

        op_min_a, op_max_a, op_nom_a, dom_min_a, dom_max_a = va
        op_min_b, op_max_b, op_nom_b, dom_min_b, dom_max_b = vb

        inst_a = instances[ep_a[0]]
        inst_b = instances[ep_b[0]]
        iface_a = inst_a["module"]["interfaces"][ep_a[1]]
        iface_b = inst_b["module"]["interfaces"][ep_b[1]]

        fvt_a = self._is_five_volt_tolerant(inst_a, iface_a)
        fvt_b = self._is_five_volt_tolerant(inst_b, iface_b)

        max_allowed_a = max(dom_max_a, 5.25) if fvt_a is True else dom_max_a
        max_allowed_b = max(dom_max_b, 5.25) if fvt_b is True else dom_max_b

        if op_max_a > max_allowed_b + 1e-9:
            self.error(
                f"nets.{net_id}",
                f"logic voltage violation: {ep_a[0]}.{ep_a[1]} operates at "
                f"{format_si(op_nom_a, 'V')} ({format_si(op_min_a, 'V')}-{format_si(op_max_a, 'V')}), "
                f"exceeding {ep_b[0]}.{ep_b[1]} maximum {format_si(max_allowed_b, 'V')}",
            )
            return

        if op_max_b > max_allowed_a + 1e-9:
            self.error(
                f"nets.{net_id}",
                f"logic voltage violation: {ep_b[0]}.{ep_b[1]} operates at "
                f"{format_si(op_nom_b, 'V')} ({format_si(op_min_b, 'V')}-{format_si(op_max_b, 'V')}), "
                f"exceeding {ep_a[0]}.{ep_a[1]} maximum {format_si(max_allowed_a, 'V')}",
            )
            return

        if op_max_a < dom_min_b - 1e-9 or op_max_b < dom_min_a - 1e-9:
            self.error(
                f"nets.{net_id}",
                f"logic voltage mismatch between {ep_a[0]}.{ep_a[1]} ({format_si(op_nom_a, 'V')}) "
                f"and {ep_b[0]}.{ep_b[1]} ({format_si(op_nom_b, 'V')})",
            )

    def _check_unique_bus_params(
        self,
        net_id: str,
        endpoints: list[tuple[str, str]],
        instances: dict[str, dict[str, Any]],
    ) -> None:
        watched_params: dict[str, tuple[str, str]] = {}
        for inst_id, iface_id in endpoints:
            constraints = instances[inst_id]["module"].get("constraints") or []
            for c in constraints:
                if (
                    c.get("type") == "unique_param_on_shared_bus"
                    and c.get("interface") == iface_id
                    and c.get("param")
                ):
                    watched_params[c["param"]] = (
                        c.get("severity", "error"),
                        c.get("message", f"Duplicate '{c['param']}' on shared bus."),
                    )

        for param_name, (severity, message) in watched_params.items():
            seen: dict[Any, list[str]] = {}
            for inst_id, iface_id in endpoints:
                params = instances[inst_id]["params"]
                if param_name in params:
                    val = params[param_name]["raw"]
                    seen.setdefault(val, []).append(f"{inst_id}.{iface_id}")
            for val, eps in seen.items():
                if len(eps) > 1:
                    self.emit(
                        severity,
                        f"nets.{net_id}",
                        f"duplicate {param_name}={val!r} on {eps}: {message}",
                    )

    def _check_i2c_pullups(
        self,
        net_id: str,
        endpoints: list[tuple[str, str]],
        instances: dict[str, dict[str, Any]],
        effective_domains: dict[tuple[str, str], dict[str, Any]],
    ) -> None:
        pullups: list[tuple[str, float, float | None]] = []
        requires_pullups = False
        min_constraints: list[tuple[float, str, str]] = []

        for inst_id, iface_id in endpoints:
            inst = instances[inst_id]
            iface_cfg = inst["module"]["interfaces"][iface_id]
            if (iface_cfg.get("connection_rules") or {}).get("requires_pullups"):
                requires_pullups = True

            # 1. Fixed/internal pull-up declared on the interface
            internal = iface_cfg.get("internal_pullup")
            if isinstance(internal, dict) and internal.get("present") is True:
                r_param = internal.get("resistance_param")
                r_ohms = None
                if r_param and r_param in inst["params"]:
                    r_ohms = inst["params"][r_param].get("si_value")
                rail_dom = internal.get("rail") or iface_cfg.get("power_domain")
                rail_v = None
                if rail_dom:
                    eff = effective_domains.get((inst_id, rail_dom))
                    if eff:
                        rail_v = eff["max"]
                    else:
                        dv = self._get_domain_voltage_info(inst, rail_dom)
                        rail_v = dv[1] if dv else None
                if r_ohms and r_ohms > 0:
                    pullups.append((f"{inst_id}.{iface_id}(internal)", float(r_ohms), rail_v))

            # 2. Parameter-controlled on-block I2C pull-up
            params = inst["params"]
            if (
                "i2c_pullup_enabled" in params
                and params["i2c_pullup_enabled"]["raw"] is True
                and "i2c_pullup_resistance" in params
            ):
                r_ohms = params["i2c_pullup_resistance"].get("si_value")
                v_info = self._effective_voltage_for_interface(
                    inst_id, iface_id, instances, effective_domains
                )
                rail_v = v_info[1] if v_info else None
                if r_ohms and r_ohms > 0:
                    pullups.append((f"{inst_id}.{iface_id}", float(r_ohms), rail_v))

            # 3. Collect min_parallel_pullup constraints
            for c in inst["module"].get("constraints") or []:
                if c.get("type") == "min_parallel_pullup" and c.get("interface") == iface_id:
                    min_r = parse_unit_si(c.get("min_resistance"))
                    if min_r is not None:
                        min_constraints.append(
                            (min_r[0], c.get("severity", "warning"), c.get("message", ""))
                        )

        if not pullups:
            if requires_pullups:
                self.warn(
                    f"nets.{net_id}",
                    "I2C bus requires pull-up resistors, but none are enabled on connected blocks",
                )
            return

        inv_sum = sum(1.0 / r for _, r, _ in pullups)
        r_parallel = 1.0 / inv_sum
        breakdown = " || ".join(f"{src}={format_si(r, 'Ω')}" for src, r, _ in pullups)

        for min_r, severity, _ in min_constraints:
            if r_parallel < min_r - 1e-9:
                self.emit(
                    severity,
                    f"nets.{net_id}",
                    f"combined I2C parallel pull-up resistance is {format_si(r_parallel, 'Ω')} "
                    f"({breakdown}), below minimum {format_si(min_r, 'Ω')}",
                )

        # Verify no pull-up rail violates any connected non-5V-tolerant endpoint
        for src, _, pullup_v_max in pullups:
            if pullup_v_max is None:
                continue
            for inst_id, iface_id in endpoints:
                inst = instances[inst_id]
                iface_cfg = inst["module"]["interfaces"][iface_id]
                fvt = self._is_five_volt_tolerant(inst, iface_cfg)
                v_info = self._effective_voltage_for_interface(
                    inst_id, iface_id, instances, effective_domains
                )
                if v_info is None:
                    continue
                _, _, _, _, dom_max = v_info
                max_allowed = max(dom_max, 5.25) if fvt is True else dom_max
                if pullup_v_max > max_allowed + 1e-9:
                    self.error(
                        f"nets.{net_id}",
                        f"I2C pull-up from {src} pulls up to {format_si(pullup_v_max, 'V')}, "
                        f"exceeding {inst_id}.{iface_id} maximum {format_si(max_allowed, 'V')}",
                    )

    def _check_reserved_interfaces(
        self,
        nets: dict[str, list[tuple[str, str]]],
        instances: dict[str, dict[str, Any]],
    ) -> None:
        for net_id, endpoints in nets.items():
            for inst_id, iface_id in endpoints:
                inst = instances[inst_id]
                iface_cfg = inst["module"]["interfaces"][iface_id]
                constraints = inst["module"].get("constraints") or []
                matched_constraint = next(
                    (
                        c
                        for c in constraints
                        if c.get("type") == "reserved_interface" and c.get("interface") == iface_id
                    ),
                    None,
                )
                if not iface_cfg.get("reserved") and matched_constraint is None:
                    continue

                override_param = (matched_constraint or {}).get("override_param")
                if override_param and override_param in inst["params"]:
                    if inst["params"][override_param]["raw"] is True:
                        continue

                severity = (matched_constraint or {}).get("severity", "warning")
                reason = (
                    (matched_constraint or {}).get("message")
                    or iface_cfg.get("reserved_reason")
                    or "Interface is marked reserved."
                )
                self.emit(
                    severity,
                    f"nets.{net_id}",
                    f"connected to reserved interface {inst_id}.{iface_id}: {reason}",
                )


def collect_yaml_files(targets: list[str]) -> list[Path]:
    """Collect YAML files from explicit paths or recursively from directories."""
    files: list[Path] = []
    for raw in targets:
        p = Path(raw)
        if p.is_dir():
            files.extend(sorted(p.rglob("*.yaml")))
            files.extend(sorted(p.rglob("*.yml")))
        else:
            files.append(p)
    return files


def validate_sheet_file(
    path: Path, modules: dict[str, dict[str, Any]], module_paths: dict[str, Path]
) -> dict[str, Any]:
    """Load and validate a single sheet YAML file using the supplied module registry."""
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

    validator = SheetValidator(modules, module_paths)
    is_valid = validator.validate(data)
    return {
        "file": str(path),
        "valid": is_valid,
        "errors": [asdict(i) for i in validator.errors],
        "warnings": [asdict(i) for i in validator.warnings],
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate schemablock sheet YAML files across modules."
    )
    parser.add_argument("paths", nargs="+", help="Sheet YAML file(s) or directory paths to check")
    parser.add_argument(
        "--modules-dir",
        type=Path,
        default=resolve_default_modules_dir(),
        help="Shared module YAML directory (default: <repo>/library/modules)",
    )
    parser.add_argument(
        "--local-modules-dir",
        type=Path,
        default=None,
        help="Optional project-local module overrides directory (auto-detected per sheet if omitted)",
    )
    parser.add_argument("--strict", action="store_true", help="Treat warnings as failures")
    parser.add_argument("--json", action="store_true", help="Output results as JSON")
    args = parser.parse_args()

    base_modules, base_paths = load_module_library(args.modules_dir)

    files = collect_yaml_files(args.paths)
    if not files:
        print("No sheet YAML files found.", file=sys.stderr)
        return 1

    results: list[dict[str, Any]] = []
    for sheet_file in files:
        local_dir = args.local_modules_dir or find_project_local_modules_dir(sheet_file)
        sheet_modules, sheet_paths = merge_module_libraries(base_modules, base_paths, local_dir)
        if not sheet_modules:
            detail = f"{args.modules_dir}" + (f" or {local_dir}" if local_dir else "")
            print(f"No module YAML files found in {detail}", file=sys.stderr)
            return 1
        results.append(validate_sheet_file(sheet_file, sheet_modules, sheet_paths))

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