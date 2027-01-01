"use strict";

(function () {
  const STORAGE_KEY = "fences-used-puzzles-v2";
  const boardContainer = document.getElementById("fences-board");
  const statusElement = document.getElementById("fences-status");
  const difficultySelect = document.getElementById("fences-difficulty");

  if (!boardContainer || !statusElement || !difficultySelect) {
    throw new Error("Fences board elements were not found.");
  }

  if (!window.FencesGenerator) {
    throw new Error("Fences board generator was not loaded.");
  }

  function addEdgeControl(layer, x1, y1, x2, y2, label, onStateChange) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("class", "fences-user-line");
    line.setAttribute("x1", String(x1));
    line.setAttribute("y1", String(y1));
    line.setAttribute("x2", String(x2));
    line.setAttribute("y2", String(y2));
    line.setAttribute("visibility", "hidden");
    layer.appendChild(line);

    const centerX = (x1 + x2) / 2;
    const centerY = (y1 + y2) / 2;
    const mark = document.createElementNS("http://www.w3.org/2000/svg", "g");
    mark.setAttribute("class", "fences-edge-error-mark");
    mark.setAttribute("visibility", "hidden");
    const firstStroke = document.createElementNS("http://www.w3.org/2000/svg", "line");
    firstStroke.setAttribute("x1", String(centerX - 3));
    firstStroke.setAttribute("y1", String(centerY - 3));
    firstStroke.setAttribute("x2", String(centerX + 3));
    firstStroke.setAttribute("y2", String(centerY + 3));
    const secondStroke = document.createElementNS("http://www.w3.org/2000/svg", "line");
    secondStroke.setAttribute("x1", String(centerX + 3));
    secondStroke.setAttribute("y1", String(centerY - 3));
    secondStroke.setAttribute("x2", String(centerX - 3));
    secondStroke.setAttribute("y2", String(centerY + 3));
    mark.appendChild(firstStroke);
    mark.appendChild(secondStroke);
    layer.appendChild(mark);

    const target = document.createElementNS("http://www.w3.org/2000/svg", "line");
    target.setAttribute("class", "fences-edge-hit-target");
    target.setAttribute("x1", String(x1));
    target.setAttribute("y1", String(y1));
    target.setAttribute("x2", String(x2));
    target.setAttribute("y2", String(y2));
    target.setAttribute("stroke", "transparent");
    target.setAttribute("stroke-width", "20");
    target.setAttribute("pointer-events", "stroke");
    target.setAttribute("tabindex", "0");
    target.setAttribute("role", "button");
    target.setAttribute("aria-describedby", "fences-status");
    layer.appendChild(target);

    const stateLabels = ["no line or mark", "black line", "red X"];
    let state = 0;

    function updateState(nextState) {
      state = nextState;
      line.setAttribute("visibility", state === 1 ? "visible" : "hidden");
      mark.setAttribute("visibility", state === 2 ? "visible" : "hidden");
      target.setAttribute("aria-label", `${label}: ${stateLabels[state]}`);
    }

    function advanceState() {
      updateState((state + 1) % stateLabels.length);
      onStateChange(state);
    }

    target.addEventListener("click", advanceState);
    target.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && !event.repeat) {
        event.preventDefault();
        advanceState();
      }
    });
    updateState(state);
  }

  function addEdgeControls(board) {
    const layer = board.querySelector(".fences-edge-layer");
    if (!layer) {
      throw new Error("Fences edge layer was not found.");
    }

    const gridSize = Number(board.getAttribute("data-grid-size"));
    const gridStart = Number(board.getAttribute("data-grid-start"));
    const cellSize = Number(board.getAttribute("data-cell-size"));
    if (
      !Number.isInteger(gridSize) ||
      gridSize < 1 ||
      !Number.isFinite(gridStart) ||
      !Number.isFinite(cellSize) ||
      cellSize <= 0
    ) {
      throw new Error("Fences grid dimensions are invalid.");
    }

    const clues = JSON.parse(board.getAttribute("data-puzzle-signature"));
    const edgeStates = new Array(2 * gridSize * (gridSize + 1)).fill(0);
    let edgeIndex = 0;
    const updateSolvedState = (index, state) => {
      edgeStates[index] = state;
      boardContainer.classList.toggle("solved", isPuzzleSolved(edgeStates, clues, gridSize));
    };

    for (let row = 0; row <= gridSize; row += 1) {
      for (let column = 0; column < gridSize; column += 1) {
        const y = gridStart + row * cellSize;
        const x1 = gridStart + column * cellSize;
        const x2 = x1 + cellSize;
        const currentEdgeIndex = edgeIndex;
        edgeIndex += 1;
        addEdgeControl(
          layer,
          x1,
          y,
          x2,
          y,
          `Horizontal edge on dot row ${row + 1}, between columns ${column + 1} and ${column + 2}`,
          (state) => updateSolvedState(currentEdgeIndex, state)
        );
      }
    }

    for (let row = 0; row < gridSize; row += 1) {
      for (let column = 0; column <= gridSize; column += 1) {
        const x = gridStart + column * cellSize;
        const y1 = gridStart + row * cellSize;
        const y2 = y1 + cellSize;
        const currentEdgeIndex = edgeIndex;
        edgeIndex += 1;
        addEdgeControl(
          layer,
          x,
          y1,
          x,
          y2,
          `Vertical edge on dot column ${column + 1}, between rows ${row + 1} and ${row + 2}`,
          (state) => updateSolvedState(currentEdgeIndex, state)
        );
      }
    }
  }

  function isPuzzleSolved(edgeStates, clues, size) {
    if (
      !Array.isArray(clues) ||
      clues.length !== size ||
      clues.some((row) => !Array.isArray(row) || row.length !== size)
    ) {
      throw new Error("Fences puzzle clues are invalid.");
    }

    const horizontalEdgeCount = size * (size + 1);
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const leftVertical = horizontalEdgeCount + row * (size + 1) + column;
        const edges = [
          row * size + column,
          leftVertical + 1,
          (row + 1) * size + column,
          leftVertical
        ];
        const filled = edges.filter((edge) => edgeStates[edge] === 1).length;
        if (clues[row][column] !== null && clues[row][column] !== filled) return false;
      }
    }

    const vertexCount = size + 1;
    const neighbors = Array.from({ length: vertexCount * vertexCount }, () => []);
    let filledEdgeCount = 0;
    for (let edge = 0; edge < edgeStates.length; edge += 1) {
      if (edgeStates[edge] !== 1) continue;
      filledEdgeCount += 1;
      let from;
      let to;
      if (edge < horizontalEdgeCount) {
        const row = Math.floor(edge / size);
        const column = edge % size;
        from = row * vertexCount + column;
        to = from + 1;
      } else {
        const verticalEdge = edge - horizontalEdgeCount;
        const row = Math.floor(verticalEdge / vertexCount);
        const column = verticalEdge % vertexCount;
        from = row * vertexCount + column;
        to = from + vertexCount;
      }
      neighbors[from].push(to);
      neighbors[to].push(from);
    }

    if (
      filledEdgeCount < 4 ||
      neighbors.some((vertexNeighbors) => vertexNeighbors.length !== 0 && vertexNeighbors.length !== 2)
    ) {
      return false;
    }

    const start = neighbors.findIndex((vertexNeighbors) => vertexNeighbors.length === 2);
    const visited = new Set([start]);
    const stack = [start];
    while (stack.length > 0) {
      const vertex = stack.pop();
      for (const neighbor of neighbors[vertex]) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          stack.push(neighbor);
        }
      }
    }

    return visited.size === neighbors.filter((vertexNeighbors) => vertexNeighbors.length === 2).length;
  }

  function renderPuzzle() {
    boardContainer.replaceChildren();
    boardContainer.classList.remove("solved");
    statusElement.textContent = "Generating a new puzzle...";

    try {
      const serialized = window.localStorage.getItem(STORAGE_KEY);
      const usedSignatures = serialized === null ? [] : JSON.parse(serialized);
      if (
        !Array.isArray(usedSignatures) ||
        usedSignatures.some((signature) => typeof signature !== "string" || signature.length === 0)
      ) {
        throw new Error("Saved Fences puzzle history is invalid.");
      }

      const usedPuzzleSignatures = new Set(usedSignatures);
      const board = window.FencesGenerator.createBoard(
        usedPuzzleSignatures,
        difficultySelect.value
      );
      const signature = board.getAttribute("data-puzzle-signature");
      if (!signature || usedPuzzleSignatures.has(signature)) {
        throw new Error("Generated Fences puzzle was not unique.");
      }

      addEdgeControls(board);
      usedPuzzleSignatures.add(signature);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(usedPuzzleSignatures)));
      boardContainer.appendChild(board);
      statusElement.textContent =
        "Tap between dots to cycle from no mark, to a black line, to a red X, then back to no mark. Numbers show the required filled edges.";
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      statusElement.textContent = `Unable to generate a unique puzzle: ${reason}`;
    }
  }

  difficultySelect.addEventListener("change", renderPuzzle);
  renderPuzzle();
})();
