#!/usr/bin/env python3
"""Automated regression suite for schemablock module and sheet validators."""

from __future__ import annotations

import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any

import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent
TOOLS_DIR = REPO_ROOT / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import validate_module  # noqa: E402
import validate_sheet  # noqa: E402


def resolve_templates_dir() -> Path:
    """Prefer library/templates/, falling back to legacy top-level templates/."""
    library_templates = REPO_ROOT / "library" / "templates"
    if library_templates.is_dir():
        return library_templates
    return REPO_ROOT / "templates"


def discover_repo_sheets() -> list[Path]:
    """Collect tracked reference sheets under demos/*/sheets/ (ignoring WIP user projects/).

    Falls back to projects/*/sheets/ or legacy sheets/ only when demos/ is not present yet.
    """
    demos_dir = REPO_ROOT / "demos"
    if demos_dir.is_dir():
        demo_sheets: list[Path] = []
        for ext in ("*.yaml", "*.yml"):
            demo_sheets.extend(sorted(demos_dir.glob(f"*/sheets/{ext}")))
        if demo_sheets:
            return demo_sheets

    sheets: list[Path] = []
    projects_dir = REPO_ROOT / "projects"
    if projects_dir.is_dir():
        for ext in ("*.yaml", "*.yml"):
            sheets.extend(sorted(projects_dir.glob(f"*/sheets/{ext}")))
    if not sheets:
        legacy_sheets = REPO_ROOT / "sheets"
        if legacy_sheets.is_dir():
            for ext in ("*.yaml", "*.yml"):
                sheets.extend(sorted(legacy_sheets.glob(ext)))
    return sheets


def discover_local_module_files() -> list[Path]:
    """Collect tracked demo-local module YAMLs under demos/*/local_modules/."""
    files: list[Path] = []
    demos_dir = REPO_ROOT / "demos"
    if demos_dir.is_dir():
        for ext in ("*.yaml", "*.yml"):
            files.extend(sorted(demos_dir.glob(f"*/local_modules/{ext}")))
    return files


def make_clean_sheet() -> dict[str, Any]:
    """Return a valid baseline sheet wiring rpi_40pin_host to one i2c_1wire_bridge."""
    return {
        "schema_version": "1.0",
        "sheet": {
            "id": "test_carrier",
            "name": "Test Carrier Sheet",
            "version": "0.1.0",
        },
        "instances": {
            "host": {
                "module": "rpi_40pin_host",
                "variant": "rpi_hat_female_2x20",
                "parameters": {
                    "rail_3v3_max_current_ma": 500,
                    "rail_5v_max_current_ma": "1.5A",
                    "i2c1_clock_khz": "100kHz",
                    "allow_hat_id_pins": False,
                },
                "canvas_pos": {"x": 80, "y": 80},
            },
            "bridge_1": {
                "module": "i2c_1wire_bridge",
                "variant": "soldered_onboard",
                "parameters": {
                    "i2c_address": "0x18",
                    "i2c_pullup_enabled": True,
                    "i2c_pullup_resistance": "4.7kΩ",
                },
                "canvas_pos": {"x": 460, "y": 120},
            },
        },
        "nets": {
            "rail_3v3": {"endpoints": ["host.pwr_3v3", "bridge_1.vdd"]},
            "gnd": {"endpoints": ["host.gnd", "bridge_1.gnd"]},
            "i2c1_bus": {"endpoints": ["host.i2c1", "bridge_1.i2c_host"]},
        },
    }


