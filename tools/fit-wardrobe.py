"""Regenerate wardrobe.bin from CC0 MakeHuman system clothes and MPFB data.

    python3 tools/fit-wardrobe.py path/to/mpfb/data path/to/system/clothes

Optional asset authoring step, using NumPy. The regular game build reads
the fitted geometry. Keep the supplied cast intact for other members of
the same rig family. Positions are in tenths of a millimetre on disk.
"""
import base64
import gzip
import json
import re
import sys
from pathlib import Path

import numpy as np

data, clothes = map(Path, sys.argv[1:3])
land = Path("studio/public/land")
cast = json.loads(gzip.decompress((land / "visitors.bin").read_bytes()))
names = cast["names"]


def read_obj(path, body=False):
    positions, uvs, faces, joints = [], [], [], {}
    group = ""
    for line in path.read_text().splitlines():
        fields = line.split()
        if not fields:
            continue
        tag, *values = fields
        if tag == "v":
            positions.append(values[:3])
        elif tag == "vt":
            uvs.append(values[:2])
        elif tag == "g":
            group = values[0]
        elif tag == "f":
            if body and group != "body":
                if group.startswith("joint-"):
                    joints.setdefault(group, set()).update(int(v.split("/")[0])-1 for v in values)
                continue
            points = [tuple(int(x)-1 for x in v.split("/")[:2]) for v in values]
            faces.extend((points[0], points[i-1], points[i]) for i in range(2, len(points)))
    return np.array(positions, float), np.array(uvs, float), np.array(faces, int), joints


base, uv, triangles, markers = read_obj(data / "3dobjs/base.obj", True)
rig = data / "rigs/standard"
joints = json.loads((rig / "rig.game_engine.json").read_text())
influence = np.zeros((len(base), len(names)), np.float32)
for bone, entries in json.loads((rig / "weights.game_engine.json").read_text())["weights"].items():
    if entries and bone in names:
        indices, weights = np.array(entries).T
        influence[indices.astype(int), names.index(bone)] = weights


def raw(a, dtype):
    return base64.b64encode(np.asarray(a, dtype).tobytes()).decode()


def pack(kind, pos, tex, faces, skin):
    indices = faces[:, :, 0]
    a, b, c = np.moveaxis(pos[indices], 1, 0)
    normals = np.zeros_like(pos)
    normal = np.cross(b - a, c - a)
    for column in indices.T:
        np.add.at(normals, column, normal)
    normals /= np.maximum(1e-9, np.linalg.norm(normals, axis=1, keepdims=True))
    ij, tri = np.unique(faces.reshape(-1, 2), axis=0, return_inverse=True)
    i, j = ij.T
    w = skin[i]
    bi = np.argsort(-w, axis=1)[:, :4]
    bw = np.maximum(0, np.take_along_axis(w, bi, axis=1))
    assert bw.sum(axis=1).min() > 0
    bw = np.round(255 * bw / bw.sum(axis=1, keepdims=True))
    bw[:, 0] += 255 - bw.sum(axis=1)
    packed = dict(type=kind, p=raw(np.round(pos[i]*10000), "<i2"),
                n=raw(np.round(normals[i]*127), "i1"),
                uv=raw(np.round(tex[j].clip(0, 1)*65535), "<u2"),
                i=raw(tri, "<u2"), b=raw(bi, "u1"), w=raw(bw, "u1"))

    if kind == "jersey":
        # Distances to the collar and sleeve hems, before UVs split the seams.
        edges = np.stack((indices, np.roll(indices, -1, axis=1)), axis=2).reshape(-1, 2)
        edges, count = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
        edge = np.unique(edges[count == 1])
        edge = edge[pos[edge, 1] > 1.2]
        distance = np.linalg.norm(pos[i, None] - pos[edge], axis=2).min(axis=1)
        packed["seam"] = raw(np.clip(np.round(2000 * distance), 0, 255), "u1")
    return packed


def proxy(name):
    file = clothes / name / (name + ".mhclo")
    header, vertices = re.split(r"\nverts\s+\d+\s*\n", file.read_text(), maxsplit=1)
    lines, hidden = vertices.split("delete_verts")
    mask = np.zeros(len(base), bool)
    for start, stop in re.findall(r"(\d+)(?:\s*-\s*(\d+))?", hidden):
        mask[int(start):int(stop or start)+1] = True
    table = np.array([s.split() for s in lines.splitlines() if s and s[0].isdigit()], float)
    return header, table, mask


