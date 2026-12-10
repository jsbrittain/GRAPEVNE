"""Typed v2 module and scene models."""
from __future__ import annotations

import json
from dataclasses import dataclass
from dataclasses import field
from pathlib import Path
from typing import Any

import yaml

from .errors import SchemaValidationError
from .schema import SCHEMA_VERSION
from .schema import validate_document


@dataclass(frozen=True)
class Port:
    ref: str
    label: str
    optional: bool = False
    multiple: bool = False
    description: str | None = None
    datatype: str | None = None
    extensions: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Port:
        return cls(
            ref=data["ref"],
            label=data["label"],
            optional=bool(data.get("optional", False)),
            multiple=bool(data.get("multiple", False)),
            description=data.get("description"),
            datatype=data.get("datatype"),
            extensions={k: v for k, v in data.items() if k.startswith("x-")},
        )

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "ref": self.ref,
            "label": self.label,
            "optional": self.optional,
            "multiple": self.multiple,
        }
        if self.description:
            out["description"] = self.description
        if self.datatype:
            out["datatype"] = self.datatype
        out.update(self.extensions)
        return out


@dataclass(frozen=True)
class Output:
    ref: str
    namespace: str
    label: str | None = None
    extensions: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Output:
        return cls(
            ref=data["ref"],
            namespace=data["namespace"],
            label=data.get("label"),
            extensions={k: v for k, v in data.items() if k.startswith("x-")},
        )

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "ref": self.ref,
            "namespace": self.namespace,
        }
        if self.label:
            out["label"] = self.label
        out.update(self.extensions)
        return out


@dataclass(frozen=True)
class ModuleMeta:
    name: str
    title: str
    version: str
    description: str
    ports: tuple[Port, ...]
    outputs: tuple[Output, ...]
    params_schema: str | None
    params_defaults: str | None
    entrypoint: str
    environment: str | None
    resources: tuple[str, ...]
    scripts: tuple[str, ...]
    tests: tuple[str, ...]
    compatibility: dict[str, str]
    extensions: dict[str, Any]
    path: Path | None = None
    schema_version: int = SCHEMA_VERSION

    @classmethod
    def from_dict(cls, data: dict[str, Any], *, path: Path | None = None) -> ModuleMeta:
        validate_document(data, "module", source=path or "<module>")

        ports = tuple(Port.from_dict(port) for port in data["ports"])
        outputs = tuple(Output.from_dict(output) for output in data["outputs"])

        port_refs = [port.ref for port in ports]
        if len(port_refs) != len(set(port_refs)):
            raise SchemaValidationError(
                f"{path or '<module>'}: duplicate port ref", errors=port_refs
            )

        namespaces = [output.namespace for output in outputs]
        if len(namespaces) != len(set(namespaces)):
            raise SchemaValidationError(
                f"{path or '<module>'}: duplicate output namespace",
                errors=namespaces,
            )

        params = data.get("params", {})
        return cls(
            name=data["name"],
            title=data["title"],
            version=data["version"],
            description=data.get("description", ""),
            ports=ports,
            outputs=outputs,
            params_schema=params.get("schema"),
            params_defaults=params.get("defaults"),
            entrypoint=data["entrypoint"],
            environment=data.get("environment"),
            resources=tuple(data.get("resources", [])),
            scripts=tuple(data.get("scripts", [])),
            tests=tuple(data.get("tests", [])),
            compatibility=dict(data.get("compatibility", {})),
            extensions={k: v for k, v in data.items() if k.startswith("x-")},
            path=path,
            schema_version=data["schema_version"],
        )

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "schema_version": self.schema_version,
            "kind": "module",
            "name": self.name,
            "title": self.title,
            "version": self.version,
            "description": self.description,
            "ports": [port.to_dict() for port in self.ports],
            "outputs": [output.to_dict() for output in self.outputs],
            "entrypoint": self.entrypoint,
            "resources": list(self.resources),
            "scripts": list(self.scripts),
            "tests": list(self.tests),
        }
        if self.params_schema or self.params_defaults:
            out["params"] = {
                key: value
                for key, value in {
                    "schema": self.params_schema,
                    "defaults": self.params_defaults,
                }.items()
                if value
            }
        if self.environment:
            out["environment"] = self.environment
        if self.compatibility:
            out["compatibility"] = dict(self.compatibility)
        out.update(self.extensions)
        return out

    @property
    def required_ports(self) -> tuple[Port, ...]:
        return tuple(port for port in self.ports if not port.optional)

    @property
    def optional_ports(self) -> tuple[Port, ...]:
        return tuple(port for port in self.ports if port.optional)


