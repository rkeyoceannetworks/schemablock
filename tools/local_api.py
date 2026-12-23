#!/usr/bin/env python3
"""Local HTTP API bridging the SchemaBlock web editor to library/ and projects/ on disk.

Uses only Python's standard library + PyYAML (already required by the validators),
so it runs cleanly on Debian Linux and Raspberry Pi without pip or virtualenvs.

Usage:
    python3 tools/local_api.py
    python3 tools/local_api.py --host 127.0.0.1 --port 8765
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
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

import validate_module  # noqa: E402
import validate_sheet  # noqa: E402

SAFE_SLUG_RE = re.compile(r"^[a-z][a-z0-9_]*$")
SAFE_BACKUP_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")
MAX_DISK_BACKUPS_PER_PROJECT = 15

# Bidirectional port alias hints so built-in frontend presets remain compatible
# when canonical library/modules/*.yaml definitions are loaded from disk.
CANONICAL_PORT_ALIASES: dict[str, dict[str, list[str]]] = {
    "rpi_40pin_host": {
        "pwr_5v": ["5V_RAIL"],
        "pwr_3v3": ["3V3_SYS"],
        "gnd": ["GND_SYS"],
        "i2c1": ["I2C1"],
        "uart0": ["UART0"],
    },
    "i2c_1wire_bridge": {
        "vdd": ["VCC"],
        "gnd": ["GND", "GND_OUT"],
        "i2c_host": ["I2C_IN"],
        "onewire_bus": ["1W_OUT"],
        "one_wire": ["1W_OUT"],
    },
}


def sanitize_snake_id(raw: str, fallback: str = "item") -> str:
    """Convert any identifier into a validator-safe snake_case ID starting with a letter."""
    cleaned = re.sub(r"[^a-z0-9]+", "_", str(raw or "").strip().lower()).strip("_")
    if not cleaned:
        cleaned = fallback
    if not cleaned[0].isalpha():
        cleaned = f"p_{cleaned}"
    return cleaned


def is_safe_slug(slug: str) -> bool:
    """Verify a URL path segment is a safe snake_case directory/file identifier."""
    return bool(slug and SAFE_SLUG_RE.match(slug))


def resolve_library_modules_dir(repo_root: Path) -> Path:
    """Resolve the shared modules directory under repo_root."""
    lib_mod = repo_root / "library" / "modules"
    if lib_mod.is_dir():
        return lib_mod
    legacy = repo_root / "modules"
    if legacy.is_dir():
        return legacy
    return lib_mod


def _protocol_to_web_bus(protocol: str, direction: str) -> str:
    """Map canonical YAML interface protocol/direction to frontend BUS_STYLES keys."""
    proto = (protocol or "").lower()
    if proto == "power_rail":
        return "GND" if direction == "ground" else "POWER"
    if proto == "i2c":
        return "I2C"
    if proto in ("1-wire", "1wire", "onewire", "one_wire"):
        return "1-WIRE"
    if proto == "uart":
        return "UART"
    if proto == "spi":
        return "SPI"
    if proto == "gpio":
        return "GPIO"
    if proto in ("strap", "config"):
        return "STRAP"
    return "I2C"


def _web_bus_to_protocol(bus: str, role: str) -> tuple[str, str]:
    """Map frontend BUS_STYLES key + role to canonical YAML (protocol, direction)."""
    b = (bus or "I2C").upper()
    if b == "GND":
        return "power_rail", "ground"
    if b == "POWER":
        return "power_rail", "power"
    if b == "1-WIRE":
        return "onewire", "bidirectional"
    if b == "UART":
        return "uart", "bidirectional"
    if b == "SPI":
        return "spi", "bidirectional"
    if b == "GPIO":
        return "gpio", "bidirectional"
    if b == "STRAP":
        return "strap", "input"
    return "i2c", "bidirectional"


def _parse_voltage_float(raw: Any, default: float = 3.3) -> float:
    """Extract a nominal float voltage from a canonical domain voltage string."""
    if isinstance(raw, (int, float)):
        return float(raw)
    v_range = validate_sheet.parse_unit_range_si(raw)
    if v_range is not None:
        return round((v_range[0] + v_range[1]) / 2.0, 2)
    parsed = validate_sheet.parse_unit_si(raw)
    if parsed is not None:
        return round(parsed[0], 2)
    return default


def canonical_module_to_web(
    mod_data: dict[str, Any],
    source_path: Path,
    repo_root: Path,
    is_local: bool = False,
) -> dict[str, Any]:
    """Convert a canonical SchemaBlock module YAML dict into a frontend catalog block."""
    # Support simplified web-exported YAML files if dropped directly into a folder
    if "module" not in mod_data and isinstance(mod_data.get("ports"), list):
        rel = _safe_relpath(source_path, repo_root)
        return {
            **mod_data,
            "id": sanitize_snake_id(mod_data.get("id", source_path.stem)),
            "inRepoYaml": not is_local,
            "isCustom": is_local,
            "diskPath": rel,
        }

    meta = mod_data.get("module") or {}
    mod_id = str(meta.get("id") or sanitize_snake_id(source_path.stem))
    domains = mod_data.get("power_domains") or {}
    interfaces = mod_data.get("interfaces") or {}
    params = mod_data.get("parameters") or {}
    anchors = ((mod_data.get("visual") or {}).get("pin_anchors")) or {}
    variants_raw = mod_data.get("physical_variants") or {}
    is_host_carrier = str(meta.get("role") or "").lower() == "host_carrier"

    alias_table = CANONICAL_PORT_ALIASES.get(mod_id, {})

    ports: list[dict[str, Any]] = []
    for iface_id, cfg in interfaces.items():
        if not isinstance(cfg, dict):
            continue
        direction = str(cfg.get("direction") or "bidirectional")
        protocol = str(cfg.get("protocol") or "i2c")
        bus = _protocol_to_web_bus(protocol, direction)

        dom_id = cfg.get("power_domain")
        dom_cfg = domains.get(dom_id, {}) if isinstance(dom_id, str) else {}
        dom_dir = dom_cfg.get("direction")

        if bus == "GND":
            role = "provider" if (dom_dir == "provider" or is_host_carrier) else "consumer"
            voltage = 0.0
        elif bus == "POWER":
            role = "provider" if dom_dir == "provider" else "consumer"
            voltage = _parse_voltage_float(dom_cfg.get("nominal") or dom_cfg.get("voltage"), 3.3)
        else:
            role = "provider" if direction == "output" or dom_dir == "provider" else "consumer"
            voltage = _parse_voltage_float(dom_cfg.get("nominal") or dom_cfg.get("voltage"), 3.3)

        anchor = anchors.get(iface_id) or {}
        anchor_side = str(anchor.get("side") or "").lower()
        if anchor_side in ("left", "right"):
            side = anchor_side
        else:
            # Map top/bottom YAML anchors onto left (consumers) or right (providers) for clean L->R wiring
            side = "right" if role == "provider" else "left"

        port_obj: dict[str, Any] = {
            "id": iface_id,
            "label": cfg.get("label") or anchor.get("label") or iface_id.upper(),
            "side": side,
            "bus": bus,
            "role": role,
            "voltage": voltage,
            "required": bool(cfg.get("required", False)),
            "isoSide": 2 if "iso" in iface_id.lower() else 1,
        }
        aliases = list(alias_table.get(iface_id, []))
        if mod_id == "i2c_1wire_bridge" and bus == "1-WIRE" and "1W_OUT" not in aliases:
            aliases.append("1W_OUT")
        if aliases:
            port_obj["aliases"] = aliases
        ports.append(port_obj)

    i2c_param = params.get("i2c_address") if isinstance(params.get("i2c_address"), dict) else None
    has_i2c = i2c_param is not None
    default_i2c = str(i2c_param.get("default")) if has_i2c and i2c_param.get("default") else None
    valid_i2c = (
        [str(x) for x in i2c_param.get("options", [])]
        if has_i2c and isinstance(i2c_param.get("options"), list)
        else []
    )

    variants = [
        {"id": vid, "label": (vcfg.get("description") or vid) if isinstance(vcfg, dict) else vid}
        for vid, vcfg in variants_raw.items()
    ]

    docs_raw = meta.get("docs") or meta.get("documentation") or []
    docs = (
        [
            {"title": d.get("title") or d.get("url"), "url": d.get("url")}
            for d in docs_raw
            if isinstance(d, dict) and d.get("url")
        ]
        if isinstance(docs_raw, list)
        else []
    )

    rel = _safe_relpath(source_path, repo_root)
    return {
        "id": mod_id,
        "name": meta.get("name") or mod_id,
        "version": str(meta.get("version") or "1.0.0"),
        "category": meta.get("category") or "Library Block",
        "description": meta.get("description") or f"Loaded from {rel}",
        "defaultGround": "GND_SYS",
        "inRepoYaml": not is_local,
        "isCustom": is_local,
        "diskPath": rel,
        "tags": meta.get("tags") if isinstance(meta.get("tags"), list) else [mod_id, "yaml"],
        "hasI2cAddress": has_i2c,
        "defaultI2cAddr": default_i2c,
        "validI2cAddrs": valid_i2c,
        "i2cStrapHint": (i2c_param or {}).get("description", ""),
        "variants": variants if variants else None,
        "ports": ports,
        "bom": meta.get("bom") if isinstance(meta.get("bom"), list) else [],
        "docs": docs,
        "related": meta.get("related_blocks") if isinstance(meta.get("related_blocks"), list) else [],
        "isolatedBarrier": bool(meta.get("isolated_barrier", False)),
        "isolationRating": meta.get("isolation_rating"),
    }


def web_module_to_canonical_dict(mod: dict[str, Any]) -> dict[str, Any]:
    """Convert a frontend module object into strict schema_version 1.0 module YAML data."""
    mod_id = sanitize_snake_id(mod.get("id", "custom_block"), "custom_block")
    ports = mod.get("ports") or []
    if not ports:
        ports = [
            {"id": "vcc", "label": "VCC", "side": "left", "bus": "POWER", "role": "consumer", "voltage": 3.3, "required": True},
            {"id": "gnd", "label": "GND", "side": "left", "bus": "GND", "role": "consumer", "voltage": 0, "required": True},
        ]

    power_domains: dict[str, dict[str, Any]] = {}
    interfaces: dict[str, dict[str, Any]] = {}
    pin_anchors: dict[str, dict[str, Any]] = {}
    pin_map: dict[str, str] = {}

    # Compute evenly spaced 0..1 pin anchor offsets per side for visual metadata
    left_ports = [p for p in ports if str(p.get("side") or "left").lower() != "right"]
    right_ports = [p for p in ports if str(p.get("side") or "left").lower() == "right"]
    side_index_map: dict[str, tuple[str, float]] = {}
    for side_name, group in (("left", left_ports), ("right", right_ports)):
        total = max(len(group), 1)
        for i, p in enumerate(group):
            pid = str(p.get("id") or f"pin_{i + 1}")
            side_index_map[pid] = (side_name, round((i + 1) / (total + 1), 2))

    # Track a logic/power domain per isolation side so side-2 signals bind to side-2 rails
    signal_dom_by_side: dict[int, str] = {}
    default_signal_dom: str | None = None
    used_iface_ids: set[str] = set()
    pin_num = 1

    for idx, p in enumerate(ports):
        raw_pid = str(p.get("id") or f"pin_{idx + 1}")
        iface_id = sanitize_snake_id(raw_pid, f"pin_{idx + 1}")
        while iface_id in used_iface_ids:
            iface_id = f"{iface_id}_{idx + 1}"
        used_iface_ids.add(iface_id)

        bus = str(p.get("bus") or "I2C").upper()
        role = str(p.get("role") or "consumer").lower()
        iso_side = int(p.get("isoSide") or 1)
        protocol, direction = _web_bus_to_protocol(bus, role)
        voltage = float(p.get("voltage", 0.0 if bus == "GND" else 3.3))
        v_nom_str = f"{voltage:g}V"
        # Consumers accept a standard ±10% supply tolerance so ±5% host rails validate cleanly
        v_cons_str = (
            f"{round(voltage * 0.9, 2):g}V-{round(voltage * 1.1, 2):g}V"
            if voltage > 0
            else "0V"
        )

        if bus == "GND":
            dom_id = f"gnd_{iface_id}" if f"gnd_{iface_id}" not in power_domains else f"gnd_{idx + 1}"
            power_domains[dom_id] = {
                "direction": "ground",
                "voltage": "0V",
            }
            signals = {"gnd": {"role": "ground_reference"}}
        elif bus == "POWER":
            dom_id = f"pwr_{iface_id}"
            power_domains[dom_id] = {
                "direction": "provider" if role == "provider" else "consumer",
                "voltage": v_nom_str if role == "provider" else v_cons_str,
                "nominal": v_nom_str,
            }
            if iso_side not in signal_dom_by_side:
                signal_dom_by_side[iso_side] = dom_id
            if default_signal_dom is None:
                default_signal_dom = dom_id
            signals = {"vcc": {"role": "power_supply"}}
        else:
            dom_id = signal_dom_by_side.get(iso_side) or default_signal_dom
            if dom_id is None:
                dom_id = "logic_rail"
                default_signal_dom = dom_id
                signal_dom_by_side[iso_side] = dom_id
                power_domains[dom_id] = {
                    "direction": "consumer",
                    "voltage": v_cons_str,
                    "nominal": v_nom_str,
                }
            if bus == "I2C":
                signals = {
                    "sda": {"role": "i2c_data"},
                    "scl": {"role": "i2c_clock"},
                }
            elif bus == "UART":
                signals = {
                    "tx": {"role": "uart_tx"},
                    "rx": {"role": "uart_rx"},
                }
            elif bus == "SPI":
                signals = {
                    "mosi": {"role": "spi_mosi"},
                    "miso": {"role": "spi_miso"},
                    "sclk": {"role": "spi_clock"},
                    "cs": {"role": "spi_cs"},
                }
            else:
                signals = {"dq": {"role": "data_line"}}

        interfaces[iface_id] = {
            "label": str(p.get("label") or raw_pid),
            "protocol": protocol,
            "direction": direction,
            "required": bool(p.get("required", False)),
            "power_domain": dom_id,
            "signals": signals,
        }

        side_name, offset = side_index_map.get(raw_pid, ("left", 0.5))
        pin_anchors[iface_id] = {"side": side_name, "offset": offset}

        for sig_name in signals:
            pin_map[str(pin_num)] = f"{iface_id}.{sig_name}"
            pin_num += 1

    if not power_domains:
        power_domains["vcc_3v3"] = {"direction": "consumer", "voltage": "3.3V", "nominal": "3.3V"}

    module_meta: dict[str, Any] = {
        "id": mod_id,
        "name": str(mod.get("name") or mod_id),
        "version": str(mod.get("version") or "1.0.0"),
        "category": str(mod.get("category") or "Custom Block"),
        "description": str(mod.get("description") or "SchemaBlock module"),
    }
    if mod.get("isolatedBarrier"):
        module_meta["isolated_barrier"] = True
        if mod.get("isolationRating"):
            module_meta["isolation_rating"] = str(mod["isolationRating"])

    canonical: dict[str, Any] = {
        "schema_version": "1.0",
        "module": module_meta,
        "power_domains": power_domains,
        "interfaces": interfaces,
        "physical_variants": {
            "default_module": {
                "kicad_footprint": "SchemaBlock:Generic_Module",
                "dimensions_mm": {"width": 25.4, "height": 25.4},
                "pin_map": pin_map,
            }
        },
        "visual": {
            "size": {"width": 252, "height": 150},
            "pin_anchors": pin_anchors,
        },
        "exports": {
            "kicad": {
                "lib_source": "local",
                "symbol": f"SchemaBlock:{mod_id}",
                "default_variant": "default_module",
            }
        },
    }

    if mod.get("hasI2cAddress"):
        default_addr = str(mod.get("defaultI2cAddr") or "0x40")
        opts = [str(a) for a in (mod.get("validI2cAddrs") or [])]
        if default_addr not in opts:
            opts = [default_addr, *opts]
        canonical["parameters"] = {
            "i2c_address": {
                "type": "enum",
                "default": default_addr,
                "options": opts,
            }
        }

    return canonical


def canonical_sheet_to_web(
    sheet_data: dict[str, Any],
    modules_by_id: dict[str, dict[str, Any]],
    fallback_id: str,
) -> dict[str, Any]:
    """Convert a canonical schema_version 1.0 sheet YAML into frontend nodes and edges."""
    meta = sheet_data.get("sheet") or {}
    sheet_id = str(meta.get("id") or fallback_id)
    sheet_name = str(meta.get("name") or sheet_id)

    nodes: list[dict[str, Any]] = []
    raw_instances = sheet_data.get("instances") or {}
    for idx, (inst_id, cfg) in enumerate(raw_instances.items()):
        if not isinstance(cfg, dict):
            continue
        mod_id = str(cfg.get("module") or "")
        pos = cfg.get("canvas_pos") or {}
        params = cfg.get("parameters") or {}
        node: dict[str, Any] = {
            "id": str(inst_id),
            "moduleId": mod_id,
            "x": int(pos.get("x", 80 + idx * 340)),
            "y": int(pos.get("y", 100)),
            "groundDomain": "GND_SYS",
        }
        if cfg.get("variant"):
            node["variant"] = str(cfg["variant"])
        if "i2c_address" in params:
            node["i2cAddr"] = str(params["i2c_address"])
        nodes.append(node)

    edges: list[dict[str, Any]] = []
    raw_nets = sheet_data.get("nets") or {}
    edge_idx = 1
    for net_id, cfg in raw_nets.items():
        if not isinstance(cfg, dict):
            continue
        endpoints = cfg.get("endpoints") or []
        parsed: list[tuple[str, str]] = []
        for ep in endpoints:
            if isinstance(ep, str) and "." in ep:
                inst_id, iface_id = ep.split(".", 1)
                parsed.append((inst_id, iface_id))
        if len(parsed) < 2:
            continue

        # Pick a provider endpoint as the hub when available
        hub_idx = 0
        for i, (inst_id, iface_id) in enumerate(parsed):
            inst_mod_id = (raw_instances.get(inst_id) or {}).get("module")
            mod_data = modules_by_id.get(str(inst_mod_id)) or {}
            iface_cfg = (mod_data.get("interfaces") or {}).get(iface_id) or {}
            dom_id = iface_cfg.get("power_domain")
            dom_cfg = (mod_data.get("power_domains") or {}).get(dom_id, {})
            if dom_cfg.get("direction") == "provider" or iface_cfg.get("direction") == "output":
                hub_idx = i
                break

        hub_inst, hub_iface = parsed[hub_idx]
        for i, (dst_inst, dst_iface) in enumerate(parsed):
            if i == hub_idx:
                continue
            edges.append(
                {
                    "id": f"e_{net_id}_{edge_idx}",
                    "fromNode": hub_inst,
                    "fromPort": hub_iface,
                    "toNode": dst_inst,
                    "toPort": dst_iface,
                }
            )
            edge_idx += 1

    return {
        "id": sheet_id,
        "name": sheet_name,
        "nodes": nodes,
        "edges": edges,
    }


def _resolve_canonical_iface_id(mod_data: dict[str, Any], raw_port_id: str) -> str:
    """Resolve a frontend port ID to the exact canonical interface ID of a module."""
    interfaces = mod_data.get("interfaces") or {}
    if raw_port_id in interfaces:
        return raw_port_id
    lowered = sanitize_snake_id(raw_port_id)
    if lowered in interfaces:
        return lowered
    mod_id = str((mod_data.get("module") or {}).get("id") or "")
    raw_upper = str(raw_port_id or "").upper()
    for canon_id, aliases in CANONICAL_PORT_ALIASES.get(mod_id, {}).items():
        if (raw_port_id in aliases or raw_upper in {a.upper() for a in aliases}) and canon_id in interfaces:
            return canon_id

    # Protocol-based fallback when a library YAML uses a different interface key (e.g. 'onewire_bus')
    wanted_bus: str | None = None
    if any(tok in raw_upper for tok in ("1W", "1_W", "ONEWIRE", "ONE_WIRE")):
        wanted_bus = "1-WIRE"
    elif "I2C" in raw_upper:
        wanted_bus = "I2C"
    elif "UART" in raw_upper:
        wanted_bus = "UART"
    elif "SPI" in raw_upper:
        wanted_bus = "SPI"
    elif "GND" in raw_upper:
        wanted_bus = "GND"

    if wanted_bus:
        matches = [
            iface_id
            for iface_id, cfg in interfaces.items()
            if isinstance(cfg, dict)
            and _protocol_to_web_bus(str(cfg.get("protocol") or ""), str(cfg.get("direction") or ""))
            == wanted_bus
        ]
        if len(matches) == 1:
            return matches[0]

    return lowered


def web_sheet_to_canonical_dict(
    sheet: dict[str, Any],
    canonical_modules: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Convert a frontend sheet (nodes + edges) into canonical schema_version 1.0 sheet YAML."""
    sheet_id = sanitize_snake_id(sheet.get("id", "sheet_1"), "sheet_1")
    sheet_name = str(sheet.get("name") or sheet_id)
    nodes = sheet.get("nodes") or []
    edges = sheet.get("edges") or []

    # Map original node IDs -> validator-safe snake_case instance IDs
    node_id_map: dict[str, str] = {}
    instances: dict[str, dict[str, Any]] = {}
    used_inst_ids: set[str] = set()

    for idx, n in enumerate(nodes):
        orig_id = str(n.get("id") or f"block_{idx + 1}")
        inst_id = sanitize_snake_id(orig_id, f"block_{idx + 1}")
        while inst_id in used_inst_ids:
            inst_id = f"{inst_id}_{idx + 1}"
        used_inst_ids.add(inst_id)
        node_id_map[orig_id] = inst_id

        mod_id = sanitize_snake_id(n.get("moduleId", "custom_block"), "custom_block")
        mod_data = canonical_modules.get(mod_id) or {}
        inst_entry: dict[str, Any] = {
            "module": mod_id,
            "canvas_pos": {
                "x": int(round(float(n.get("x", 80)))),
                "y": int(round(float(n.get("y", 80)))),
            },
        }

        variants = mod_data.get("physical_variants") or {}
        if n.get("variant") and n["variant"] in variants:
            inst_entry["variant"] = str(n["variant"])

        mod_params = mod_data.get("parameters") or {}
        param_overrides: dict[str, Any] = {}
        if n.get("i2cAddr") and "i2c_address" in mod_params:
            param_overrides["i2c_address"] = str(n["i2cAddr"])
        if param_overrides:
            inst_entry["parameters"] = param_overrides

        instances[inst_id] = inst_entry

    # Group connected endpoints into electrical nets via Union-Find
    parent: dict[str, str] = {}

    def find(x: str) -> str:
        while parent.get(x, x) != x:
            parent[x] = parent.get(parent[x], parent[x])
            x = parent[x]
        return x

    def union(a: str, b: str) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    all_endpoints: list[str] = []
    seen_ep_order: set[str] = set()
    for e in edges:
        src_inst = node_id_map.get(str(e.get("fromNode") or ""))
        dst_inst = node_id_map.get(str(e.get("toNode") or ""))
        if not src_inst or not dst_inst:
            continue
        src_mod = canonical_modules.get(instances[src_inst]["module"]) or {}
        dst_mod = canonical_modules.get(instances[dst_inst]["module"]) or {}
        src_iface = _resolve_canonical_iface_id(src_mod, str(e.get("fromPort") or ""))
        dst_iface = _resolve_canonical_iface_id(dst_mod, str(e.get("toPort") or ""))
        ep_a = f"{src_inst}.{src_iface}"
        ep_b = f"{dst_inst}.{dst_iface}"
        for ep in (ep_a, ep_b):
            if ep not in seen_ep_order:
                seen_ep_order.add(ep)
                all_endpoints.append(ep)
                parent[ep] = ep
        union(ep_a, ep_b)

    groups: dict[str, list[str]] = {}
    for ep in all_endpoints:
        root = find(ep)
        groups.setdefault(root, []).append(ep)

    nets: dict[str, dict[str, Any]] = {}
    used_net_ids: set[str] = set()
    for idx, eps in enumerate(groups.values(), start=1):
        first_iface = eps[0].split(".", 1)[1] if "." in eps[0] else f"net_{idx}"
        base_name = sanitize_snake_id(f"net_{first_iface}", f"net_{idx}")
        net_id = base_name
        suffix = 2
        while net_id in used_net_ids:
            net_id = f"{base_name}_{suffix}"
            suffix += 1
        used_net_ids.add(net_id)
        nets[net_id] = {"endpoints": eps}

    return {
        "schema_version": "1.0",
        "sheet": {
            "id": sheet_id,
            "name": sheet_name,
            "version": "0.1.0",
        },
        "instances": instances,
        "nets": nets,
    }


