/* The source of tuning-guitar.js. Build: cd tools/tuning-guitar && npm i && npm run build, then commit the built file.

   TUNING GUITAR: a guitar whose six tuners turn, drawn in 3D, or flat where 3D can't run well.
   One piece for the tuning quiz and the Tuning Simulator. It draws, sounds the strings and reports taps; the page owns
   how far each string is from its note.
     const g = TuningGuitar.create(box, { cents: i => number, onPick: i => {}, text: {...}, mode: 'auto' | '3d' | 'flat',
                                          audio: () => the page's AudioContext, still: true });
     g.pluck(i)  g.turned(i, cents)  g.strum()  g.select(i)  g.setText(text)  g.hush()  g.destroy()  g.ready (promise)
   still: the page picks the string and makes its own sound (the Tuning Simulator): the letters are not buttons, nothing sounds.
   Strings are 0 = low E ... 5 = high e. The guitar is the class's: a classical with a slotted headstock
   (Module 13), so all six buttons point backward, at the player (Jonathan, 2026-12-11: "All 6 point towards the player,
   even though 3 are on top and 3 are on bottom"). Both drawings are what the player sees: the BACK of the headstock,
   tip to the left, low E, A and D on top. Low E and high e are nearest the neck, then A and B, then D and G at the tip.
   The buttons are seen end on, so tightening is counterclockwise on the screen for all six. (A front view would show the
   same turn clockwise: never draw the counterclockwise arrow on one.)
   Guitar and strumming hand: Jonathan's "Guitar hands in 3D" page (2026-12-22). Hand model: WebXR generic hand, MIT. */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import HAND from './right.glb';   // built into the file as base64
import POSE from './pose.json';

const V = (x, y, z) => new T.Vector3(x, y, z), RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const STR_Y = [2.6, 1.56, .52, -.52, -1.56, -2.6], STR_R = [.068, .056, .044, .034, .024, .018];
const TAPER = .04;                                // how much closer together the strings are at the nut: both E strings run near the edges (Jonathan, 2026-12-28)
const POST_X = [53, 57, 61, 61, 57, 53];          // cm along the neck; the nut is at 48.75
const FREQ = [82.41, 110, 146.83, 196, 246.94, 329.63];
const DEG_PER_CENT = 2.2;                         // how far a button turns for 1/100 of a note
const FLAT_KEY = 'gc-tuning-guitar-flat';         // this device was too slow for 3D

/* ── Sound: plucked strings that can change pitch while they ring ── */
function makeSound(shared) {
  let ac, bufs, voice = [];
  const start = () => {
    if (!ac) {
      ac = shared ? shared() : new (window.AudioContext || window.webkitAudioContext)();
      bufs = FREQ.map(f => {
        const n = Math.round(ac.sampleRate / f - .5), len = ac.sampleRate * 3 | 0, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
        let low = 0; for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * .45; d[i] = low; }
        for (let i = n; i < len; i++) d[i] = .4985 * (d[i - n] + d[Math.max(0, i - n - 1)]);
        for (let i = 0; i < 3000; i++) d[len - 1 - i] *= i / 3000;
        return { b, fix: f * (n + .5) / ac.sampleRate };   // the loop is a whole number of samples: this makes the pitch exact
      });
    }
    ac.resume();
  };
  const rate = (i, c) => bufs[i].fix * 2 ** (c / 1200);
  const end = (i, at) => { const v = voice[i]; if (v) try { v.g.gain.setTargetAtTime(0, at, .012); v.s.stop(at + .1); } catch (e) {} voice[i] = null; };
  return {
    pluck(i, cents, delay = 0, loud = .5) { try { start(); const at = ac.currentTime + delay, s = ac.createBufferSource(), g = ac.createGain(); end(i, at); s.buffer = bufs[i].b; s.playbackRate.value = rate(i, cents); g.gain.value = loud; s.connect(g).connect(ac.destination); s.start(at); voice[i] = { s, g }; } catch (e) {} },
    bend(i, cents) { if (voice[i]) voice[i].s.playbackRate.setTargetAtTime(rate(i, cents), ac.currentTime, .01); },
    hush() { if (ac) for (let i = 0; i < 6; i++) end(i, ac.currentTime); },
    close() { if (ac) { this.hush(); if (!shared) ac.close(); } ac = null; }
  };
}

