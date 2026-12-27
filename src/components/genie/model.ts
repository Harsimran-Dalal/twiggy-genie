import * as T from "three";

const tau = Math.PI * 2;
type Ring = [number, number, number?, number?]; // height, radius, depth, centre offset
// Smooth splines through horizontal sections let the neck flow into a curling wisp.
function surface(rings: Ring[], sides = 56, flutes = 0) {
  const path = new T.CatmullRomCurve3(
    rings.map(([y, r, , x]) => new T.Vector3(r, y, x ?? 0)),
    false,
    "catmullrom",
    0.45,
  );
  const shape = new T.CatmullRomCurve3(
    rings.map(([y, r, d]) => new T.Vector3(d ?? r, y, 0)),
    false,
    "catmullrom",
    0.45,
  );
  const vertices: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const rows = (rings.length - 1) * 4;
  for (let j = 0; j <= rows; j++) {
    const { x: r, y, z: offset } = path.getPoint(j / rows),
      depth = shape.getPoint(j / rows).x;
    for (let i = 0; i < sides; i++) {
      const a = (tau * i) / sides;
      const fold = Math.pow(0.5 + 0.5 * Math.cos(a * flutes + 0.4 * y), 3);
      const scallop = flutes ? fold * Math.sin((Math.PI * j) / rows) : 0;
      vertices.push(
        offset + Math.max(0.001, r) * (1 - 0.133 * scallop) * Math.sin(a),
        y - 0.042 * scallop,
        Math.max(0.001, depth) * (1 - 0.13 * scallop) * Math.cos(a),
      );
      colors.push(1 - 0.13 * scallop, 1 - 0.17 * scallop, 1 - 0.21 * scallop);
      if (j) {
        const k = j * sides + i,
          l = j * sides + ((i + 1) % sides);
        indices.push(k - sides, l - sides, k, l - sides, l, k);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function goldFinish() {
  // A tiny studio reflection map gives gold broad, curved softbox reflections.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(44, 0, 68, 128);
  [
    "#8f3d09",
    "#ffd677",
    "#fff6b6",
    "#ffca45",
    "#d9750e",
    "#ffbf27",
    "#fff0a0",
    "#ae4f09",
  ].forEach((v, i) => grad.addColorStop(i / 7, v));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  for (const [x, y, w, h] of [
    [31, 49, 13, 45],
    [103, 47, 7, 41],
    [64, 27, 33, 8],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, "#fffdee");
    light.addColorStop(1, "#ffffee00");
    ctx.fillStyle = light;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshMatcapMaterial({ matcap: map });
}
export function createGenie(scene: T.Scene) {
  const sphere = new T.SphereGeometry(1, 32, 20);
  function satin(color: string, roughness = 0.49) {
    return new T.MeshStandardMaterial({
      color,
      roughness,
      vertexColors: false,
    });
  }
  const zest = satin("#ff791b", 0.38),
    ivory = satin("#fff1d6"),
    white = satin("#fffaf1"),
    gold = goldFinish(),
    caramel = satin("#7f360f"),
    ink = satin("#331423", 0.32);
  const highlight = new T.MeshBasicMaterial({ color: "#fffdf7" });
  function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function mesh(
    parent: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const obj = new T.Mesh(g, m);
    parent.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }
  function oval(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = mesh(p, sphere, m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function band(parent: T.Object3D, r: number, thickness: number, y: number) {
    const b = mesh(
      parent,
      new T.TorusGeometry(r, thickness, 10, 64),
      gold,
      0,
      y,
    );
    b.rotation.x = Math.PI / 2;
    return b;
  }
  function stroke(p: T.Object3D, m: T.Material, points: number[][], r: number) {
    const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
    mesh(p, new T.TubeGeometry(path, 22, r, 8, false), m);
    for (const i of [0, 1]) {
      const { x, y, z } = path.getPoint(i);
      oval(p, m, x, y, z, r, r, r);
    }
  }
  const diamond = new T.Shape();
  diamond.moveTo(0, 1);
  diamond.quadraticCurveTo(0.12, 0.16, 0.8, 0);
  diamond.quadraticCurveTo(0.12, -0.16, 0, -1);
  diamond.quadraticCurveTo(-0.12, -0.16, -0.8, 0);
  diamond.quadraticCurveTo(-0.12, 0.16, 0, 1);
  const glint = new T.ExtrudeGeometry(diamond, {
    depth: 0.12,
    bevelSize: 0.045,
    bevelThickness: 0.06,
    bevelSegments: 2,
    curveSegments: 5,
  });
  function star(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
  ) {
    const obj = mesh(parent, glint, gold, x, y, z);
    obj.scale.setScalar(r);
    return obj;
  }
  const bowl = group(scene, 0, -1.44);
  mesh(
    bowl,
    surface([
      [-0.53, 0],
      [-0.52, 0.35],
      [-0.47, 0.39],
      [-0.4, 0.29],
      [-0.28, 0.54],
      [-0.13, 0.666],
      [0, 0.705],
      [0.05, 0.68],
      [0.02, 0.595],
      [-0.12, 0.48],
      [-0.21, 0],
    ]),
    gold,
  );
  band(bowl, 0.69, 0.044, 0.026);
  band(bowl, 0.355, 0.028, -0.48);
  oval(bowl, caramel, 0, -0.012, 0, 0.623, 0.052, 0.623);
  const glow = oval(
    bowl,
    new T.MeshBasicMaterial({ color: "#ffda69" }),
    0,
    0.024,
    0,
    0.55,
    0.045,
    0.55,
  );
  const stripe = mesh(
    bowl,
    surface([
      [-0.29, 0.538],
      [-0.22, 0.615],
      [-0.125, 0.673],
    ]),
    satin("#b54c14"),
  );
  stripe.scale.setScalar(1.013);
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.39;
    star(
      bowl,
      0.635 * Math.sin(a),
      -0.205,
      0.635 * Math.cos(a),
      i === 0 ? 0.102 : 0.06,
    ).rotation.y = a;
  }
  const root = group(scene, 0, -1.41);
  const head = group(root, 0, 1.79);
  const shell = surface(
    [
      [-1.9, 0.009, 0.015, -0.12],
      [-1.63, 0.112, 0.11, 0.24],
      [-1.47, 0.159, 0.14, 0.235],
      [-1.25, 0.203, 0.205, -0.084],
      [-1.05, 0.316, 0.274, -0.198],
      [-0.86, 0.515, 0.43, -0.075],
      [-0.68, 0.8, 0.635],
      [-0.45, 1.019, 0.82],
      [-0.1, 1.113, 0.907],
      [0.25, 1.047, 0.879],
      [0.58, 0.862, 0.731],
      [0.79, 0.55, 0.51],
      [0.878, 0, 0],
    ],
    72,
  );
  const tint = shell.getAttribute("color"),
    pos = shell.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i),
      x = pos.getX(i);
    const shade =
      0.42 * Math.exp(-((y - 0.8) ** 2 * 32 + x * x * 3)) +
      0.19 * Math.exp(-((y + 0.83) ** 2 * 40));
    tint.setXYZ(
      i,
      1 - shade * 0.55,
      1 - shade + Math.max(0, -y - 1) * 1.6,
      1 - shade,
    );
  }
  zest.vertexColors = true;
  mesh(head, shell, zest);
  const face = group(head, 0, -0.066, 0.473);
  oval(face, ivory, 0, 0, 0, 0.956, 0.706, 0.535);
  const blush = satin("#ff9078", 0.7);
  // Clip the glossy layers together with curved upper and lower eyelids.
  // Highlights disappear behind the lids instead of flattening with the pupil.
  const blink = { value: 0 };
  const eyes = [-1, 1].map((side) => {
    const eye = group(face, side * 0.402, 0.037, 0.499);
    eye.rotation.y = side * 0.21;
    oval(eye, ink, 0, 0, 0, 0.155, 0.203, 0.086);
    oval(eye, satin("#924523"), 0, -0.067, 0.044, 0.119, 0.113, 0.038);
    oval(eye, satin("#231421", 0.14), 0, 0.019, 0.044, 0.135, 0.163, 0.066);
    oval(eye, highlight, -0.05, 0.084, 0.104, 0.044, 0.049, 0.014);
    oval(eye, highlight, 0.06, -0.043, 0.102, 0.017, 0.017, 0.008);
    for (const layer of eye.children) {
      if (!(layer instanceof T.Mesh)) continue;
      layer.updateMatrix();
      const transform = layer.matrix.clone();
      const material: T.Material =
        layer.material === ink || layer.material === highlight
          ? layer.material.clone()
          : layer.material;
      layer.material = material;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.eyeMatrix = { value: transform };
        shader.uniforms.blink = blink;
        shader.vertexShader =
          "uniform mat4 eyeMatrix; varying vec2 eyeUV;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\neyeUV = (eyeMatrix * vec4(position,1.)).xy;",
          );
        shader.fragmentShader =
          "uniform float blink; varying vec2 eyeUV;\n" +
          shader.fragmentShader.replace(
            "#include <clipping_planes_fragment>",
            `
#include <clipping_planes_fragment>
float line = -.036 + 1.8 * eyeUV.x * eyeUV.x;
if(eyeUV.y > mix(.23,line,blink) || eyeUV.y < mix(-.23,line,blink)) discard;`,
          );
      };
    }
    const lid = group(face, side * 0.402, 0.05, 0.592);
    lid.rotation.y = side * 0.2;
    stroke(
      lid,
      ink,
      [
        [-0.132, 0, -0.01],
        [0, -0.035, 0],
        [0.132, 0, -0.01],
      ],
      0.021,
    );
    const brow = group(face, side * 0.397, 0.318, 0.437);
    brow.rotation.y = side * 0.31;
    stroke(
      brow,
      caramel,
      [
        [-0.096, 0, 0],
        [0, 0.033, 0],
        [0.1, 0.006, 0],
      ],
      0.024,
    );
    const cheek = oval(
      face,
      blush,
      side * 0.617,
      -0.165,
      0.387,
      0.115,
      0.054,
      0.022,
    );
    cheek.rotation.y = side * 0.48;
    cheek.rotation.x = 0.19;
    return { eye, brow, lid, side };
  });
  const smile = group(face, 0, -0.139, 0.539);
  stroke(
    smile,
    ink,
    [
      [-0.146, 0, -0.016],
      [-0.08, -0.06, -0.009],
      [0, -0.077, -0.012],
      [0.08, -0.06, -0.009],
      [0.146, 0, -0.016],
    ],
    0.024,
  );
  const hat = group(head, -0.127, 0.709, 0);
  hat.rotation.z = 0.147;
  hat.scale.set(1.035, 1.22, 1.025);
  mesh(
    hat,
    surface([
      [0, 0.42],
      [0.059, 0.493],
      [0.202, 0.48],
      [0.265, 0.504],
    ]),
    white,
  );
  band(hat, 0.485, 0.029, 0.082);
  const puff = satin("#fffdf7", 0.64);
  puff.vertexColors = true;
  mesh(
    hat,
    surface(
      [
        [0.177, 0.366],
        [0.212, 0.506],
        [0.317, 0.651],
        [0.473, 0.709],
        [0.586, 0.61],
        [0.655, 0.353],
        [0.685, 0],
      ],
      84,
      7,
    ),
    puff,
  );
  star(hat, 0, 0.14, 0.495, 0.093);
  const leaf = group(hat, -0.504, 0.081, 0.16);
  leaf.rotation.z = 1.046;
  mesh(
    leaf,
    surface(
      [
        [0, 0.004],
        [0.135, 0.086, 0.04],
        [0.26, 0.083, 0.036],
        [0.39, 0.001],
      ],
      24,
    ),
    satin("#5d9a3e"),
  );
  const armShape = surface(
    [
      [-0.12, 0.001],
      [-0.03, 0.132],
      [0.177, 0.118],
      [0.358, 0.094],
      [0.44, 0.04],
    ],
    32,
  );
  const handShape = surface(
    [
      [-0.093, 0.066],
      [-0.015, 0.117],
      [0.114, 0.152],
      [0.22, 0.117],
      [0.262, 0.001],
    ],
    36,
  );
  const arms = [-1, 1].map((side) => {
    const joint = group(head, side * 0.822, -0.525, 0.206);
    const forearm = group(joint);
    forearm.rotation.z = (-side * Math.PI) / 2;
    mesh(forearm, armShape, satin("#ff811b"));
    band(forearm, 0.114, 0.037, 0.345);
    band(forearm, 0.108, 0.013, 0.282);
    const hand = group(forearm, 0, 0.436, 0);
    mesh(hand, handShape, ivory);
    oval(
      hand,
      ivory,
      -side * 0.117,
      0.07,
      0.05,
      0.073,
      0.114,
      0.078,
    ).rotation.z = side * 0.56;
    return { joint, hand, side };
  });
  const sparks = Array.from({ length: 10 }, () => star(scene, 0, 0, 0.6, 0.07));
  return {
    blink,
    root,
    head,
    hat,
    eyes,
    arms,
    smile,
    sparks,
    glow,
    bowl,
    dispose() {
      const geometries = new Set<T.BufferGeometry>(),
        materials = new Set<T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          geometries.add(o.geometry);
          materials.add(o.material);
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      gold.matcap?.dispose();
    },
  };
}
