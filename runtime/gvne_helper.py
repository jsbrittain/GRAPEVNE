"""Compatibility shim for modules that still import ``gvne_helper``.

New modules should use::

    from grapevne_helper import Grapevne

    gv = Grapevne(config)
"""

from grapevne_helper import Grapevne

Gvne = Grapevne

__all__ = ["Grapevne", "Gvne"]