/* ── The flat drawing: the same view, the back of the headstock with the tip on the left and low E on top ── */
function flatView(box, state) {
  const X = [226, 146, 66, 66, 146, 226], top = i => i < 3, by = i => top(i) ? 36 : 184, sy = i => (top(i) ? 80 : 140) + [-6, 0, 6, -6, 0, 6][i];
  box.innerHTML = `<svg viewBox="0 -30 400 280" aria-hidden="true" style="width:100%;height:100%;display:block"><path d="M284 74H400V146H284Z" fill="#8a5230"/><path d="M296 74L270 52L34 46Q18 78 34 110Q18 142 34 174L270 168L296 146Z" fill="#7a3322"/>`
    + [66, 126].map(y => `<rect x="44" y="${y}" width="214" height="28" rx="14" fill="#2b1510"/>`).join('')
    + X.map((x, i) => `<path data-s d="M256 ${sy(i)}H${x}" fill="none" stroke-width="${3.4 - i * .35}"/><rect x="${x - 5}" y="${top(i) ? 66 : 126}" width="10" height="28" rx="3" fill="#efe9d8"/><rect x="${x - 13}" y="${by(i) - 13}" width="26" height="26" rx="5" fill="#b9bdbf"/><g transform="translate(${x} ${by(i)})"><rect data-b x="-24" y="-9" width="48" height="18" rx="9" fill="#f1f5f6"/></g>`).join('') + '</svg>';
  const S = box.querySelectorAll('[data-s]'), B = box.querySelectorAll('[data-b]');
  const draw = () => {
    S.forEach((p, i) => p.setAttribute('stroke', i === state.sel ? '#ffb02e' : '#d9d2bd'));
    B.forEach((b, i) => { b.setAttribute('stroke', i === state.sel ? '#5b52a8' : '#6f7c81'); b.setAttribute('stroke-width', i === state.sel ? 5 : 2); b.setAttribute('fill', i === state.sel ? '#ffb02e' : '#f1f5f6'); b.setAttribute('transform', `rotate(${-state.turn[i]})`); });   // tighten = counterclockwise
  };
  draw();
  return { kind: 'flat', spots() {   // the letters sit just past each button; the drawing keeps its shape inside the box
    const w = box.clientWidth || 1, h = box.clientHeight || 1, k = Math.min(w / 400, h / 280);
    return X.map((x, i) => [.5 + (x - 200) * k / w, .5 + ((top(i) ? -10 : 230) - 110) * k / h]);
  }, draw, ring: draw, strum(play) { for (let i = 0; i < 6; i++) play(i, i * .06); return 1500; }, destroy() { box.innerHTML = ''; } };
}