def _safe_relpath(path: Path, root: Path) -> str:
    try:
        return str(path.resolve().relative_to(root.resolve()))
    except ValueError:
        return str(path)


class WorkspaceService:
    """Filesystem operations for SchemaBlock's library/, demos/, and projects/ directories."""

    def __init__(self, repo_root: Path) -> None:
        self.repo_root = repo_root.resolve()
        self.library_modules_dir = resolve_library_modules_dir(self.repo_root)
        self.projects_dir = self.repo_root / "projects"
        self.demos_dir = self.repo_root / "demos"

    def list_library_modules(self) -> dict[str, dict[str, Any]]:
        """Load shared library modules in frontend-ready format."""
        raw_mods, paths = validate_sheet.load_module_library(self.library_modules_dir)
        out: dict[str, dict[str, Any]] = {}
        for mod_id, data in raw_mods.items():
            out[mod_id] = canonical_module_to_web(data, paths[mod_id], self.repo_root, is_local=False)
        return out

    def _list_project_folders(self, base_dir: Path, read_only: bool = False) -> list[dict[str, Any]]:
        """Scan a projects-style folder (projects/ or demos/) and summarize each entry."""
        if not base_dir.is_dir():
            return []
        entries: list[dict[str, Any]] = []
        for entry in sorted(base_dir.iterdir()):
            if not entry.is_dir() or entry.name.startswith("."):
                continue
            proj_json = entry / "project.json"
            sheets_dir = entry / "sheets"
            sheet_yamls = (
                list(sheets_dir.glob("*.yaml")) + list(sheets_dir.glob("*.yml"))
                if sheets_dir.is_dir()
                else []
            )
            proj_name = entry.name
            sheet_count = len(sheet_yamls)
            if proj_json.is_file():
                try:
                    parsed = json.loads(proj_json.read_text(encoding="utf-8"))
                    proj_name = str(parsed.get("projectName") or entry.name)
                    if isinstance(parsed.get("sheets"), list):
                        sheet_count = len(parsed["sheets"])
                except (OSError, json.JSONDecodeError):
                    pass
            entries.append(
                {
                    "slug": entry.name,
                    "name": proj_name,
                    "sheet_count": sheet_count,
                    "has_project_json": proj_json.is_file(),
                    "readOnly": read_only,
                }
            )
        return entries

    def list_projects(self) -> list[dict[str, Any]]:
        """List all writable working project directories under projects/."""
        return self._list_project_folders(self.projects_dir, read_only=False)

    def list_demos(self) -> list[dict[str, Any]]:
        """List all read-only demo project directories under demos/."""
        return self._list_project_folders(self.demos_dir, read_only=True)

    def _load_project_from_base(
        self, base_dir: Path, slug: str, label: str, read_only: bool
    ) -> dict[str, Any]:
        """Load a project folder (project.json or sheets/*.yaml) from base_dir."""
        if not is_safe_slug(slug):
            raise ValueError(f"Invalid project slug: {slug!r}")
        proj_dir = (base_dir / slug).resolve()
        if not proj_dir.is_relative_to(base_dir.resolve()) or not proj_dir.is_dir():
            raise FileNotFoundError(f"Project '{slug}' not found under {label}/")

        # Load any project-local modules first
        local_dir = proj_dir / "local_modules"
        raw_local, local_paths = validate_sheet.load_module_library(local_dir)
        custom_modules = {
            mid: canonical_module_to_web(data, local_paths[mid], self.repo_root, is_local=True)
            for mid, data in raw_local.items()
        }

        proj_json = proj_dir / "project.json"
        if proj_json.is_file():
            data = json.loads(proj_json.read_text(encoding="utf-8"))
            merged_custom = {
                **(data.get("customModules") or {}),
                **custom_modules,
            }
            sheets = data.get("sheets") or []
            active_id = data.get("activeSheetId") or (sheets[0]["id"] if sheets else "sheet_1")
            return {
                "ok": True,
                "slug": slug,
                "projectName": data.get("projectName") or slug,
                "activeSheetId": active_id,
                "sheets": sheets,
                "customModules": merged_custom,
                "source": "project.json",
                "readOnly": read_only,
                "isDemo": read_only,
            }

        # Fallback: construct workspace directly from canonical sheets/*.yaml
        base_raw, _ = validate_sheet.load_module_library(self.library_modules_dir)
        combined_raw = {**base_raw, **raw_local}
        sheets_dir = proj_dir / "sheets"
        sheets: list[dict[str, Any]] = []
        if sheets_dir.is_dir():
            for path in sorted(sheets_dir.glob("*.yaml")) + sorted(sheets_dir.glob("*.yml")):
                raw_sheet = yaml.load(
                    path.read_text(encoding="utf-8"),
                    Loader=validate_module.UniqueKeySafeLoader,
                )
                if isinstance(raw_sheet, dict) and "instances" in raw_sheet:
                    sheets.append(canonical_sheet_to_web(raw_sheet, combined_raw, path.stem))

        if not sheets:
            sheets = [{"id": "sheet_1", "name": "Sheet 1", "nodes": [], "edges": []}]

        return {
            "ok": True,
            "slug": slug,
            "projectName": slug,
            "activeSheetId": sheets[0]["id"],
            "sheets": sheets,
            "customModules": custom_modules,
            "source": "sheets/*.yaml",
            "readOnly": read_only,
            "isDemo": read_only,
        }

    def load_project(self, slug: str) -> dict[str, Any]:
        """Load a writable working project from projects/<slug>/."""
        return self._load_project_from_base(self.projects_dir, slug, "projects", read_only=False)

    def load_demo(self, slug: str) -> dict[str, Any]:
        """Load a read-only demo project from demos/<slug>/."""
        return self._load_project_from_base(self.demos_dir, slug, "demos", read_only=True)

    def create_project(self, slug: str, payload: dict[str, Any]) -> dict[str, Any]:
        """Create a brand-new project under projects/<slug>/, rejecting existing directories."""
        safe_slug = sanitize_snake_id(slug, "")
        if not is_safe_slug(safe_slug):
            raise ValueError(f"Invalid project directory name: {slug!r}")
        proj_dir = (self.projects_dir / safe_slug).resolve()
        if not proj_dir.is_relative_to(self.projects_dir.resolve()):
            raise ValueError("Resolved project path escapes projects/ directory")
        if proj_dir.exists():
            raise FileExistsError(
                f"Project directory 'projects/{safe_slug}/' already exists. Choose a different name."
            )
        return self.save_project(safe_slug, {**payload, "createOnly": True})

    def rename_project(
        self, old_slug: str, new_slug: str, new_name: str | None = None
    ) -> dict[str, Any]:
        """Rename an existing working project folder under projects/ without overwriting conflicts."""
        if not is_safe_slug(old_slug):
            raise ValueError(f"Invalid source project slug: {old_slug!r}")
        safe_new = sanitize_snake_id(new_slug, "")
        if not is_safe_slug(safe_new):
            raise ValueError(
                f"Invalid target directory name {new_slug!r}. Use letters, digits, and underscores."
            )

        old_dir = (self.projects_dir / old_slug).resolve()
        new_dir = (self.projects_dir / safe_new).resolve()
        projects_root = self.projects_dir.resolve()
        if not old_dir.is_relative_to(projects_root) or not new_dir.is_relative_to(projects_root):
            raise ValueError("Project path escapes projects/ directory")
        if not old_dir.is_dir():
            raise FileNotFoundError(f"Project 'projects/{old_slug}/' does not exist on disk.")

        display_name = str(new_name or safe_new).strip() or safe_new

        if safe_new != old_slug:
            if new_dir.exists():
                raise FileExistsError(
                    f"Cannot rename: 'projects/{safe_new}/' already exists. Choose a different name."
                )
            old_dir.rename(new_dir)

        # Keep project.json metadata in sync if present
        proj_json = new_dir / "project.json"
        if proj_json.is_file():
            try:
                data = json.loads(proj_json.read_text(encoding="utf-8"))
                data["projectName"] = display_name
                proj_json.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
            except (OSError, json.JSONDecodeError):
                pass

        return {
            "ok": True,
            "oldSlug": old_slug,
            "slug": safe_new,
            "projectName": display_name,
        }

    def _write_project_backup(
        self,
        proj_dir: Path,
        snapshot_data: dict[str, Any],
        reason: str,
        max_backups: int = MAX_DISK_BACKUPS_PER_PROJECT,
    ) -> dict[str, Any]:
        """Write a timestamped JSON recovery snapshot to projects/<slug>/.backups/ and prune old ones."""
        backups_dir = proj_dir / ".backups"
        backups_dir.mkdir(parents=True, exist_ok=True)

        now = datetime.now(timezone.utc)
        stamp = now.strftime("%Y%m%d_%H%M%S_%f")[:-3]
        reason_slug = sanitize_snake_id(reason, "backup")[:32]
        backup_id = f"{stamp}_{reason_slug}"

        sheets = snapshot_data.get("sheets") or []
        block_count = sum(len(s.get("nodes") or []) for s in sheets if isinstance(s, dict))
        wire_count = sum(len(s.get("edges") or []) for s in sheets if isinstance(s, dict))

        record = {
            "id": backup_id,
            "timestamp": now.isoformat().replace("+00:00", "Z"),
            "reason": str(reason or "Auto-save"),
            "projectName": snapshot_data.get("projectName") or proj_dir.name,
            "activeSheetId": snapshot_data.get("activeSheetId")
            or (sheets[0]["id"] if sheets and isinstance(sheets[0], dict) else "sheet_1"),
            "sheets": sheets,
            "customModules": snapshot_data.get("customModules") or {},
            "sheetCount": len(sheets),
            "blockCount": block_count,
            "wireCount": wire_count,
        }

        out_path = backups_dir / f"{backup_id}.json"
        out_path.write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")

        # Keep only the newest max_backups files
        existing_files = sorted(backups_dir.glob("*.json"))
        if len(existing_files) > max_backups:
            for stale in existing_files[: len(existing_files) - max_backups]:
                try:
                    stale.unlink()
                except OSError:
                    pass

        return {
            "id": record["id"],
            "timestamp": record["timestamp"],
            "reason": record["reason"],
            "projectName": record["projectName"],
            "sheetCount": record["sheetCount"],
            "blockCount": record["blockCount"],
            "wireCount": record["wireCount"],
            "path": _safe_relpath(out_path, self.repo_root),
        }

    def create_project_backup(self, slug: str, payload: dict[str, Any]) -> dict[str, Any]:
        """Store an auto-backup snapshot inside projects/<slug>/.backups/ without touching main files."""
        if not is_safe_slug(slug):
            raise ValueError(f"Invalid project slug: {slug!r}")
        proj_dir = (self.projects_dir / slug).resolve()
        if not proj_dir.is_relative_to(self.projects_dir.resolve()) or not proj_dir.is_dir():
            raise FileNotFoundError(f"Project 'projects/{slug}/' does not exist on disk.")
        reason = str(payload.get("reason") or "Auto-save")
        summary = self._write_project_backup(proj_dir, payload, reason)
        return {"ok": True, "backup": summary}

    def list_project_backups(self, slug: str) -> list[dict[str, Any]]:
        """List available recovery backup summaries for projects/<slug>/ (newest first)."""
        if not is_safe_slug(slug):
            raise ValueError(f"Invalid project slug: {slug!r}")
        proj_dir = (self.projects_dir / slug).resolve()
        if not proj_dir.is_relative_to(self.projects_dir.resolve()):
            raise ValueError("Project path escapes projects/ directory")
        backups_dir = proj_dir / ".backups"
        if not backups_dir.is_dir():
            return []

        summaries: list[dict[str, Any]] = []
        for path in sorted(backups_dir.glob("*.json"), reverse=True):
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                continue
            sheets = data.get("sheets") or []
            summaries.append(
                {
                    "id": str(data.get("id") or path.stem),
                    "timestamp": data.get("timestamp") or "",
                    "reason": str(data.get("reason") or "Backup"),
                    "projectName": str(data.get("projectName") or slug),
                    "sheetCount": int(data.get("sheetCount", len(sheets))),
                    "blockCount": int(data.get("blockCount", 0)),
                    "wireCount": int(data.get("wireCount", 0)),
                }
            )
        return summaries

    def load_project_backup(self, slug: str, backup_id: str) -> dict[str, Any]:
        """Load a full recovery backup snapshot from projects/<slug>/.backups/<backup_id>.json."""
        if not is_safe_slug(slug):
            raise ValueError(f"Invalid project slug: {slug!r}")
        if not backup_id or not SAFE_BACKUP_ID_RE.match(backup_id):
            raise ValueError(f"Invalid backup id: {backup_id!r}")
        backups_dir = (self.projects_dir / slug / ".backups").resolve()
        target = (backups_dir / f"{backup_id}.json").resolve()
        if not target.is_relative_to(backups_dir) or not target.is_file():
            raise FileNotFoundError(f"Backup '{backup_id}' not found for project '{slug}'.")
        data = json.loads(target.read_text(encoding="utf-8"))
        return {"ok": True, "slug": slug, "backup": data}

    def save_project(self, slug: str, payload: dict[str, Any]) -> dict[str, Any]:
        """Persist a multi-sheet workspace to projects/<slug>/ and validate written YAMLs."""
        safe_slug = sanitize_snake_id(slug, "project")
        proj_dir = (self.projects_dir / safe_slug).resolve()
        if not proj_dir.is_relative_to(self.projects_dir.resolve()):
            raise ValueError("Resolved project path escapes projects/ directory")
        if payload.get("createOnly") and proj_dir.exists():
            raise FileExistsError(
                f"Project directory 'projects/{safe_slug}/' already exists. Choose a different name."
            )

        # Before overwriting an existing project.json, archive the previous copy in .backups/
        existing_proj_json = proj_dir / "project.json"
        if existing_proj_json.is_file():
            try:
                prev_data = json.loads(existing_proj_json.read_text(encoding="utf-8"))
                if isinstance(prev_data, dict):
                    self._write_project_backup(proj_dir, prev_data, "Pre-save disk backup")
            except (OSError, json.JSONDecodeError):
                pass

        sheets_dir = proj_dir / "sheets"
        local_dir = proj_dir / "local_modules"
        build_dir = proj_dir / "build"
        for d in (proj_dir, sheets_dir, local_dir, build_dir):
            d.mkdir(parents=True, exist_ok=True)

        sheets = payload.get("sheets") or []
        custom_modules = payload.get("customModules") or {}
        used_module_defs = payload.get("usedModuleDefs") or {}
        artifacts_by_sheet = payload.get("artifactsBySheet") or {}
        deleted_sheet_ids = payload.get("deletedSheetIds") or []
        written_files: list[str] = []

        # Remove stale sheet YAMLs for sheets explicitly renamed or deleted in the UI
        active_safe_ids = {
            sanitize_snake_id(s.get("id", ""), "") for s in sheets if isinstance(s, dict)
        }
        for old_sid in deleted_sheet_ids:
            safe_old = sanitize_snake_id(str(old_sid), "")
            if safe_old and safe_old not in active_safe_ids:
                stale_yaml = (sheets_dir / f"{safe_old}.yaml").resolve()
                if stale_yaml.is_relative_to(sheets_dir.resolve()) and stale_yaml.is_file():
                    stale_yaml.unlink()

        # 1. Persist project.json for lossless web editor round-trip
        project_json_payload = {
            "format": "schemablock-project",
            "schema_version": "0.6",
            "projectName": payload.get("projectName") or safe_slug,
            "activeSheetId": payload.get("activeSheetId")
            or (sheets[0]["id"] if sheets else "sheet_1"),
            "sheets": sheets,
            "customModules": custom_modules,
        }
        proj_json_path = proj_dir / "project.json"
        proj_json_path.write_text(
            json.dumps(project_json_payload, indent=2) + "\n", encoding="utf-8"
        )
        written_files.append(_safe_relpath(proj_json_path, self.repo_root))

        # 2. Ensure any project-local or non-library blocks used in sheets exist in local_modules/
        base_canon, base_paths = validate_sheet.load_module_library(self.library_modules_dir)
        modules_to_materialize: dict[str, dict[str, Any]] = {}
        for mod_id, mod_def in custom_modules.items():
            if isinstance(mod_def, dict):
                modules_to_materialize[sanitize_snake_id(mod_id)] = mod_def
        for mod_id, mod_def in used_module_defs.items():
            safe_mid = sanitize_snake_id(mod_id)
            if safe_mid not in base_canon and isinstance(mod_def, dict):
                modules_to_materialize[safe_mid] = mod_def

        mod_schema_header = "# yaml-language-server: $schema=../../../schemas/module.schema.json\n"
        for safe_mid, mod_def in modules_to_materialize.items():
            canon_mod = web_module_to_canonical_dict(mod_def)
            mod_path = local_dir / f"{safe_mid}.yaml"
            mod_path.write_text(
                mod_schema_header + yaml.safe_dump(canon_mod, sort_keys=False),
                encoding="utf-8",
            )
            written_files.append(_safe_relpath(mod_path, self.repo_root))

        # Merge shared library + project local_modules for sheet conversion & validation
        merged_modules, merged_paths = validate_sheet.merge_module_libraries(
            base_canon, base_paths, local_dir
        )

        # 3. Write canonical sheets/*.yaml, build/ artifacts, and run Python validation
        sheet_schema_header = "# yaml-language-server: $schema=../../../schemas/sheet.schema.json\n"
        validation_results: list[dict[str, Any]] = []
        for s in sheets:
            if not isinstance(s, dict):
                continue
            orig_sid = str(s.get("id") or "sheet_1")
            canon_sheet = web_sheet_to_canonical_dict(s, merged_modules)
            safe_sid = canon_sheet["sheet"]["id"]

            sheet_path = sheets_dir / f"{safe_sid}.yaml"
            sheet_path.write_text(
                sheet_schema_header + yaml.safe_dump(canon_sheet, sort_keys=False),
                encoding="utf-8",
            )
            written_files.append(_safe_relpath(sheet_path, self.repo_root))

            validation_results.append(
                validate_sheet.validate_sheet_file(sheet_path, merged_modules, merged_paths)
            )

            art = artifacts_by_sheet.get(orig_sid) or artifacts_by_sheet.get(safe_sid) or {}
            if isinstance(art, dict):
                for key, suffix in (("bom", "_bom.csv"), ("dts", ".dts"), ("py", "_bringup.py")):
                    if art.get(key):
                        art_path = build_dir / f"{safe_sid}{suffix}"
                        art_path.write_text(str(art[key]) + "\n", encoding="utf-8")
                        written_files.append(_safe_relpath(art_path, self.repo_root))

        return {
            "ok": True,
            "slug": safe_slug,
            "project_dir": _safe_relpath(proj_dir, self.repo_root),
            "written_files": written_files,
            "validation": validation_results,
        }

    def save_module(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Save a frontend module definition as canonical YAML to library/ or local_modules/."""
        mod = payload.get("module")
        if not isinstance(mod, dict):
            raise ValueError("Missing 'module' object in request body")

        scope = str(payload.get("scope") or "library")
        canon_mod = web_module_to_canonical_dict(mod)
        mod_id = canon_mod["module"]["id"]

        if scope == "library":
            target_dir = self.library_modules_dir
            schema_rel = "../../schemas/module.schema.json"
        else:
            proj_slug = sanitize_snake_id(payload.get("projectSlug", "project"), "project")
            target_dir = (self.projects_dir / proj_slug / "local_modules").resolve()
            if not target_dir.is_relative_to(self.projects_dir.resolve()):
                raise ValueError("Invalid projectSlug path")
            schema_rel = "../../../schemas/module.schema.json"

        target_dir.mkdir(parents=True, exist_ok=True)
        out_path = target_dir / f"{mod_id}.yaml"
        header = f"# yaml-language-server: $schema={schema_rel}\n"
        out_path.write_text(header + yaml.safe_dump(canon_mod, sort_keys=False), encoding="utf-8")

        val = validate_module.validate_file(out_path)
        return {
            "ok": True,
            "id": mod_id,
            "path": _safe_relpath(out_path, self.repo_root),
            "validation": val,
        }


def make_handler(service: WorkspaceService) -> type[BaseHTTPRequestHandler]:
    """Bind a WorkspaceService instance to a ThreadingHTTPServer request handler."""

    class SchemaBlockAPIHandler(BaseHTTPRequestHandler):
        def _send_json(self, status: int, body: dict[str, Any]) -> None:
            raw = json.dumps(body, indent=2).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()
            self.wfile.write(raw)

        def _read_json_body(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0:
                return {}
            raw = self.rfile.read(length).decode("utf-8")
            parsed = json.loads(raw)
            if not isinstance(parsed, dict):
                raise ValueError("JSON body must be an object")
            return parsed

        def log_message(self, fmt: str, *args: Any) -> None:
            sys.stdout.write(f"[local_api] {self.address_string()} - {fmt % args}\n")

        def do_OPTIONS(self) -> None:  # noqa: N802
            self.send_response(HTTPStatus.NO_CONTENT)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()

        def do_GET(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            path = unquote(parsed.path).rstrip("/") or "/"

            try:
                if path == "/api/health":
                    lib_mods = service.list_library_modules()
                    projs = service.list_projects()
                    demos = service.list_demos()
                    self._send_json(
                        HTTPStatus.OK,
                        {
                            "ok": True,
                            "repo_root": str(service.repo_root),
                            "library_dir": _safe_relpath(
                                service.library_modules_dir, service.repo_root
                            ),
                            "projects_dir": _safe_relpath(service.projects_dir, service.repo_root),
                            "demos_dir": _safe_relpath(service.demos_dir, service.repo_root),
                            "module_count": len(lib_mods),
                            "projects": projs,
                            "demos": demos,
                        },
                    )
                    return

                if path == "/api/library":
                    mods = service.list_library_modules()
                    self._send_json(HTTPStatus.OK, {"ok": True, "modules": mods, "count": len(mods)})
                    return

                if path == "/api/projects":
                    projs = service.list_projects()
                    self._send_json(HTTPStatus.OK, {"ok": True, "projects": projs})
                    return

                if path == "/api/demos":
                    demos = service.list_demos()
                    self._send_json(HTTPStatus.OK, {"ok": True, "demos": demos})
                    return

                m_demo = re.match(r"^/api/demos/([^/]+)$", path)
                if m_demo:
                    slug = m_demo.group(1)
                    demo_data = service.load_demo(slug)
                    self._send_json(HTTPStatus.OK, demo_data)
                    return

                m_bkp_item = re.match(r"^/api/projects/([^/]+)/backups/([^/]+)$", path)
                if m_bkp_item:
                    slug, backup_id = m_bkp_item.group(1), m_bkp_item.group(2)
                    bkp_data = service.load_project_backup(slug, backup_id)
                    self._send_json(HTTPStatus.OK, bkp_data)
                    return

                m_bkp_list = re.match(r"^/api/projects/([^/]+)/backups$", path)
                if m_bkp_list:
                    slug = m_bkp_list.group(1)
                    backups = service.list_project_backups(slug)
                    self._send_json(HTTPStatus.OK, {"ok": True, "slug": slug, "backups": backups})
                    return

                m = re.match(r"^/api/projects/([^/]+)$", path)
                if m:
                    slug = m.group(1)
                    proj_data = service.load_project(slug)
                    self._send_json(HTTPStatus.OK, proj_data)
                    return

                self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": f"Not found: {path}"})
            except FileNotFoundError as exc:
                self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": str(exc)})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": str(exc)})
            except Exception as exc:  # pragma: no cover - defensive guard
                self._send_json(
                    HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)}
                )

        def do_POST(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            path = unquote(parsed.path).rstrip("/") or "/"

            try:
                body = self._read_json_body()

                if path == "/api/projects/create":
                    slug = str(body.get("slug") or body.get("projectName") or "")
                    result = service.create_project(slug, body)
                    self._send_json(HTTPStatus.CREATED, result)
                    return

                m_rename = re.match(r"^/api/projects/([^/]+)/rename$", path)
                if m_rename:
                    old_slug = m_rename.group(1)
                    result = service.rename_project(
                        old_slug,
                        str(body.get("newSlug") or ""),
                        body.get("newName"),
                    )
                    self._send_json(HTTPStatus.OK, result)
                    return

                m = re.match(r"^/api/projects/([^/]+)/save$", path)
                if m:
                    slug = m.group(1)
                    result = service.save_project(slug, body)
                    self._send_json(HTTPStatus.OK, result)
                    return

                m_bkp_post = re.match(r"^/api/projects/([^/]+)/backups$", path)
                if m_bkp_post:
                    slug = m_bkp_post.group(1)
                    result = service.create_project_backup(slug, body)
                    self._send_json(HTTPStatus.CREATED, result)
                    return

                if path == "/api/modules/save":
                    result = service.save_module(body)
                    self._send_json(HTTPStatus.OK, result)
                    return

                self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": f"Not found: {path}"})
            except FileExistsError as exc:
                self._send_json(HTTPStatus.CONFLICT, {"ok": False, "error": str(exc)})
            except FileNotFoundError as exc:
                self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": str(exc)})
            except (ValueError, json.JSONDecodeError) as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": str(exc)})
            except Exception as exc:  # pragma: no cover - defensive guard
                self._send_json(
                    HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)}
                )

    return SchemaBlockAPIHandler


def main() -> int:
    parser = argparse.ArgumentParser(description="Run the local SchemaBlock Disk API server.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8765, help="Port number (default: 8765)")
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=REPO_ROOT,
        help="Path to the SchemaBlock repository root",
    )
    args = parser.parse_args()

    service = WorkspaceService(args.repo_root)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(service))

    print(f"SchemaBlock Local API listening on http://{args.host}:{args.port}")
    print(f"  Repo root : {service.repo_root}")
    print(f"  Library   : {service.library_modules_dir}")
    print(f"  Demos     : {service.demos_dir} (read-only)")
    print(f"  Projects  : {service.projects_dir}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down SchemaBlock Local API.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())