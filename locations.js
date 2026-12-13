import * as T from "three";
import { Assembly, hash, TAU, ease } from "./stage-kit.js";
const metal = 0x46505b,
  iron = 0x20232c,
  brass = 0x947244,
  amber = 0xffb24f,
  ice = 0xa5e3ff,
  red = 0xce3f25,
  wood = 0x713b23,
  side = [-1, 1],
  PI = Math.PI;
function pier(b, bulb) {
  for (let s of side) {
    const x = s * 1.785;
    for (let j = 0; j < 18; j++) {
      const z = -3.6 * j;
      b.rod(wood, [x, -1.52, z], [x, 1.06, z], 0.116, 2, 0.91);
      for (let y of [0.12, 0.76, 0.84, 1.03])
        b.rod(y < 0.5 ? iron : brass, [x, y, z], [x, y + 0.04, z], 0.128);
      if (j % 2 === 0) {
        b.rod(iron, [x, 1.04, z], [x, 1.115, z], 0.157);
        b.rod(amber, [x, 1.115, z], [x, 1.34, z], 0.092, 3, 1.23);
        for (let k of side)
          for (let w of side)
            b.rod(
              iron,
              [x + k * 0.078, 1.09, z + w * 0.076],
              [x + k * 0.1, 1.365, z + w * 0.092],
              0.011,
            );
        b.rod(iron, [x, 1.35, z], [x, 1.46, z], 0.178, 1, 0.28);
        b.ring(brass, x, 1.486, z, 0.04, 0.008);
        bulb(x, 1.22, z, 0.8);
      }
      for (let y of [0.47, 0.9])
        b.cable(
          y > 0.6 ? 0xd2b078 : 0x7a5e43,
          [
            [x, y, z],
            [x, y - 0.23, z - 1.8],
            [x, y, z - 3.6],
          ],
          0.024,
          5,
          12,
        );
      b.box(wood, x, -0.124, z, 0.21, 0.22, 3.66, 2);
      if (j % 4 === 1) {
        // life ring and a line back to the piling
        b.ring(0xd45120, x, 0.46, z - 0.45, 0.376, 0.074, 0, 0, PI / 2);
        b.rod(brass, [x, 0.964, z], [x, 0.8, z - 0.47], 0.021, 5);
      }
    }
  }
  // Two distant sloops and standing rigging over the waterline.
  for (let i = 0; i < 5; i++) {
    const x = (i % 2 ? 1 : -1) * (8 + hash(i) * 15),
      z = -19 - 7 * i;
    b.rod(0xb1ada5, [x, -0.47, z], [x, -0.185, z], 0.48, 0, 1.32);
    b.box(0xc9bca5, x, -0.283, z, 3.87, 0.34, 0.84, 0);
    b.box(0x22242a, x, -0.485, z, 4.24, 0.126, 0.86, 0);
    b.box(0x6d4732, x, -0.08, z, 1.65, 0.32, 0.65, 2);
    b.box(0x202a30, x, -0.016, z + 0.34, 1.32, 0.119, 0.026, 4);
    for (let d of side) {
      b.rod(
        0xf2e8d2,
        [x + 1.84 * d, -0.33, z],
        [x + 2.4 * d, -0.126, z],
        0.224,
        0,
        0.51,
      );
      b.rod(0x202328, [x, -0.13, z], [x + 2.4 * d, -0.03, z], 0.043);
    }
    b.rod(wood, [x, -0.37, z], [x, 5.73, z], 0.046);
    for (let s of side) {
      const g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            x + s * 0.1,
            0.06,
            z,
            x + s * 0.1,
            s > 0 ? 5.24 : 4.73,
            z,
            x + s * 2.12,
            0.27,
            z + 0.39,
          ],
          3,
        ),
      );
      g.computeVertexNormals();
      b.part(g, s > 0 ? 0xe6ddd1 : 0xadb6b6, 5, 0, 0, 0, 1, 1, 1);
      b.rod(iron, [x, 5.6, z], [x + 2.36 * s, -0.5, z], 0.012);
    }
  }
}
function islands(b, bulb) {
  const cliff = new T.IcosahedronGeometry(1, 1),
    positions = cliff.attributes.position;
  for (let j = 0; j < positions.count; j++) {
    const x = positions.getX(j),
      y = positions.getY(j),
      z = positions.getZ(j);
    const shear = 1 + 0.13 * Math.sin(17 * x + 4 * z + y * 13);
    positions.setXYZ(
      j,
      x * (1 + 0.44 * y) * shear,
      Math.min(0.26, y) * shear,
      z * shear,
    );
  }
  cliff.computeVertexNormals();
  for (let i = 0; i < 43; i++) {
    const x = (i % 2 ? 1 : -1) * (5.7 + hash(i) * 15),
      y = hash(i + 4) * 7.8 - 2,
      z = -hash(i + 13) * 60,
      r = 0.7 + hash(i + 63) * 1.62;
    b.part(cliff, 0x364667, 6, x, y, z, r, 2.15 * r, r * 0.94, [0, i, 0]);
    for (let j = 0; j < 8; j++) {
      const ax = x + (hash(j + 3 * i) - 0.5) * r,
        az = z + (hash(j * 31 + i) - 0.5) * r;
      const top = y + r * (0.66 + hash(i + 91 * j) * 0.86);
      b.rod(
        j % 2 ? 0x9fedef : 0x3b91bf,
        [ax, y + 0.42 * r, az],
        [ax + 0.08, top, az],
        0.082 * r,
        4,
        0.07,
      );
      if (j === 0) {
        b.oval(ice, ax, top, az, 0.084, 0.084, 0.084, 3);
        bulb(ax, top, az, 1.28, 1);
      }
    }
    for (let j = 0; j < 7; j++) {
      const a = j * 1.54;
      b.rod(
        0x476f96,
        [x + Math.sin(a) * r, y, z + Math.cos(a) * r],
        [x + 0.5 * Math.sin(a) * r, y - r * 2.36, z + 0.5 * Math.cos(a) * r],
        0.064,
        7,
        0.02,
      );
    }
  }
  for (let i = 0; i < 39; i++) {
    const z = -1.52 * i,
      x = 0.21 * Math.sin(i * 0.79);
    b.box(0x285277, x, -0.103, z - 0.715, 2.74, 0.194, 1.43, 4);
    b.box(ice, x, -0.082, z, 2.74, 0.027, 0.036, 3);
  }
}
function station(b, bulb) {
  for (const s of side) {
    for (let i = 0; i < 11; i++) {
      const z = -i * 6,
        x = s * 2.74;
      b.box(0x526376, x, 1.856, z, 0.137, 3.71, 0.23, 1);
      b.box(0x22252e, x, 0.445, z, 0.21, 0.89, 0.27, 1);
      b.box(0xeb762e, x, 0.92, z, 0.224, 0.062, 0.284);
      b.box(0x2e3341, x, 3.94, z, 3.77, 0.139, 6, 1, 0, 0, -s * 0.073);
      b.rod(metal, [x, 2.55, z], [s * 1.36, 4.01, z], 0.068);
      b.rod(metal, [x, 2.55, z], [s * 4.23, 3.74, z], 0.066);
      for (let j = 0; j < 5; j++)
        b.box(
          iron,
          s * 2.86,
          3.877,
          z - j * 1.2,
          3.88,
          0.122,
          0.102,
          1,
          0,
          0,
          -s * 0.073,
        );
      b.box(iron, 1.76 * s, 3.68, z, 0.251, 0.13, 5.6, 1);
      b.box(0xffe5b0, 1.76 * s, 3.597, z, 0.123, 0.027, 5.21, 3);
      bulb(1.76 * s, 3.56, z, 1.3);
      b.box(0x253448, x, 2.61, z + 0.15, 0.86, 0.44, 0.072, 1); // Hanging station direction arrow
      b.box(amber, x - 0.08, 2.61, z + 0.194, 0.387, 0.046, 0.026, 3);
      for (let d of side)
        b.box(
          amber,
          x + 0.086,
          2.61 + d * 0.061,
          z + 0.194,
          0.187,
          0.042,
          0.026,
          3,
          0,
          0,
          -d * 0.7,
        );
      for (let h = 0; h < 13; h++)
        b.box(0x302a27, 4.57 * s, -0.72, z - h * 0.47, 2.38, 0.16, 0.24, 2);
    }
    for (const x of [3.84, 5.33])
      b.box(0x62626e, x * s, -0.51, -30, 0.113, 0.14, 65, 1);
    for (let i = 0; i < 3; i++)
      b.rod(
        iron,
        [s * (3.46 + 0.43 * i), 4.72, 1],
        [s * (3.46 + 0.43 * i), 4.72, -60],
        0.019,
      );
  }
}
function carriage(b, s) {
  for (let k = 0; k < 7; k++) {
    let x = s * 4.57,
      z = -14.42 * k,
      a = s * 3.203;
    b.box(0xaab6ba, x, 1.22, z, 2.69, 3.11, 14.33, 1);
    b.box(0x858c94, x, 2.83, z, 2.27, 0.19, 14.16, 1);
    b.box(0x424c55, x, 3.06, z, 1.84, 0.37, 3.44, 1);
    b.box(0x9f3627, a, 0.763, z, 0.045, 0.199, 14.11);
    b.box(0x274258, a, 1.74, z, 0.066, 1.31, 14.26, 4);
    for (let j = 0; j < 10; j++) {
      const p = z - 6.36 + j * 1.41;
      if (j === 1 || j === 8) {
        for (const sign of side) {
          b.box(
            0x711b11,
            a - s * 0.06,
            1.27,
            p + sign * 0.351,
            0.106,
            2.49,
            0.691,
            1,
          );
          b.box(
            0x53636d,
            a - s * 0.13,
            1.666,
            p + sign * 0.351,
            0.063,
            0.906,
            0.49,
            4,
          );
        }
        continue;
      }
      b.box(0x121920, a - 0.048 * s, 1.72, p, 0.066, 1.073, 1.34, 1);
      b.box(
        hash(j + k * 36) > 0.27 ? 0xecd3a4 : 0x435d73,
        a - s * 0.094,
        1.72,
        p,
        0.039,
        0.93,
        1.23,
        hash(j + k * 36) > 0.27 ? 10 : 4,
      );
      b.box(0x333342, a - 0.134 * s, 1.318, p, 0.038, 0.162, 1.23);
      b.box(0x576372, a - 0.135 * s, 1.72, p, 0.017, 1, 0.028, 1);
    }
    if (!k) {
      for (const side of [-1, 1]) {
        b.box(0x812d21, x + 0.46 * side, 0.375, z + 7.221, 0.76, 0.155, 0.08);
        b.box(
          iron,
          x + 0.673 * side,
          -0.164,
          z + 7.279,
          0.744,
          0.279,
          0.073,
          1,
        );
        b.box(amber, x + 0.67 * side, 2.377, z + 7.25, 0.276, 0.086, 0.08, 3);
      }
      b.box(0x19334e, x, 1.71, z + 7.19, 2.32, 1.24, 0.12, 4);
      for (let d of side)
        b.oval(ivory, x + 0.84 * d, 0.547, z + 7.21, 0.197, 0.104, 0.08, 3);
      b.box(amber, x, 2.53, z + 7.2, 0.9, 0.114, 0.08, 3);
    }
  }
}
const ivory = 0xffead9;
function alley(b, bulb) {
  for (let s of side) {
    for (let j = 0; j < 14; j++) {
      const x = 3.107 * s,
        z = -j * 4.3,
        r = hash(j + 3 * s),
        levels = 2 + Math.floor(hash(j + 18 * s) * 4);
      b.box(
        r > 0.5 ? 0x514956 : 0x44485b,
        x + 2 * s,
        levels * 1.6 - 1,
        z,
        4,
        levels * 3.2 + 2,
        4.23,
        6,
      );
      b.box(0x493e46, x - s * 0.15, 0.16, z, 0.46, 0.33, 4.2, 6);
      for (let k = 0; k < levels; k++) {
        const y = 1.53 + 3.13 * k;
        for (let m = -1; m <= 1; m++) {
          const lit =
            hash((j + 1) * 73 + 13 * m + 39 * k + s) > (k ? 0.66 : 0.36);
          b.box(
            wood,
            x - 0.07 * s,
            y,
            z + 1.28 * m,
            0.12,
            k ? 1.59 : 2.17,
            1.211,
            2,
          );
          b.box(
            lit ? (r > 0.45 ? 0xe7873e : 0xdf7f40) : 0x32506a,
            x - 0.143 * s,
            y,
            z + 1.28 * m,
            0.05,
            k ? 1.42 : 1.92,
            1.046,
            lit ? 10 : 4,
          );
          for (let q = -1; q <= 1; q++)
            b.box(
              0x352326,
              x - 0.19 * s,
              y,
              z + 1.28 * m + 0.28 * q,
              0.031,
              k ? 1.51 : 2,
              0.035,
              2,
            );
          for (let h of side)
            b.box(
              wood,
              x - s * 0.188,
              y + h * 0.37,
              z + 1.28 * m,
              0.05,
              0.056,
              1.12,
              2,
            );
        }
        if (k) {
          b.box(iron, x - 0.36 * s, y - 0.86, z, 0.96, 0.087, 3.71, 1);
          b.box(iron, x - 0.8 * s, y + 0.075, z, 0.054, 0.035, 3.71, 1);
          for (let i = 0; i < 15; i++)
            b.box(
              iron,
              x - 0.8 * s,
              y - 0.407,
              z + i * 0.25 - 1.77,
              0.031,
              0.93,
              0.031,
              1,
            );
        }
      }
      b.box(
        0x352937,
        x - 0.43 * s,
        2.947,
        z,
        1.42,
        0.145,
        4.28,
        1,
        0,
        0,
        0.21 * s,
      );
      b.rod(
        0x322a31,
        [x - 0.25 * s, 0, z - 2],
        [x - 0.25 * s, levels * 3.22, z - 2],
        0.096,
      );
      for (let i = -1; i <= 1; i++) {
        const lampX = 2.23 * s,
          lampY = 2.426 + 0.139 * i,
          p = z + 1.02 * i;
        b.rod(iron, [lampX, 2.97, p], [lampX, lampY, p], 0.017);
        b.oval(
          i ? 0xed4521 : 0xffb34d,
          lampX,
          lampY,
          p,
          0.196,
          0.305,
          0.196,
          11,
        );
        b.rod(
          iron,
          [lampX, lampY - 0.342, p],
          [lampX, lampY - 0.296, p],
          0.101,
        );
        b.rod(
          0xd04224,
          [lampX, lampY - 0.461, p],
          [lampX, lampY - 0.339, p],
          0.021,
          5,
        );

        bulb(lampX, lampY, p, 1.12, 2);
      }
      if (j % 2 === 0) {
        for (let k = 0; k < 2; k++)
          b.cable(
            iron,
            [
              [x, 5.6, z],
              [0.2, 4.38 + k * 0.23, z - 0.7],
              [-x, 6.25, z - 2.29],
            ],
            0.021,
            0,
            12,
          );
        b.box(iron, x - 0.66 * s, 4.1, z - 1, 0.67, 2.2, 0.29);
        for (let i = 0; i < 6; i++) {
          let y = 3.326 + 0.305 * i;
          b.box(
            s === 1 ? ice : amber,
            x - 0.66 * s,
            y,
            z - 0.835,
            0.327,
            0.053,
            0.064,
            3,
          );
          b.box(amber, x - 0.61 * s, y, z - 0.839, 0.022, 0.192, 0.064, 3);
        }
      }
    }
  }
}
function eclipse(b, bulb) {
  for (let s of side) {
    for (let i = 0; i < 119; i++) {
      const z = -hash(i * 8 + s) * 54,
        y = hash(i + 88) * 9 - 3,
        x = s * (3.72 + hash(i + 3) * 7.9),
        r = hash(i + 4) * 0.93 + 0.25,
        ry = -s * 0.72;
      b.box(0x19253a, x, y, z, 0.9 * r, 1.71 * r, 0.085, 1, 0, ry, 0.18);
      b.box(
        i % 3 ? 0x4a94e6 : 0xe68459,
        x - 0.063 * s,
        y,
        z + 0.063,
        0.82 * r,
        1.61 * r,
        0.026,
        9,
        0,
        ry,
        0.18,
      );
      for (let k = 0; k < 6; k++)
        bulb(
          x + r * (hash(i * k + 11) - 0.5),
          y + r * (hash(i * 6 + k) - 0.5) * 1.5,
          z + 0.15,
          0.143 + hash(i + 24 * k) * 0.15,
          k % 3 ? 1 : 0,
          true,
        );
    }
    for (let i = 0; i < 70; i++)
      b.box(
        i % 4 ? ice : amber,
        1.435 * s,
        0,
        -i * 0.81,
        0.027,
        0.038,
        0.702,
        3,
      );
  }
}
// The screen group never includes the path; its dissolution opens onto empty sky.
export function locations(scene, u, bulb) {
  const set = new Assembly(scene, u),
    w = u.chapter.value;
  if (w === 0) gulls(scene, u);
  [pier, islands, station, alley, eclipse][w](set, bulb);
  set.build();
  const coaches =
    w === 2
      ? side.map((s) => {
          const train = new Assembly(scene, u);
          carriage(train, s);
          return train.build();
        })
      : [];
  return (q) => {
    if (w === 2) {
      coaches[0].position.z = -22 + q * 47;
      coaches[1].position.z = -41 + q * 54;
    }
    if (w === 4) {
      const exit = ease(q, 0.49, 0.74);
      set.reveal.value = 1 - exit;
      set.node.position.y = exit * 2.8;
      set.node.rotation.z = 0.24 * exit;
      set.node.visible = exit < 1;
    }
  };
}