@dataclass(frozen=True)
class Scene:
    nodes: tuple[dict[str, Any], ...]
    edges: tuple[dict[str, Any], ...]
    groups: tuple[dict[str, Any], ...]
    lockfile: str | None = None
    extensions: dict[str, Any] = field(default_factory=dict)
    path: Path | None = None
    schema_version: int = SCHEMA_VERSION

    @classmethod
    def from_dict(cls, data: dict[str, Any], *, path: Path | None = None) -> Scene:
        validate_document(data, "scene", source=path or "<scene>")

        node_ids = [node["id"] for node in data["nodes"]]
        if len(node_ids) != len(set(node_ids)):
            raise SchemaValidationError(
                f"{path or '<scene>'}: duplicate node id", errors=node_ids
            )

        group_ids = [group["id"] for group in data.get("groups", [])]
        if len(group_ids) != len(set(group_ids)):
            raise SchemaValidationError(
                f"{path or '<scene>'}: duplicate group id", errors=group_ids
            )

        known_ids = set(node_ids) | set(group_ids)
        for edge in data["edges"]:
            for endpoint in ("source", "target"):
                if edge[endpoint] not in known_ids:
                    raise SchemaValidationError(
                        f"{path or '<scene>'}: edge {edge['id']} references "
                        f"unknown {endpoint}: {edge[endpoint]}"
                    )

        return cls(
            nodes=tuple(data["nodes"]),
            edges=tuple(data["edges"]),
            groups=tuple(data.get("groups", [])),
            lockfile=data.get("lockfile"),
            extensions={k: v for k, v in data.items() if k.startswith("x-")},
            path=path,
            schema_version=data["schema_version"],
        )

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "schema_version": self.schema_version,
            "nodes": list(self.nodes),
            "edges": list(self.edges),
            "groups": list(self.groups),
        }
        if self.lockfile:
            out["lockfile"] = self.lockfile
        out.update(self.extensions)
        return out


def _safe_child(root: Path, relative: str, *, label: str) -> Path:
    if Path(relative).is_absolute():
        raise SchemaValidationError(f"{label} must be relative: {relative}")
    target = (root / relative).resolve()
    try:
        target.relative_to(root.resolve())
    except ValueError as exc:
        raise SchemaValidationError(
            f"{label} escapes module directory: {relative}"
        ) from exc
    if not target.exists():
        raise SchemaValidationError(f"{label} not found: {relative}")
    return target


def load_module(module_dir: str | Path) -> ModuleMeta:
    """Load and validate a module directory containing ``module.yaml``."""

    root = Path(module_dir).expanduser().resolve()
    module_yaml = root / "module.yaml"
    if not module_yaml.is_file():
        raise SchemaValidationError(f"module.yaml not found in {root}")

    try:
        data = yaml.safe_load(module_yaml.read_text(encoding="utf-8"))
    except yaml.YAMLError as exc:
        raise SchemaValidationError(
            f"Invalid module YAML: {module_yaml}: {exc}"
        ) from exc
    if not isinstance(data, dict):
        raise SchemaValidationError(f"module.yaml must be a mapping: {module_yaml}")

    module = ModuleMeta.from_dict(data, path=module_yaml)
    _safe_child(root, module.entrypoint, label="entrypoint")
    if module.environment:
        _safe_child(root, module.environment, label="environment")
    if module.params_schema:
        _safe_child(root, module.params_schema, label="params.schema")
    if module.params_defaults:
        _safe_child(root, module.params_defaults, label="params.defaults")
    for resource in module.resources:
        _safe_child(root, resource, label="resource")
    for script in module.scripts:
        _safe_child(root, script, label="script")
    for test in module.tests:
        _safe_child(root, test, label="test")
    return module


def load_scene(path: str | Path) -> Scene:
    """Load and validate a JSON scene file."""

    scene_path = Path(path).expanduser().resolve()
    try:
        data = json.loads(scene_path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise SchemaValidationError(f"Scene not found: {scene_path}") from exc
    except json.JSONDecodeError as exc:
        raise SchemaValidationError(f"Invalid scene JSON: {scene_path}: {exc}") from exc
    if not isinstance(data, dict):
        raise SchemaValidationError(f"Scene must be a JSON object: {scene_path}")
    return Scene.from_dict(data, path=scene_path)
