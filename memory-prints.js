import * as T from "three";
import { table } from "./i18n.js";
import { Assembly, TAU, hash, ease } from "./stage-kit.js";
export const recollections = () => table("memories");
const wood = 0x814732,
  iron = 0x34333a,
  coal = 0x192232,
  ink = 0x101827,
  brass = 0xe59b52,
  ivory = 0xffeed5,
  red = 0xb83027,
  chrome = 0xc8c5b2,
  lit = 0xffc46b,
  ice = 0x7be6ff;
const side = [-1, 1],
  PI = Math.PI;
function foldedPlane(b) {
  const tip = [1.32, 0.08, 0];
  for (const s of side) {
    const root = [-0.61, 0.04, s * 0.103],
      keel = [-0.7, -0.24, 0],
      wing = [-1, 0.2, s * 0.94];
    for (let [a, c, color] of [
      [root, wing, ivory],
      [root, keel, 0xeab673],
      [keel, [-0.39, 0.06, 0], 0xb7774d],
    ]) {
      const g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute([...a, ...c, ...tip], 3),
      );
      g.computeVertexNormals();
      b.part(g, color, 5, 0, 0, 0, 1, 1, 1);
    }
    b.rod(lit, root, tip, 0.009, 3);
    b.rod(0xd75832, wing, tip, 0.013, 0);
  }
}
function wheel(b, x, y, r) {
  b.ring(coal, x, y, 0, r, 0.043, 0);
  b.ring(chrome, x, y, 0, r - 0.044, 0.014);
  b.rod(brass, [x, y, -0.078], [x, y, 0.078], 0.052);
  for (let i = 0; i < 22; i++) {
    const a = (i * TAU) / 22;
    b.rod(
      chrome,
      [x, y, i % 2 ? 0.05 : -0.05],
      [x + r * Math.cos(a), y + r * Math.sin(a), 0],
      0.006,
    );
  }
  b.oval(lit, x + r * 0.75, y, 0, 0.049, 0.021, 0.02, 3);
}
function whale(b) {
  // Loft a belly, head and tapering tail around a curved spine.
  const p = [],
    idx = [];
  const n = 34,
    m = 28;
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      r =
        0.403 *
          Math.pow(Math.max(0, Math.sin(PI * Math.pow(u, 1.51))), 0.43) *
          (0.33 + u * 0.87) +
        0.03;
    for (let j = 0; j < m; j++) {
      const a = (TAU * j) / m;
      p.push(
        u * 2.77 - 1.38,
        r * Math.cos(a) + 0.29 * (1 - u) ** 6 - 0.05,
        r * Math.sin(a) * 0.83,
      );
      if (i) {
        const k = (i - 1) * m + j,
          l = (i - 1) * m + ((j + 1) % m);
        idx.push(k, l, k + m, k + m, l, l + m);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.part(g, 0x1e455f, 7, 0, 0, 0, 1, 1, 1);
  for (let s of side) {
    b.oval(ink, 0.89, 0.045, s * 0.325, 0.047, 0.044, 0.032, 1);
    b.oval(ice, 0.9, 0.062, s * 0.35, 0.012, 0.012, 0.015, 3);
    b.oval(
      0x32647d,
      0.06,
      -0.244,
      s * 0.47,
      0.15,
      0.065,
      0.53,
      7,
      s * 0.3,
      -s * 0.72,
      0,
    );
    for (let j = 0; j < 7; j++)
      b.cable(
        0x93c6cf,
        [
          [0.01, -0.27, s * j * 0.022],
          [0.7, -0.436 + j * 0.014, s * j * 0.034],
          [1.18, -0.284 + j * 0.009, s * j * 0.021],
          [1.33, -0.14, s * 0.09],
        ],
        0.008,
        7,
        10,
      );
  }
  for (let j = 0; j < 50; j++) {
    let x = hash(j) * 1.28 - 0.33;
    b.oval(
      0x73b7cd,
      x,
      0.24 + hash(2 * j) * 0.036,
      0.12 * hash(j * 6),
      0.022,
      0.01,
      0.014,
      0,
    );
  }
}
function balloon(b, x, y, z, k) {
  for (let j = 0; j < 16; j++) {
    const a = (TAU * j) / 16;
    b.oval(
      j % 2 ? 0xe3603b : ivory,
      x + 0.34 * k * Math.sin(a),
      y + 0.26 * k,
      z + 0.34 * k * Math.cos(a),
      0.275 * k,
      0.73 * k,
      0.354 * k,
      5,
      0,
      a,
      0,
    );
    if (j % 4 === 0)
      b.rod(
        brass,
        [x + 0.33 * k * Math.sin(a), y - 0.24 * k, z + 0.33 * k * Math.cos(a)],
        [
          x + 0.115 * k * Math.sin(a),
          y - 0.77 * k,
          z + 0.115 * k * Math.cos(a),
        ],
        0.009 * k,
      );
  }
  b.box(0xb56e36, x, y - 0.84 * k, z, 0.29 * k, 0.22 * k, 0.29 * k, 2);
  b.oval(lit, x, y - 0.48 * k, z, 0.125 * k, 0.15 * k, 0.125 * k, 3);
}
function bowl(b, x, y, z, s) {
  b.rod(ivory, [x, y, z], [x, y + 0.33 * s, z], 0.192 * s, 0, 2.24);
  b.ring(0x296db4, x, y + 0.31 * s, z, 0.427 * s, 0.022 * s, 0, PI / 2);
  b.oval(0xce7437, x, y + 0.343 * s, z, 0.408 * s, 0.018 * s, 0.408 * s, 7);
  for (let i = 0; i < 21; i++)
    b.oval(
      i % 3 ? 0x678a3e : 0xe0b060,
      x + Math.cos(i * 7) * hash(i) * 0.31 * s,
      y + 0.365 * s,
      z + Math.sin(i * 7) * hash(i) * 0.31 * s,
      0.036 * s,
      0.012 * s,
      0.047 * s,
    );
  for (const o of [0, 0.05])
    b.rod(
      0x701f14,
      [x + o, y + 0.34 * s, z],
      [x + 0.41 * s + o, y + 1.05 * s, z - 0.14],
      0.018 * s,
      2,
    );
}
function phone(b, x, y, z, s) {
  b.box(0x97acc3, x, y, z, 0.85 * s, 1.59 * s, 0.088 * s, 1);
  b.box(ink, x, y, z + 0.046, 0.82 * s, 1.55 * s, 0.029, 1);
  b.box(0x4f90bc, x, y, z + 0.064, 0.761 * s, 1.396 * s, 0.016, 9);
  b.oval(ink, x, y + 0.654 * s, z + 0.083, 0.12 * s, 0.034 * s, 0.01);
  b.box(ice, x, y - 0.644 * s, z + 0.082, 0.255 * s, 0.012, 0.007, 3);
}
function model(id, parent, u) {
  const node = new T.Group();
  parent.add(node);
  const parts = [],
    animate = [];
  const joint = (x = 0, y = 0, z = 0) => {
    const b = new Assembly(node, u, true);
    b.node.position.set(x, y, z);
    parts.push(b);
    return b;
  };
  const b = joint();
  switch (id) {
    case 0:
      foldedPlane(b);
      animate.push((t, a) => {
        b.node.rotation.set(
          -0.62 + 0.27 * Math.sin(t * 3),
          -0.52 + 0.38 * Math.cos(t * 3.4),
          0.32 * Math.sin(t * 4),
        );
        b.node.position.x = 0.6 * Math.sin(t * 2.8 - 0.9);
        b.node.position.y = 0.29 * Math.sin(t * 4) + 0.2 * a;
      });
      break;
    case 1: {
      b.rod(0x754424, [-1.23, 1.13, 0], [1.23, 1.13, 0], 0.061, 2);
      for (let x of side)
        for (let z of side)
          b.rod(0x804832, [x, 1.18, 0], [x * 1.24, -1.25, z * 0.6], 0.045, 2);
      const seat = joint(0, 1.12, 0);
      for (let x of side) {
        seat.ring(brass, 0.49 * x, 0, 0, 0.092, 0.024, 1, 0, PI / 2);
        for (let z of side)
          seat.rod(
            0xecbd78,
            [x * 0.49, -0.07, 0],
            [x * 0.49, -1.81, z * 0.17],
            0.017,
            5,
          );
      }
      seat.box(0xdf7837, 0, -1.81, 0, 1.23, 0.102, 0.49, 2);
      animate.push((t) => (seat.node.rotation.x = 0.69 * Math.sin(t * 3.87)));
      break;
    }
    case 2: {
      for (const s of side) {
        const w = joint(s * 0.78, -0.29);
        wheel(w, 0, 0, 0.493);
        animate.push((t) => (w.node.rotation.z = -t * 3.6));
      }
      const h = [0.54, 0.392, 0],
        a = [-0.28, 0.384, 0],
        c = [-0.077, -0.32, 0];
      for (const [j, k] of [
        [h, a],
        [a, c],
        [c, h],
        [c, [-0.78, -0.29, 0]],
        [[-0.78, -0.29, 0], a],
        [h, [0.78, -0.29, 0]],
      ])
        b.rod(0xff6128, j, k, 0.032, 0);
      b.rod(chrome, [-0.356, 0.61, 0], a, 0.026);
      b.oval(0x65392b, -0.376, 0.65, 0, 0.206, 0.051, 0.12, 5);
      b.cable(
        chrome,
        [
          h,
          [0.447, 0.648, 0],
          [0.682, 0.739, 0],
          [0.76, 0.68, 0],
          [0.673, 0.547, 0],
        ],
        0.029,
      );
      b.ring(brass, ...c, 0.16, 0.022);
      b.oval(lit, 0.664, 0.38, 0.05, 0.084, 0.068, 0.071, 3);
      break;
    }
    case 3: {
      b.oval(0xb1ddff, 0, 0, 0, 0.686, 0.686, 0.686, 6);
      for (let i = 0; i < 3; i++) {
        let orbit = joint();
        orbit.ring(
          i === 0 ? ice : brass,
          0,
          0,
          0,
          0.94 + 0.18 * i,
          0.014,
          i ? 1 : 3,
        );
        orbit.oval(lit, 0.94 + 0.18 * i, 0, 0, 0.072, 0.072, 0.072, 3);
        animate.push((t) =>
          orbit.node.rotation.set(
            0.55 + i * 0.61,
            0.57 * i + t * 0.39,
            t * (i + 1) * 0.51,
          ),
        );
      }
      break;
    }
    case 4: {
      whale(b);
      let tail = joint(-1.33, 0.22);
      for (let s of side)
        tail.oval(
          0x224359,
          -0.154,
          0.11,
          s * 0.302,
          0.193,
          0.066,
          0.432,
          7,
          s * 0.23,
          -s * 0.41,
          -0.41,
        );
      animate.push((t) => {
        tail.node.rotation.z = 0.59 * Math.sin(t * 4.6);
        node.rotation.x = -0.54 + Math.sin(t * 3) * 0.25;
        node.rotation.z = -0.13 * Math.sin(t * 3);
        node.position.y += 0.16 * Math.sin(t * 3);
      });
      break;
    }
    case 5:
      for (let i = 0; i < 3; i++) {
        const o = i ? joint() : b;
        balloon(
          o,
          (i - 1) * 0.94,
          0,
          i === 1 ? 0.1 : -0.38,
          i === 1 ? 1 : 0.53,
        );
        animate.push((t) => {
          o.node.position.y =
            0.19 * Math.sin(t * 2.2 + i * 1.8) + (i === 1 ? 0.13 : -0.25);
          o.node.rotation.y = 0.18 * Math.sin(t * 1.8 + i);
        });
      }
      break;
    case 6: {
      // The train occupies a full track at this beat. Nearby platform luggage.
      for (let j = 0; j < 2; j++) {
        const x = j ? 0.45 : -0.31,
          h = j ? 0.73 : 1.04,
          w = j ? 0.55 : 0.72;
        const leather = j ? 0xa56731 : 0x593122;
        b.box(leather, x, h * 0.5, 0, w, h, 0.47, 5);
        for (const s of side) {
          b.box(
            0x2d221a,
            x + s * w * 0.32,
            h * 0.5,
            0,
            0.063,
            h + 0.019,
            0.49,
            5,
          );
          b.rod(
            chrome,
            [x + s * 0.13, h, 0],
            [x + s * 0.13, h + 0.37, 0],
            0.016,
          );
          b.rod(brass, [x - 0.15, h + 0.37, 0], [x + 0.15, h + 0.37, 0], 0.029);
          b.box(
            brass,
            x + s * w * 0.32,
            h * 0.74,
            0.26,
            0.073,
            0.094,
            0.018,
            1,
          );
          for (let z of side)
            b.oval(
              ink,
              x + s * w * 0.363,
              0.018,
              z * 0.171,
              0.058,
              0.058,
              0.042,
              1,
            );
        }
        b.box(
          ivory,
          x + 0.042,
          0.59 * h,
          0.245,
          0.15,
          0.18,
          0.013,
          5,
          0,
          0,
          0.24,
        );
      }
      break;
    }
    case 7: {
      b.rod(iron, [0, 0.86, 0], [0, 2.2, 0], 0.064);
      b.rod(0xeee0c7, [0, 0, -0.09], [0, 0, 0.09], 0.931, 3);
      b.ring(0xb8763b, 0, 0, 0, 0.944, 0.11);
      b.ring(ink, 0, 0, 0.12, 0.901, 0.024);
      for (let i = 0; i < 60; i++) {
        const a = (i * TAU) / 60;
        b.box(
          ink,
          0.804 * Math.cos(a),
          0.804 * Math.sin(a),
          0.116,
          i % 5 ? 0.058 : 0.15,
          i % 5 ? 0.012 : 0.045,
          0.014,
          0,
          0,
          0,
          a,
        );
      }
      for (let i = 0; i < 3; i++) {
        const o = joint(0, 0, 0.14 + i * 0.021);
        o.box(
          i === 2 ? red : ink,
          0,
          0.26,
          0,
          i === 2 ? 0.02 : 0.064,
          0.5 + i * 0.19,
          0.02,
        );
        animate.push((t) => (o.node.rotation.z = -[0.31, 2, 5.6][i] * t));
      }
      b.oval(red, 0, 0, 0.229, 0.063, 0.063, 0.028);
      break;
    }
    case 8: {
      for (let x of side)
        for (let z of side)
          b.rod(
            iron,
            [x * 1.24, -1.5, z * 0.53],
            [x * 1.13, -0.55, z * 0.51],
            0.05,
          );
      b.box(0x854736, 0, -0.53, 0, 2.8, 0.11, 1.35, 2);
      b.box(0xabcbe0, -0.16, -0.418, 0, 1.8, 0.09, 0.95, 1);
      for (let i = 0; i < 6; i++)
        b.box(ink, -0.16, -0.362, -0.24 + i * 0.086, 1.52, 0.014, 0.067);
      const lid = joint(-0.16, -0.4, -0.39);
      lid.box(chrome, 0, 0.545, 0, 1.81, 1.09, 0.083, 1);
      lid.box(0x447997, 0, 0.56, 0.061, 1.69, 0.95, 0.012, 9);
      animate.push((t, a) => (lid.node.rotation.x = -0.15 + 0.76 * (1 - a)));
      b.rod(ivory, [1.05, -0.47, 0.13], [1.05, 0.02, 0.13], 0.195, 0);
      b.ring(ivory, 1.24, -0.219, 0.13, 0.123, 0.031, 0);
      break;
    }
    case 9: {
      for (let k = 0; k < 12; k++) {
        const g = new T.SphereGeometry(
          1.25,
          8,
          10,
          (k * TAU) / 12,
          TAU / 12,
          0,
          1.48,
        );
        b.part(g, k % 3 ? 0xd32b28 : 0xea793f, 5, 0, 0.06, 0, 1, 0.56, 1);
        const a = (k * TAU) / 12;
        b.cable(
          0xffc496,
          [
            [0, 0.78, 0],
            [-0.79 * Math.cos(a), 0.624, 0.79 * Math.sin(a)],
            [-1.25 * Math.cos(a), 0.12, 1.25 * Math.sin(a)],
          ],
          0.009,
          1,
          8,
        );
      }
      b.cable(
        0xe6ad68,
        [
          [0, 0.91, 0],
          [0, -0.91, 0],
          [-0.12, -1, 0],
          [-0.256, -0.89, 0],
        ],
        0.034,
      );
      animate.push((t) =>
        b.node.rotation.set(
          0.29 + 0.12 * Math.sin(t * 4),
          t * 0.94,
          0.22 * Math.cos(t * 3),
        ),
      );
      break;
    }
    case 10: {
      // Stock pot and burner on the stall counter, lid gently venting.
      b.rod(0x3a404b, [0, -0.6, 0], [0, -0.47, 0], 0.75);
      b.ring(0x86cdff, 0, -0.429, 0, 0.49, 0.037, 3, PI / 2);
      b.rod(0xb44927, [0, -0.41, 0], [0, 0.27, 0], 0.617, 0, 1.13);
      b.ring(chrome, 0, 0.274, 0, 0.708, 0.038, 1, PI / 2);
      b.oval(0xa86927, 0, 0.291, 0, 0.68, 0.02, 0.68, 7);
      let lid = joint(0, 0.37, -0.13);
      lid.oval(chrome, 0, 0, 0, 0.73, 0.147, 0.73, 1);
      lid.oval(ink, 0, 0.18, 0, 0.11, 0.08, 0.11);
      animate.push(
        (t) => (lid.node.rotation.x = -0.17 + 0.05 * Math.sin(t * 29)),
      );
      for (const s of side) {
        b.ring(iron, s * 0.722, 0.13, 0, 0.173, 0.042, 1, PI / 2);
        b.rod(wood, [1.09 * s, -1.56, 0.45], [1.09 * s, -0.62, 0.45], 0.067, 2);
        b.rod(
          wood,
          [1.09 * s, -1.56, -0.45],
          [1.09 * s, -0.62, -0.45],
          0.067,
          2,
        );
      }
      b.box(0x8b4e31, 0, -0.63, 0, 2.51, 0.14, 1.23, 2);
      break;
    }
    case 11: {
      b.oval(0x85442b, 0, -0.627, 0, 1.44, 0.12, 0.871, 2);
      bowl(b, -0.55, -0.54, 0.12, 1.23);
      bowl(b, 0.56, -0.54, 0, 1.14);
      b.rod(wood, [0, -1.68, 0], [0, -0.59, 0], 0.137, 2);
      b.oval(iron, 0, -1.63, 0, 0.73, 0.12, 0.64, 1);
      for (let s of side) {
        b.oval(0x9a4d2a, s * 1.498, -1.06, 0, 0.44, 0.065, 0.446, 2);
        for (let k of side)
          for (let z of side)
            b.rod(
              wood,
              [s * 1.49 + k * 0.27, -1.76, z * 0.26],
              [s * 1.49 + 0.21 * k, -1.06, z * 0.21],
              0.046,
              2,
            );
      }
      break;
    }
    case 12:
      phone(b, 0, 0, 0, 1.46);
      animate.push((t) =>
        b.node.rotation.set(-0.16, 0.64 * Math.sin(t * 2.62), 0.16),
      );
      break;
    case 13:
      for (let i = 0; i < 5; i++) {
        const card = i ? joint() : b;
        card.box(i % 2 ? 0x6284b9 : 0x1979b6, 0, 0, 0, 1.74, 0.399, 0.066, 4);
        card.oval(i % 2 ? lit : ice, -0.626, 0, 0.055, 0.109, 0.109, 0.035, 3);
        for (let j = 0; j < 2; j++)
          card.box(
            ivory,
            0.069 - j * 0.13,
            0.05 - j * 0.105,
            0.052,
            1.05 - j * 0.26,
            0.032,
            0.02,
            3,
          );
        animate.push((t) => {
          let a = (t * 1.94 + i) % 5;
          card.node.position.set(
            0.34 * Math.cos(a * 1.4),
            a * 0.426 - 1,
            0.3 * Math.sin(a * 1.47),
          );
          card.node.rotation.y = 0.3 * Math.sin(a * 2);
        });
      }
      break;
    case 14: {
      let prev;
      for (let i = 0; i < 8; i++) {
        let pt = [
          i * 0.36 - 1.18,
          Math.sin(i * 2.74) * 0.67,
          0.45 * Math.cos(i * 2.76),
        ];
        b.oval(ivory, ...pt, 0.073, 0.073, 0.073, 3);
        if (i) b.rod(ice, prev, pt, 0.008, 3);
        prev = pt;
      }
      animate.push((t) => (b.node.rotation.y = t * 0.45));
      break;
    }
  }
  for (const o of parts) o.build();
  // Sample each memory's actual surface. These motes resolve into the model
  // during the rack focus and peel off into the runner's slipstream on exit.
  const shell = afterimage(parts, node, u, b.reveal);
  if (id === 8 || id === 10 || id === 11) {
    const p = [];
    for (let k = 0; k < 60; k++) {
      const x = id === 11 ? (k % 2 ? -0.55 : 0.56) : id === 8 ? 1.05 : 0.18;
      p.push(
        x + (hash(k * 21) - 0.5) * 0.174,
        id === 11 ? -0.14 : id === 8 ? 0.03 : 0.44,
        hash(k + 12) * 0.21,
      );
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    const steam = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { ...u, show: b.reveal },
        vertexShader: `uniform vec2 size;uniform float seconds;varying float age;void main(){float i=float(gl_VertexID);age=fract(i*.618+seconds*(.48+.13*sin(i)));vec3 p=position;p.y+=age*1.26;p.x+=age*.22*sin(i*2.+age*5.+seconds*2.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.08+.45*age)*size.y/max(1.,-v.z),1.,142.);}`,
        fragmentShader: `varying float age;uniform float show;void main(){vec2 p=gl_PointCoord-.5;float a=exp(-dot(p,p)*19.)*(1.-age)*.16;gl_FragColor=vec4(1.,.96,.89,a*show);}`,
      }),
    );
    steam.renderOrder = 3;
    node.add(steam);
  }

  return (q, dist, side, portrait, enter) => {
    const a = ease(13 - dist, 0, 10),
      show = enter * ease(dist, 1.5, 4.5) * (1 - ease(dist, 9.6, 13.2));
    shell.value = dist < 6 ? 1 : -1;
    node.visible = show > 0.001;
    if (!node.visible) return;
    const floor = [1, 2, 6, 8, 10, 11].includes(id);
    const scale =
      [
        1.42, 1.14, 1.09, 1.32, 1.65, 1.42, 1.21, 0.68, 0.83, 1.04, 0.925, 0.92,
        1.19, 1.32, 1.61,
      ][id] *
      (1 - (floor ? 0.18 : 0.39) * portrait);
    node.position.set(
      side * (2.04 - 0.99 * portrait),
      1.95 + 0.17 * Math.sin(q * 10 + id) + (id === 4 ? 0.49 : 0),
      0,
    );
    if (floor) {
      const bottom = {
        1: 1.25,
        2: 0.783,
        6: 0.045,
        8: 1.5,
        10: 1.56,
        11: 1.76,
      };
      node.position.y = bottom[id] * scale;
      node.position.x =
        side * (id === 1 || id === 2 ? 1.13 : 1.56) * (1 - 0.31 * portrait);
    }
    if (id === 7) node.position.y = 3.92 - scale * 2.12;
    if (id === 9) {
      node.position.x = side * (1.41 - 0.68 * portrait);
      node.position.y = 2.12;
    }
    node.rotation.set(
      floor ? 0 : 0.065,
      -side * (floor ? 0.19 : 0.28 + 0.15 * Math.sin(q * 7)),
      floor || id === 7 ? 0 : 0.036 * side,
    );
    node.scale.setScalar(scale);
    for (const o of parts) o.reveal.value = show;
    if (floor)
      u.contact.value.set(
        node.position.x,
        -node.parent.position.z,
        show,
        scale,
      );
    for (const f of animate) f(q * 6, a);
  };
}
export function memories(parent, u, chapter, reverse) {
  const beats = [9.94, 16.48, 24.73].map((depth, i) => {
    const anchor = new T.Group();
    anchor.position.z = -depth;
    parent.add(anchor);
    const move = model(chapter * 3 + (reverse ? 2 - i : i), anchor, u);
    return (q, z, portrait) =>
      move(q, depth - z, i === 1 ? 1 : -1, portrait, u.entrance.value);
  });
  return (q, z, portrait) => {
    u.contact.value.z = 0;
    for (const beat of beats) beat(q, z, portrait);
  };
}

