"""
Generates real, standard glTF 2.0 binary (.glb) 3D character models
using only Python's standard library (no Blender / numpy required).

Each model has stylized, multi-part 3D geometry (box/cylinder/sphere/cone parts)
with proper vertex positions, normals, indices, and PBR materials so it opens
in Blender, Windows 3D Viewer, glTF Viewer, and Three.js GLTFLoader.

Usage:
    python scripts/generate_glb_models.py
"""

import json
import math
import os
import struct


class MeshBuilder:
    def __init__(self):
        self.meshes = []  # list of (name, positions, normals, indices, rgba, metallic, roughness)

    def _add_part(self, name, pos, norm, idx, rgba, metallic=0.1, roughness=0.75):
        self.meshes.append((name, pos, norm, idx, rgba, metallic, roughness))

    def add_box(self, name, cx, cy, cz, sx, sy, sz, rgba, metallic=0.1, roughness=0.75):
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        faces = [
            # +Z front
            ((0, 0, 1), [(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]),
            # -Z back
            ((0, 0, -1), [(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)]),
            # +X right
            ((1, 0, 0), [(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)]),
            # -X left
            ((-1, 0, 0), [(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)]),
            # +Y top
            ((0, 1, 0), [(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)]),
            # -Y bottom
            ((0, -1, 0), [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)]),
        ]
        pos, norm, idx = [], [], []
        for n, verts in faces:
            base = len(pos) // 3
            for vx, vy, vz in verts:
                pos.extend((cx + vx, cy + vy, cz + vz))
                norm.extend(n)
            idx.extend((base, base + 1, base + 2, base, base + 2, base + 3))
        self._add_part(name, pos, norm, idx, rgba, metallic, roughness)

    def add_sphere(self, name, cx, cy, cz, rx, ry, rz, rgba, segs=12, rings=8, metallic=0.1, roughness=0.6):
        pos, norm, idx = [], [], []
        for i in range(rings + 1):
            phi = math.pi * i / rings
            sp, cp = math.sin(phi), math.cos(phi)
            for j in range(segs + 1):
                theta = 2.0 * math.pi * j / segs
                st, ct = math.sin(theta), math.cos(theta)
                nx, ny, nz = ct * sp, cp, st * sp
                pos.extend((cx + rx * nx, cy + ry * ny, cz + rz * nz))
                # approximate normal for ellipsoid
                ln = math.sqrt((nx / rx) ** 2 + (ny / ry) ** 2 + (nz / rz) ** 2) or 1.0
                norm.extend(((nx / rx) / ln, (ny / ry) / ln, (nz / rz) / ln))
        stride = segs + 1
        for i in range(rings):
            for j in range(segs):
                a = i * stride + j
                b = a + stride
                idx.extend((a, b, a + 1, b, b + 1, a + 1))
        self._add_part(name, pos, norm, idx, rgba, metallic, roughness)

    def add_cone(self, name, cx, cy, cz, radius, height, dir_x, dir_y, dir_z, rgba, segs=8):
        # Simple axis-aligned-up or tilted cone
        dlen = math.sqrt(dir_x ** 2 + dir_y ** 2 + dir_z ** 2) or 1.0
        ux, uy, uz = dir_x / dlen, dir_y / dlen, dir_z / dlen
        # Build orthonormal basis (tx,ty,tz) and (bx,by,bz)
        ref = (0.0, 0.0, 1.0) if abs(uz) < 0.9 else (1.0, 0.0, 0.0)
        tx = uy * ref[2] - uz * ref[1]
        ty = uz * ref[0] - ux * ref[2]
        tz = ux * ref[1] - uy * ref[0]
        tl = math.sqrt(tx ** 2 + ty ** 2 + tz ** 2) or 1.0
        tx, ty, tz = tx / tl, ty / tl, tz / tl
        bx = uy * tz - uz * ty
        by = uz * tx - ux * tz
        bz = ux * ty - uy * tx

        apex = (cx + ux * height, cy + uy * height, cz + uz * height)
        pos, norm, idx = [], [], []
        for j in range(segs):
            a0 = 2.0 * math.pi * j / segs
            a1 = 2.0 * math.pi * (j + 1) / segs
            p0 = (
                cx + radius * (math.cos(a0) * tx + math.sin(a0) * bx),
                cy + radius * (math.cos(a0) * ty + math.sin(a0) * by),
                cz + radius * (math.cos(a0) * tz + math.sin(a0) * bz),
            )
            p1 = (
                cx + radius * (math.cos(a1) * tx + math.sin(a1) * bx),
                cy + radius * (math.cos(a1) * ty + math.sin(a1) * by),
                cz + radius * (math.cos(a1) * tz + math.sin(a1) * bz),
            )
            # Face normal
            e1 = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
            e2 = (apex[0] - p0[0], apex[1] - p0[1], apex[2] - p0[2])
            nx = e1[1] * e2[2] - e1[2] * e2[1]
            ny = e1[2] * e2[0] - e1[0] * e2[2]
            nz = e1[0] * e2[1] - e1[1] * e2[0]
            nl = math.sqrt(nx ** 2 + ny ** 2 + nz ** 2) or 1.0
            n = (nx / nl, ny / nl, nz / nl)
            base = len(pos) // 3
            pos.extend((*p0, *p1, *apex))
            norm.extend((*n, *n, *n))
            idx.extend((base, base + 1, base + 2))
        self._add_part(name, pos, norm, idx, rgba)

    def to_glb(self, out_path):
        bin_buf = bytearray()
        buffer_views = []
        accessors = []
        materials = []
        gltf_meshes = []
        nodes = []

        def align4():
            pad = (4 - (len(bin_buf) % 4)) % 4
            bin_buf.extend(b"\x00" * pad)

        def push_floats(data, comp_type_str, min_vals=None, max_vals=None, target=34962):
            align4()
            offset = len(bin_buf)
            bin_buf.extend(struct.pack(f"<{len(data)}f", *data))
            bv_idx = len(buffer_views)
            buffer_views.append({
                "buffer": 0,
                "byteOffset": offset,
                "byteLength": len(data) * 4,
                "target": target,
            })
            acc = {
                "bufferView": bv_idx,
                "componentType": 5126,  # FLOAT
                "count": len(data) // (3 if comp_type_str == "VEC3" else 1),
                "type": comp_type_str,
            }
            if min_vals is not None:
                acc["min"] = min_vals
            if max_vals is not None:
                acc["max"] = max_vals
            idx_a = len(accessors)
            accessors.append(acc)
            return idx_a

        def push_indices(data):
            align4()
            offset = len(bin_buf)
            bin_buf.extend(struct.pack(f"<{len(data)}H", *data))
            bv_idx = len(buffer_views)
            buffer_views.append({
                "buffer": 0,
                "byteOffset": offset,
                "byteLength": len(data) * 2,
                "target": 34963,  # ELEMENT_ARRAY_BUFFER
            })
            acc_idx = len(accessors)
            accessors.append({
                "bufferView": bv_idx,
                "componentType": 5123,  # UNSIGNED_SHORT
                "count": len(data),
                "type": "SCALAR",
                "min": [min(data)],
                "max": [max(data)],
            })
            return acc_idx

        for name, pos, norm, idx, rgba, metallic, roughness in self.meshes:
            xs = pos[0::3]
            ys = pos[1::3]
            zs = pos[2::3]
            pos_acc = push_floats(pos, "VEC3", [min(xs), min(ys), min(zs)], [max(xs), max(ys), max(zs)])
            norm_acc = push_floats(norm, "VEC3")
            ind_acc = push_indices(idx)
            mat_idx = len(materials)
            materials.append({
                "name": f"mat_{name}",
                "pbrMetallicRoughness": {
                    "baseColorFactor": list(rgba),
                    "metallicFactor": metallic,
                    "roughnessFactor": roughness,
                },
            })
            mesh_idx = len(gltf_meshes)
            gltf_meshes.append({
                "name": name,
                "primitives": [{
                    "attributes": {"POSITION": pos_acc, "NORMAL": norm_acc},
                    "indices": ind_acc,
                    "material": mat_idx,
                }],
            })
            nodes.append({"name": name, "mesh": mesh_idx})

        align4()
        gltf = {
            "asset": {"version": "2.0", "generator": "Cosmic Hero Dash GLB Generator"},
            "scene": 0,
            "scenes": [{"name": "Hero", "nodes": list(range(len(nodes)))}],
            "nodes": nodes,
            "meshes": gltf_meshes,
            "materials": materials,
            "accessors": accessors,
            "bufferViews": buffer_views,
            "buffers": [{"byteLength": len(bin_buf)}],
        }
        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        jpad = (4 - (len(json_bytes) % 4)) % 4
        json_bytes += b" " * jpad

        total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, total_len))
            f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
            f.write(json_bytes)
            f.write(struct.pack("<II", len(bin_buf), 0x004E4942))
            f.write(bin_buf)
        return os.path.getsize(out_path)