/* ── The 3D drawing ── */
async function solidView(box, state, hooks) {
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'; canvas.setAttribute('aria-hidden', 'true');
  /* A browser drawing 3D without its graphics chip refuses here, and the flat guitar is used. */
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !hooks.force });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color('#d9d3e6');
  const cam = new T.PerspectiveCamera(30, 1, 1, 300); cam.up.set(0, 1, 0);
  scene.add(new T.HemisphereLight('#ffffff', '#8b7a86', 1.7));
  const sun = new T.DirectionalLight('#fff3e0', 2.6); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 5, far: 90 });
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0012; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
  const mat = (color, rough = .6, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  function add(geo, m, x = 0, y = 0, z = 0, parent = scene, cast = false) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }

  /* Guitar (from the strumming page) */
  const TOP = -1.05, guitar = new T.Group(), neck = new T.Group(), bridge = new T.Group(), head = new T.Group(); scene.add(guitar); guitar.add(neck, bridge);
  {
  const grain = document.createElement('canvas'); grain.width = 64; grain.height = 512;
  const g = grain.getContext('2d'); g.fillStyle = '#d8a25c'; g.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 4) { g.fillStyle = `rgba(110,60,20,${.04 + (y * 29 % 13) / 95})`; g.fillRect(0, y + y * 7 % 3, 64, 1.5); }
  const tex = new T.CanvasTexture(grain); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1 / 40, 1 / 40);
  const half = [[-33, 0], [-32.4, 8], [-28.5, 15.5], [-21, 19.6], [-13, 18.8], [-6, 15.2], [-.5, 13.4], [5, 13.9], [10.5, 14.4], [14.6, 11.6], [16.4, 6], [16.6, 0]];
  const pts = half.concat(half.slice(1, -1).reverse().map(([x, y]) => [x, -y]));
  const outline = k => new T.Shape(new T.CatmullRomCurve3(pts.map(([x, y]) => V(-8 + (x + 8) * k, y * k, 0)), true, 'centripetal').getPoints(110).map(p => new T.Vector2(p.x, p.y)));
  const hole = s => { const h = new T.Shape(); h.absarc(0, 0, 5, 0, Math.PI * 2, true); s.holes.push(h); return s; };
  add(new T.ShapeGeometry(hole(outline(.985)), 48), new T.MeshStandardMaterial({ map: tex, roughness: .5 }), 0, 0, TOP, guitar);
  add(new T.ExtrudeGeometry(hole(outline(1)), { depth: 10, bevelEnabled: false, curveSegments: 48 }), [mat('#f0e2c4'), mat('#5a2f1c', .45)], 0, 0, TOP - 10.02, guitar);
  add(new T.CircleGeometry(9, 40), mat('#1d120c', 1), 0, 0, TOP - 7, guitar);
  for (const [a, b, c] of [[5.05, 5.3, '#2a1a12'], [5.55, 6.1, '#7a4a22'], [6.3, 6.45, '#2a1a12']]) add(new T.RingGeometry(a, b, 64), mat(c), 0, 0, TOP + .015, guitar);
  add(new T.BoxGeometry(3.2, 15.5, .75), mat('#2a1812', .5), -17.2, 0, TOP + .37, bridge);
  add(new T.BoxGeometry(.28, 7.4, .5), mat('#f3ecd9'), -16.5, 0, TOP + .85, bridge);
  add(new T.BoxGeometry(1, 7.6, .3), mat('#f3ecd9'), -18, 0, TOP + .85, bridge);   // the tie block of a classical bridge
  const saddle = -16.5, L = 65;
  add(new T.BoxGeometry(44.4, 5.9, .6), mat('#2c1a13', .6), 4.2 + 22.2, 0, -.62, neck);
  const back = new T.Shape(); back.moveTo(2.95, 0); back.absellipse(0, 0, 2.95, 1.75, 0, Math.PI, true); back.lineTo(2.95, 0);
  const backGeo = new T.ExtrudeGeometry(back, { depth: 32, bevelEnabled: false, curveSegments: 28 }); backGeo.applyMatrix4(new T.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)));
  add(backGeo, mat('#6d3c20', .5), 16.5, 0, -.9, neck, true);
  add(new T.BoxGeometry(.5, 5.9, .75), mat('#f3ecd9'), 48.75, 0, -.4, neck);
  }
  { const saddle = -16.5, L = 65;
  for (let n = 1; n <= 20; n++) add(new T.BoxGeometry(.16, 5.8, .14), mat('#d9d4c6', .3, .7), saddle + L * 2 ** (-n / 12), 0, -.28, neck);
  for (const n of [5, 7, 9, 15, 17]) add(new T.CircleGeometry(.32, 20), mat('#efe9dc'), saddle + L * (2 ** (-n / 12) + 2 ** (-(n - 1) / 12)) / 2, 0, -.31, neck);
  }
  neck.add(head);
  /* The slotted headstock, tipped back from the nut. Inside `peg`: x runs from the nut to the tip, y is up for low E's
     side, the face is z = 0 and the buttons are behind the back, pointing at the player (-z). */
  const peg = new T.Group(); peg.position.set(49, 0, -.35); peg.rotation.y = .14; head.add(peg);
  const THICK = 2.1, hs = new T.Shape(); hs.moveTo(0, -2.95); hs.lineTo(2, -3.6); hs.lineTo(15.4, -3.8); hs.quadraticCurveTo(16.6, -2, 15.9, 0); hs.quadraticCurveTo(16.6, 2, 15.4, 3.8); hs.lineTo(2, 3.6); hs.lineTo(0, 2.95);
  for (const u of [1, -1]) { const slot = new T.Path(); slot.absarc(3, u * 1.85, .72, Math.PI / 2, Math.PI * 1.5, false); slot.absarc(13.6, u * 1.85, .72, -Math.PI / 2, Math.PI / 2, false); hs.holes.push(slot); }
  add(new T.ExtrudeGeometry(hs, { depth: THICK, bevelEnabled: false }), mat('#7a3d20', .45), 0, 0, -THICK, peg, true);
  const chrome = mat('#d6d3cb', .3, .7), bone = mat('#efe9d8', .4), buttonGeo = new T.SphereGeometry(1, 28, 18); buttonGeo.scale(1.2, .46, 1);
  for (const u of [1, -1]) add(new T.BoxGeometry(11.4, .16, 1.5), chrome, 8, u * 3.85, -THICK / 2, peg, true);     // the plate along each side
  const tuners = POST_X.map((px, i) => {
    const up = i < 3 ? 1 : -1, x = px - 49, mid = -THICK / 2, out = up * 4.5;
    const post = new T.Group(); post.position.set(x, up * 1.85, mid); peg.add(post);                             // the roller, lying across its slot
    add(new T.CylinderGeometry(.42, .42, 1.6, 18), bone, 0, 0, 0, post, true);
    add(new T.BoxGeometry(.12, 1.3, .1), mat('#55524c', .6), 0, 0, -.42, post);                                   // a mark, so it can be seen to turn
    add(new T.CylinderGeometry(.62, .62, .5, 20), chrome, x, up * 4.1, mid, peg, true);                           // the gear on the plate
    add(new T.CylinderGeometry(.2, .2, 2.4, 12), chrome, x, out, mid - 1.2, peg, true).rotation.x = Math.PI / 2;  // the shaft, pointing at the player
    const button = add(buttonGeo, mat('#f3efe4', .35), x, out, mid - 3.1, peg, true); button.userData.string = i;
    /* string from the nut to its roller, seen from here through the slot */
    const from = V(-.4, STR_Y[i] * (1 - TAPER), .3), to = V(x, up * [2.15, 1.85, 1.55, 1.55, 1.85, 2.15][i], mid + .45), d = to.clone().sub(from);
    const w = add(new T.CylinderGeometry(STR_R[i] * 1.6, STR_R[i] * 1.6, d.length(), 8), new T.MeshStandardMaterial({ color: i < 3 ? '#d9b27c' : '#f2f2f4', roughness: .3, metalness: .3, emissive: '#ff8a1c', emissiveIntensity: 0 }), 0, 0, 0, peg);
    w.position.copy(from).addScaledVector(d, .5); w.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return { up, post, button, string: w };
  });
  /* Arrow round the button that is turning */
  const arrow = new T.Group(), orange = new T.MeshBasicMaterial({ color: '#e2550f', depthTest: false, transparent: true }); peg.add(arrow); arrow.visible = false;   // drawn over the hand
  arrow.rotation.x = Math.PI;                       // it faces the player, so its own counterclockwise is the player's
  add(new T.TorusGeometry(1.75, .13, 8, 40, Math.PI * 1.35), orange, 0, 0, 0, arrow).receiveShadow = false;
  { const tip = add(new T.ConeGeometry(.42, .95, 14), orange, 0, 0, 0, arrow), a = Math.PI * 1.35; tip.position.set(1.75 * Math.cos(a), 1.75 * Math.sin(a), 0); tip.rotation.z = a; }

  /* Strings from bridge to nut */
  const SEG = 40, X0 = -16.5, XN = 48.5;
  const strings = STR_Y.map((y, i) => {
    const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 7, SEG, false), new T.MeshStandardMaterial({ color: i < 4 ? '#c98d4e' : '#e6e6ea', roughness: .3, metalness: .55, emissive: '#ff8a1c', emissiveIntensity: 0 }));
    m.userData.base = m.geometry.attributes.position.array.slice(); m.frustumCulled = false; scene.add(m); return m;
  });
  function drawString(i, off, glow, heldAt) {
    const m = strings[i], b = m.userData.base, p = m.geometry.attributes.position, r = STR_R[i] * 1.15;
    for (let v = 0; v < p.count; v++) {
      const u = b[v * 3 + 1] + .5, k = heldAt == null ? Math.sin(Math.PI * u) * 1.15 : u < heldAt ? u / heldAt : (1 - u) / (1 - heldAt);
      p.array[v * 3] = X0 + u * (XN - X0); p.array[v * 3 + 1] = STR_Y[i] * (1 - TAPER * u) + b[v * 3] * r + off * k; p.array[v * 3 + 2] = b[v * 3 + 2] * r;
    }
    p.needsUpdate = true; m.material.emissiveIntensity = tuners[i].string.material.emissiveIntensity = glow;
  }

  /* The hand (from the strumming page). Over the sound hole it is the right hand and holds the pick; on a tuner it is
     drawn mirrored, so it is the left hand, the one that reaches the tuners when the right hand plays (holdTuner). */
  const rig = new T.Group(), pickPivot = new T.Group(); scene.add(rig); rig.add(pickPivot); rig.visible = false;
  const PICK_LEN = 2.15, YAW = -18, wrist = V(0, 0, 0), elbow = V(0, 0, 0); let sleeve, fingers;
  {
  const p = new T.Shape(); p.moveTo(0, 0); p.bezierCurveTo(.35, .05, 1.35, 1.75, 1.3, 2.35); p.bezierCurveTo(1.2, 3.05, -1.2, 3.05, -1.3, 2.35); p.bezierCurveTo(-1.35, 1.75, -.35, .05, 0, 0);
  const g = new T.ExtrudeGeometry(p, { depth: .07, bevelEnabled: true, bevelSize: .03, bevelThickness: .02, bevelSegments: 2, curveSegments: 20 });
  g.translate(0, -PICK_LEN, -.035); g.rotateX(Math.PI / 2);
  pickPivot.position.set(0, 0, PICK_LEN); add(g, mat('#f26a1b', .35), 0, 0, 0, pickPivot, true).rotation.z = YAW * .7 * RAD;
  }
