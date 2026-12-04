// maps.js: the three battlefields as plain data, and the geometry made from them. A map is a ground and a road
// material from the td kit, one or two LANES (lists of [column, row] squares the road runs through, from off the
// left or top edge to the gate), the PADS towers stand on, and how much scenery to scatter. To add a map, copy one
// entry: the road tiles, the scenery and the map screen all follow.

const MAPS = [
  { id: "lane", name: "Green Lane", says: "One long winding road.", ground: "grass", road: "dirt", spots: ["sand", "dirt"],
    gold: 230, hp: 1, seed: 11,
    lanes: [[[-1, 2], [4, 2], [4, 7], [8, 7], [8, 2], [13, 2], [13, 7], [17, 7], [17, 4], [18.5, 4]]],
    pads: [[2, 3], [5, 1], [3, 4], [5, 5], [6, 6], [6, 8], [7, 4], [9, 5], [10, 3], [11, 1], [12, 5], [14, 4], [15, 6], [15, 8], [16, 3], [18, 6], [18, 2]],
    decor: { tree_big: 12, tree_round: 9, bush_small: 12, plant_leaves: 7, plant_star: 4, rock_1: 2, rock_2: 2, rock_3: 2 } },
  { id: "fork", name: "Dry Fork", says: "The road splits in two and joins again.", ground: "sand", road: "dirt", spots: ["grass", "stone"],
    gold: 260, hp: 1.12, seed: 23,
    lanes: [
      [[-1, 5], [3, 5], [3, 2], [9, 2], [9, 5], [14, 5], [14, 2], [17, 2], [17, 5], [18.5, 5]],
      [[-1, 5], [3, 5], [3, 8], [9, 8], [9, 5], [14, 5], [14, 2], [17, 2], [17, 5], [18.5, 5]]],
    pads: [[5, 3], [7, 3], [5, 7], [7, 7], [4, 5], [8, 5], [6, 5], [1, 4], [1, 6], [6, 1], [6, 9], [10, 3], [10, 7], [11, 4], [12, 6], [13, 3], [15, 4], [16, 6], [18, 4]],
    decor: { plant_star: 10, bush_small: 8, rock_1: 5, rock_2: 4, rock_3: 5, tree_round: 5, plant_leaves: 6, tree_big: 2 } },
  { id: "quarry", name: "Grey Quarry", says: "Two roads in, one gate to hold.", ground: "stone", road: "dirt", spots: ["grass", "sand"],
    gold: 300, hp: 1.22, seed: 37,
    lanes: [
      [[9, -1], [9, 2], [4, 2], [4, 5], [8, 5], [12, 5], [12, 2], [16, 2], [16, 7], [18.5, 7]],
      [[-1, 8], [8, 8], [8, 5], [12, 5], [12, 2], [16, 2], [16, 7], [18.5, 7]]],
    pads: [[6, 3], [8, 4], [10, 1], [3, 3], [5, 6], [7, 7], [2, 7], [5, 9], [9, 6], [10, 4], [11, 6], [11, 3], [13, 4], [14, 3], [15, 5], [14, 1], [17, 4], [17, 6], [17, 8]],
    decor: { rock_1: 7, rock_2: 6, rock_3: 7, bush_small: 8, tree_big: 5, tree_round: 4, plant_leaves: 5, plant_star: 3 } },
];

const cellX = (c) => c * TILE + TILE / 2, cellY = (r) => OY + r * TILE + TILE / 2;

// A lane as straight pieces with running lengths, so "320 px along the road" becomes a point and a heading.
function makeLane(cells) {
  const pts = cells.map(([c, r]) => ({ x: cellX(c), y: cellY(r) })), seg = [];
  let len = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 0.01) continue;
    seg.push({ ax: a.x, ay: a.y, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l, l, d0: len, ang: Math.atan2(b.y - a.y, b.x - a.x) });
    len += l;
  }
  return { pts, seg, len, cells };
}
// Where is distance d along a lane? Fills out {x, y, ang, nx, ny} (nx, ny points to the road's right side).
function lanePos(lane, d, out) {
  d = clamp(d, 0, lane.len);
  let s = lane.seg[lane.seg.length - 1];
  for (const q of lane.seg) if (d <= q.d0 + q.l) { s = q; break; }
  const t = d - s.d0;
  out.x = s.ax + s.dx * t; out.y = s.ay + s.dy * t; out.ang = s.ang; out.nx = -s.dy; out.ny = s.dx;
  return out;
}
// The distance along a lane that lies nearest to a point (the Storm Crow drops its soldiers there).
function laneNearest(lane, x, y) {
  let best = 0, bd = 1e9;
  for (const s of lane.seg) {
    const t = clamp((x - s.ax) * s.dx + (y - s.ay) * s.dy, 0, s.l), px = s.ax + s.dx * t, py = s.ay + s.dy * t;
    const d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = s.d0 + t; }
  }
  return { d: best, dist: bd };
}

// Run once: turns every map's lists into what the game uses (m.lane[], m.air[], m.roadSet, m.pad[], m.gate).
function prepMaps() {
  for (const m of MAPS) {
    if (m.ready) continue;
    m.ready = true;
    m.lane = m.lanes.map(makeLane);
    // planes skip the road: a straight line from where their lane starts to the gate
    m.air = m.lanes.map((l) => makeLane([l[0], l[l.length - 1]]));
    m.roadSet = new Set();
    for (const l of m.lanes) for (let i = 0; i + 1 < l.length; i++) {
      let [c, r] = l[i]; const c2 = Math.round(l[i + 1][0] + (i + 2 === l.length ? 0.5 : 0)), r2 = Math.round(l[i + 1][1]);
      c = Math.round(c); r = Math.round(r);
      for (let n = 0; n < 40; n++) { m.roadSet.add(c + "," + r); if (c === c2 && r === r2) break; c += Math.sign(c2 - c); r += Math.sign(r2 - r); }
    }
    const end = m.lane[0].pts[m.lane[0].pts.length - 1];
    m.gate = { x: end.x, y: end.y };
    m.pad = m.pads.map(([c, r], i) => ({ i, c, r, x: cellX(c), y: cellY(r) }));
  }
}
const isRoad = (m, c, r) => m.roadSet.has(c + "," + r);
// How far a point is from the nearest road (0 on the road's middle line).
function roadDist(m, x, y) {
  let d = 1e9;
  for (const l of m.lane) d = Math.min(d, laneNearest(l, x, y).dist);
  return d;
}
