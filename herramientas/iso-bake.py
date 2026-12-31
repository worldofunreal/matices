# Demo isométrica cinematográfica, 100% procedural por código.
# blender --background --python herramientas/iso-bake.py -- <dir-salida>
# Cycles CPU + Sky Nishita + Compositor (bloom/grading). Materiales nodales corregidos.
# Personaje con subsurf y proporciones chibi reales, walk con pivote. Tiles de arquitectura.
import sys, math, os
import bpy
from mathutils import Euler, Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/matices-iso-raw"
os.makedirs(OUT, exist_ok=True)
SS = 2
FRAMES = 3

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 64
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.filter_size = 0.5
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_percentage = 100

# --- Entorno: Sky Nishita para luz ambiental natural ---
world = bpy.data.worlds.new("w") if not bpy.data.worlds else bpy.data.worlds[0]
scene.world = world
world.use_nodes = True
wnt = world.node_tree
wnt.nodes.clear()
sky = wnt.nodes.new("ShaderNodeTexSky")
sky.sky_type = "HOSEK_WILKIE"
sky.sun_direction = Vector((0.5, -0.5, 0.7))
sky.turbidity = 3
sky.ground_albedo = 0.3
bg = wnt.nodes.new("ShaderNodeBackground")
bg.inputs["Strength"].default_value = 0.35
wout = wnt.nodes.new("ShaderNodeOutputWorld")
wnt.links.new(sky.outputs["Color"], bg.inputs["Color"])
wnt.links.new(bg.outputs["Background"], wout.inputs["Surface"])

# --- Compositor: pendiente (Blender 5.3 cambió API). Grading se hace en Canvas2D renderer. ---

# --- Luces de área grandes (sombras muy suaves) ---
def area(nombre, loc, energy, size, color):
    ld = bpy.data.lights.new(nombre, "AREA")
    ld.energy = energy; ld.size = size; ld.color = color
    o = bpy.data.objects.new(nombre, ld); scene.collection.objects.link(o)
    o.location = loc
    d = Vector((0, 0, 0.7)) - Vector(loc)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

area("key", (5, -5, 7), 450, 8, (1, 0.96, 0.88))
area("fill", (-5, -3, 4), 100, 10, (0.82, 0.87, 1))
area("rim", (0, 6, 5), 140, 5, (1, 1, 1))

bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
sombra = bpy.context.active_object; sombra.name = "sombra"
sombra.is_shadow_catcher = True

