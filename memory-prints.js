import * as THREE from "three";

// Each memory is a small backlit diorama. Everything on its glass is drawn locally.
export const recollections = [
  [
    "还记得，第一次放飞的纸飞机吗？",
    "秋千荡到最高，像要飞起来。",
    "那时，总觉得长大还有很久。",
  ],
  ["灯熄了，月亮还醒着。", "梦里，鲸鱼游过屋顶。", "醒来前，我们都会飞。"],
  [
    "清晨，站台上的第一班车。",
    "咖啡凉了，时针还在走。",
    "下班时，城市已经亮了。",
  ],
  ["雨落下来，熟悉的路口。", "窗里有灯，灶上有热汤。", "有人把晚饭留到很晚。"],
  [
    "亮起的屏幕，划走的黄昏。",
    "一条消息，又一条。",
    "抬头时，原来有这么多星星。",
  ],
];
const TAU = 2 * Math.PI;
export function printMemory(chapter, beat) {
  const canvas = document.createElement("canvas");
  canvas.width = 896;
  canvas.height = 560;
  const c = canvas.getContext("2d");
  c.scale(1.4, 1.4);
  const [glow, sky, ground] = [
    ["#ffe5a7", "#e67f44", "#262134"],
    ["#cffcff", "#306ab5", "#101938"],
    ["#ffdda8", "#c26748", "#182338"],
    ["#ffce88", "#59748c", "#171e36"],
    ["#ebdafa", "#674e98", "#101731"],
  ][chapter];
  const ink = "#0b1123";
  const line = (color, w, ...points) => {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(...points[0]);
    for (let p of points.slice(1)) c.lineTo(...p);
    c.stroke();
  };
  const poly = (color, ...pts) => {
    c.fillStyle = color;
    c.beginPath();
    for (let p of pts) c.lineTo(...p);
    c.closePath();
    c.fill();
  };
  const rect = (color, ...r) => {
    c.fillStyle = color;
    c.fillRect(...r);
  };
  function oval(x, y, w, h, color = ink, weight = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, TAU);
    if (weight) {
      c.lineWidth = weight;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function halo(x, y, r) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, glow);
    g.addColorStop(1, glow + "00");
    rect(g, x - r, y - r, r * 2, r * 2);
  }
  function skyline(y) {
    for (let j = 0; j < 28; j++) {
      let top = y - Math.abs(Math.sin(32 * j)) * 92;
      rect(ground, j * 24, top, 24, 400 - top);
      for (let k = 0; k < 5; k++)
        if ((j + k) % 3) rect(glow, j * 24 + 6, top + 9 + k * 13, 7, 3);
    }
  }
  function paper(x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    poly("#fffbeb", [0, 0], [300, -58], [75, 48]);
    poly("#f4bd7b", [75, 48], [300, -58], [83, 100]);
    poly("#fff2ce", [84, 62], [300, -58], [136, 93]);
    c.restore();
  }
  const grad = c.createLinearGradient(0, 0, 0, 380);
  grad.addColorStop(0, ground);
  grad.addColorStop(0.42, sky);
  grad.addColorStop(0.78, glow);
  grad.addColorStop(1, ground);
  rect(grad, 0, 0, 640, 400);
  halo(395, 230, 220);
  for (let i = 0; i < 130; i++)
    oval((i * 781.34) % 640, (i * 1337.6) % 205, 1, 1, glow);
  for (let i = 0; i < 3; i++) {
    const ridge = [];
    for (let x = 0; x <= 650; x += 5)
      ridge.push([
        x,
        287 + i * 37 + Math.sin(i + x * 0.021) * 22 + Math.sin(x * 0.27) * 3,
      ]);
    poly(ground + ["66", "aa", "ea"][i], ...ridge, [650, 400], [0, 400]);
  }
  switch (3 * chapter + beat) {
    case 0:
      paper(185, 155, 1.08);
      for (let i = 0; i < 18; i++)
        oval(188 - i * 10, 201 + 45 * Math.sin(i * 0.23), 2.3, 2.3, "#fff7d7");
      break;
    case 1:
      line(ink, 12, [95, 31], [303, 62], [560, 36]);
      for (let x of [280, 389]) line(ink, 3, [x, 51], [x - 44, 222]);
      line(ink, 12, [220, 219], [361, 224]);
      for (let x of [136, 510])
        line(ink, 13, [x, 42], [x + (x < 300 ? -54 : 59), 391]);
      break;
    case 2:
      for (let x of [209, 438]) {
        oval(x, 247, 77, 77, ink, 9);
        for (let i = 0; i < 18; i++)
          line(
            ground,
            1,
            [x, 247],
            [
              x + 77 * Math.sin((i * TAU) / 18),
              247 + 77 * Math.cos((i * TAU) / 18),
            ],
          );
      }
      line(ink, 8, [439, 248], [388, 105], [433, 95], [444, 114]);
      line(
        ink,
        9,
        [209, 247],
        [274, 150],
        [313, 248],
        [209, 247],
        [313, 248],
        [396, 143],
        [275, 151],
        [259, 115],
      );
      line(ink, 13, [231, 114], [286, 117]);
      oval(313, 248, 20, 20, ink, 6);
      break;
    case 3:
      oval(350, 151, 83, 83, glow);
      oval(381, 125, 75, 75, "#273d66");
      skyline(354);
      rect(ink, 0, 22, 162, 378);
      rect(ink, 480, 22, 170, 378);
      for (let x of [170, 286, 478]) rect(ink, x, 0, 10, 400);
      rect(ink, 119, 253, 401, 11);
      break;
    case 4:
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(123, 185);
      c.bezierCurveTo(145, 83, 289, 109, 420, 186);
      c.quadraticCurveTo(460, 188, 503, 98);
      c.quadraticCurveTo(514, 149, 489, 170);
      c.quadraticCurveTo(547, 155, 564, 188);
      c.quadraticCurveTo(515, 172, 446, 214);
      c.quadraticCurveTo(295, 262, 277, 235);
      c.quadraticCurveTo(298, 279, 341, 281);
      c.quadraticCurveTo(239, 283, 221, 224);
      c.quadraticCurveTo(128, 226, 123, 185);
      c.fill();
      oval(182, 179, 3, 3, glow);
      for (let i = 0; i < 12; i++) oval(140 + i * 7, 144 - i * 7, 2, 2, glow);
      break;
    case 5:
      for (let [x, y, r] of [
        [197, 207, 54],
        [350, 146, 71],
        [472, 223, 34],
      ]) {
        oval(x, y, r, r * 1.1, ink);
        oval(x, y, r * 0.58, r * 1.1, sky);
        oval(x, y, r * 0.21, r * 1.1, glow);
        for (let s of [-1, 1])
          line(ink, 2, [x + r * 0.37 * s, y + r], [x + s * 9, y + r * 1.48]);
        rect(ink, x - 11, y + r * 1.4, 22, 17);
      }
      break;
    case 6:
      skyline(339);
      rect(ink, 107, 144, 388, 141);
      oval(492, 215, 62, 70);
      for (let i = 0; i < 10; i++) rect(glow, 113 + 42 * i, 168, 33, 50);
      for (let x of [473, 521]) {
        halo(x, 245, 27);
        oval(x, 245, 6, 6, "white");
      }
      for (let y of [285, 296]) rect(ink, 0, y, 640, 6);
      line(ink, 4, [132, 330], [132, 97], [544, 97], [544, 297]);
      break;
    case 7:
      oval(337, 186, 129, 129, ink);
      oval(337, 186, 116, 116, glow);
      for (let i = 0; i < 60; i++) {
        let a = (i * TAU) / 60;
        oval(
          337 + 106 * Math.sin(a),
          186 + 106 * Math.cos(a),
          i % 5 ? 1 : 4,
          i % 5 ? 1 : 4,
        );
      }
      line(ink, 8, [275, 154], [337, 186], [392, 115]);
      line("#bb6633", 3, [337, 186], [292, 276]);
      break;
    case 8:
      skyline(281);
      rect(ink, 0, 294, 640, 90);
      rect(ink, 178, 97, 262, 169);
      rect("#ffdfa2", 188, 106, 242, 146);
      for (let i = 0; i < 9; i++)
        rect(sky, 211, 128 + i * 12, 56 + ((i * 137) % 131), 4);
      rect(ink, 286, 262, 43, 41);
      rect(ink, 466, 232, 61, 64);
      oval(528, 262, 24, 20, ink, 8);
      break;
    case 9:
      skyline(355);
      c.beginPath();
      c.arc(327, 186, 144, Math.PI, TAU);
      c.fillStyle = ink;
      c.fill();
      for (let j = 0; j < 4; j++) oval(219 + j * 72, 184, 36, 13);
      line(ink, 7, [327, 159], [327, 286], [316, 307], [300, 305], [292, 287]);
      for (let i = 0; i < 96; i++) {
        let x = (i * 113) % 640,
          y = (i * 43) % 390;
        line("#fffa", 1, [x, y], [x - 6, y + 18]);
      }
      break;
    case 10:
      for (let i = 0; i < 3; i++) {
        const x = i * 115 + 183;
        rect(ink, x - 9, 59, 123, 248);
        rect(glow, x, 69, 105, 224);
        rect(ground, x, 161, 110, 7);
        halo(x + 40, 169, 110);
      }
      rect(ink, 118, 293, 400, 38);
      for (let x of [225, 401]) {
        line(ink, 3, [x, 60], [x, 111]);
        poly(ink, [x - 34, 141], [x, 102], [x + 34, 141]);
      }
      break;
    case 11:
      rect(ink, 0, 265, 640, 71);
      for (let x of [219, 413]) {
        oval(x, 219, 82, 51);
        rect(sky, x - 82, 168, 164, 50);
        oval(x, 219, 81, 12, ink);
        line(ink, 4, [x - 44, 213], [x + 32, 112]);
        for (let j = 0; j < 3; j++) {
          c.beginPath();
          c.moveTo(x + j * 12, 205);
          c.bezierCurveTo(x + 38, 160, x - 42, 147, x + j * 8, 95);
          c.lineWidth = 4;
          c.strokeStyle = "#fff9";
          c.stroke();
        }
      }
      break;
    case 12:
    case 13:
      for (let j = 0; j < (beat ? 4 : 1); j++) {
        let x = 248 + (beat ? j * 68 - 108 : 0),
          y = 53 + j * 8;
        rect(ink, x, y, 141, 254);
        rect("#896094", x + 8, y + 10, 125, 225);
        for (let k = 0; k < 5; k++) {
          rect(glow, x + 17, y + 43 + k * 34, 104, 22);
          rect(sky, x + 22, y + 49 + k * 34, 62, 4);
        }
      }
      break;
    case 14:
      for (let i = 0; i < 7; i++) {
        const x = 142 + i * 58,
          y = 178 + Math.sin(i * 1.96) * 72;
        halo(x, y, 22);
        oval(x, y, 4, 4, "white");
        if (i)
          line(glow, 1, [x, y], [x - 58, 178 + Math.sin((i - 1) * 1.96) * 72]);
      }
      break;
  }
  // Thin the emulsion with a soft, uneven ellipse so the light leaks into the landscape.
  c.globalCompositeOperation = "destination-in";
  c.save();
  c.translate(320, 200);
  c.scale(320, 200);
  const veil = c.createRadialGradient(0, 0, 0.37, 0, 0, 1);
  veil.addColorStop(0, "#fff");
  veil.addColorStop(0.37, "#fffe");
  veil.addColorStop(0.74, "#fff4");
  veil.addColorStop(1, "#fff0");
  rect(veil, -1, -1, 2, 2);
  c.restore();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
