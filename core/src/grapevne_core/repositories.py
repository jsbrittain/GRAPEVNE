"""Repository manifest and local discovery."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml

from .errors import NotFoundError
from .errors import SchemaValidationError
from .model import load_module
from .model import ModuleMeta
from .schema import validate_document

MANIFEST_NAME = "grapevne.repo.yaml"


@dataclass(frozen=True)
class RepoModule:
    path: str
    version: str


@dataclass(frozen=True)
class RepoManifest:
    name: str
    title: str
    description: str
    maintainers: tuple[dict[str, str], ...]
    modules: tuple[RepoModule, ...]
    path: Path | None = None

    @classmethod
    def from_dict(
        cls, data: dict[str, Any], *, path: Path | None = None
    ) -> RepoManifest:
        validate_document(data, "repo", source=path or "<repo>")
        return cls(
            name=data["name"],
            title=data.get("title", data["name"]),
            description=data.get("description", ""),
            maintainers=tuple(data.get("maintainers", [])),
            modules=tuple(
                RepoModule(path=item["path"], version=item["version"])
                for item in data["modules"]
            ),
            path=path,
        )

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "schema_version": 2,
            "name": self.name,
            "title": self.title,
            "modules": [
                {"path": module.path, "version": module.version}
                for module in self.modules
            ],
        }
        if self.description:
            out["description"] = self.description
        if self.maintainers:
            out["maintainers"] = list(self.maintainers)
        return out


@dataclass(frozen=True)
class Repository:
    root: Path
    manifest: RepoManifest
    modules: tuple[ModuleMeta, ...]

    def get(self, name: str) -> ModuleMeta:
        for module in self.modules:
            if module.name == name:
                return module
        raise NotFoundError(f"Module not found: {name}")

    def to_dict(self) -> dict[str, Any]:
        return {
            "root": str(self.root),
            "manifest": self.manifest.to_dict(),
            "modules": [
                {
                    "name": module.name,
                    "title": module.title,
                    "version": module.version,
                    "path": str(module.path.parent if module.path else ""),
                }
                for module in self.modules
            ],
        }


def _resolve_module_dir(root: Path, relative: str) -> Path:
    if Path(relative).is_absolute():
        raise SchemaValidationError(f"Module path must be relative: {relative}")
    target = (root / relative).resolve()
    try:
        target.relative_to(root.resolve())
    except ValueError as exc:
        raise SchemaValidationError(
            f"Module path escapes repository: {relative}"
        ) from exc
    if not target.is_dir():
        raise SchemaValidationError(f"Module directory not found: {relative}")
    return target


def load_repository(root: str | Path) -> Repository:
    """Load a local v2 repository and all modules in its manifest."""

    repo_root = Path(root).expanduser().resolve()
    manifest_path = repo_root / MANIFEST_NAME
    if not manifest_path.is_file():
        raise NotFoundError(
            f"{MANIFEST_NAME} not found in {repo_root}; legacy repositories must be "
            "converted with `gvne migrate repo`"
        )

    try:
        data = yaml.safe_load(manifest_path.read_text(encoding="utf-8"))
    except yaml.YAMLError as exc:
        raise SchemaValidationError(
            f"Invalid repository YAML: {manifest_path}: {exc}"
        ) from exc
    if not isinstance(data, dict):
        raise SchemaValidationError(
            f"Repository manifest must be a mapping: {manifest_path}"
        )

    manifest = RepoManifest.from_dict(data, path=manifest_path)

    seen_paths: set[str] = set()
    seen_names: set[str] = set()
    modules: list[ModuleMeta] = []
    for entry in manifest.modules:
        if entry.path in seen_paths:
            raise SchemaValidationError(f"Duplicate module path: {entry.path}")
        seen_paths.add(entry.path)

        module_dir = _resolve_module_dir(repo_root, entry.path)
        module = load_module(module_dir)
        if module.name in seen_names:
            raise SchemaValidationError(f"Duplicate module name: {module.name}")
        seen_names.add(module.name)

        if module.version != entry.version:
            raise SchemaValidationError(
                f"{entry.path}: manifest version {entry.version} does not match "
                f"module version {module.version}"
            )
        modules.append(module)

    return Repository(root=repo_root, manifest=manifest, modules=tuple(modules))
