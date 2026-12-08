document.querySelectorAll("[data-sperner-demo]").forEach(demo => {
  const svg = demo.querySelector("svg");
  const stage = demo.querySelector(".sperner-stage");
  const description = demo.querySelector(".sperner-description");
  const button = action => demo.querySelector(`[data-action="${action}"]`);

  // From base to apex. The three label changes along the base are the path endpoints on the boundary.
  const labels = ["1221122", "121122", "11212", "3312", "332", "33", "3"];
  const rows = labels.map((row, r) => Array.from(row, (label, c) => ({
    id: r + "," + c, label, x: 26 + 56 * c + 28 * r, y: 307 - 48.5 * r
  })));
  const edges = new Map();
  const triangles = [];
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const point = p => p.x + "," + p.y;

  function addTriangle(a, b, c) {
    const triangle = {
      vertices: [a, b, c],
      center: { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 },
      doors: []
    };
    triangles.push(triangle);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = [u.id, v.id].sort().join("/");
      if (!edges.has(key)) {
        edges.set(key, { u, v, middle: midpoint(u, v), neighbors: [] });
      }
      const edge = edges.get(key);
      edge.neighbors.push(triangle);
      if (u.label !== v.label && u.label !== "3" && v.label !== "3") {
        triangle.doors.push(edge);
      }
    }
  }

  rows.slice(1).forEach((upper, r) => {
    upper.forEach((v, c) => {
      addTriangle(rows[r][c], rows[r][c + 1], v);
      if (c + 1 < upper.length) addTriangle(v, rows[r][c + 1], upper[c + 1]);
    });
  });

  function drawMesh(fillForCell) {
    svg.replaceChildren();
    for (const cell of triangles) {
      const fill = fillForCell(cell);
      draw("polygon", { points: cell.vertices.map(point).join(" "), fill });
    }
    for (const edge of edges.values()) {
      const boundary = edge.neighbors.length === 1;
      line(edge.u, edge.v, boundary ? "#687a71" : "#c3cec7", boundary ? 1.6 : 1);
    }
  }

  function drawLabeledVertices() {
    rows.forEach((row, r) => row.forEach((vertex, c) => {
      let { x, y } = vertex;
      draw("circle", { cx: x, cy: y, r: 2.8, fill: "#303b35" });
      if (r === 0 && (c === 0 || c === row.length - 1)) {
        const tipX = x + (c === 0 ? -8 : 8);
        draw("text", { x: tipX, y, "dominant-baseline": "central" }, vertex.label);
        return;
      }
      if (r === 0) y += 16;
      else if (row.length === 1) y -= 6;
      else if (c === 0) x -= 11;
      else if (c === row.length - 1) x += 11;
      else y -= 7;
      draw("text", { x, y }, vertex.label);
    }));
  }

  const fullColor = "#f8e79a";
  const full = new Set(triangles.filter(cell => cell.doors.length === 1));
  if (demo.dataset.spernerDemo === "highlight") {
    const toggle = button("highlight");
    function showHighlights(visible) {
      drawMesh(cell => visible && full.has(cell) ? fullColor : "white");
      drawLabeledVertices();
      toggle.setAttribute("aria-pressed", String(visible));
      const summary = visible ? `${full.size} triangles have all three labels.` : "";
      demo.querySelector("[role='status']").textContent = summary;
      svg.setAttribute("aria-label", "Triangulation with numbered vertices. " + summary);
    }
    toggle.addEventListener("click", () => showHighlights(toggle.getAttribute("aria-pressed") === "false"));
    showHighlights(false);
    return;
  }

  const boundaryDoors = [...edges.values()].filter(edge =>
    edge.neighbors.length === 1 && edge.neighbors[0].doors.includes(edge)
  );
  const allPaths = [];
  const visitedTriangles = new Set();
  function tracePath(firstTriangle, entrance) {
    const steps = [];
    let incoming = entrance;
    let triangle = firstTriangle;
    while (triangle) {
      visitedTriangles.add(triangle);
      const outgoing = triangle.doors.find(edge => edge !== incoming);
      steps.push({ triangle, outgoing });
      if (!outgoing) break;
      triangle = outgoing.neighbors.find(neighbor => neighbor !== triangle);
      incoming = outgoing;
    }
    const exit = steps[steps.length - 1].outgoing;
    allPaths.push({ entrance, steps, exit });
  }
  for (const entrance of boundaryDoors) {
    const first = entrance.neighbors[0];
    if (!visitedTriangles.has(first)) tracePath(first, entrance);
  }
  allPaths.sort((a, b) => Number(Boolean(b.exit)) - Number(Boolean(a.exit)));

  // A fully labeled cell has one door. Unvisited such cells start interior paths.
  for (const cell of triangles) {
    if (cell.doors.length === 1 && !visitedTriangles.has(cell)) tracePath(cell, null);
  }

  const interior = demo.dataset.spernerDemo === "interior";
  const paths = allPaths.filter(path => interior ? !path.entrance : path.entrance);
  const frames = [null];
  const visitFrame = new Map();
  for (const path of paths) {
    const last = path.steps.length + Number(Boolean(path.exit));
    for (let step = path.entrance ? 0 : 1; step <= last; step++) {
      const cell = path.steps[step - 1]?.triangle;
      if (full.has(cell)) visitFrame.set(cell, frames.length);
      frames.push({ path, step });
    }
  }

  function draw(tag, attributes, content) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if (content !== undefined) element.textContent = content;
    svg.append(element);
  }

  function line(a, b, color, width) {
    draw("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: color,
      "stroke-width": width, "stroke-linecap": "round" });
  }

  function outside(edge) {
    return { x: edge.middle.x, y: edge.middle.y + 18 };
  }

  function drawPath(path, step, active) {
    const trail = path.entrance ? [outside(path.entrance), path.entrance.middle] : [];
    for (let i = 0; i < Math.min(step, path.steps.length); i++) {
      const { triangle, outgoing } = path.steps[i];
      trail.push(triangle.center);
      if (i + 1 < step) trail.push(outgoing.middle);
    }
    if (path.exit && step > path.steps.length) trail.push(outside(path.exit));
    const stroke = !path.entrance ? "#427653" : path.exit ? "#965623" : "#345991";
    draw("polyline", { points: trail.map(point).join(" "), fill: "none", stroke,
      "stroke-width": 2.6, "stroke-linecap": "round", "stroke-linejoin": "round" });
    if (active) {
      const tip = trail[trail.length - 1];
      draw("circle", { cx: tip.x, cy: tip.y, r: 3.5, fill: stroke });
    }
  }

  let position = 0;
  function render() {
    const frame = frames[position];
    const path = frame?.path;
    const current = path?.steps[frame.step - 1];
    const highlighted = current ? current.outgoing : (frame?.step === 0 ? path.entrance : null);
    drawMesh(cell => {
      if (visitFrame.has(cell) && visitFrame.get(cell) <= position) return fullColor;
      return cell === current?.triangle ? "#fff0d7" : "white";
    });
    if (highlighted) line(highlighted.u, highlighted.v, "#c5760c", 3.5);
    if (frame) {
      for (const route of paths) {
        if (route === path) {
          drawPath(route, frame.step, true);
          break;
        }
        drawPath(route, route.steps.length + Number(Boolean(route.exit)), false);
      }
    }
    drawLabeledVertices();

    if (!frame) {
      stage.textContent = interior ? "Find a 1–2–3 triangle inside the triangulation." : "Find the three 1–2 edges along the base.";
      description.textContent = interior ? "Start there and follow its 1–2 edge." : "Trace the first path from the leftmost one.";
    } else if (frame.step === 0) {
      stage.textContent = path.exit ? "Trace the brown path." : "Trace the blue path.";
      description.textContent = "Enter through the highlighted 1–2 edge.";
    } else if (!current) {
      stage.textContent = "Back at the boundary.";
      description.textContent = "The brown path pairs its entrance with this second 1–2 edge. One boundary edge remains.";
    } else if (!path.entrance && frame.step === 1) {
      stage.textContent = "Start inside a 1–2–3 triangle.";
      description.textContent = "Follow the green path out through its only 1–2 edge.";
    } else if (!path.entrance && !current.outgoing) {
      stage.textContent = "A second 1–2–3 triangle.";
      description.textContent = "The green path connects these two fully labeled triangles without touching the boundary.";
    } else if (!current.outgoing) {
      stage.textContent = "All three labels!";
      description.textContent = "The blue path ends here. The edge we entered is the triangle’s only 1–2 edge.";
    } else {
      const cellLabels = current.triangle.vertices.map(v => v.label).sort().join(", ");
      stage.textContent = `Triangle ${frame.step}.`;
      description.textContent = `Its labels are ${cellLabels}. Leave through the other 1–2 edge, highlighted in gold.`;
    }
    svg.setAttribute("aria-label", stage.textContent + " " + description.textContent);
    button("back").disabled = button("restart").disabled = position === 0;
    button("next").disabled = position === frames.length - 1;
    let nextLabel = "Next step";
    if (!frame) nextLabel = interior ? "Trace interior path" : "Trace first path";
    else if (frames[position + 1]?.path !== path && position < frames.length - 1) {
      nextLabel = "Trace second path";
    }
    button("next").textContent = nextLabel;
  }

  button("back").addEventListener("click", () => { position--; render(); });
  button("next").addEventListener("click", () => { position++; render(); });
  button("restart").addEventListener("click", () => { position = 0; render(); });
  render();
});
