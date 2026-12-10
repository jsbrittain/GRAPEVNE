from __future__ import annotations

import json
from pathlib import Path

from grapevne_core.cli import main

FIXTURES = Path(__file__).parent / "fixtures"
REPO = FIXTURES / "repo-v2"


def test_version(capsys) -> None:
    assert main(["version", "--json"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["schema_version"] == 2
    assert data["gvne"] == "0.5.0.dev0"


def test_validate(capsys) -> None:
    assert main(["validate", str(REPO), str(FIXTURES / "scene-v2.json"), "--json"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert {item["kind"] for item in data} == {"repo", "scene"}
    assert all(item["ok"] for item in data)


def test_validate_reports_failure(capsys, tmp_path: Path) -> None:
    bad = tmp_path / "bad.yaml"
    bad.write_text("nope: true\n", encoding="utf-8")
    assert main(["validate", str(bad), "--json"]) == 2
    data = json.loads(capsys.readouterr().out)
    assert data[0]["ok"] is False
    assert data[0]["code"] == "UNSUPPORTED_FEATURE"


def test_modules_list(capsys) -> None:
    assert main(["modules", "list", str(REPO), "--json"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["repo"] == "test-repo"
    assert [module["name"] for module in data["modules"]] == ["copy_run", "touch"]


def test_modules_get(capsys) -> None:
    assert main(["modules", "get", str(REPO), "copy_run", "--json"]) == 0
    data = json.loads(capsys.readouterr().out)
    assert data["name"] == "copy_run"
    assert data["ports"][0]["ref"] == "in"


def test_unimplemented_commands_return_unsupported(capsys) -> None:
    assert main(["build"]) == 4
    captured = capsys.readouterr()
    assert "not implemented" in captured.err