function poseHand(model) {
  const B = {}; let mesh; model.updateMatrixWorld(true);
  model.traverse(o => { if (o.name) B[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
  const rest = {}; for (const n in B) rest[n] = { p: B[n].getWorldPosition(V()), q: B[n].getWorldQuaternion(new T.Quaternion()) };
  const parts = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
  const chains = ['index', 'middle', 'ring', 'pinky'].map(f => parts.map(p => `${f}-finger-${p}`));
  chains.push(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']);
  for (const c of chains) { let up = B.wrist; for (const n of c) { up.attach(B[n]); up = B[n]; } }
  const turn = (n, list) => {
    const inv = rest[B[n].parent.name].q.clone().invert();
    for (const [axis, deg] of list) B[n].quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis.clone().normalize().applyQuaternion(inv), deg * RAD));
  };
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const n = parts.map(p => `${f}-finger-${p}`), ax = rest[n[2]].p.clone().sub(rest[n[1]].p).normalize().cross(V(-1, 0, 0));
    turn(n[1], [[ax, POSE[f][0]], [V(1, 0, 0), POSE[f][3] || 0]]); turn(n[2], [[ax, POSE[f][1]]]); turn(n[3], [[ax, POSE[f][2]]]);
  }
  const t = POSE.thumb, bend = V(1, 0, 0).applyQuaternion(rest['thumb-phalanx-distal'].q);
  turn('thumb-metacarpal', [[V(1, 0, 0), t[0]], [V(0, 1, 0), t[1]], [V(0, 0, 1), t[2]]]); turn('thumb-phalanx-proximal', [[bend, t[3]]]); turn('thumb-phalanx-distal', [[bend, t[4]]]);
  model.updateMatrixWorld(true);
  /* Opening the thumb and first finger, to let go of a tuner or to take it by its wide side */
  const first = B['index-finger-phalanx-proximal'], thumb = B['thumb-metacarpal'], inParent = (n, axis) => axis.applyQuaternion(rest[B[n].parent.name].q.clone().invert());
  fingers = { pads: [B['thumb-phalanx-distal'], B['thumb-tip'], B['index-finger-phalanx-distal'], B['index-finger-tip']],
    first, thumb, q1: first.quaternion.clone(), q2: thumb.quaternion.clone(),
    a1: inParent('index-finger-phalanx-proximal', rest['index-finger-phalanx-intermediate'].p.clone().sub(rest['index-finger-phalanx-proximal'].p).normalize().cross(V(-1, 0, 0)).normalize()), a2: inParent('thumb-metacarpal', V(1, 0, 0)) };
  const at = n => B[n].getWorldPosition(V());
  const grip = at('index-finger-phalanx-distal').lerp(at('index-finger-tip'), .45).lerp(at('thumb-phalanx-distal').lerp(at('thumb-tip'), .75), .5);
  /* model axes: fingers -y, palm -x, thumb -z  →  scene: fingers +x, palm -z, thumb +y */
  const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, 0, 1), V(-1, 0, 0), V(0, -1, 0)));
  q.premultiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), 14 * RAD)).premultiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), YAW * RAD));
  const w = at('wrist');
  model.quaternion.copy(q); model.scale.setScalar(100); model.position.copy(V(0, 0, PICK_LEN).sub(grip.multiplyScalar(100).applyQuaternion(q)));
  mesh.material = mat('#b97a55', .62); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; rig.add(model);
  wrist.copy(w.add(V(-.004, -.002, .002)).multiplyScalar(100).applyQuaternion(q).add(model.position));
  elbow.copy(wrist).add(V(-23, 10, 5.5));
  const cloth = mat('#39488c', .95), hem = mat('#2d3a75', .95);
  sleeve = new T.Group(); scene.add(sleeve); sleeve.visible = false;
  /* length runs 0 to 1 along +z, so the sleeve can stretch from wrist to elbow */
  const tube = (r0, r1, z0, z1, m) => { add(new T.CylinderGeometry(r1, r0, z1 - z0, 36, 1), m, 0, 0, (z0 + z1) / 2, sleeve, true).rotation.x = Math.PI / 2; };
  tube(1.13, 1.12, 0, .1, hem); tube(1, 1.42, .1, 1, cloth);
}


  const AMP = 5.4, DEPTH = .3, PULL = .17 * .8, tipY = s => -AMP * Math.sin(Math.PI * s);
  const release = STR_Y.map(y => Math.asin(clamp(-(y - PULL) / AMP, -1, 1)) / Math.PI);        // when a down-strum lets go of each string
  function placeHand(s) {
    const y = tipY(s), w = 1 - smooth((Math.abs(s) - .2) / .3);
    rig.position.set(-.018 * y * y, y, w * -DEPTH + (1 - w) * .9);
    rig.quaternion.setFromAxisAngle(V(0, 0, 1), y / 26).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), 14 * Math.cos(Math.PI * s) * RAD));
    rig.updateMatrixWorld(true);
    const p = wrist.clone().applyMatrix4(rig.matrixWorld); sleeve.position.copy(p); sleeve.up.set(0, 1, 0); sleeve.lookAt(elbow); sleeve.scale.set(3.35, 2.75, p.distanceTo(elbow));
  }

  /* The left hand on tuner i. Its thumb and first finger hold the button and go round with it. A wrist turns only so far,
     so after a quarter turn it lets go, comes back and takes the button again. */
  const HOLD = { yaw: 12, from: -62, to: 28, thin: 1.7, wide: 2.95, free: 3.5 }, FOREARM = V(-.7, -.6, -.4);
  const hand = { on: -1, grip: 0, was: null, t0: 0, ms: 1, at: V(0, 0, 0), angle: 0, gap: 0 };
  const yawed = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), HOLD.yaw * RAD), turned = new T.Quaternion(), opened = new T.Quaternion(), pad = V(0, 0, 0), mid = V(0, 0, 0), want = V(0, 0, 0), out = V(0, 0, 0);
  const spread = deg => {
    fingers.first.quaternion.copy(fingers.q1).premultiply(opened.setFromAxisAngle(fingers.a1, -deg * RAD));
    fingers.thumb.quaternion.copy(fingers.q2).premultiply(opened.setFromAxisAngle(fingers.a2, deg * FINGER.thumb * RAD)); rig.updateMatrixWorld(true);
  };
  const FINGER = { thumb: .7 };
  /* the middle of the two finger pads, and how far apart they are */
  const pads = () => {
    const [t0, t1, f0, f1] = fingers.pads, p = V(0, 0, 0);
    t0.getWorldPosition(mid).lerp(t1.getWorldPosition(pad), .75); f0.getWorldPosition(p).lerp(f1.getWorldPosition(pad), .45);
    const gap = mid.distanceTo(p); mid.lerp(p, .5); return gap;
  };
  let widths = null;                                  // finger opening in degrees → distance between the pads
  function holdTuner(now) {
    if (!widths) { widths = []; for (let d = -6; d <= 40; d += 2) { spread(d); widths.push([d, pads()]); } }
    const i = state.sel, turn = state.turn[i], fresh = hand.on !== i;
    let grip = fresh ? Math.round((turn - (HOLD.from + HOLD.to) / 2) / 90) : hand.grip;   // which quarter of the button the thumb is on
    while (turn - grip * 90 > HOLD.to) grip++; while (turn - grip * 90 < HOLD.from) grip--;
    if (fresh || grip !== hand.grip) {
      hand.was = hand.on < 0 ? null : { at: hand.at.clone(), angle: hand.angle, gap: hand.gap }; hand.t0 = now; hand.ms = still() ? 1 : fresh ? 420 : 260; hand.on = i; hand.grip = grip;
    }
    tuners[i].button.getWorldPosition(want); let angle = turn - grip * 90, gap = grip % 2 ? HOLD.wide : HOLD.thin; out.set(0, 0, 0);
    if (hand.was) {
      const k = clamp((now - hand.t0) / hand.ms, 0, 1), s = smooth(k), up = Math.sin(Math.PI * k), far = hand.was.at.distanceTo(want);
      want.lerpVectors(hand.was.at, want, s); angle = hand.was.angle + (angle - hand.was.angle) * s; gap = Math.max(hand.was.gap + (gap - hand.was.gap) * s, HOLD.free * Math.min(1, up * 1.6)); out.set(0, 0, -up * (.8 + far * .25)); if (k >= 1) hand.was = null;
    }
    hand.at.copy(want); hand.angle = angle; hand.gap = gap;
    rig.scale.set(1, 1, -1); pickPivot.visible = false;
    peg.getWorldQuaternion(rig.quaternion).multiply(turned.setFromAxisAngle(V(0, 0, 1), -angle * RAD)).multiply(yawed);
    let n = widths.findIndex(w => w[1] >= gap); if (n < 0) n = widths.length - 1; const a = widths[Math.max(0, n - 1)], b = widths[n]; spread(n ? a[0] + (b[0] - a[0]) * clamp((gap - a[1]) / (b[1] - a[1]), 0, 1) : b[0]);
    pads(); rig.position.add(want).add(out).sub(mid); rig.updateMatrixWorld(true);
    const p = wrist.clone().applyMatrix4(rig.matrixWorld), e = V(-1, 0, 0).applyQuaternion(rig.quaternion).add(FOREARM).multiplyScalar(17).add(p); sleeve.position.copy(p); sleeve.up.set(0, 1, 0); sleeve.lookAt(e); sleeve.scale.set(3.35, 2.75, p.distanceTo(e));
  }
  const holdPick = () => { hand.on = -1; hand.was = null; spread(0); rig.scale.set(1, 1, 1); pickPivot.visible = true; };

  /* Cameras (from, at, up) and the sun (from, at): behind the headstock where the player's head is, and over the sound
     hole. The headstock is on the left in both, so the move between them never turns the guitar round. */
  const VIEW = { tune: [[54.8, 5.5, -36], [56.4, -.1, -2.4], [0, 1, 0], [65, 26, -34], [56, 0, 0]], strum: [[-3, 36, 28], [1, 0, 0], [0, 0, 1], [-5, 26, 38], [0, 0, 0]] };
  let at = VIEW.tune.map(p => V(...p)), camTo = null;
  function aim() { const k = Math.max(1, 1.9 / cam.aspect); cam.up.copy(at[2]).normalize(); cam.position.copy(at[0]).sub(at[1]).multiplyScalar(k).add(at[1]); cam.lookAt(at[1]); cam.updateMatrixWorld(); sun.position.copy(at[3]); sun.target.position.copy(at[4]); sun.target.updateMatrixWorld(); }
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(name, ms) { camTo = { from: at.map(v => v.clone()), to: VIEW[name].map(p => V(...p)), t0: performance.now(), ms: still() ? 1 : ms }; }

  /* Detail: 0 = full, 1 = fewer pixels, 2 = no shadows and fewer still, 3 = no hand on the tuners either */
  let level = 0, w = 1, h = 1;
  const RATIO = [1.5, 1, .8, .8];
  function size() { w = box.clientWidth || 1; h = box.clientHeight || 1; gl.setPixelRatio(Math.min(devicePixelRatio || 1, RATIO[level])); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); aim(); }
  function setLevel(n) { level = n; busyUntil = Math.max(busyUntil, performance.now() + 60); if (n >= 2) sun.castShadow = false; if (n === 3) { hand.was = null; if (!strumming) rig.visible = sleeve.visible = false; } size(); hooks.detail(n); }

  let strumWait = 0, strumEnd = 0, handBack = 0, busyUntil = 0, raf = 0, lastT = 0, spent = 0, count = 0, dead = false, strumAt = 0, strumming = false, turnAt = -1e9, turnDir = 1;
  const rang = [-1e9, -1e9, -1e9, -1e9, -1e9, -1e9], lit = [];
  function pose(now) {
    tuners.forEach((t, i) => {
      const a = state.turn[i] * RAD;
      t.button.rotation.z = -a;                          // seen from behind the guitar (-z), tightening is counterclockwise for all six
      t.post.rotation.y = a / 14;                        // the gear turns the roller much more slowly, pulling the string toward the tip
      t.button.material.color.set(i === state.sel ? '#ffb02e' : '#f3efe4');
    });
    const t = tuners[state.sel]; arrow.visible = now - turnAt < 350;
    if (arrow.visible) { arrow.position.copy(t.button.position); arrow.scale.set(1, turnDir, 1); }
    if (!strumming && level < 3) holdTuner(now);
    let s = null; if (strumAt) { s = clamp((now - strumAt) / 1100, 0, 1) - .5; placeHand(s); }
    strings.forEach((m, i) => {
      const q = (now - rang[i]) / 1000, f = q < 0 ? 0 : Math.exp(-q * 2.2), glow = Math.max(f > .02 ? f * .8 : 0, i === state.sel ? .35 : 0);
      if (s != null && s < release[i] && tipY(s) < STR_Y[i]) return drawString(i, tipY(s) - STR_Y[i], .5, (0 - X0) / (XN - X0));
      const off = f > .02 && q < 3 ? .16 * f * Math.cos(now / 1000 * (70 + i * 9)) : 0, key = off + '/' + glow;
      if (lit[i] !== key) { lit[i] = key; drawString(i, off, glow); }
    });
    if (camTo) { const k = smooth((now - camTo.t0) / camTo.ms); at.forEach((v, j) => v.lerpVectors(camTo.from[j], camTo.to[j], k)); aim(); if (k >= 1) camTo = null; hooks.moved(); }
  }
  /* Draws only while something moves, so a still guitar costs the computer nothing. */
  function frame(ms) {
    raf = 0; if (dead) return;
    const now = performance.now(); pose(now); gl.render(scene, cam);
    if (lastT && ms - lastT < 1000) { spent += ms - lastT; count++; } lastT = ms;
    if (count >= 24) {
      const each = spent / count; spent = count = 0; hooks.speed(Math.round(1000 / each));
      if (each > 38 && !document.hidden) { if (level < 3) setLevel(level + 1); else if (each > 66) return hooks.tooSlow(); }
    }
    if (now < busyUntil || camTo || hand.was) raf = requestAnimationFrame(frame); else lastT = 0;
  }
  const wake = ms => { busyUntil = Math.max(busyUntil, performance.now() + ms); if (!raf && !dead) raf = requestAnimationFrame(frame); };

  const bytes = Uint8Array.from(atob(HAND), c => c.charCodeAt(0)).buffer;
  poseHand((await new GLTFLoader().parseAsync(bytes, '')).scene);
  box.replaceChildren(canvas); size();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) hooks.lost(); });
  /* Everything is drawn once out of sight (hand included), then timed, so the first pluck never waits and a slow computer
     starts at the right detail. Reading one pixel back makes the browser finish each picture before the clock stops. */
  const px = new Uint8Array(4), g2 = gl.getContext(), once = () => { const t = performance.now(); gl.render(scene, cam); g2.readPixels(0, 0, 1, 1, g2.RGBA, g2.UNSIGNED_BYTE, px); return performance.now() - t; };
  rig.visible = sleeve.visible = arrow.visible = true; placeHand(0); once(); pose(performance.now()); once();
  const time = () => { once(); const a = [once(), once(), once(), once(), once()].sort((x, y) => x - y); return a[2]; };
  let ms = time(); while (ms > (level < 2 ? 30 : 38) && level < 3) { setLevel(level + 1); ms = time(); }
  hooks.timed(Math.round(ms * 10) / 10, level);
  if (ms > 60) { gl.dispose(); throw new Error('too slow for 3D: ' + ms.toFixed(0) + ' ms a picture'); }
  const ro = new ResizeObserver(() => { size(); hooks.moved(); wake(0); }); ro.observe(box);
  const ray = new T.Raycaster(), spot = new T.Vector2(), v = V(0, 0, 0);
  canvas.addEventListener('pointerdown', e => {
    const b = canvas.getBoundingClientRect(); spot.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(spot, cam);
    const hit = ray.intersectObjects(tuners.map(t => t.button))[0]; if (hit) hooks.pick(hit.object.userData.string);
  });
  wake(0);
  return {
    kind: '3d', draw: () => wake(500),
    spots: () => tuners.map(t => { t.button.getWorldPosition(v); v.y += t.up * 2.3; v.project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; }),
    ring(i) { rang[i] = performance.now(); wake(2600); }, turning(d) { turnAt = performance.now(); turnDir = d > 0 ? 1 : -1; wake(450); },
    strum(play) {
      clearTimeout(strumEnd); clearTimeout(handBack); go('strum', 700); strumming = true; holdPick(); rig.visible = sleeve.visible = false;
      strumWait = setTimeout(() => { if (dead) return; rig.visible = sleeve.visible = true; strumAt = performance.now(); release.forEach((s, i) => { const d = (s + .5) * 1100; play(i, d / 1000); rang[i] = strumAt + d; }); wake(3200); }, 750);
      strumEnd = setTimeout(() => { if (dead) return; rig.visible = sleeve.visible = false; strumAt = 0; go('tune', 700); wake(1000); handBack = setTimeout(() => { if (dead) return; strumming = false; rig.visible = sleeve.visible = level < 3; wake(60); }, 720); }, 750 + 1100 + 1300);
      wake(4200); return 750 + 1100 + 1300 + 750;
    },
    /* for the tests: how far the selected button has turned (counterclockwise is positive), and where the hand is */
    look() { const b = tuners[state.sel].button; b.getWorldPosition(v); return { turned: -b.rotation.z / RAD, hand: rig.visible, left: rig.scale.z < 0, off: hand.at.distanceTo(v) }; },
    quiet() { clearTimeout(strumWait); },               // a strum still waiting for the camera never sounds
    destroy() { dead = true; clearTimeout(strumWait); cancelAnimationFrame(raf); ro.disconnect(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); gl.dispose(); canvas.remove(); }
  };
}