// Procedural gulls. Both wings deform around the shoulder, trailing the wrist.
function gulls(scene, u) {
  const points = [],
    phases = [];
  for (let i = 0; i < 15; i++)
    for (let s of side) {
      const bones = [
        [0, 0, 0.13],
        [0.33, 0.17, 0.11],
        [0.63, 0.095, -0.004],
        [0.91, -0.085, -0.21],
      ];
      for (let j = 0; j < 3; j++)
        for (const k of [0, 1, 2, 1, 3, 2]) {
          const [x, y, z] = bones[j + (k % 2)];
          points.push(s * x, y, z - (k > 1 ? 0.207 * (1 - x) : 0));
          phases.push(i);
        }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("bird", new T.Float32BufferAttribute(phases, 1));
  const birds = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      side: T.DoubleSide,
      vertexShader: `
 uniform float seconds;attribute float bird;varying float silver;
 void main(){float t=seconds*4.4+17.*bird;vec3 p=position;
 p.y+=.45*abs(p.x)*sin(t-abs(p.x)*1.1);p.x*=.9+.1*cos(t);
 p*=.72+.22*cos(bird*16.);silver=.38+.35*sin(t-abs(p.x)*1.1);
 p+=vec3(8.-seconds*4.7+bird*.72,3.6+sin(bird*5.)*1.4+seconds*.59,-16.4-bird*1.6+sin(bird*134.)*5.);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float entrance;varying float silver;void main(){gl_FragColor=vec4(vec3(.125,.09,.086)+silver*vec3(.66,.48,.34),entrance);}`,
    }),
  );
  birds.frustumCulled = false;
  scene.add(birds);
}
