#!/usr/bin/env python3
import hashlib
import json
from pathlib import Path
import sys
import tarfile


def verify(archive, inventory):
    expected = dict((tag, (index, manifest, config)) for tag, index, manifest, config in
                    (line.split() for line in inventory.read_text(encoding="ascii").splitlines()))
    documents = {}
    blobs = set()
    with tarfile.open(archive, "r|gz") as bundle:
        for item in bundle:
            if not item.isfile():
                continue
            name = item.name
            stream = bundle.extractfile(item)
            if name == "index.json":
                if name in documents:
                    raise ValueError("duplicate archive index")
                documents[name] = json.load(stream)
            elif name.startswith("blobs/sha256/"):
                digest = name.removeprefix("blobs/sha256/")
                if digest in blobs:
                    raise ValueError("duplicate archive blob")
                if any(digest in record for record in expected.values()):
                    if item.size > 1024 * 1024:
                        raise ValueError("invalid image descriptor size")
                    content = stream.read()
                    actual = hashlib.sha256(content).hexdigest()
                    documents[digest] = json.loads(content)
                else:
                    actual = hashlib.file_digest(stream, "sha256").hexdigest()
                if actual != digest:
                    raise ValueError(f"archive blob hash mismatch: {digest}")
                blobs.add(digest)

    tags = {}
    for entry in documents["index.json"]["manifests"]:
        tag = entry["annotations"]["io.containerd.image.name"].removeprefix("docker.io/library/")
        if tag in tags:
            raise ValueError(f"duplicate archive tag: {tag}")
        tags[tag] = entry["digest"]
    if tags != {tag: f"sha256:{index}" for tag, (index, _, _) in expected.items()}:
        raise ValueError("offline image tags or indexes differ from the release inventory")

    for tag, (index, manifest, config) in expected.items():
        platform = [entry["digest"] for entry in documents[index]["manifests"]
                    if entry.get("platform", {}).get("os") == "linux"
                    and entry["platform"].get("architecture") == "amd64"]
        config_doc = documents[config]
        manifest_doc = documents[manifest]
        if (platform != [f"sha256:{manifest}"] or manifest_doc["config"]["digest"] != f"sha256:{config}"
                or (config_doc["os"], config_doc["architecture"]) != ("linux", "amd64")):
            raise ValueError(f"linux/amd64 identity mismatch: {tag}")
        for layer in manifest_doc["layers"]:
            if layer["digest"].removeprefix("sha256:") not in blobs:
                raise ValueError(f"missing runtime layer: {tag}")
        print(f"OK {tag}: index, linux/amd64 manifest, config and layers")


if __name__ == "__main__":
    try:
        verify(Path(sys.argv[1]), Path(__file__).with_name("images.tsv"))
    except (KeyError, OSError, ValueError, tarfile.TarError) as error:
        sys.exit(f"Offline image verification failed: {error}")
