# Runtime helper

`gvne_helper.py` is copied into generated workflows by the TypeScript build.
It has no external dependencies and does not install packages at runtime.

Module authors use it at input/output boundaries:

```python
configfile: "config/config.yaml"
from gvne_helper import Gvne

gvne = Gvne(config)

rule example:
    input: gvne.input("in", "data.csv")
    output: gvne.output("out", "result.csv")
    params: threshold = gvne.param("threshold")
```

The build injects a reserved `gvne` config block with the resolved input
namespaces, output namespaces and module namespace. See
[`rfc/0001-contract-v2.md`](../rfc/0001-contract-v2.md) §6.2.