def fit(name, sex, age, mass):
    body = base.copy()
    for stage, share in [("young", 1-age), ("old", age)]:
        build = "max" if mass > 0 else "min"
        for path, weight in [(f"african-{sex}-{stage}", 1),
                             (f"universal-{sex}-{stage}-averagemuscle-{build}weight", abs(mass))]:
            with gzip.open(data / "targets/macrodetails" / (path + ".target.gz")) as source:
                delta = np.loadtxt(source)
                body[delta[:, 0].astype(int)] += delta[:, 1:] * (weight * share)
    original = cast["actors"][name]
    rest = dict(zip(names, np.array(original["bind"])))
    def anchor(bone):
        indices = sorted(markers[joints[bone]["head"]["cube_name"]])
        return .1 * body[indices].mean(axis=0)
    origin = anchor("foot_l") - rest["foot_l"]
    for bone in ["foot_r", "calf_l", "thigh_r", "hand_l"]:
        assert np.linalg.norm(anchor(bone) - origin - rest[bone]) < .00005
    pos = .1 * body - origin
    idx = triangles[:, :, 0]
    y = pos[idx, 1].mean(axis=1)
    # Stop the covered ends well inside the wraps. Restore only the new
    # triangles needed across the original cuffs, never double the hands.
    keep = y < rest["calf_l"][1] + (.151 if name == "naturalist" else -.022)
    patches = []
    if name == "naturalist":
        old = proxy("male_casualsuit01")[2]
        header, table, sleeve = proxy("male_casualsuit06")
        keep |= old[idx].all(axis=1) & ~sleeve[idx].all(axis=1) & (y > 1.005)
        refs = table[:, :3].astype(int)
        weights = table[:, 3:6, None]
        scale = np.ones(3)
        for j, axis in enumerate("xyz"):
            entry = next(line for line in header.splitlines() if line.startswith(axis+"_scale"))
            _, a, b, span = entry.split()
            scale[j] = abs(body[int(a), j]-body[int(b), j])/float(span)
        p = .1 * ((body[refs]*weights).sum(axis=1) + table[:, 6:]*scale) - origin
        skin = (influence[refs]*weights).sum(axis=1)
        _, st, faces, _ = read_obj(clothes / "male_casualsuit06/male_casualsuit06.obj")
        # Use the separate short-sleeve shirt, fitted to this skeleton.
        # A flood from both ankle openings separates the trousers, whose
        # waistband overlaps the tail of the tee in the vertical axis.
        lower = p[:, 1] < .4
        while True:
            spread = faces[lower[faces[:, :, 0]].any(axis=1), :, 0]
            if lower[spread].all():
                break
            lower[spread] = True
        faces = faces[~lower[faces[:, 0, 0]]]
        assert p[faces[:, :, 0], 1].min() > .9
        # Taper the part tucked into the wrap so the tails stay under it.
        taper = np.clip((1.192 - p[:, 1]) / .137, 0, 1)
        p[:, [0, 2]] *= (1 - .27 * taper)[:, None]
        # The jersey gathers against the belt and under the arms.
        x, y, z = p.T
        shoulder = np.clip((1.52 - y) / .1, 0, 1)
        side = np.exp(-((np.abs(x)-.171)/.066)**2)
        folds = np.sin(153*y - 48*x + 2.5*np.sin(16*z)) + .41*np.cos(208*y + 61*x)
        tuck = np.exp(-((y-1.192)/.13)**2)
        gather = (.0034*side*shoulder + .0031*tuck)*folds
        p[:, 0] += x*gather*3.3
        p[:, 2] += z*gather*5
        patches.append(pack("jersey", p, st, faces, skin))
    # Leave room between the foot and the ground for the sole.
    foot = np.clip((.20 - pos[:, 1]) / .14, 0, 1)
    pos[:, 1] += (.017 - pos[np.unique(idx[keep]), 1].min()) * foot
    patches.append(pack("limbs", pos, uv, triangles[keep], influence))
    return patches


out = {"naturalist": fit("naturalist", "male", .29, -.18),
       "maker": fit("maker", "female", .41, .21)}
packed = gzip.compress(json.dumps(out, separators=(",", ":")).encode(), compresslevel=8, mtime=0)
(land / "wardrobe.bin").write_bytes(packed)
print("Wardrobe geometry", len(packed), "bytes")
