"use strict";

(function () {
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const GRID_SIZE = 5;
  const VERTEX_COUNT = GRID_SIZE + 1;
  const TOTAL_VERTICES = VERTEX_COUNT * VERTEX_COUNT;
  const GRID_START = 40;
  const CELL_SIZE = 48;
  const MAX_SEARCH_STEPS = 100000;
  const MAX_UNIQUE_PUZZLE_ATTEMPTS = 100;

  function getNeighbors(vertex) {
    const row = Math.floor(vertex / VERTEX_COUNT);
    const column = vertex % VERTEX_COUNT;
    const neighbors = [];

    if (row > 0) neighbors.push(vertex - VERTEX_COUNT);
    if (column < GRID_SIZE) neighbors.push(vertex + 1);
    if (row < GRID_SIZE) neighbors.push(vertex + VERTEX_COUNT);
    if (column > 0) neighbors.push(vertex - 1);

    return neighbors;
  }

  function shuffle(values) {
    for (let index = values.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
    }
    return values;
  }

  function createRandomHamiltonianLoop() {
    const neighbors = Array.from({ length: TOTAL_VERTICES }, (_, vertex) => getNeighbors(vertex));
    const start = Math.floor(Math.random() * TOTAL_VERTICES);
    const loop = [start];
    const visited = new Array(TOTAL_VERTICES).fill(false);
    visited[start] = true;
    let searchSteps = 0;

    function getAvailableDegree(vertex, current) {
      return neighbors[vertex].filter(
        (neighbor) => !visited[neighbor] || neighbor === current || neighbor === start
      ).length;
    }

    function search(current) {
      searchSteps += 1;
      if (searchSteps > MAX_SEARCH_STEPS) {
        return false;
      }
      if (loop.length === TOTAL_VERTICES) {
        return neighbors[current].includes(start);
      }
      if (!neighbors[start].some((neighbor) => !visited[neighbor])) {
        return false;
      }

      for (let vertex = 0; vertex < TOTAL_VERTICES; vertex += 1) {
        if (!visited[vertex] && getAvailableDegree(vertex, current) < 2) {
          return false;
        }
      }

      const candidates = shuffle(neighbors[current].filter((neighbor) => !visited[neighbor]));
      candidates.sort(
        (left, right) => getAvailableDegree(left, current) - getAvailableDegree(right, current)
      );

      for (const next of candidates) {
        visited[next] = true;
        loop.push(next);
        if (search(next)) {
          return true;
        }
        loop.pop();
        visited[next] = false;
      }

      return false;
    }

    if (!search(start)) {
      throw new Error("Could not generate a complete Fences loop.");
    }

    return loop;
  }

  function getEdgeKey(from, to) {
    return `${Math.min(from, to)}:${Math.max(from, to)}`;
  }

  function createLoopEdges(loop) {
    const edges = new Set();
    for (let index = 0; index < loop.length; index += 1) {
      edges.add(getEdgeKey(loop[index], loop[(index + 1) % loop.length]));
    }
    return edges;
  }

  function getNotchCandidates(edges) {
    const candidates = [];

    for (let row = 0; row < GRID_SIZE; row += 1) {
      for (let column = 0; column < GRID_SIZE; column += 1) {
        const topLeft = row * VERTEX_COUNT + column;
        const topRight = topLeft + 1;
        const bottomLeft = topLeft + VERTEX_COUNT;
        const bottomRight = bottomLeft + 1;
        const squareEdges = [
          getEdgeKey(topLeft, topRight),
          getEdgeKey(topRight, bottomRight),
          getEdgeKey(bottomLeft, bottomRight),
          getEdgeKey(topLeft, bottomLeft)
        ];
        const presentEdges = squareEdges.filter((edge) => edges.has(edge));

        if (presentEdges.length === 3) {
          candidates.push({
            presentEdges,
            missingEdge: squareEdges.find((edge) => !edges.has(edge)),
            squareEdges
          });
        }
      }
    }

    return candidates;
  }

  function getSquareClues(edges) {
    const clues = [];

    for (let row = 0; row < GRID_SIZE; row += 1) {
      const rowClues = [];
      for (let column = 0; column < GRID_SIZE; column += 1) {
        const topLeft = row * VERTEX_COUNT + column;
        const topRight = topLeft + 1;
        const bottomLeft = topLeft + VERTEX_COUNT;
        const bottomRight = bottomLeft + 1;
        const squareEdges = [
          getEdgeKey(topLeft, topRight),
          getEdgeKey(topRight, bottomRight),
          getEdgeKey(bottomLeft, bottomRight),
          getEdgeKey(topLeft, bottomLeft)
        ];
        const filledEdges = squareEdges.filter((edge) => edges.has(edge)).length;

        if (filledEdges > 3) {
          return null;
        }
        rowClues.push(filledEdges);
      }
      clues.push(rowClues);
    }

    return clues;
  }

  function removeRandomNotch(edges) {
    const candidates = getNotchCandidates(edges);
    if (candidates.length === 0) {
      throw new Error("Could not create a Fences loop that leaves dots untouched.");
    }

    const candidate = candidates[Math.floor(Math.random() * candidates.length)];
    candidate.presentEdges.forEach((edge) => edges.delete(edge));
    edges.add(candidate.missingEdge);
  }

  function getLoopFromEdges(edges) {
    const neighbors = Array.from({ length: TOTAL_VERTICES }, () => []);
    for (const edge of edges) {
      const [from, to] = edge.split(":").map(Number);
      neighbors[from].push(to);
      neighbors[to].push(from);
    }

    const activeVertices = neighbors
      .map((vertexNeighbors, vertex) => (vertexNeighbors.length === 2 ? vertex : null))
      .filter((vertex) => vertex !== null);
    if (
      activeVertices.length < Math.ceil(TOTAL_VERTICES * 0.9) ||
      neighbors.some((vertexNeighbors) => vertexNeighbors.length !== 0 && vertexNeighbors.length !== 2)
    ) {
      throw new Error("Generated Fences loop has invalid dot coverage.");
    }

    const start = activeVertices[Math.floor(Math.random() * activeVertices.length)];
    const loop = [];
    const visited = new Set();
    let previous = -1;
    let current = start;

    while (!visited.has(current)) {
      visited.add(current);
      loop.push(current);
      const vertexNeighbors = neighbors[current];
      const next =
        previous === -1
          ? vertexNeighbors[Math.floor(Math.random() * vertexNeighbors.length)]
          : vertexNeighbors[0] === previous
            ? vertexNeighbors[1]
            : vertexNeighbors[0];
      previous = current;
      current = next;
    }

    if (current !== start || loop.length !== activeVertices.length) {
      throw new Error("Generated Fences loop is not a single closed loop.");
    }

    return loop;
  }

  function getUniquePuzzle(usedSignatures, mode) {
    if (!window.FencesSolver) {
      throw new Error("Fences puzzle solver was not loaded.");
    }

    for (let attempt = 0; attempt < MAX_UNIQUE_PUZZLE_ATTEMPTS; attempt += 1) {
      const edges = createLoopEdges(createRandomHamiltonianLoop());
      removeRandomNotch(edges);
      const fullClues = getSquareClues(edges);
      if (fullClues === null) {
        continue;
      }

      if (getLoopFromEdges(edges).length !== TOTAL_VERTICES - 2) {
        throw new Error("Generated Fences loop has unexpected dot coverage.");
      }
      const clues = window.FencesSolver.createPuzzle(fullClues, mode);
      if (clues === null) {
        continue;
      }

      const signature = JSON.stringify(clues);
      if (!usedSignatures.has(signature)) {
        return { clues, signature };
      }
    }

    throw new Error("Could not generate a Fences puzzle that has not been used before.");
  }

  function createBoard(usedSignatures = new Set(), mode = "normal") {
    const { clues, signature } = getUniquePuzzle(usedSignatures, mode);
    const svg = document.createElementNS(SVG_NAMESPACE, "svg");
    svg.setAttribute("viewBox", "0 0 320 320");
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-labelledby", "fences-board-title fences-board-description");
    svg.setAttribute("data-puzzle-signature", signature);
    svg.setAttribute("data-grid-size", String(GRID_SIZE));
    svg.setAttribute("data-grid-start", String(GRID_START));
    svg.setAttribute("data-cell-size", String(CELL_SIZE));

    const title = document.createElementNS(SVG_NAMESPACE, "title");
    title.setAttribute("id", "fences-board-title");
    title.textContent = "Fences 5 by 5 grid";
    svg.appendChild(title);

    const description = document.createElementNS(SVG_NAMESPACE, "desc");
    description.setAttribute("id", "fences-board-description");
    description.textContent =
      "Each number shows how many edges of that square are filled. Blank squares have no clue.";
    svg.appendChild(description);

    const edgeLayer = document.createElementNS(SVG_NAMESPACE, "g");
    edgeLayer.setAttribute("class", "fences-edge-layer");
    svg.appendChild(edgeLayer);

    for (let row = 0; row < GRID_SIZE; row += 1) {
      for (let column = 0; column < GRID_SIZE; column += 1) {
        if (clues[row][column] === null) continue;
        const clue = document.createElementNS(SVG_NAMESPACE, "text");
        clue.setAttribute("class", "fences-cell-clue");
        clue.setAttribute("x", String(GRID_START + (column + 0.5) * CELL_SIZE));
        clue.setAttribute("y", String(GRID_START + (row + 0.5) * CELL_SIZE));
        clue.setAttribute("text-anchor", "middle");
        clue.setAttribute("dominant-baseline", "middle");
        clue.textContent = String(clues[row][column]);
        svg.appendChild(clue);
      }
    }

    for (let row = 0; row <= GRID_SIZE; row += 1) {
      for (let column = 0; column <= GRID_SIZE; column += 1) {
        const dot = document.createElementNS(SVG_NAMESPACE, "circle");
        dot.setAttribute("class", "fences-board-dot");
        dot.setAttribute("cx", String(GRID_START + column * CELL_SIZE));
        dot.setAttribute("cy", String(GRID_START + row * CELL_SIZE));
        dot.setAttribute("r", "4");
        svg.appendChild(dot);
      }
    }

    return svg;
  }

  window.FencesGenerator = { createBoard };
})();
