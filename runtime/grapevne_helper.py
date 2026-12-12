"""Small boundary helper for GRAPEVNE v2 modules.

This file is copied into generated workflows. It deliberately has no external
dependencies and does not install anything at runtime.

Usage in a module Snakefile:

    configfile: "config/config.yaml"
    from grapevne_helper import Grapevne

    gv = Grapevne(config)

    rule example:
        input: gv.input("in", "data.csv")
        output: gv.output("out", "result.csv")
        params: threshold = gv.param("threshold")
"""

from __future__ import annotations

import os

_MISSING = object()


class Grapevne:
    def __init__(self, config):
        self.config = config or {}
        meta = self.config.get("gvne", {})
        self.inputs = meta.get("inputs", {}) or {}
        self.outputs = meta.get("outputs", {}) or {}
        self.namespace = meta.get("namespace", "out")

    @staticmethod
    def _path(namespace, *parts):
        return os.path.join("results", namespace, *parts)

    def input(self, port="in", *parts):
        """Return a resolved input path, or None for an unconnected optional port."""
        namespace = self.inputs.get(port)
        if namespace == "":
            return None
        if namespace is None:
            namespace = port
        return self._path(namespace, *parts)

    def output(self, port=None, *parts):
        """Return a resolved output path for the module's output namespace."""
        if port is None:
            port = next(iter(self.outputs), "out")
        namespace = self.outputs.get(port, self.namespace)
        return self._path(namespace, *parts)

    def param(self, key, default=_MISSING):
        """Return a module parameter (top-level config value)."""
        if key in self.config:
            return self.config[key]
        if default is not _MISSING:
            return default
        raise KeyError(f"Missing module parameter: {key}")


__all__ = ["Grapevne"]