const SILENT = { pluck() {}, bend() {}, hush() {}, close() {} };
const TEXT = { loading: 'Loading the guitar', peg: n => `${n} string tuner`, letters: ['E', 'A', 'D', 'G', 'B', 'e'], names: ['low E', 'A', 'D', 'G', 'B', 'high e'] };
export function create(root, opts) {
  let text = { ...TEXT, ...opts.text }, view = null, gone = false, strumming = 0;
  const state = { sel: opts.selected || 0, turn: [0, 0, 0, 0, 0, 0] }, sound = opts.still ? SILENT : makeSound(opts.audio), info = { kind: '', ms: 0, detail: 0, fps: 0 };
  root.style.position = 'relative';
  const box = document.createElement('div'), note = document.createElement('div'), pins = document.createElement('div');
  box.style.cssText = 'position:absolute;inset:0;overflow:hidden;border-radius:10px;background:#d9d3e6'; note.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;font-weight:600;color:#1a1a18'; note.textContent = text.loading;
  root.replaceChildren(box, pins, note);
  const btn = state.turn.map((_, i) => {
    const b = document.createElement(opts.still ? 'span' : 'button'); if (opts.still) b.setAttribute('aria-hidden', 'true'); else b.type = 'button'; b.style.cssText = 'position:absolute;min-height:0;padding:0;border-radius:50%;font-weight:700;line-height:1;' + (opts.still ? 'display:grid;place-items:center;pointer-events:none;box-sizing:border-box;width:34px;height:34px;margin:-17px 0 0 -17px;font-size:17px' : 'width:44px;height:44px;margin:-22px 0 0 -22px;font-size:19px'); b.hidden = true;
    if (!opts.still) b.onclick = () => pick(i); pins.append(b); return b;
  });
  function label() { btn.forEach((b, i) => { b.textContent = text.letters[i]; if (!opts.still) { b.setAttribute('aria-label', text.peg(text.names[i])); b.setAttribute('aria-pressed', i === state.sel); } b.style.background = i === state.sel ? '#5b52a8' : '#fff'; b.style.color = i === state.sel ? '#fff' : '#1a1a18'; b.style.border = '2px solid ' + (i === state.sel ? '#fff' : '#5e5e58'); }); }
  function pin() { if (!view) return; const s = view.spots(); btn.forEach((b, i) => { const [x, y] = s[i]; b.style.left = x * 100 + '%'; b.style.top = y * 100 + '%'; b.hidden = strumming > performance.now(); }); }
  function pick(i) { if (opts.still || strumming > performance.now()) return; state.sel = i; label(); api.pluck(i); opts.onPick && opts.onPick(i); }
  const play = (i, delay) => sound.pluck(i, opts.cents(i), delay, .4);
  function goFlat(remember) {
    if (gone) return; if (view) view.destroy(); if (remember) try { localStorage.setItem(FLAT_KEY, '1'); } catch (e) {}
    view = flatView(box, state); info.kind = 'flat'; strumming = 0; pin(); label(); opts.onView && opts.onView(info);
  }
  async function begin() {
    label(); let old = null; try { old = localStorage.getItem(FLAT_KEY); } catch (e) {}
    if (opts.mode === 'flat' || (old && opts.mode !== '3d')) goFlat();
    else try {
      const v = await solidView(box, state, { force: opts.mode === '3d', pick, moved: pin, detail: n => { info.detail = n; }, speed: f => { info.fps = f; opts.onView && opts.onView(info); }, timed: (ms, l) => { info.ms = ms; info.detail = l; }, tooSlow: () => goFlat(true), lost: () => goFlat() });
      if (gone) return v.destroy(); view = v; info.kind = '3d'; pin(); opts.onView && opts.onView(info);
    } catch (e) { info.why = e.message; goFlat(/too slow/.test(e.message)); }
    note.remove(); return info;
  }
  const watch = new ResizeObserver(pin); watch.observe(root);
  const api = {
    info, get selected() { return state.sel; },
    select(i) { state.sel = i; label(); if (view) view.draw(); },
    pluck(i) { sound.pluck(i, opts.cents(i)); if (view) view.ring(i); },
    /* the page moved string i by this many cents; + is tighter */
    turned(i, by) { state.turn[i] += by * DEG_PER_CENT; sound.bend(i, opts.cents(i)); if (!view) return; if (view.turning) view.turning(by); else view.draw(); },
    strum() { if (!view || strumming > performance.now()) return 0; const ms = view.strum(play); strumming = performance.now() + (view.kind === '3d' ? ms : 0); pin(); setTimeout(() => { if (!gone) pin(); }, ms + 20); return ms; },
    look: () => view && view.look ? view.look() : null,
    setText(t) { text = { ...text, ...t }; note.textContent = text.loading; label(); },
    hush() { if (view && view.quiet) view.quiet(); sound.hush(); }, goFlat, destroy() { gone = true; watch.disconnect(); sound.close(); if (view) view.destroy(); root.replaceChildren(); }
  };
  api.ready = begin(); return api;
}
