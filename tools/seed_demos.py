#!/usr/bin/env python3
"""Create and populate SchemaBlock's read-only demos/ directory with strict-valid projects.

Each demo folder matches the standard project layout:
    demos/<demo_slug>/
        project.json
        sheets/<sheet_id>.yaml
        local_modules/<module_id>.yaml   (only for demo blocks not in library/modules/)

Usage:
    python3 tools/seed_demos.py
    python3 tools/seed_demos.py --force   # Overwrite existing files in demos/
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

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

import local_api  # noqa: E402
import validate_module  # noqa: E402
import validate_sheet  # noqa: E402


# Demo-specific module definitions used by the reference demo projects when not
# already present in library/modules/.
DEMO_MODULES: dict[str, dict[str, Any]] = {
    "onewire_terminal": {
        "id": "onewire_terminal",
        "name": "1-Wire Probe Terminal (DS18B20)",
        "version": "1.0.0",
        "category": "Field Connector",
        "description": "3-pin pluggable screw terminal with TVS ESD protection for external DS18B20 probes.",
        "ports": [
            {"id": "VDD", "label": "VDD (3.3V)", "side": "left", "bus": "POWER", "role": "consumer", "voltage": 3.3, "required": True, "isoSide": 1},
            {"id": "1W_DATA", "label": "1-WIRE_DQ", "side": "left", "bus": "1-WIRE", "role": "consumer", "voltage": 3.3, "required": True, "isoSide": 1},
            {"id": "GND", "label": "GND", "side": "left", "bus": "GND", "role": "consumer", "voltage": 0, "required": True, "isoSide": 1},
        ],
    },
    "bme280_sensor": {
        "id": "bme280_sensor",
        "name": "BME280 Env Sensor",
        "version": "1.0.0",
        "category": "Sensor",
        "description": "Bosch BME280 temperature, humidity, and barometric pressure sensor over I2C.",
        "hasI2cAddress": True,
        "defaultI2cAddr": "0x76",
        "validI2cAddrs": ["0x76", "0x77"],
        "ports": [
            {"id": "VDD", "label": "VDD_3V3", "side": "left", "bus": "POWER", "role": "consumer", "voltage": 3.3, "required": True, "isoSide": 1},
            {"id": "GND", "label": "GND", "side": "left", "bus": "GND", "role": "consumer", "voltage": 0, "required": True, "isoSide": 1},
            {"id": "I2C", "label": "I2C_BUS", "side": "left", "bus": "I2C", "role": "consumer", "voltage": 3.3, "required": True, "isoSide": 1},
        ],
    },
    "iso_i2c_mux": {
        "id": "iso_i2c_mux",
        "name": "Isolated I2C Mux (ADuM1250 + TCA9548A)",
        "version": "1.2.0",
        "category": "Isolated Interface",
        "description": "2.5kVrms galvanically isolated I2C bus bridge paired with a secondary-side TCA9548A multiplexer.",
        "isolatedBarrier": True,
        "isolationRating": "2.5kV",
        "hasI2cAddress": True,
        "defaultI2cAddr": "0x70",
        "validI2cAddrs": ["0x70", "0x71", "0x72", "0x73", "0x74", "0x75", "0x76", "0x77"],
        "ports": [
            {"id": "VCC1_PRI", "label": "VCC1_PRI", "side": "left", "bus": "POWER", "role": "consumer", "voltage": 3.3, "required": True, "isoSide": 1},
            {"id": "GND1_PRI", "label": "GND1_PRI", "side": "left", "bus": "GND", "role": "consumer", "voltage": 0, "required": True, "isoSide": 1},
            {"id": "I2C_PRI", "label": "I2C_PRI", "side": "left", "bus": "I2C", "role": "consumer", "voltage": 3.3, "required": True, "isoSide": 1},
            {"id": "VCC2_ISO", "label": "VCC2_ISO", "side": "right", "bus": "POWER", "role": "consumer", "voltage": 3.3, "required": True, "isoSide": 2},
            {"id": "GND2_ISO", "label": "GND2_ISO", "side": "right", "bus": "GND", "role": "consumer", "voltage": 0, "required": True, "isoSide": 2},
            {"id": "I2C_ISO_CH0", "label": "I2C_ISO_CH0", "side": "right", "bus": "I2C", "role": "provider", "voltage": 3.3, "isoSide": 2},
            {"id": "I2C_ISO_CH1", "label": "I2C_ISO_CH1", "side": "right", "bus": "I2C", "role": "provider", "voltage": 3.3, "isoSide": 2},
        ],
    },
    "iso_dcdc_5v_3v3": {
        "id": "iso_dcdc_5v_3v3",
        "name": "Isolated DC-DC 5V->3.3V (1W)",
        "version": "1.0.0",
        "category": "Isolated Power",
        "description": "2.5kVrms isolated 1W DC-DC converter powering secondary isolated sensor buses.",
        "isolatedBarrier": True,
        "isolationRating": "2.5kV",
        "ports": [
            {"id": "VIN_5V", "label": "VIN_5V", "side": "left", "bus": "POWER", "role": "consumer", "voltage": 5.0, "required": True, "isoSide": 1},
            {"id": "GND_PRI", "label": "GND_PRI", "side": "left", "bus": "GND", "role": "consumer", "voltage": 0, "required": True, "isoSide": 1},
            {"id": "3V3_ISO", "label": "3V3_ISO", "side": "right", "bus": "POWER", "role": "provider", "voltage": 3.3, "isoSide": 2},
            {"id": "GND_ISO", "label": "GND_ISO", "side": "right", "bus": "GND", "role": "provider", "voltage": 0, "isoSide": 2},
        ],
    },
}


# Reference demo projects written to demos/<slug>/
DEMO_PROJECTS: dict[str, dict[str, Any]] = {
    "rpi_1wire_carrier": {
        "projectName": "RPi 1-Wire Carrier (Valid)",
        "sheetId": "rpi_1wire_carrier",
        "sheetName": "RPi 1-Wire Carrier",
        "nodes": [
            {"id": "n_host", "moduleId": "rpi_40pin_host", "x": 60, "y": 120, "variant": "rpi3b_plus", "groundDomain": "GND_SYS"},
            {"id": "n_bridge", "moduleId": "i2c_1wire_bridge", "x": 430, "y": 120, "i2cAddr": "0x18", "groundDomain": "GND_SYS"},
            {"id": "n_term", "moduleId": "onewire_terminal", "x": 800, "y": 130, "groundDomain": "GND_SYS"},
        ],
        "edges": [
            {"id": "e1", "fromNode": "n_host", "fromPort": "3V3_SYS", "toNode": "n_bridge", "toPort": "VCC"},
            {"id": "e2", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_bridge", "toPort": "GND"},
            {"id": "e3", "fromNode": "n_host", "fromPort": "I2C1", "toNode": "n_bridge", "toPort": "I2C_IN"},
            {"id": "e4", "fromNode": "n_host", "fromPort": "3V3_SYS", "toNode": "n_term", "toPort": "VDD"},
            {"id": "e5", "fromNode": "n_bridge", "fromPort": "1W_OUT", "toNode": "n_term", "toPort": "1W_DATA"},
            {"id": "e6", "fromNode": "n_bridge", "fromPort": "GND_OUT", "toNode": "n_term", "toPort": "GND"},
        ],
    },
    "isolated_sensor_bus": {
        "projectName": "Isolated Sensor Bus (Valid)",
        "sheetId": "isolated_sensor_bus",
        "sheetName": "Isolated Sensor Bus",
        "nodes": [
            {"id": "n_host", "moduleId": "rpi_40pin_host", "x": 40, "y": 170, "variant": "rpi3b_plus", "groundDomain": "GND_SYS"},
            {"id": "n_dcdc", "moduleId": "iso_dcdc_5v_3v3", "x": 390, "y": 40, "groundDomain": "GND_SYS"},
            {"id": "n_isomux", "moduleId": "iso_i2c_mux", "x": 390, "y": 270, "i2cAddr": "0x70", "groundDomain": "GND_SYS"},
            {"id": "n_bme", "moduleId": "bme280_sensor", "x": 810, "y": 210, "i2cAddr": "0x76", "groundDomain": "GND_ISO"},
        ],
        "edges": [
            {"id": "e1", "fromNode": "n_host", "fromPort": "5V_RAIL", "toNode": "n_dcdc", "toPort": "VIN_5V"},
            {"id": "e2", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_dcdc", "toPort": "GND_PRI"},
            {"id": "e3", "fromNode": "n_host", "fromPort": "3V3_SYS", "toNode": "n_isomux", "toPort": "VCC1_PRI"},
            {"id": "e4", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_isomux", "toPort": "GND1_PRI"},
            {"id": "e5", "fromNode": "n_host", "fromPort": "I2C1", "toNode": "n_isomux", "toPort": "I2C_PRI"},
            {"id": "e6", "fromNode": "n_dcdc", "fromPort": "3V3_ISO", "toNode": "n_isomux", "toPort": "VCC2_ISO"},
            {"id": "e7", "fromNode": "n_dcdc", "fromPort": "GND_ISO", "toNode": "n_isomux", "toPort": "GND2_ISO"},
            {"id": "e8", "fromNode": "n_dcdc", "fromPort": "3V3_ISO", "toNode": "n_bme", "toPort": "VDD"},
            {"id": "e9", "fromNode": "n_dcdc", "fromPort": "GND_ISO", "toNode": "n_bme", "toPort": "GND"},
            {"id": "e10", "fromNode": "n_isomux", "fromPort": "I2C_ISO_CH0", "toNode": "n_bme", "toPort": "I2C"},
        ],
    },
    "isolation_breach_demo": {
        "projectName": "Isolation Breach Demo (Error)",
        "sheetId": "isolation_breach_demo",
        "sheetName": "Isolation Breach Demo",
        "nodes": [
            {"id": "n_host", "moduleId": "rpi_40pin_host", "x": 40, "y": 170, "variant": "rpi3b_plus", "groundDomain": "GND_SYS"},
            {"id": "n_dcdc", "moduleId": "iso_dcdc_5v_3v3", "x": 390, "y": 40, "groundDomain": "GND_SYS"},
            {"id": "n_isomux", "moduleId": "iso_i2c_mux", "x": 390, "y": 270, "i2cAddr": "0x70", "groundDomain": "GND_SYS"},
            {"id": "n_bme", "moduleId": "bme280_sensor", "x": 810, "y": 210, "i2cAddr": "0x76", "groundDomain": "GND_ISO"},
        ],
        "edges": [
            {"id": "e1", "fromNode": "n_host", "fromPort": "5V_RAIL", "toNode": "n_dcdc", "toPort": "VIN_5V"},
            {"id": "e2", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_dcdc", "toPort": "GND_PRI"},
            {"id": "e3", "fromNode": "n_host", "fromPort": "3V3_SYS", "toNode": "n_isomux", "toPort": "VCC1_PRI"},
            {"id": "e4", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_isomux", "toPort": "GND1_PRI"},
            {"id": "e5", "fromNode": "n_host", "fromPort": "I2C1", "toNode": "n_isomux", "toPort": "I2C_PRI"},
            {"id": "e6", "fromNode": "n_dcdc", "fromPort": "3V3_ISO", "toNode": "n_isomux", "toPort": "VCC2_ISO"},
            {"id": "e7", "fromNode": "n_dcdc", "fromPort": "GND_ISO", "toNode": "n_isomux", "toPort": "GND2_ISO"},
            {"id": "e8", "fromNode": "n_dcdc", "fromPort": "3V3_ISO", "toNode": "n_bme", "toPort": "VDD"},
            {"id": "e9_breach", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_bme", "toPort": "GND"},
            {"id": "e10", "fromNode": "n_isomux", "fromPort": "I2C_ISO_CH0", "toNode": "n_bme", "toPort": "I2C"},
        ],
    },
    "ground_joint_demo": {
        "projectName": "Intentional Ground Joint (Advisory)",
        "sheetId": "ground_joint_demo",
        "sheetName": "Intentional Ground Joint",
        "nodes": [
            {"id": "n_host", "moduleId": "rpi_40pin_host", "x": 40, "y": 170, "variant": "rpi3b_plus", "groundDomain": "GND_SYS"},
            {"id": "n_dcdc", "moduleId": "iso_dcdc_5v_3v3", "x": 390, "y": 40, "groundDomain": "GND_SYS"},
            {"id": "n_isomux", "moduleId": "iso_i2c_mux", "x": 390, "y": 270, "i2cAddr": "0x70", "groundDomain": "GND_SYS"},
            {"id": "n_bme", "moduleId": "bme280_sensor", "x": 810, "y": 210, "i2cAddr": "0x76", "groundDomain": "GND_ISO"},
        ],
        "edges": [
            {"id": "e1", "fromNode": "n_host", "fromPort": "5V_RAIL", "toNode": "n_dcdc", "toPort": "VIN_5V"},
            {"id": "e2", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_dcdc", "toPort": "GND_PRI"},
            {"id": "e3", "fromNode": "n_host", "fromPort": "3V3_SYS", "toNode": "n_isomux", "toPort": "VCC1_PRI"},
            {"id": "e4", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_isomux", "toPort": "GND1_PRI"},
            {"id": "e5", "fromNode": "n_host", "fromPort": "I2C1", "toNode": "n_isomux", "toPort": "I2C_PRI"},
            {"id": "e6", "fromNode": "n_dcdc", "fromPort": "3V3_ISO", "toNode": "n_isomux", "toPort": "VCC2_ISO"},
            {"id": "e7", "fromNode": "n_dcdc", "fromPort": "GND_ISO", "toNode": "n_isomux", "toPort": "GND2_ISO"},
            {"id": "e8", "fromNode": "n_dcdc", "fromPort": "3V3_ISO", "toNode": "n_bme", "toPort": "VDD"},
            {"id": "e9", "fromNode": "n_dcdc", "fromPort": "GND_ISO", "toNode": "n_bme", "toPort": "GND"},
            {"id": "e10", "fromNode": "n_isomux", "fromPort": "I2C_ISO_CH0", "toNode": "n_bme", "toPort": "I2C"},
            {"id": "e11_joint", "fromNode": "n_host", "fromPort": "GND_SYS", "toNode": "n_dcdc", "toPort": "GND_ISO", "jointMode": "ferrite_bead"},
        ],
    },
}


def seed_demos(repo_root: Path, force: bool = False) -> int:
    """Create demos/ folders and validate every generated module and sheet YAML."""
    demos_dir = repo_root / "demos"
    demos_dir.mkdir(parents=True, exist_ok=True)

    lib_dir = local_api.resolve_library_modules_dir(repo_root)
    base_canon, base_paths = validate_sheet.load_module_library(lib_dir)

    # Match library 1-wire protocol string (e.g. 'onewire', '1-wire', 'one_wire') regardless of interface key name
    bridge_mod = base_canon.get("i2c_1wire_bridge") or {}
    bridge_1w_proto = "onewire"
    for iface_cfg in (bridge_mod.get("interfaces") or {}).values():
        if isinstance(iface_cfg, dict):
            proto = str(iface_cfg.get("protocol") or "")
            if local_api._protocol_to_web_bus(proto, str(iface_cfg.get("direction") or "")) == "1-WIRE":
                bridge_1w_proto = proto
                break

    mod_header = "# yaml-language-server: $schema=../../../schemas/module.schema.json\n"
    sheet_header = "# yaml-language-server: $schema=../../../schemas/sheet.schema.json\n"

    had_failure = False

    for slug, cfg in DEMO_PROJECTS.items():
        demo_dir = demos_dir / slug
        sheets_dir = demo_dir / "sheets"
        local_dir = demo_dir / "local_modules"
        sheets_dir.mkdir(parents=True, exist_ok=True)
        local_dir.mkdir(parents=True, exist_ok=True)

        # 1. Materialize any demo-only modules in demos/<slug>/local_modules/
        used_mod_ids = sorted({n["moduleId"] for n in cfg["nodes"]})
        for mod_id in used_mod_ids:
            if mod_id in base_canon or mod_id not in DEMO_MODULES:
                continue
            mod_path = local_dir / f"{mod_id}.yaml"
            if force or not mod_path.exists():
                canon_mod = local_api.web_module_to_canonical_dict(DEMO_MODULES[mod_id])
                # Align 1-wire protocol spelling with library/modules/i2c_1wire_bridge.yaml
                for iface_cfg in (canon_mod.get("interfaces") or {}).values():
                    if iface_cfg.get("protocol") in ("1-wire", "1wire", "one_wire", "onewire"):
                        iface_cfg["protocol"] = bridge_1w_proto
                mod_path.write_text(
                    mod_header + yaml.safe_dump(canon_mod, sort_keys=False),
                    encoding="utf-8",
                )
            mod_res = validate_module.validate_file(mod_path)
            if not mod_res["valid"] or mod_res["warnings"]:
                had_failure = True
                print(f"[FAIL] {mod_path.relative_to(repo_root)}: {mod_res}")

        # 2. Write canonical sheets/<sheetId>.yaml unless already present (e.g. moved via git mv)
        merged_mods, merged_paths = validate_sheet.merge_module_libraries(
            base_canon, base_paths, local_dir
        )
        node_mod_map = {n["id"]: n["moduleId"] for n in cfg["nodes"]}
        normalized_edges = []
        for edge in cfg["edges"]:
            src_mod = merged_mods.get(node_mod_map.get(edge["fromNode"], ""), {})
            dst_mod = merged_mods.get(node_mod_map.get(edge["toNode"], ""), {})
            normalized_edges.append(
                {
                    **edge,
                    "fromPort": local_api._resolve_canonical_iface_id(src_mod, edge["fromPort"]),
                    "toPort": local_api._resolve_canonical_iface_id(dst_mod, edge["toPort"]),
                }
            )
        sheet_obj = {
            "id": cfg["sheetId"],
            "name": cfg["sheetName"],
            "nodes": cfg["nodes"],
            "edges": normalized_edges,
        }
        sheet_path = sheets_dir / f"{cfg['sheetId']}.yaml"
        if force or not sheet_path.exists():
            canon_sheet = local_api.web_sheet_to_canonical_dict(sheet_obj, merged_mods)
            sheet_path.write_text(
                sheet_header + yaml.safe_dump(canon_sheet, sort_keys=False),
                encoding="utf-8",
            )
            action = "WROTE"
        else:
            action = "KEPT "

        # 3. Write project.json so the web UI preserves exact demo layout & EMC joints
        proj_json_path = demo_dir / "project.json"
        if force or not proj_json_path.exists():
            proj_payload = {
                "format": "schemablock-project",
                "schema_version": "0.6",
                "readOnly": True,
                "projectName": cfg["projectName"],
                "activeSheetId": cfg["sheetId"],
                "sheets": [sheet_obj],
                "customModules": {},
            }
            proj_json_path.write_text(
                json.dumps(proj_payload, indent=2) + "\n", encoding="utf-8"
            )

        # 4. Validate the demo sheet strictly against library/ + local_modules/
        sheet_res = validate_sheet.validate_sheet_file(sheet_path, merged_mods, merged_paths)
        status = "PASS" if sheet_res["valid"] and not sheet_res["warnings"] else "FAIL"
        if status != "PASS":
            had_failure = True
        print(f"[{status}] {action} demos/{slug}/sheets/{cfg['sheetId']}.yaml")
        for err in sheet_res["errors"]:
            print(f"       ERROR   {err['path']}: {err['message']}")
        for warn in sheet_res["warnings"]:
            print(f"       WARNING {warn['path']}: {warn['message']}")

    return 1 if had_failure else 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Populate SchemaBlock's read-only demos/ directory."
    )
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=REPO_ROOT,
        help="Path to the SchemaBlock repository root",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing demo files instead of preserving them",
    )
    args = parser.parse_args()
    return seed_demos(args.repo_root.resolve(), force=args.force)


if __name__ == "__main__":
    sys.exit(main())