def add_base_body(mb, torso_col, pants_col, shoe_col, skin_col, belt_col=None):
    # Shoes
    mb.add_box("shoe_l", -0.16, 0.08, 0.04, 0.18, 0.16, 0.28, shoe_col)
    mb.add_box("shoe_r", 0.16, 0.08, 0.04, 0.18, 0.16, 0.28, shoe_col)
    # Legs
    mb.add_box("leg_l", -0.16, 0.42, 0.0, 0.19, 0.56, 0.20, pants_col)
    mb.add_box("leg_r", 0.16, 0.42, 0.0, 0.19, 0.56, 0.20, pants_col)
    # Torso
    mb.add_box("torso", 0.0, 1.00, 0.0, 0.54, 0.64, 0.30, torso_col)
    if belt_col:
        mb.add_box("belt", 0.0, 0.72, 0.0, 0.56, 0.10, 0.32, belt_col)
    # Arms
    mb.add_box("arm_l", -0.38, 0.98, 0.0, 0.16, 0.56, 0.18, torso_col)
    mb.add_box("arm_r", 0.38, 0.98, 0.0, 0.16, 0.56, 0.18, torso_col)
    # Hands
    mb.add_sphere("hand_l", -0.38, 0.66, 0.0, 0.09, 0.09, 0.09, skin_col)
    mb.add_sphere("hand_r", 0.38, 0.66, 0.0, 0.09, 0.09, 0.09, skin_col)
    # Neck + Head
    mb.add_box("neck", 0.0, 1.36, 0.0, 0.16, 0.12, 0.16, skin_col)
    mb.add_sphere("head", 0.0, 1.58, 0.0, 0.24, 0.25, 0.24, skin_col)