# --- Materiales nodales corregidos ---
def mat(nombre, color, tipo="plano", rough=0.8):
    m = bpy.data.materials.new(nombre); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if tipo == "metal":
        b.inputs["Metallic"].default_value = 0.8; b.inputs["Roughness"].default_value = 0.25
    elif tipo == "loza":
        b.inputs["Roughness"].default_value = 0.12
    elif tipo == "madera":
        w = nt.nodes.new("ShaderNodeTexWave"); w.wave_type = "BANDS"
        w.inputs["Scale"].default_value = 8; w.inputs["Distortion"].default_value = 1.5
        w.inputs["Detail"].default_value = 3; w.inputs["Detail Scale"].default_value = 2
        r = nt.nodes.new("ShaderNodeValToRGB")
        r.color_ramp.elements[0].color = (*[c * 0.85 for c in color], 1)
        r.color_ramp.elements[1].color = (*[min(1, c * 1.05) for c in color], 1)
        nt.links.new(w.outputs["Fac"], r.inputs["Fac"])
        nt.links.new(r.outputs["Color"], b.inputs["Base Color"])
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 50
        bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.06
        nt.links.new(n.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    elif tipo == "loseta":
        br = nt.nodes.new("ShaderNodeTexBrick"); br.inputs["Scale"].default_value = 5
        br.inputs["Mortar Size"].default_value = 0.01
        br.inputs["Color1"].default_value = (*color, 1)
        br.inputs["Color2"].default_value = (*[c * 0.93 for c in color], 1)
        br.inputs["Mortar"].default_value = (0.5, 0.47, 0.42, 1)
        nt.links.new(br.outputs["Color"], b.inputs["Base Color"])
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 80
        bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.05
        nt.links.new(n.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    elif tipo == "tela":
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 200; n.inputs["Detail"].default_value = 4
        bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.05
        nt.links.new(n.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    elif tipo == "yeso":
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 12
        bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.03
        nt.links.new(n.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m

PIEL = (0.886, 0.722, 0.588); CABELLO = (0.2, 0.137, 0.098); PLAYERA = (0.086, 0.376, 0.373)
PANTS = (0.23, 0.27, 0.38); TENIS = (0.85, 0.85, 0.87)
M = {
    "piel": mat("piel", PIEL, "plano", 0.65), "cabello": mat("cabello", CABELLO, "tela", 0.55),
    "playera": mat("playera", PLAYERA, "tela"), "pants": mat("pants", PANTS, "tela"),
    "tenis": mat("tenis", TENIS, "plano", 0.45), "cara": mat("cara", (0.12, 0.1, 0.12)),
    "ojo": mat("ojo", (0.96, 0.96, 0.97), "loza"), "rubor": mat("rubor", (0.92, 0.58, 0.52)),
    "madera": mat("madera", (0.55, 0.4, 0.27), "madera"), "tela": mat("tela", (0.62, 0.64, 0.7), "tela"),
    "loseta": mat("loseta", (0.8, 0.74, 0.64), "loseta"), "yeso": mat("yeso", (0.9, 0.87, 0.8), "yeso"),
    "metal": mat("metal", (0.78, 0.79, 0.81), "metal"), "loza": mat("loza", (0.92, 0.92, 0.94), "loza"),
    "verde": mat("verde", (0.3, 0.52, 0.3), "tela"), "vidrio": mat("vidrio", (0.6, 0.75, 0.85), "loza"),
    "alfombra": mat("alfombra", (0.55, 0.35, 0.35), "tela"), "zoclo": mat("zoclo", (0.7, 0.66, 0.58), "madera"),
}


def subsurf(o, levels=2):
    mod = o.modifiers.new("ss", "SUBSURF"); mod.levels = levels; mod.render_levels = levels


def sphere(name, loc, scale, m, ss=2):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    o.data.materials.append(m); bpy.ops.object.shade_smooth()
    if ss: subsurf(o, ss)
    return o


def cap(name, loc, scale, cut_y, m):
    # Casco de pelo concéntrico al cráneo, recortado por delante para dejar la cara libre.
    o = sphere(name, loc, scale, m)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.bisect(plane_co=(0, cut_y, loc[2]), plane_no=(0, 1, 0), clear_inner=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.select_set(False)
    return o


def box(name, loc, scale, m, bevel=0.03, ss=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    o.data.materials.append(m)
    mod = o.modifiers.new("bev", "BEVEL"); mod.width = bevel; mod.segments = 3
    bpy.ops.object.shade_smooth()
    if ss: subsurf(o, ss)
    return o


def cyl(name, loc, scale, m, ss=1):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1, depth=1, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    o.data.materials.append(m); bpy.ops.object.shade_smooth()
    if ss: subsurf(o, ss)
    return o


cam_data = bpy.data.cameras.new("cam"); cam_data.type = "ORTHO"
cam = bpy.data.objects.new("cam", cam_data); scene.collection.objects.link(cam); scene.camera = cam
ROT = Euler((math.radians(63.435), 0, math.radians(45)), "XYZ")
VIEW = ROT.to_matrix() @ Vector((0, 0, -1)); cam.rotation_euler = ROT


def frame(scale, w, h, target=(0, 0, 0.7)):
    cam_data.ortho_scale = scale
    cam.location = Vector(target) - VIEW * 30
    scene.render.resolution_x = w * SS; scene.render.resolution_y = h * SS


def render(name, visible):
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.hide_render = o.name not in visible
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)


# --- Personaje chibi limpio: cara despejada de pelo, pies y pantalón colgados del pivote de pierna ---
root = bpy.data.objects.new("root", None); scene.collection.objects.link(root)
# Pivotes para walk: pierna+pantalón+zapato giran juntos desde la cadera (nunca se despegan)
hip_l = bpy.data.objects.new("hip_l", None); hip_l.location = (-0.13, 0, 0.50); scene.collection.objects.link(hip_l); hip_l.parent = root
hip_r = bpy.data.objects.new("hip_r", None); hip_r.location = (0.13, 0, 0.50); scene.collection.objects.link(hip_r); hip_r.parent = root
sho_l = bpy.data.objects.new("sho_l", None); sho_l.location = (-0.30, 0, 0.86); scene.collection.objects.link(sho_l); sho_l.parent = root
sho_r = bpy.data.objects.new("sho_r", None); sho_r.location = (0.30, 0, 0.86); scene.collection.objects.link(sho_r); sho_r.parent = root

piel = [
    sphere("head", (0, 0, 1.32), (0.40, 0.38, 0.40), M["piel"]),
]
brazo_l = [cyl("arm_l", (0, 0, -0.16), (0.07, 0.07, 0.26), M["piel"]), sphere("hand_l", (0, 0, -0.34), (0.075, 0.075, 0.075), M["piel"])]
brazo_r = [cyl("arm_r", (0, 0, -0.16), (0.07, 0.07, 0.26), M["piel"]), sphere("hand_r", (0, 0, -0.34), (0.075, 0.075, 0.075), M["piel"])]
pierna_l = [cyl("leg_l", (0, 0, -0.21), (0.085, 0.085, 0.42), M["piel"])]
pierna_r = [cyl("leg_r", (0, 0, -0.21), (0.085, 0.085, 0.42), M["piel"])]
for o in brazo_l: o.parent = sho_l; o.location = Vector(o.location)
for o in brazo_r: o.parent = sho_r; o.location = Vector(o.location)
for o in pierna_l: o.parent = hip_l; o.location = Vector(o.location)
for o in pierna_r: o.parent = hip_r; o.location = Vector(o.location)
piel += brazo_l + brazo_r + pierna_l + pierna_r

cara = [
    sphere("eye_l", (-0.13, -0.36, 1.34), (0.05, 0.03, 0.06), M["cara"], ss=1),
    sphere("eye_r", (0.13, -0.36, 1.34), (0.05, 0.03, 0.06), M["cara"], ss=1),
    sphere("shine_l", (-0.115, -0.385, 1.36), (0.015, 0.01, 0.015), M["ojo"], ss=0),
    sphere("shine_r", (0.145, -0.385, 1.36), (0.015, 0.01, 0.015), M["ojo"], ss=0),
    box("brow_l", (-0.13, -0.35, 1.45), (0.08, 0.02, 0.02), M["cabello"], bevel=0.01),
    box("brow_r", (0.13, -0.35, 1.45), (0.08, 0.02, 0.02), M["cabello"], bevel=0.01),
    sphere("mouth", (0, -0.37, 1.20), (0.04, 0.02, 0.025), M["cara"], ss=1),
    sphere("blush_l", (-0.21, -0.31, 1.26), (0.045, 0.03, 0.03), M["rubor"], ss=1),
    sphere("blush_r", (0.21, -0.31, 1.26), (0.045, 0.03, 0.03), M["rubor"], ss=1),
]
ropa = [sphere("shirt", (0, 0, 0.74), (0.30, 0.24, 0.28), M["playera"]), cyl("sleeve_l", (-0.30, 0, 0.86), (0.08, 0.08, 0.14), M["playera"]), cyl("sleeve_r", (0.30, 0, 0.86), (0.08, 0.08, 0.14), M["playera"])]
# Pantalón y zapato parentados al pivote de cadera: se mueven como una sola pierna
pants = [cyl("pant_l", (0, 0, -0.20), (0.11, 0.11, 0.40), M["pants"]), cyl("pant_r", (0, 0, -0.20), (0.11, 0.11, 0.40), M["pants"]), sphere("pant_hip", (0, 0, 0.50), (0.26, 0.22, 0.15), M["pants"])]
pants[0].parent = hip_l; pants[0].location = Vector(pants[0].location)
pants[1].parent = hip_r; pants[1].location = Vector(pants[1].location)
shoes = [box("shoe_l", (0, -0.03, -0.44), (0.11, 0.19, 0.12), M["tenis"], bevel=0.02), box("shoe_r", (0, -0.03, -0.44), (0.11, 0.19, 0.12), M["tenis"], bevel=0.02)]
shoes[0].parent = hip_l; shoes[0].location = Vector(shoes[0].location)
shoes[1].parent = hip_r; shoes[1].location = Vector(shoes[1].location)
cabellos = {
    "largo": [cap("h_top", (0, 0.06, 1.36), (0.42, 0.40, 0.42), -0.12, M["cabello"]), sphere("h_back", (0, 0.34, 1.05), (0.32, 0.12, 0.36), M["cabello"])],
    "corto": [cap("h_top", (0, 0.06, 1.36), (0.42, 0.40, 0.42), -0.12, M["cabello"])],
    "coleta": [cap("h_top", (0, 0.06, 1.36), (0.42, 0.40, 0.42), -0.12, M["cabello"]), cyl("h_tail", (0, 0.42, 1.05), (0.08, 0.08, 0.35), M["cabello"])],
}
todos = piel + cara + ropa + pants + shoes + [x for v in cabellos.values() for x in v]
for o in todos:
    if o.parent is None: o.parent = root


def pose(f):
    s = {0: 0, 1: 1, 2: -1}[f]
    ang = math.radians(20) * s
    hip_l.rotation_euler = Euler((ang, 0, 0), "XYZ")
    hip_r.rotation_euler = Euler((-ang, 0, 0), "XYZ")
    sho_l.rotation_euler = Euler((-ang * 0.6, 0, 0), "XYZ")
    sho_r.rotation_euler = Euler((ang * 0.6, 0, 0), "XYZ")
    root.location = (0, 0, 0.02 * abs(s))


DIRS = {"se": 90, "sw": 180, "ne": 0, "nw": 270}
CAPAS_ANIM = {"cuerpo": piel, "ropa": ropa, "pants": pants, "shoes": shoes}
frame(2.0, 128, 160, (0, 0, 0.75))
for d, ang in DIRS.items():
    root.rotation_euler = Euler((0, 0, math.radians(ang)), "XYZ")
    for f in range(FRAMES):
        pose(f)
        for capa, objs in CAPAS_ANIM.items():
            render(f"{capa}_{d}_f{f}", {o.name for o in objs})
    pose(0)
    # El pelo se pinta encima de la piel en 2D: horneamos el cuerpo como holdout (mate) para que la
    # capa de pelo solo traiga el pelo que de verdad queda por delante del cuerpo y no tape la cara.
    cuerpo_objs = piel + ropa + pants + shoes
    for o in cuerpo_objs: o.is_holdout = True
    for h, objs in cabellos.items():
        render(f"cabello_{h}_{d}", {o.name for o in objs} | {o.name for o in cuerpo_objs})
    for o in cuerpo_objs: o.is_holdout = False
    if d in ("se", "ne"):
        render(f"cara_{d}", {o.name for o in cara})
root.rotation_euler = (0, 0, 0); root.location = (0, 0, 0)
pose(0)

# --- Muebles con subsurf en partes suaves ---
muebles = {}
muebles["mesa"] = [box("m_top", (0, 0, 0.72), (1.5, 1.0, 0.08), M["madera"], bevel=0.02), cyl("m_l1", (-0.6, -0.4, 0.35), (0.06, 0.06, 0.7), M["madera"]), cyl("m_l2", (0.6, -0.4, 0.35), (0.06, 0.06, 0.7), M["madera"]), cyl("m_l3", (-0.6, 0.4, 0.35), (0.06, 0.06, 0.7), M["madera"]), cyl("m_l4", (0.6, 0.4, 0.35), (0.06, 0.06, 0.7), M["madera"])]
muebles["sillon"] = [box("s_seat", (0, -0.05, 0.3), (1.7, 0.85, 0.35), M["tela"], ss=1), box("s_back", (0, 0.4, 0.68), (1.7, 0.18, 0.55), M["tela"], ss=1), box("s_arm_l", (-0.82, 0, 0.48), (0.15, 0.85, 0.35), M["tela"], ss=1), box("s_arm_r", (0.82, 0, 0.48), (0.15, 0.85, 0.35), M["tela"], ss=1), sphere("s_cush_l", (-0.4, -0.08, 0.52), (0.36, 0.34, 0.1), M["tela"]), sphere("s_cush_r", (0.4, -0.08, 0.52), (0.36, 0.34, 0.1), M["tela"])]
muebles["television"] = [box("t_stand", (0, 0, 0.25), (1.2, 0.5, 0.5), M["madera"]), box("t_frame", (0, 0.05, 0.95), (1.12, 0.08, 0.72), M["cara"], bevel=0.02), box("t_screen", (0, -0.01, 0.95), (1.0, 0.03, 0.6), M["vidrio"], bevel=0.01)]
muebles["refrigerador"] = [box("r_body", (0, 0, 0.9), (0.9, 0.8, 1.8), M["metal"], bevel=0.02), box("r_door", (0, -0.41, 1.25), (0.84, 0.02, 0.95), M["metal"], bevel=0.015), box("r_door2", (0, -0.41, 0.45), (0.84, 0.02, 0.55), M["metal"], bevel=0.015), cyl("r_h1", (0.3, -0.44, 1.1), (0.025, 0.025, 0.35), M["cara"]), cyl("r_h2", (0.3, -0.44, 0.55), (0.025, 0.025, 0.2), M["cara"])]
muebles["estufa"] = [box("e_body", (0, 0, 0.45), (0.95, 0.8, 0.9), M["metal"], bevel=0.02), box("e_top", (0, 0, 0.92), (0.95, 0.8, 0.04), M["cara"]), cyl("e_b1", (-0.22, -0.18, 0.95), (0.13, 0.13, 0.015), M["cara"]), cyl("e_b2", (0.22, -0.18, 0.95), (0.13, 0.13, 0.015), M["cara"]), cyl("e_b3", (-0.22, 0.18, 0.95), (0.13, 0.13, 0.015), M["cara"]), cyl("e_b4", (0.22, 0.18, 0.95), (0.13, 0.13, 0.015), M["cara"])]
muebles["espejo"] = [box("e_frame", (0, 0, 0.8), (0.62, 0.08, 1.5), M["madera"]), box("e_glass", (0, -0.05, 0.8), (0.5, 0.03, 1.36), M["vidrio"], bevel=0.01)]
muebles["maceta"] = [cyl("p_pot", (0, 0, 0.2), (0.24, 0.24, 0.4), M["madera"]), sphere("p_plant", (0, 0, 0.6), (0.32, 0.32, 0.4), M["verde"]), sphere("p_leaf", (0.14, 0.08, 0.82), (0.14, 0.14, 0.18), M["verde"])]
muebles["wc"] = [box("w_base", (0, -0.05, 0.25), (0.46, 0.52, 0.5), M["loza"], ss=1), box("w_tank", (0, 0.28, 0.6), (0.46, 0.16, 0.5), M["loza"], ss=1), cyl("w_seat", (0, -0.08, 0.52), (0.24, 0.27, 0.04), M["loza"])]
muebles["lavabo"] = [cyl("l_ped", (0, 0, 0.4), (0.1, 0.1, 0.8), M["loza"]), box("l_basin", (0, 0, 0.85), (0.6, 0.5, 0.14), M["loza"], ss=1), cyl("l_grifo", (0, 0.18, 0.98), (0.025, 0.025, 0.12), M["metal"])]
muebles["fregadero"] = [box("f_counter", (0, 0, 0.45), (1.4, 0.7, 0.9), M["madera"]), box("f_basin", (0, 0, 0.92), (0.8, 0.5, 0.06), M["metal"], ss=1), cyl("f_grifo", (0, 0.25, 1.0), (0.025, 0.025, 0.15), M["metal"])]
muebles["cama"] = [box("c_frame", (0, 0, 0.2), (1.6, 2.4, 0.35), M["madera"]), box("c_matt", (0, 0, 0.44), (1.5, 2.3, 0.2), M["tela"], ss=1), box("c_blanket", (0, 0.35, 0.56), (1.52, 1.5, 0.1), M["playera"], ss=1), sphere("c_pil1", (-0.35, -0.85, 0.6), (0.3, 0.2, 0.1), M["tela"]), sphere("c_pil2", (0.35, -0.85, 0.6), (0.3, 0.2, 0.1), M["tela"]), box("c_head", (0, -1.2, 0.55), (1.6, 0.1, 0.65), M["madera"])]
muebles["ropero"] = [box("r_body", (0, 0, 1), (1.0, 0.6, 2.0), M["madera"], bevel=0.02), box("r_dl", (-0.24, -0.31, 1), (0.44, 0.02, 1.84), M["madera"], bevel=0.015), box("r_dr", (0.24, -0.31, 1), (0.44, 0.02, 1.84), M["madera"], bevel=0.015), cyl("r_hl", (-0.06, -0.34, 1), (0.02, 0.02, 0.25), M["cara"]), cyl("r_hr", (0.06, -0.34, 1), (0.02, 0.02, 0.25), M["cara"])]

MEDIDAS = {"mesa": (160, 128, 2.2, 0.4), "sillon": (192, 128, 2.4, 0.4), "television": (160, 128, 2.0, 0.5), "refrigerador": (128, 192, 2.4, 0.9), "estufa": (128, 128, 1.8, 0.5), "espejo": (96, 160, 1.8, 0.8), "maceta": (96, 128, 1.4, 0.4), "wc": (128, 128, 1.6, 0.4), "lavabo": (128, 128, 1.6, 0.5), "fregadero": (160, 128, 2.0, 0.5), "cama": (192, 160, 3.2, 0.4), "ropero": (128, 192, 2.6, 1.0)}
for nombre, objs in muebles.items():
    w, h, sc, tz = MEDIDAS[nombre]
    frame(sc, w, h, (0, 0, tz))
    render(nombre, {o.name for o in objs} | {"sombra"})

# --- Tiles de arquitectura para MundoIso ---
# Piso: un tile 1x1 con loseta, encuadrado como diamante iso 64x32
box("tile_piso", (0, 0, -0.025), (1, 1, 0.05), M["loseta"], bevel=0.005)
frame(1.42, 64, 32, (0, 0, 0))
render("piso_tile", {"tile_piso"})
# Muro: bloque 1x1x1.44 con yeso + zoclo, 64x78
box("tile_muro", (0, 0, 0.72), (1, 1, 1.44), M["yeso"], bevel=0.01)
box("tile_zoclo", (0, -0.48, 0.06), (1, 0.06, 0.12), M["zoclo"])
frame(1.42, 64, 78, (0, 0, 0.55))
render("muro_tile", {"tile_muro", "tile_zoclo"})

# --- Fondo completo del cuarto ---
box("floor", (0, 0, -0.05), (6, 6, 0.1), M["loseta"], bevel=0.01)
box("wall_n", (0, 3, 1), (6, 0.2, 2), M["yeso"])
box("wall_w", (-3, 0, 1), (0.2, 6, 2), M["yeso"])
box("zoclo_n", (0, 2.88, 0.1), (6, 0.06, 0.2), M["zoclo"])
box("zoclo_w", (-2.88, 0, 0.1), (0.06, 6, 0.2), M["zoclo"])
box("win_frame", (0, 2.9, 1.3), (1.6, 0.12, 1.0), M["madera"])
box("win_glass", (0, 2.86, 1.3), (1.4, 0.06, 0.84), M["vidrio"], bevel=0.01)
box("rug", (0.5, -0.5, 0.01), (2.4, 1.6, 0.03), M["alfombra"], bevel=0.02)
frame(8.5, 640, 448, (0, 0, 0.5))
render("fondo", {"floor", "wall_n", "wall_w", "zoclo_n", "zoclo_w", "win_frame", "win_glass", "rug"})

print("ISO_BAKE_OK", OUT)