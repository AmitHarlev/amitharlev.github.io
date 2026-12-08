// Each retained edge connects the two small triangles that share it.
export function showDoorCount(demo, cells, sides) {
  const edges = new Map();
  const neighbors = new Map(cells.map(cell => [cell, []]));
  for (const cell of cells) {
    for (let i = 0; i < 3; i++) {
      const a = cell.vertices[i], b = cell.vertices[(i + 1) % 3];
      const key = [a, b].map(v => [v.x, v.y].join(",")).sort().join("/");
      if (!edges.has(key)) edges.set(key, { a, b, cells: [] });
      edges.get(key).cells.push(cell);
    }
  }
  const links = [];
  for (const edge of edges.values()) {
    const { a, b } = edge;
    if (sides.some(side => side.includes(a.label) && side.includes(b.label))) continue;
    const [u, v] = edge.cells;
    neighbors.get(u).push(v);
    neighbors.get(v).push(u);
    links.push(edge);
  }

  // The flag starting at 1 on the top side has a unique rainbow cell.
  const colorOf = (label, corner, side) => label === corner ? 0 : side.includes(label) ? 1 : 2;
  const rainbow = (cell, corner, side) =>
    new Set(cell.vertices.map(v => colorOf(v.label, corner, side))).size === 3;
  const seed = cells.find(cell => rainbow(cell, 1, sides[0]));
  const component = new Set([seed]);
  for (const cell of component) {
    for (const neighbor of neighbors.get(cell)) component.add(neighbor);
  }
  const svg = demo.querySelector("svg");
  const overlay = document.createElementNS(svg.namespaceURI, "g");
  svg.insertBefore(overlay, svg.querySelector("circle"));
  function markLine(a, b, stroke, width, dashed = false) {
    const line = document.createElementNS(svg.namespaceURI, "line");
    for (const [name, value] of Object.entries({
      x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke, "stroke-width": width,
      "stroke-dasharray": dashed ? "6 3" : "none"
    })) line.setAttribute(name, value);
    overlay.append(line);
  }
  function center(cell) {
    const mean = axis => cell.vertices.reduce((sum, v) => sum + v[axis], 0) / 3;
    return { x: mean("x"), y: mean("y") };
  }
  if (demo.dataset.doorView === "graph") {
    for (const cell of component) cell.polygon.setAttribute("fill", "#f8e79a");
    for (const edge of links) {
      const [a, b] = edge.cells.map(center);
      markLine(a, b, component.has(edge.cells[0]) ? "#285c49" : "#718ca2", 2.5);
    }
    return;
  }

  const flag = demo.querySelector(".flag-choice");
  const omit = demo.querySelector(".omit-choice");
  const corners = [1, 3, 4, 5];
  const hues = ["#e95a00", "#155ee8", "#ca1481"];
  const names = ["Orange", "Blue", "Magenta"];
  function render() {
    const index = Number(flag.value);
    const sideIndex = Math.floor(index / 2);
    const side = sides[sideIndex];
    const corner = corners[(sideIndex + index % 2) % 4];
    const color = label => colorOf(label, corner, side);
    const omitted = Number(omit.value);
    overlay.replaceChildren();
    const vertices = new Set(cells.flatMap(cell => cell.vertices));
    for (const v of vertices) {
      v.dot.setAttribute("fill", hues[color(v.label)]);
      v.dot.setAttribute("r", 4.8);
      v.dot.setAttribute("stroke", "white");
      v.dot.setAttribute("stroke-width", 1);
    }
    for (const cell of cells) {
      const inside = component.has(cell);
      const fill = inside ? (rainbow(cell, corner, side) ? "#f8e79a" : "#e4efea") : "white";
      cell.polygon.setAttribute("fill", fill);
    }
    let paired = 0, unpaired = 0;
    for (const edge of edges.values()) {
      const incident = edge.cells.filter(cell => component.has(cell)).length;
      const a = color(edge.a.label), b = color(edge.b.label);
      if (!incident || a === b || a === omitted || b === omitted) continue;
      if (incident === 2) paired++;
      else unpaired++;
      markLine(edge.a, edge.b, incident === 2 ? "#00804b" : "#6325af", 3.6, incident === 2);
    }
    const groups = demo.querySelectorAll(".flag-group");
    groups.forEach((group, i) => {
      group.textContent = names[i] + ' (' + i + ') · ' + [1,2,3,4,5,6].filter(l => color(l) === i).join(', ');
      group.style.setProperty("--flag-color", hues[i]);
    });
    const total = cells.filter(cell => rainbow(cell, corner, side)).length;
    const count = [...component].filter(cell => rainbow(cell, corner, side)).length;
    demo.querySelector("[role=status]").textContent =
      `Rainbow triangles: ${count} in H, ${total} in the square. Doors in H: ${unpaired} unpaired, ${paired} paired.`;
  }
  flag.addEventListener("change", render);
  omit.addEventListener("change", render);
  render();
}