def build_astronaut():
    mb = MeshBuilder()
    white = (0.90, 0.93, 0.96, 1.0)
    slate = (0.28, 0.35, 0.45, 1.0)
    cyan = (0.22, 0.74, 0.97, 1.0)
    add_base_body(mb, white, white, slate, white, cyan)
    # Helmet shell + glossy cyan visor
    mb.add_sphere("helmet", 0.0, 1.60, 0.0, 0.30, 0.30, 0.30, white, segs=16, rings=10, metallic=0.15, roughness=0.35)
    mb.add_sphere("visor", 0.0, 1.61, 0.18, 0.21, 0.15, 0.16, cyan, segs=14, rings=8, metallic=0.85, roughness=0.12)
    # Jetpack backpack + twin thrusters
    mb.add_box("jetpack", 0.0, 1.04, -0.24, 0.40, 0.48, 0.20, (0.80, 0.85, 0.90, 1.0), metallic=0.4, roughness=0.4)
    mb.add_box("thruster_l", -0.12, 0.78, -0.24, 0.12, 0.16, 0.12, cyan, metallic=0.7, roughness=0.25)
    mb.add_box("thruster_r", 0.12, 0.78, -0.24, 0.12, 0.16, 0.12, cyan, metallic=0.7, roughness=0.25)
    return mb


def build_naruto():
    mb = MeshBuilder()
    orange = (0.98, 0.45, 0.09, 1.0)
    navy = (0.12, 0.16, 0.24, 1.0)
    skin = (0.99, 0.82, 0.67, 1.0)
    blonde = (0.98, 0.82, 0.08, 1.0)
    add_base_body(mb, orange, orange, navy, skin, navy)
    # Black shoulder jacket trim
    mb.add_box("jacket_top", 0.0, 1.24, 0.0, 0.56, 0.18, 0.32, navy)
    # Eyes
    mb.add_sphere("eye_l", -0.09, 1.58, 0.21, 0.035, 0.04, 0.02, (0.10, 0.55, 0.95, 1.0))
    mb.add_sphere("eye_r", 0.09, 1.58, 0.21, 0.035, 0.04, 0.02, (0.10, 0.55, 0.95, 1.0))
    # Headband + metal plate
    mb.add_box("headband", 0.0, 1.72, 0.02, 0.48, 0.10, 0.44, navy)
    mb.add_box("plate", 0.0, 1.72, 0.25, 0.20, 0.07, 0.04, (0.82, 0.86, 0.92, 1.0), metallic=0.85, roughness=0.2)
    # Spiky blonde hair cones
    for i, (dx, dy, dz) in enumerate([
        (-0.22, 0.9, 0.1), (0.22, 0.9, 0.1), (0.0, 1.0, 0.15),
        (-0.35, 0.75, -0.2), (0.35, 0.75, -0.2), (0.0, 0.9, -0.35),
        (-0.18, 0.95, -0.1), (0.18, 0.95, -0.1),
    ]):
        mb.add_cone(f"spike_{i}", dx * 0.45, 1.76, dz * 0.4, 0.11, 0.26, dx, dy, dz, blonde)
    return mb


