"""Command-line interface for the headless core."""
from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from . import __version__
from .errors import GrapevneError
from .errors import UnsupportedFeature
from .model import load_module
from .model import load_scene
from .repositories import load_repository
from .repositories import MANIFEST_NAME
from .schema import schema_dir
from .schema import SCHEMA_VERSION


def _print(data: Any, *, as_json: bool) -> None:
    if as_json:
        print(json.dumps(data, indent=2, sort_keys=True))
    else:
        print(data)


def _classify(path: Path) -> str:
    if path.is_dir():
        if (path / MANIFEST_NAME).is_file():
            return "repo"
        if (path / "module.yaml").is_file():
            return "module"
        raise UnsupportedFeature(f"Not a v2 module or repository: {path}")
    if path.is_file() and path.suffix == ".json":
        return "scene"
    raise UnsupportedFeature(f"Unsupported path: {path}")


def _validate_path(path: Path) -> dict[str, Any]:
    kind = _classify(path)
    if kind == "repo":
        repo = load_repository(path)
        return {
            "ok": True,
            "kind": "repo",
            "path": str(path),
            "name": repo.manifest.name,
            "modules": len(repo.modules),
        }
    if kind == "module":
        module = load_module(path)
        return {
            "ok": True,
            "kind": "module",
            "path": str(path),
            "name": module.name,
            "version": module.version,
        }
    scene = load_scene(path)
    return {
        "ok": True,
        "kind": "scene",
        "path": str(path),
        "nodes": len(scene.nodes),
        "edges": len(scene.edges),
    }


def _cmd_validate(args: argparse.Namespace) -> int:
    results: list[dict[str, Any]] = []
    failed = False
    for raw in args.paths:
        path = Path(raw).expanduser().resolve()
        try:
            results.append(_validate_path(path))
        except GrapevneError as exc:
            failed = True
            results.append({"ok": False, "path": str(path), **exc.as_dict()})
    if args.json:
        _print(results, as_json=True)
    else:
        for result in results:
            if result["ok"]:
                print(f"OK   {result['kind']}: {result['path']}")
            else:
                print(f"FAIL {result['path']}: {result['message']}")
                for error in result.get("detail", []):
                    print(f"     {error}")
    return 2 if failed else 0


def _cmd_modules_list(args: argparse.Namespace) -> int:
    repo = load_repository(args.repo)
    modules = [
        {
            "name": module.name,
            "title": module.title,
            "version": module.version,
            "path": str(module.path.parent if module.path else ""),
        }
        for module in repo.modules
    ]
    if args.json:
        _print({"repo": repo.manifest.name, "modules": modules}, as_json=True)
    else:
        for module in modules:
            print(f"{module['name']} {module['version']} ({module['path']})")
    return 0


def _cmd_modules_get(args: argparse.Namespace) -> int:
    repo = load_repository(args.repo)
    module = repo.get(args.name)
    data = module.to_dict()
    if args.json:
        _print(data, as_json=True)
    else:
        print(yaml_like(data))
    return 0


def yaml_like(data: dict[str, Any]) -> str:
    """Small YAML-like renderer to avoid an extra dependency in output."""

    import yaml

    return yaml.safe_dump(data, sort_keys=False)


def _cmd_version(args: argparse.Namespace) -> int:
    data = {
        "gvne": __version__,
        "schema_version": SCHEMA_VERSION,
        "schema_dir": str(schema_dir()),
    }
    if args.json:
        _print(data, as_json=True)
    else:
        print(f"gvne {data['gvne']} (schema v{data['schema_version']})")
        print(f"schemas: {data['schema_dir']}")
    return 0


def _cmd_unsupported(args: argparse.Namespace) -> int:
    raise UnsupportedFeature(
        f"`{args.command}` is not implemented in the core skeleton; see rfc/0003"
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="gvne", description="GRAPEVNE headless core")
    sub = parser.add_subparsers(dest="command", required=True)

    version = sub.add_parser("version", help="show tool/schema versions")
    version.add_argument("--json", action="store_true")
    version.set_defaults(func=_cmd_version)

    validate = sub.add_parser("validate", help="validate a module, repository or scene")
    validate.add_argument("paths", nargs="+")
    validate.add_argument("--json", action="store_true")
    validate.set_defaults(func=_cmd_validate)

    modules = sub.add_parser("modules", help="inspect repository modules")
    modules_sub = modules.add_subparsers(dest="modules_command", required=True)

    modules_list = modules_sub.add_parser("list", help="list modules in a repository")
    modules_list.add_argument("repo")
    modules_list.add_argument("--json", action="store_true")
    modules_list.set_defaults(func=_cmd_modules_list)

    modules_get = modules_sub.add_parser("get", help="show one module")
    modules_get.add_argument("repo")
    modules_get.add_argument("name")
    modules_get.add_argument("--json", action="store_true")
    modules_get.set_defaults(func=_cmd_modules_get)

    for name, help_text in (
        ("build", "build a workflow (next phase)"),
        ("run", "run a workflow (next phase)"),
        ("lock", "write/update a lockfile (next phase)"),
        ("migrate", "convert v1 artifacts (next phase)"),
    ):
        command = sub.add_parser(name, help=help_text)
        command.add_argument("args", nargs="*")
        command.add_argument("--json", action="store_true")
        command.set_defaults(func=_cmd_unsupported, command=name)

    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return int(args.func(args))
    except GrapevneError as exc:
        if getattr(args, "json", False):
            print(json.dumps({"ok": False, **exc.as_dict()}, indent=2, sort_keys=True))
        else:
            print(f"error: {exc.message}", file=sys.stderr)
            for error in exc.as_dict().get("detail", []) or []:
                print(f"  {error}", file=sys.stderr)
        return exc.exit_code


if __name__ == "__main__":
    raise SystemExit(main())
