#!/usr/bin/env python3
"""Automated tests for tools/local_api.py WorkspaceService and YAML round-tripping."""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
TOOLS_DIR = REPO_ROOT / "tools"
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

import local_api  # noqa: E402
import seed_demos  # noqa: E402
import validate_module  # noqa: E402
import validate_sheet  # noqa: E402


class TestLocalApiWorkspace(unittest.TestCase):
    """Verify disk library loading, canonical sheet loading, and strict save round-trips."""

    def test_loads_repo_library_and_starter_project(self) -> None:
        svc = local_api.WorkspaceService(REPO_ROOT)
        lib = svc.list_library_modules()
        self.assertIn("rpi_40pin_host", lib)
        self.assertIn("i2c_1wire_bridge", lib)
        self.assertTrue(lib["rpi_40pin_host"]["inRepoYaml"])

        project_slugs = [p["slug"] for p in svc.list_projects()]
        demo_slugs = [d["slug"] for d in svc.list_demos()]
        self.assertTrue(
            "rpi_1wire_carrier" in project_slugs or "rpi_1wire_carrier" in demo_slugs,
            f"Expected rpi_1wire_carrier in projects ({project_slugs}) or demos ({demo_slugs})",
        )

        loaded = (
            svc.load_demo("rpi_1wire_carrier")
            if "rpi_1wire_carrier" in demo_slugs
            else svc.load_project("rpi_1wire_carrier")
        )
        self.assertTrue(loaded["ok"])
        self.assertGreaterEqual(len(loaded["sheets"]), 1)
        sheet = loaded["sheets"][0]
        self.assertGreaterEqual(len(sheet["nodes"]), 2)
        self.assertGreaterEqual(len(sheet["edges"]), 3)

    def test_save_project_writes_strict_valid_yaml_and_reloads(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(REPO_ROOT / "library", root / "library")
            shutil.copytree(REPO_ROOT / "schemas", root / "schemas")
            (root / "projects").mkdir()

            svc = local_api.WorkspaceService(root)
            payload = {
                "projectName": "Bench Sensor Board",
                "activeSheetId": "bench_sheet",
                "sheets": [
                    {
                        "id": "bench_sheet",
                        "name": "Bench Sheet",
                        "nodes": [
                            {"id": "host", "moduleId": "rpi_40pin_host", "x": 60, "y": 80},
                            {
                                "id": "bridge_1",
                                "moduleId": "i2c_1wire_bridge",
                                "x": 460,
                                "y": 120,
                                "i2cAddr": "0x18",
                            },
                        ],
                        "edges": [
                            {"id": "e1", "fromNode": "host", "fromPort": "3V3_SYS", "toNode": "bridge_1", "toPort": "VCC"},
                            {"id": "e2", "fromNode": "host", "fromPort": "GND_SYS", "toNode": "bridge_1", "toPort": "GND"},
                            {"id": "e3", "fromNode": "host", "fromPort": "I2C1", "toNode": "bridge_1", "toPort": "I2C_IN"},
                        ],
                    }
                ],
                "customModules": {},
                "usedModuleDefs": {},
                "artifactsBySheet": {
                    "bench_sheet": {
                        "bom": "MPN,Qty\nTEST,1",
                        "dts": "/dts-v1/;",
                        "py": "print('ok')",
                    }
                },
            }

            res = svc.save_project("bench_sensor_board", payload)
            self.assertTrue(res["ok"])
            self.assertEqual(len(res["validation"]), 1)
            self.assertTrue(
                res["validation"][0]["valid"],
                f"Expected strict sheet pass, got: {res['validation'][0]}",
            )
            self.assertEqual(res["validation"][0]["warnings"], [])

            # Reload from disk via project.json and confirm exact round-trip
            reloaded = svc.load_project("bench_sensor_board")
            self.assertEqual(reloaded["projectName"], "Bench Sensor Board")
            self.assertEqual(reloaded["source"], "project.json")
            self.assertEqual(len(reloaded["sheets"][0]["nodes"]), 2)

            # Confirm build artifacts were written to build/
            self.assertTrue((root / "projects" / "bench_sensor_board" / "build" / "bench_sheet_bom.csv").is_file())

    def test_save_custom_block_to_library_passes_strict_validation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "library" / "modules").mkdir(parents=True)
            (root / "projects").mkdir(parents=True)

            svc = local_api.WorkspaceService(root)
            block = {
                "id": "bme280_sensor",
                "name": "BME280 Env Sensor",
                "version": "1.0.0",
                "category": "Sensor",
                "description": "Bosch BME280 I2C environmental sensor.",
                "hasI2cAddress": True,
                "defaultI2cAddr": "0x76",
                "validI2cAddrs": ["0x76", "0x77"],
                "ports": [
                    {"id": "VDD", "label": "VDD_3V3", "side": "left", "bus": "POWER", "role": "consumer", "voltage": 3.3, "required": True},
                    {"id": "GND", "label": "GND", "side": "left", "bus": "GND", "role": "consumer", "voltage": 0, "required": True},
                    {"id": "I2C", "label": "I2C_BUS", "side": "left", "bus": "I2C", "role": "consumer", "voltage": 3.3, "required": True},
                ],
            }
            res = svc.save_module({"module": block, "scope": "library"})
            self.assertTrue(res["ok"])
            self.assertTrue(res["validation"]["valid"], res["validation"])
            self.assertEqual(res["validation"]["warnings"], [])

            saved_path = root / "library" / "modules" / "bme280_sensor.yaml"
            self.assertTrue(saved_path.is_file())
            direct = validate_module.validate_file(saved_path)
            self.assertTrue(direct["valid"], direct)
            self.assertEqual(direct["warnings"], [])

    def test_rename_project_and_conflict_protection(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(REPO_ROOT / "library", root / "library")
            (root / "projects").mkdir()

            svc = local_api.WorkspaceService(root)
            svc.create_project(
                "alpha_board",
                {"projectName": "Alpha Board", "sheets": [{"id": "main", "name": "Main", "nodes": [], "edges": []}]},
            )
            svc.create_project(
                "beta_board",
                {"projectName": "Beta Board", "sheets": [{"id": "main", "name": "Main", "nodes": [], "edges": []}]},
            )

            # Attempting to create a project with an existing directory name must raise FileExistsError
            with self.assertRaises(FileExistsError):
                svc.create_project("alpha_board", {"projectName": "Alpha Duplicate", "sheets": []})

            # Attempting to rename onto an existing project directory must raise FileExistsError
            with self.assertRaises(FileExistsError):
                svc.rename_project("alpha_board", "beta_board", "Beta Board")

            # Valid rename moves the directory on disk and updates project.json
            res = svc.rename_project("alpha_board", "gamma_board", "Gamma Board")
            self.assertTrue(res["ok"])
            self.assertEqual(res["slug"], "gamma_board")
            self.assertFalse((root / "projects" / "alpha_board").exists())
            self.assertTrue((root / "projects" / "gamma_board").is_dir())
            reloaded = svc.load_project("gamma_board")
            self.assertEqual(reloaded["projectName"], "Gamma Board")

    def test_read_only_demos_directory_and_stale_sheet_cleanup(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(REPO_ROOT / "library", root / "library")
            (root / "projects").mkdir()
            demo_dir = root / "demos" / "reference_sensor"
            demo_dir.mkdir(parents=True)
            (demo_dir / "project.json").write_text(
                json.dumps(
                    {
                        "projectName": "Reference Sensor Demo",
                        "activeSheetId": "demo_main",
                        "sheets": [{"id": "demo_main", "name": "Demo Main", "nodes": [], "edges": []}],
                    }
                ),
                encoding="utf-8",
            )

            svc = local_api.WorkspaceService(root)
            demos = svc.list_demos()
            self.assertEqual(len(demos), 1)
            self.assertTrue(demos[0]["readOnly"])

            loaded_demo = svc.load_demo("reference_sensor")
            self.assertTrue(loaded_demo["readOnly"])
            self.assertTrue(loaded_demo["isDemo"])
            self.assertEqual(loaded_demo["projectName"], "Reference Sensor Demo")

            # Verify deletedSheetIds removes old renamed sheet YAML on save
            payload = {
                "projectName": "Rename Test",
                "activeSheetId": "sheet_one",
                "sheets": [
                    {
                        "id": "sheet_one",
                        "name": "Sheet One",
                        "nodes": [
                            {"id": "host", "moduleId": "rpi_40pin_host", "x": 60, "y": 80},
                            {"id": "bridge_1", "moduleId": "i2c_1wire_bridge", "x": 460, "y": 120, "i2cAddr": "0x18"},
                        ],
                        "edges": [
                            {"id": "e1", "fromNode": "host", "fromPort": "3V3_SYS", "toNode": "bridge_1", "toPort": "VCC"},
                            {"id": "e2", "fromNode": "host", "fromPort": "GND_SYS", "toNode": "bridge_1", "toPort": "GND"},
                            {"id": "e3", "fromNode": "host", "fromPort": "I2C1", "toNode": "bridge_1", "toPort": "I2C_IN"},
                        ],
                    }
                ],
            }
            svc.create_project("rename_test", payload)
            self.assertTrue((root / "projects" / "rename_test" / "sheets" / "sheet_one.yaml").is_file())

            # Rename sheet_one -> power_stage and save with deletedSheetIds
            payload["activeSheetId"] = "power_stage"
            payload["sheets"][0]["id"] = "power_stage"
            payload["sheets"][0]["name"] = "Power Stage"
            payload["deletedSheetIds"] = ["sheet_one"]
            svc.save_project("rename_test", payload)
            self.assertFalse((root / "projects" / "rename_test" / "sheets" / "sheet_one.yaml").exists())
            self.assertTrue((root / "projects" / "rename_test" / "sheets" / "power_stage.yaml").is_file())

    def test_project_backups_created_listed_and_restored(self) -> None:
        """Verify pre-save and auto-backup snapshots are stored in .backups/, pruned, and restorable."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(REPO_ROOT / "library", root / "library")
            (root / "projects").mkdir()

            svc = local_api.WorkspaceService(root)
            v1_payload = {
                "projectName": "Backup Test Board",
                "activeSheetId": "sheet_v1",
                "sheets": [
                    {
                        "id": "sheet_v1",
                        "name": "Version One",
                        "nodes": [{"id": "host", "moduleId": "rpi_40pin_host", "x": 60, "y": 80}],
                        "edges": [],
                    }
                ],
            }
            svc.create_project("backup_test", v1_payload)

            # 1. Saving an updated version must automatically archive v1 in .backups/
            v2_payload = {
                **v1_payload,
                "activeSheetId": "sheet_v2",
                "sheets": [
                    {
                        "id": "sheet_v2",
                        "name": "Version Two",
                        "nodes": [],
                        "edges": [],
                    }
                ],
            }
            svc.save_project("backup_test", v2_payload)
            backups = svc.list_project_backups("backup_test")
            self.assertEqual(len(backups), 1)
            self.assertEqual(backups[0]["reason"], "Pre-save disk backup")
            self.assertEqual(backups[0]["blockCount"], 1)

            # 2. Explicit auto-backup adds a snapshot without altering project.json
            auto_res = svc.create_project_backup(
                "backup_test",
                {
                    "reason": "Auto-save",
                    "projectName": "Backup Test Board",
                    "activeSheetId": "sheet_draft",
                    "sheets": [{"id": "sheet_draft", "name": "Draft", "nodes": [], "edges": []}],
                },
            )
            self.assertTrue(auto_res["ok"])
            backups_after = svc.list_project_backups("backup_test")
            self.assertEqual(len(backups_after), 2)
            # Active project.json on disk must still be Version Two
            current = svc.load_project("backup_test")
            self.assertEqual(current["activeSheetId"], "sheet_v2")

            # 3. Loading the older pre-save backup returns the exact Version One sheet
            pre_save_id = backups[0]["id"]
            restored = svc.load_project_backup("backup_test", pre_save_id)
            self.assertTrue(restored["ok"])
            self.assertEqual(restored["backup"]["activeSheetId"], "sheet_v1")
            self.assertEqual(len(restored["backup"]["sheets"][0]["nodes"]), 1)

    def test_seeded_demos_have_valid_matching_wire_ports_and_isolation_metadata(self) -> None:
        """Verify seeded demos resolve every edge endpoint to an exact port ID on its loaded block."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(REPO_ROOT / "library", root / "library")
            shutil.copytree(REPO_ROOT / "schemas", root / "schemas")
            (root / "projects").mkdir()

            rc = seed_demos.seed_demos(root, force=True)
            self.assertEqual(rc, 0, "Expected all seeded demos to pass strict validation")

            svc = local_api.WorkspaceService(root)
            lib_mods = svc.list_library_modules()
            for demo_summary in svc.list_demos():
                loaded = svc.load_demo(demo_summary["slug"])
                combined_mods = {**lib_mods, **(loaded.get("customModules") or {})}
                sheet = loaded["sheets"][0]
                node_map = {n["id"]: n for n in sheet["nodes"]}
                self.assertGreater(len(sheet["edges"]), 0, f"{demo_summary['slug']} has no edges")

                for edge in sheet["edges"]:
                    for node_key, port_key in (("fromNode", "fromPort"), ("toNode", "toPort")):
                        node = node_map[edge[node_key]]
                        mod = combined_mods[node["moduleId"]]
                        port_ids = {p["id"] for p in mod["ports"]}
                        self.assertIn(
                            edge[port_key],
                            port_ids,
                            f"{demo_summary['slug']}: {node['id']}.{edge[port_key]} not in {sorted(port_ids)}",
                        )

            iso_demo = svc.load_demo("isolated_sensor_bus")
            self.assertTrue(iso_demo["customModules"]["iso_dcdc_5v_3v3"]["isolatedBarrier"])
            self.assertTrue(iso_demo["customModules"]["iso_i2c_mux"]["isolatedBarrier"])

    def test_protocol_fallback_resolves_custom_onewire_interface_names(self) -> None:
        """Verify 1W_OUT resolves to any 1-wire protocol interface key on i2c_1wire_bridge."""
        fake_mod = {
            "module": {"id": "i2c_1wire_bridge"},
            "interfaces": {
                "vdd": {"protocol": "power_rail", "direction": "power"},
                "gnd": {"protocol": "power_rail", "direction": "ground"},
                "i2c_host": {"protocol": "i2c", "direction": "bidirectional"},
                "onewire_bus": {"protocol": "onewire", "direction": "bidirectional"},
            },
        }
        self.assertEqual(
            local_api._resolve_canonical_iface_id(fake_mod, "1W_OUT"),
            "onewire_bus",
        )

    def test_repo_library_pin_sides_labels_and_bus_types(self) -> None:
        """Verify top/bottom anchors, anchor labels, and GPIO/STRAP buses map cleanly for the UI."""
        svc = local_api.WorkspaceService(REPO_ROOT)
        lib = svc.list_library_modules()

        host_ports = {p["id"]: p for p in lib["rpi_40pin_host"]["ports"]}
        self.assertEqual(host_ports["pwr_5v"]["side"], "right")
        self.assertEqual(host_ports["pwr_3v3"]["side"], "right")
        self.assertEqual(host_ports["gnd"]["side"], "right")
        self.assertEqual(host_ports["gnd"]["role"], "provider")
        self.assertEqual(host_ports["pwr_5v"]["label"], "5V")
        self.assertEqual(host_ports["gpio_spare"]["bus"], "GPIO")

        bridge_ports = {p["id"]: p for p in lib["i2c_1wire_bridge"]["ports"]}
        self.assertEqual(bridge_ports["vdd"]["side"], "left")
        self.assertEqual(bridge_ports["gnd"]["side"], "left")
        self.assertEqual(bridge_ports["onewire_bus"]["side"], "right")
        self.assertEqual(bridge_ports["onewire_bus"]["bus"], "1-WIRE")
        self.assertEqual(bridge_ports["onewire_bus"]["label"], "1-Wire")
        self.assertEqual(bridge_ports["strong_pullup_ctrl"]["bus"], "GPIO")
        self.assertEqual(bridge_ports["addr_select"]["bus"], "STRAP")


if __name__ == "__main__":
    unittest.main()