def build_gojo():
    mb = MeshBuilder()
    dark = (0.10, 0.12, 0.19, 1.0)
    indigo = (0.35, 0.36, 0.85, 1.0)
    skin = (0.99, 0.88, 0.78, 1.0)
    white_hair = (0.96, 0.97, 0.99, 1.0)
    add_base_body(mb, dark, dark, (0.06, 0.07, 0.11, 1.0), skin, indigo)
    # High collar
    mb.add_box("collar", 0.0, 1.38, 0.0, 0.34, 0.18, 0.28, dark)
    # Iconic black blindfold
    mb.add_box("blindfold", 0.0, 1.62, 0.03, 0.50, 0.16, 0.46, (0.05, 0.06, 0.09, 1.0))
    # Fluffy swept-up white hair spikes
    for i, (dx, dy, dz) in enumerate([
        (-0.25, 1.0, 0.08), (0.25, 1.0, 0.08), (0.0, 1.0, 0.12),
        (-0.15, 1.0, -0.18), (0.15, 1.0, -0.18), (0.0, 0.95, -0.28),
        (-0.32, 0.85, 0.0), (0.32, 0.85, 0.0),
    ]):
        mb.add_cone(f"hair_{i}", dx * 0.42, 1.72, dz * 0.4, 0.13, 0.30, dx, dy, dz, white_hair)
    return mb


def build_tanjiro():
    mb = MeshBuilder()
    green = (0.06, 0.72, 0.50, 1.0)
    black = (0.08, 0.09, 0.12, 1.0)
    skin = (0.98, 0.82, 0.68, 1.0)
    hair = (0.45, 0.11, 0.12, 1.0)
    add_base_body(mb, green, black, (0.18, 0.12, 0.10, 1.0), skin, (0.85, 0.85, 0.88, 1.0))
    # Checkered haori squares on front
    for row in range(3):
        for col in range(3):
            if (row + col) % 2 == 0:
                mb.add_box(f"check_{row}_{col}", -0.16 + col * 0.16, 0.82 + row * 0.18, 0.155, 0.15, 0.17, 0.03, black)
    # Eyes
    mb.add_sphere("eye_l", -0.09, 1.58, 0.21, 0.035, 0.04, 0.02, (0.52, 0.12, 0.14, 1.0))
    mb.add_sphere("eye_r", 0.09, 1.58, 0.21, 0.035, 0.04, 0.02, (0.52, 0.12, 0.14, 1.0))
    # Swept burgundy hair
    mb.add_sphere("hair_cap", 0.0, 1.66, -0.04, 0.27, 0.23, 0.26, hair)
    for i, (dx, dy, dz) in enumerate([(-0.4, 0.4, 0.1), (0.4, 0.4, 0.1), (-0.25, 0.6, -0.3), (0.25, 0.6, -0.3)]):
        mb.add_cone(f"hair_{i}", dx * 0.45, 1.72, dz * 0.4, 0.12, 0.25, dx, dy, dz, hair)
    return mb


def build_yuji():
    mb = MeshBuilder()
    navy = (0.10, 0.14, 0.24, 1.0)
    crimson = (0.86, 0.15, 0.24, 1.0)
    skin = (0.99, 0.83, 0.69, 1.0)
    pink_hair = (0.95, 0.56, 0.62, 1.0)
    add_base_body(mb, navy, navy, crimson, skin, crimson)
    # Iconic red hoodie collar / hood resting behind neck
    mb.add_box("hood_back", 0.0, 1.32, -0.14, 0.42, 0.22, 0.22, crimson)
    mb.add_box("hood_collar", 0.0, 1.34, 0.04, 0.36, 0.14, 0.28, crimson)
    # Eyes
    mb.add_sphere("eye_l", -0.09, 1.58, 0.21, 0.035, 0.04, 0.02, (0.45, 0.22, 0.12, 1.0))
    mb.add_sphere("eye_r", 0.09, 1.58, 0.21, 0.035, 0.04, 0.02, (0.45, 0.22, 0.12, 1.0))
    # Undercut (dark sides) + spiky salmon-pink top hair
    mb.add_sphere("undercut", 0.0, 1.60, -0.05, 0.25, 0.20, 0.24, (0.09, 0.08, 0.10, 1.0))
    for i, (dx, dy, dz) in enumerate([
        (-0.22, 0.9, 0.15), (0.22, 0.9, 0.15), (0.0, 0.95, 0.22),
        (-0.18, 0.95, -0.12), (0.18, 0.95, -0.12), (0.0, 1.0, -0.05),
    ]):
        mb.add_cone(f"hair_{i}", dx * 0.42, 1.72, dz * 0.4, 0.12, 0.24, dx, dy, dz, pink_hair)
    return mb


def main():
    heroes = {
        "astronaut": build_astronaut,
        "naruto": build_naruto,
        "gojo": build_gojo,
        "tanjiro": build_tanjiro,
        "yuji": build_yuji,
    }
    for name, builder in heroes.items():
        out = os.path.join("web", "assets", "sprites", name, "model.glb")
        size = builder().to_glb(out)
        print(f"Generated {out} ({size} bytes)")


if __name__ == "__main__":
    main()