function afterimage(parts, node, u, opacity) {
  const sites = [];
  const m = new T.Matrix4(),
    v = new T.Vector3();
  for (const part of parts) {
    part.node.updateMatrix();
    for (const mesh of part.node.children) {
      const position = mesh.geometry.attributes.position;
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, m);
        m.premultiply(part.node.matrix);
        const n = Math.min(36, position.count);
        for (let k = 0; k < n; k++) {
          v.fromBufferAttribute(
            position,
            Math.floor(hash(j * 29 + k) * position.count),
          ).applyMatrix4(m);
          sites.push(v.x, v.y, v.z);
        }
      }
    }
  }
  const source = new Float32Array(3 * 560);
  for (let k = 0; k < 560; k++) {
    const offset = 3 * Math.floor((hash(k) * sites.length) / 3);
    source.set(sites.slice(offset, offset + 3), k * 3);
  }
  const dir = { value: 1 },
    geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(source, 3));
  const motes = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { ...u, opacity, dir },
      vertexShader: `uniform float seconds,opacity,dir;uniform vec2 size;varying float alpha;void main(){float i=float(gl_VertexID);
 float seed=fract(sin(i*2.654)*8419.227);vec3 p=position;
 float t=(1.-opacity)*(1.-opacity)*(seed+.1);
 p+=t*vec3(sin(i+seconds*3.)*.75,1.18*seed+.25*cos(i),-dir*3.);
 alpha=(1.-abs(opacity-.5)*2.)*(.12+.67*seed);
 vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.009+.024*seed)*size.y/max(1.,-v.z),1.,10.);}`,
      fragmentShader: `uniform vec3 keyColor;varying float alpha;void main(){vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(keyColor,alpha*exp(-dot(p,p)*16.));}`,
    }),
  );
  motes.renderOrder = 3;
  motes.frustumCulled = false;
  node.add(motes);
  return dir;
}