class TestRepoBaseline(unittest.TestCase):
    """Validate tracked JSON schemas, library modules, templates, and project sheets."""

    def test_json_schemas_parse_cleanly(self) -> None:
        for schema_name in ("module.schema.json", "sheet.schema.json"):
            path = REPO_ROOT / "schemas" / schema_name
            self.assertTrue(path.is_file(), f"Missing schema file: {path}")
            parsed = json.loads(path.read_text(encoding="utf-8"))
            self.assertIn("$schema", parsed)
            self.assertIn("required", parsed)
            self.assertIn("properties", parsed)

    def test_repo_modules_and_template_pass_strict(self) -> None:
        templates_dir = resolve_templates_dir()
        modules_dir = validate_sheet.resolve_default_modules_dir()
        targets = (
            [templates_dir / "module_template.yaml"]
            + sorted(modules_dir.glob("*.yaml"))
            + discover_local_module_files()
        )
        self.assertGreaterEqual(len(targets), 3)
        for path in targets:
            res = validate_module.validate_file(path)
            self.assertTrue(res["valid"], f"{path} errors: {res['errors']}")
            self.assertEqual(res["warnings"], [], f"{path} warnings: {res['warnings']}")

    def test_repo_sheets_pass_strict(self) -> None:
        base_modules, base_paths = validate_sheet.load_module_library(
            validate_sheet.resolve_default_modules_dir()
        )
        sheet_files = discover_repo_sheets()
        self.assertGreaterEqual(len(sheet_files), 1)
        for path in sheet_files:
            local_dir = validate_sheet.find_project_local_modules_dir(path)
            modules, module_paths = validate_sheet.merge_module_libraries(
                base_modules, base_paths, local_dir
            )
            res = validate_sheet.validate_sheet_file(path, modules, module_paths)
            self.assertTrue(res["valid"], f"{path} errors: {res['errors']}")
            self.assertEqual(res["warnings"], [], f"{path} warnings: {res['warnings']}")


