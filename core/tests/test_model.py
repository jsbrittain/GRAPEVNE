from __future__ import annotations

from pathlib import Path

import pytest
from grapevne_core import load_module
from grapevne_core import load_repository
from grapevne_core import load_scene
from grapevne_core import SchemaValidationError

FIXTURES = Path(__file__).parent / "fixtures"
REPO = FIXTURES / "repo-v2"


def test_load_module() -> None:
    module = load_module(REPO / "modules/Tutorial/copy_run")
    assert module.name == "copy_run"
    assert module.version == "1.0.0"
    assert [port.ref for port in module.ports] == ["in"]
    assert [output.namespace for output in module.outputs] == ["out"]
    assert not module.ports[0].optional


def test_load_repository() -> None:
    repo = load_repository(REPO)
    assert repo.manifest.name == "test-repo"
    assert [module.name for module in repo.modules] == ["copy_run", "touch"]
    assert repo.get("touch").version == "1.0.0"


def test_load_scene() -> None:
    scene = load_scene(FIXTURES / "scene-v2.json")
    assert len(scene.nodes) == 2
    assert len(scene.edges) == 1
    assert scene.nodes[0]["type"] == "source"


def test_module_rejects_path_traversal(tmp_path: Path) -> None:
    module_dir = tmp_path / "module"
    module_dir.mkdir()
    (module_dir / "module.yaml").write_text(
        """schema_version: 2
kind: module
name: escape
title: Escape
version: 1.0.0
ports: []
outputs:
  - ref: out
    namespace: out
entrypoint: ../outside/Snakefile
""",
        encoding="utf-8",
    )
    with pytest.raises(SchemaValidationError):
        load_module(module_dir)


def test_scene_requires_source(tmp_path: Path) -> None:
    scene = tmp_path / "scene.json"
    scene.write_text(
        '{"schema_version": 2, "nodes": [{"id": "n0", "type": "module", "name": "x"}], "edges": []}',
        encoding="utf-8",
    )
    with pytest.raises(SchemaValidationError):
        load_scene(scene)


def test_module_rejects_duplicate_ports(tmp_path: Path) -> None:
    module_dir = tmp_path / "module"
    (module_dir / "workflow").mkdir(parents=True)
    (module_dir / "workflow/Snakefile").write_text("", encoding="utf-8")
    (module_dir / "module.yaml").write_text(
        """schema_version: 2
kind: module
name: duplicate
title: Duplicate
version: 1.0.0
ports:
  - ref: in
    label: A
  - ref: in
    label: B
outputs:
  - ref: out
    namespace: out
entrypoint: workflow/Snakefile
""",
        encoding="utf-8",
    )
    with pytest.raises(SchemaValidationError):
        load_module(module_dir)
