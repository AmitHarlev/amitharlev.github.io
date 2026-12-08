import { showDoorCount } from "./door-count.js";

document.querySelectorAll("[data-polygon-sides]").forEach(demo => {
  const sides = Number(demo.dataset.polygonSides);
  const square = sides === 4;
  const sixLabels = demo.dataset.labeling === "six-labels";
  const sideLabels = sixLabels ? [[1, 2, 3], [3, 4], [4, 5], [5, 6, 1]] : [];
  const svg = demo.querySelector("svg");
  const button = demo.querySelector("button");
  const center = { x: 170, y: square ? 150 : 157, label: 3 };
  const corners = Array.from({ length: sides }, (_, i) => {
    const angle = i * 2 * Math.PI / sides + (square ? -3 * Math.PI / 4 : -Math.PI / 2);
    const radius = square ? 161 : 132;
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle), label: i + 1 };
  });
  function draw(tag, attributes, text) {
    const el = document.createElementNS(svg.namespaceURI, tag);
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
    if (text !== undefined) el.textContent = text;
    svg.append(el);
    return el;
  }

  const points = vertices => vertices.map(v => [v.x, v.y].join(",")).join(" ");
  const cells = [];
  const matches = [];
  const degenerate = [];
  function drawTriangle(a, b, c) {
    const vertices = [a, b, c];
    const polygon = draw("polygon", { points: points(vertices), fill: "white", stroke: "#c3cec7" });
    cells.push({ vertices, polygon });
    const labels = vertices.map(v => v.label);
    if (new Set(labels).size !== 3) return;
    if (sideLabels.some(side => labels.every(label => side.includes(label)))) degenerate.push(polygon);
    else matches.push(polygon);
  }

  function drawSquareGrid() {
    const labels = sixLabels
      ? ["132123", "611234", "561243", "165434", "655443", "545454"]
      : ["11122", "11122", "41132", "44333", "44333"];
    const boundary = new Set();
    const step = (corners[1].x - corners[0].x) / (labels.length - 1);
    const rows = labels.map((row, r) => Array.from(row, (label, c) => {
      const vertex = { x: corners[0].x + c * step, y: corners[0].y + r * step, label: Number(label) };
      if (r === 0 || r === labels.length - 1 || c === 0 || c === row.length - 1) boundary.add(vertex);
      return vertex;
    }));
    for (let r = 1; r < rows.length; r++) {
      for (let c = 1; c < rows[r].length; c++) {
        const topLeft = rows[r - 1][c - 1], bottomRight = rows[r][c];
        drawTriangle(topLeft, rows[r - 1][c], bottomRight);
        drawTriangle(topLeft, bottomRight, rows[r][c - 1]);
      }
    }
    return { vertices: rows.flat(), boundary };
  }

  function drawPentagonMesh() {
    // Ring r has r vertices per side. Adjacent sectors share their radial edges.
    const ringLabels = [[3, 1, 2, 4, 4], [1, 3, 2, 2, 3, 5, 4, 4, 5, 1]];
    const rings = [[center]];
    for (let r = 1; r <= 3; r++) {
      const ring = [];
      for (let side = 0; side < sides; side++) {
        const a = corners[side];
        const b = corners[(side + 1) % sides];
        for (let k = 0; k < r; k++) {
          const index = ring.length;
          const x = ((3 - r) * center.x + (r - k) * a.x + k * b.x) / 3;
          const y = ((3 - r) * center.y + (r - k) * a.y + k * b.y) / 3;
          if (r === 3) {
            ring.push({ x, y, label: k < 2 ? a.label : b.label });
          } else {
            // Small offsets give the interior mesh some variation.
            ring.push({ x: x + 5 * Math.sin(2 * index + r),
              y: y + 5 * Math.cos(3 * index + r), label: ringLabels[r - 1][index] });
          }
        }
      }
      rings.push(ring);
    }

    for (let side = 0; side < sides; side++) {
      const vertex = (r, k) => rings[r][(side * r + k) % rings[r].length];
      for (let r = 1; r <= 3; r++) {
        for (let k = 0; k < r; k++) {
          drawTriangle(vertex(r - 1, k), vertex(r, k), vertex(r, k + 1));
          if (k + 1 < r) drawTriangle(vertex(r - 1, k), vertex(r, k + 1), vertex(r - 1, k + 1));
        }
      }
    }
    return { vertices: rings.flat(), boundary: new Set(rings[3]) };
  }

  const { vertices, boundary } = square ? drawSquareGrid() : drawPentagonMesh();
  draw("polygon", { points: points(corners), fill: "none", stroke: "#687a71", "stroke-width": 1.6 });
  for (const v of vertices) {
    v.dot = draw("circle", { cx: v.x, cy: v.y, r: 2.8 });
    const angle = Math.atan2(v.y - center.y, v.x - center.x);
    const x = boundary.has(v) ? v.x + 13 * Math.cos(angle) : v.x;
    const y = boundary.has(v) ? v.y + 13 * Math.sin(angle) + 4 : v.y - 7;
    draw("text", { x, y }, v.label);
  }

  if (demo.dataset.doorView) {
    showDoorCount(demo, cells, sideLabels);
    return;
  }

  button.addEventListener("click", () => {
    const show = button.getAttribute("aria-pressed") === "false";
    for (const polygon of matches) polygon.setAttribute("fill", show ? "#f8e79a" : "white");
    for (const polygon of degenerate) polygon.setAttribute("fill", show ? "#e2e2e2" : "white");
    button.setAttribute("aria-pressed", String(show));
    const summary = sixLabels
      ? `${matches.length} qualifying cells (yellow), ${degenerate.length} degenerate full cells (gray).`
      : `${matches.length} triangles with three distinct labels.`;
    demo.querySelector("[role=status]").textContent = show ? summary : "";
  });
});