class TestModuleValidator(unittest.TestCase):
    """Unit tests for single-module schema, YAML key uniqueness, and isolation checks."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.modules, _ = validate_sheet.load_module_library(
            validate_sheet.resolve_default_modules_dir()
        )

    def test_duplicate_yaml_keys_rejected(self) -> None:
        bad_yaml = "schema_version: '1.0'\nschema_version: '1.0'\n"
        with self.assertRaises(yaml.constructor.ConstructorError):
            yaml.load(bad_yaml, Loader=validate_module.UniqueKeySafeLoader)

    def test_ui_key_in_electrical_section_warns(self) -> None:
        mod = copy.deepcopy(self.modules["i2c_1wire_bridge"])
        mod["interfaces"]["i2c_host"]["color"] = "#ff0000"
        mv = validate_module.ModuleValidator()
        self.assertTrue(mv.validate(mod))
        self.assertTrue(
            any("UI-only key 'color'" in w.message for w in mv.warnings),
            f"Expected UI-only warning, got: {mv.warnings}",
        )

    def test_unknown_power_domain_errors(self) -> None:
        mod = copy.deepcopy(self.modules["i2c_1wire_bridge"])
        mod["interfaces"]["i2c_host"]["power_domain"] = "nonexistent_rail"
        mv = validate_module.ModuleValidator()
        self.assertFalse(mv.validate(mod))
        self.assertTrue(
            any("unknown power domain" in e.message for e in mv.errors),
            f"Expected unknown power domain error, got: {mv.errors}",
        )


class TestSheetValidator(unittest.TestCase):
    """Cross-module ERC, power budget, I2C pull-up, layout, and local-override tests."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.modules, cls.module_paths = validate_sheet.load_module_library(
            validate_sheet.resolve_default_modules_dir()
        )

    def run_sheet(self, sheet_data: dict[str, Any]) -> validate_sheet.SheetValidator:
        sv = validate_sheet.SheetValidator(self.modules, self.module_paths)
        sv.validate(sheet_data)
        return sv

    def test_clean_baseline_has_no_errors_or_warnings(self) -> None:
        sv = self.run_sheet(make_clean_sheet())
        self.assertEqual(sv.errors, [])
        self.assertEqual(sv.warnings, [])

    def test_5v_bridge_violates_3v3_i2c_and_pullup_rail(self) -> None:
        sheet = make_clean_sheet()
        sheet["nets"]["rail_3v3"]["endpoints"] = ["host.pwr_5v", "bridge_1.vdd"]
        sv = self.run_sheet(sheet)
        msgs = [e.message for e in sv.errors]
        self.assertTrue(any("logic voltage violation" in m for m in msgs), msgs)
        self.assertTrue(any("I2C pull-up" in m for m in msgs), msgs)

    def test_i2c_parallel_pullup_below_1k_warns(self) -> None:
        sheet = make_clean_sheet()
        sheet["instances"]["bridge_1"]["parameters"]["i2c_pullup_resistance"] = "2.2kΩ"
        sv = self.run_sheet(sheet)
        self.assertEqual(sv.errors, [])
        self.assertTrue(
            any("combined I2C parallel pull-up resistance" in w.message for w in sv.warnings),
            sv.warnings,
        )

    def test_duplicate_i2c_address_on_shared_bus_errors(self) -> None:
        sheet = make_clean_sheet()
        sheet["instances"]["bridge_2"] = copy.deepcopy(sheet["instances"]["bridge_1"])
        sheet["instances"]["bridge_2"]["canvas_pos"] = {"x": 460, "y": 260}
        sheet["nets"]["rail_3v3"]["endpoints"].append("bridge_2.vdd")
        sheet["nets"]["gnd"]["endpoints"].append("bridge_2.gnd")
        sheet["nets"]["i2c1_bus"]["endpoints"].append("bridge_2.i2c_host")
        sv = self.run_sheet(sheet)
        self.assertTrue(
            any("duplicate i2c_address='0x18'" in e.message for e in sv.errors),
            sv.errors,
        )

    def test_reserved_hat_id_pins_warns_unless_overridden(self) -> None:
        sheet = make_clean_sheet()
        sheet["nets"]["i2c1_bus"]["endpoints"] = ["host.i2c0_id", "bridge_1.i2c_host"]
        sv_warn = self.run_sheet(sheet)
        self.assertEqual(sv_warn.errors, [])
        self.assertTrue(
            any("reserved interface host.i2c0_id" in w.message for w in sv_warn.warnings),
            sv_warn.warnings,
        )

        sheet["instances"]["host"]["parameters"]["allow_hat_id_pins"] = True
        sv_ok = self.run_sheet(sheet)
        self.assertEqual(sv_ok.errors, [])
        self.assertEqual(sv_ok.warnings, [])

    def test_rail_current_budget_exceeded_errors(self) -> None:
        sheet = make_clean_sheet()
        sheet["instances"]["host"]["parameters"]["rail_3v3_max_current_ma"] = 50
        for idx, addr in ((2, "0x19"), (3, "0x1A")):
            name = f"bridge_{idx}"
            sheet["instances"][name] = copy.deepcopy(sheet["instances"]["bridge_1"])
            sheet["instances"][name]["parameters"]["i2c_address"] = addr
            sheet["instances"][name]["parameters"]["i2c_pullup_enabled"] = False
            sheet["instances"][name]["canvas_pos"] = {"x": 460, "y": 120 + (idx - 1) * 140}
            sheet["nets"]["rail_3v3"]["endpoints"].append(f"{name}.vdd")
            sheet["nets"]["gnd"]["endpoints"].append(f"{name}.gnd")
            sheet["nets"]["i2c1_bus"]["endpoints"].append(f"{name}.i2c_host")
        sv = self.run_sheet(sheet)
        self.assertTrue(
            any("current budget exceeded" in e.message for e in sv.errors),
            sv.errors,
        )

    def test_power_to_ground_short_errors(self) -> None:
        sheet = make_clean_sheet()
        sheet["nets"]["rail_3v3"]["endpoints"].append("bridge_1.gnd")
        sv = self.run_sheet(sheet)
        self.assertTrue(
            any("power-to-ground short" in e.message for e in sv.errors),
            sv.errors,
        )

    def test_unit_override_accepts_compatible_and_rejects_mismatched(self) -> None:
        ok_sheet = make_clean_sheet()
        ok_sheet["instances"]["host"]["parameters"]["i2c1_clock_khz"] = "400kHz"
        sv_ok = self.run_sheet(ok_sheet)
        self.assertEqual(sv_ok.errors, [])

        bad_sheet = make_clean_sheet()
        bad_sheet["instances"]["host"]["parameters"]["rail_3v3_max_current_ma"] = "5V"
        sv_bad = self.run_sheet(bad_sheet)
        self.assertTrue(
            any("incompatible unit" in e.message for e in sv_bad.errors),
            sv_bad.errors,
        )

    def test_variant_conflicts_with_physical_variant_param(self) -> None:
        sheet = make_clean_sheet()
        sheet["instances"]["bridge_1"]["variant"] = "soldered_onboard"
        sheet["instances"]["bridge_1"]["parameters"]["physical_variant"] = "breakout_header_1x5"
        sv = self.run_sheet(sheet)
        self.assertTrue(
            any("conflicts with parameters.physical_variant" in e.message for e in sv.errors),
            sv.errors,
        )

    def test_canvas_overlap_exact_and_partial_warns(self) -> None:
        sheet = make_clean_sheet()
        sheet["instances"]["bridge_2"] = copy.deepcopy(sheet["instances"]["bridge_1"])
        sheet["instances"]["bridge_2"]["parameters"]["i2c_address"] = "0x19"
        sheet["nets"]["rail_3v3"]["endpoints"].append("bridge_2.vdd")
        sheet["nets"]["gnd"]["endpoints"].append("bridge_2.gnd")
        sheet["nets"]["i2c1_bus"]["endpoints"].append("bridge_2.i2c_host")

        # Exact overlap at (460, 120)
        sv_exact = self.run_sheet(sheet)
        self.assertEqual(sv_exact.errors, [])
        self.assertTrue(
            any("overlaps 'bridge_1'" in w.message for w in sv_exact.warnings),
            sv_exact.warnings,
        )

        # Partial overlap at (550, 180) inside bridge_1 (460..640, 120..230)
        sheet["instances"]["bridge_2"]["canvas_pos"] = {"x": 550, "y": 180}
        sv_partial = self.run_sheet(sheet)
        self.assertTrue(
            any("overlaps 'bridge_1'" in w.message for w in sv_partial.warnings),
            sv_partial.warnings,
        )

        # Clear vertical placement at (460, 260)
        sheet["instances"]["bridge_2"]["canvas_pos"] = {"x": 460, "y": 260}
        sv_clear = self.run_sheet(sheet)
        self.assertEqual(sv_clear.errors, [])
        self.assertEqual(sv_clear.warnings, [])

    def test_project_local_modules_override_shared_library(self) -> None:
        """Verify projects/<name>/local_modules/ is auto-discovered and overrides library/modules/."""
        sheet = make_clean_sheet()
        sheet["instances"]["bridge_1"]["parameters"]["i2c_address"] = "0x1C"

        # 1. Fails against the shared library alone (0x1C is not in default options)
        sv_shared = self.run_sheet(sheet)
        self.assertTrue(
            any("not in allowed options" in e.message for e in sv_shared.errors),
            sv_shared.errors,
        )

        # 2. Succeeds when a project-local override adds 0x1C under projects/<name>/local_modules/
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "library" / "modules").mkdir(parents=True)
            proj_sheets = root / "projects" / "custom_carrier" / "sheets"
            proj_local = root / "projects" / "custom_carrier" / "local_modules"
            proj_sheets.mkdir(parents=True)
            proj_local.mkdir(parents=True)

            local_bridge = copy.deepcopy(self.modules["i2c_1wire_bridge"])
            local_bridge["parameters"]["i2c_address"]["options"] = [
                *local_bridge["parameters"]["i2c_address"]["options"],
                "0x1C",
            ]
            local_mod_path = proj_local / "i2c_1wire_bridge.yaml"
            local_mod_path.write_text(
                yaml.safe_dump(local_bridge, sort_keys=False), encoding="utf-8"
            )

            sheet_path = proj_sheets / "carrier.yaml"
            sheet_path.write_text(yaml.safe_dump(sheet, sort_keys=False), encoding="utf-8")

            discovered = validate_sheet.find_project_local_modules_dir(sheet_path)
            self.assertEqual(discovered, proj_local.resolve())

            merged_modules, merged_paths = validate_sheet.merge_module_libraries(
                self.modules, self.module_paths, discovered
            )
            self.assertEqual(merged_paths["i2c_1wire_bridge"], local_mod_path.resolve())

            res = validate_sheet.validate_sheet_file(sheet_path, merged_modules, merged_paths)
            self.assertTrue(res["valid"], f"Expected local override to pass, errors: {res['errors']}")
            self.assertEqual(res["warnings"], [])


if __name__ == "__main__":
    unittest.main()