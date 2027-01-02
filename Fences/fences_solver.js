"use strict";

(function () {
  const MAX_PATTERN_SEARCH_STEPS = 20000;

  function createTopology(size) {
    const vertexCount = size + 1;
    const horizontalEdges = Array.from({ length: vertexCount }, () => new Array(size));
    const verticalEdges = Array.from({ length: size }, () => new Array(vertexCount));
    const edgeEndpoints = [];

    function addEdge(from, to) {
      const edge = edgeEndpoints.length;
      edgeEndpoints.push([from, to]);
      return edge;
    }

    for (let row = 0; row <= size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const from = row * vertexCount + column;
        horizontalEdges[row][column] = addEdge(from, from + 1);
      }
    }

    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column <= size; column += 1) {
        const from = row * vertexCount + column;
        verticalEdges[row][column] = addEdge(from, from + vertexCount);
      }
    }

    const cellEdges = [];
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        cellEdges.push([
          horizontalEdges[row][column],
          verticalEdges[row][column + 1],
          horizontalEdges[row + 1][column],
          verticalEdges[row][column]
        ]);
      }
    }

    const vertexEdges = Array.from({ length: vertexCount * vertexCount }, () => []);
    const edgeVertices = Array.from({ length: edgeEndpoints.length }, () => []);
    for (let vertex = 0; vertex < vertexEdges.length; vertex += 1) {
      const row = Math.floor(vertex / vertexCount);
      const column = vertex % vertexCount;
      if (column > 0) vertexEdges[vertex].push(horizontalEdges[row][column - 1]);
      if (column < size) vertexEdges[vertex].push(horizontalEdges[row][column]);
      if (row > 0) vertexEdges[vertex].push(verticalEdges[row - 1][column]);
      if (row < size) vertexEdges[vertex].push(verticalEdges[row][column]);
    }

    for (let edge = 0; edge < edgeEndpoints.length; edge += 1) {
      const [from, to] = edgeEndpoints[edge];
      edgeVertices[edge].push(from, to);
    }

    const edgeCells = Array.from({ length: edgeEndpoints.length }, () => []);
    for (let cell = 0; cell < cellEdges.length; cell += 1) {
      for (const edge of cellEdges[cell]) {
        edgeCells[edge].push(cell);
      }
    }

    return { cellEdges, edgeCells, edgeEndpoints, edgeVertices, vertexEdges };
  }

  function validateClues(clues) {
    if (!Array.isArray(clues) || clues.length === 0) {
      throw new Error("Fences clues must be a non-empty square grid.");
    }

    const size = clues.length;
    for (const row of clues) {
      if (!Array.isArray(row) || row.length !== size) {
        throw new Error("Fences clues must be a square grid.");
      }
      for (const clue of row) {
        if (clue !== null && (!Number.isInteger(clue) || clue < 0 || clue > 3)) {
          throw new Error("Fences clues must be numbers from 0 to 3 or null.");
        }
      }
    }

    return size;
  }

  function createClueConstraints(clues, topology) {
    const size = clues.length;
    return topology.cellEdges
      .map((edges, index) => ({
        edges,
        target: clues[Math.floor(index / size)][index % size]
      }))
      .filter((constraint) => constraint.target !== null);
  }

  function propagate(assignments, clueConstraints, vertexEdges, onAssignment) {
    let changed = true;

    function assign(edge, value, method) {
      if (assignments[edge] === value) {
        return true;
      }
      if (assignments[edge] !== -1) {
        return false;
      }
      assignments[edge] = value;
      changed = true;
      if (onAssignment) onAssignment(edge, value, method);
      return true;
    }

    while (changed) {
      changed = false;

      for (const constraint of clueConstraints) {
        let filled = 0;
        const unknown = [];
        for (const edge of constraint.edges) {
          if (assignments[edge] === 1) filled += 1;
          else if (assignments[edge] === -1) unknown.push(edge);
        }

        if (filled > constraint.target || filled + unknown.length < constraint.target) {
          return false;
        }
        if (filled === constraint.target) {
          const method =
            constraint.target === 0
              ? "E1"
              : "Clue completion";
          for (const edge of unknown) {
            if (!assign(edge, 0, method)) return false;
          }
        } else if (filled + unknown.length === constraint.target) {
          const method =
            constraint.target === 1
              ? "E2"
              : constraint.target === 2
                ? "E3"
                : constraint.target === 3
                  ? "E4 (square)"
                  : "Clue rule";
          for (const edge of unknown) {
            if (!assign(edge, 1, method)) return false;
          }
        }
      }

      for (const edges of vertexEdges) {
        let filled = 0;
        const unknown = [];
        for (const edge of edges) {
          if (assignments[edge] === 1) filled += 1;
          else if (assignments[edge] === -1) unknown.push(edge);
        }

        if (filled > 2 || (filled === 1 && unknown.length === 0)) {
          return false;
        }
        if (filled === 2 || (filled === 0 && unknown.length === 1)) {
          const method = filled === 2 ? "E4 (dot)" : "E6";
          for (const edge of unknown) {
            if (!assign(edge, 0, method)) return false;
          }
        } else if (filled === 1 && unknown.length === 1) {
          if (!assign(unknown[0], 1, "E5")) return false;
        }
      }
    }

    return true;
  }

  function isPotentiallyConnected(assignments, topology) {
    const firstFilledEdge = assignments.indexOf(1);
    if (firstFilledEdge === -1) {
      return true;
    }

    const start = topology.edgeEndpoints[firstFilledEdge][0];
    const reachable = new Set([start]);
    const stack = [start];
    while (stack.length > 0) {
      const vertex = stack.pop();
      for (const edge of topology.vertexEdges[vertex]) {
        if (assignments[edge] === 0) continue;
        const [from, to] = topology.edgeEndpoints[edge];
        const neighbor = from === vertex ? to : from;
        if (!reachable.has(neighbor)) {
          reachable.add(neighbor);
          stack.push(neighbor);
        }
      }
    }

    for (let edge = 0; edge < assignments.length; edge += 1) {
      if (assignments[edge] === 1) {
        const [from, to] = topology.edgeEndpoints[edge];
        if (!reachable.has(from) || !reachable.has(to)) {
          return false;
        }
      }
    }

    return true;
  }

  function isSingleLoop(assignments, topology) {
    const neighbors = Array.from({ length: topology.vertexEdges.length }, () => []);
    let filledEdgeCount = 0;

    for (let edge = 0; edge < assignments.length; edge += 1) {
      if (assignments[edge] !== 1) continue;
      filledEdgeCount += 1;
      const [from, to] = topology.edgeEndpoints[edge];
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
    if (start === -1) return false;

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

  function chooseEdge(assignments, clues, topology) {
    const size = clues.length;
    let bestEdge = -1;
    let bestScore = -1;
    let bestFillPressure = 0;
    let bestClueCount = 0;

    for (let edge = 0; edge < assignments.length; edge += 1) {
      if (assignments[edge] !== -1) continue;

      let score = 0;
      let fillPressure = 0;
      let clueCount = 0;
      for (const cell of topology.edgeCells[edge]) {
        const target = clues[Math.floor(cell / size)][cell % size];
        if (target === null) continue;

        let filled = 0;
        let unknown = 0;
        for (const cellEdge of topology.cellEdges[cell]) {
          if (assignments[cellEdge] === 1) filled += 1;
          else if (assignments[cellEdge] === -1) unknown += 1;
        }
        const needed = target - filled;
        const slack = Math.min(needed, unknown - needed);
        score += 3 + 1 / (slack + 1);
        fillPressure += needed / unknown;
        clueCount += 1;
      }

      for (const vertex of topology.edgeVertices[edge]) {
        let filled = 0;
        let unknown = 0;
        for (const vertexEdge of topology.vertexEdges[vertex]) {
          if (assignments[vertexEdge] === 1) filled += 1;
          else if (assignments[vertexEdge] === -1) unknown += 1;
        }
        if (filled === 1) score += 2 + 1 / unknown;
        else if (filled === 0 && unknown <= 3) score += 0.5;
      }

      if (score > bestScore) {
        bestEdge = edge;
        bestScore = score;
        bestFillPressure = fillPressure;
        bestClueCount = clueCount;
      }
    }

    return {
      edge: bestEdge,
      values: bestFillPressure > bestClueCount / 2 ? [1, 0] : [0, 1]
    };
  }

  function countSolutions(clues, solutionLimit = 2) {
    const size = validateClues(clues);
    if (!Number.isInteger(solutionLimit) || solutionLimit < 1) {
      throw new Error("Solution limit must be a positive integer.");
    }

    const topology = createTopology(size);
    const clueConstraints = createClueConstraints(clues, topology);
    let count = 0;
    let firstSolution = null;

    function search(assignments) {
      if (count >= solutionLimit || !propagate(assignments, clueConstraints, topology.vertexEdges)) {
        return;
      }
      if (!isPotentiallyConnected(assignments, topology)) {
        return;
      }

      if (assignments.every((value) => value !== -1)) {
        if (isSingleLoop(assignments, topology)) {
          count += 1;
          if (firstSolution === null) {
            firstSolution = assignments.slice();
          }
        }
        return;
      }

      const { edge, values } = chooseEdge(assignments, clues, topology);
      for (const value of values) {
        const nextAssignments = assignments.slice();
        nextAssignments[edge] = value;
        search(nextAssignments);
        if (count >= solutionLimit) return;
      }
    }

    search(new Array(topology.edgeEndpoints.length).fill(-1));
    return { count, solution: firstSolution };
  }

  function applyClosedLoopRule(assignments, clueConstraints, topology) {
    const adjacency = Array.from({ length: topology.vertexEdges.length }, () => []);
    const filledDegree = new Array(topology.vertexEdges.length).fill(0);
    for (let edge = 0; edge < assignments.length; edge += 1) {
      if (assignments[edge] !== 1) continue;
      const [from, to] = topology.edgeEndpoints[edge];
      adjacency[from].push(to);
      adjacency[to].push(from);
      filledDegree[from] += 1;
      filledDegree[to] += 1;
    }

    const visited = new Set();
    for (let start = 0; start < adjacency.length; start += 1) {
      if (adjacency[start].length === 0 || visited.has(start)) continue;
      const vertices = new Set([start]);
      const stack = [start];
      visited.add(start);
      while (stack.length > 0) {
        const vertex = stack.pop();
        for (const neighbor of adjacency[vertex]) {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            vertices.add(neighbor);
            stack.push(neighbor);
          }
        }
      }

      const componentEdges = new Set();
      for (let edge = 0; edge < assignments.length; edge += 1) {
        if (assignments[edge] !== 1) continue;
        const [from, to] = topology.edgeEndpoints[edge];
        if (vertices.has(from) && vertices.has(to)) componentEdges.add(edge);
      }
      const isClosed = Array.from(vertices).every((vertex) => filledDegree[vertex] === 2);
      if (!isClosed) continue;

      const otherFilledEdge = assignments.some((value, edge) => value === 1 && !componentEdges.has(edge));
      const satisfiesClues = clueConstraints.every(
        (constraint) =>
          constraint.edges.filter((edge) => componentEdges.has(edge)).length === constraint.target
      );
      if (otherFilledEdge || !satisfiesClues) {
        return { changed: false, consistent: false };
      }

      const firstUnknownEdge = assignments.indexOf(-1);
      for (let edge = 0; edge < assignments.length; edge += 1) {
        if (assignments[edge] === -1) assignments[edge] = 0;
      }
      return {
        changed: true,
        consistent: true,
        deduction: { edge: firstUnknownEdge, value: 0, method: "M1" }
      };
    }

    for (let edge = 0; edge < assignments.length; edge += 1) {
      if (assignments[edge] !== -1) continue;
      const [from, to] = topology.edgeEndpoints[edge];
      const component = new Set([from]);
      const stack = [from];
      while (stack.length > 0) {
        const vertex = stack.pop();
        for (const neighbor of adjacency[vertex]) {
          if (!component.has(neighbor)) {
            component.add(neighbor);
            stack.push(neighbor);
          }
        }
      }
      if (!component.has(to)) continue;

      const cycleEdges = new Set([edge]);
      for (let filledEdge = 0; filledEdge < assignments.length; filledEdge += 1) {
        if (assignments[filledEdge] !== 1) continue;
        const [filledFrom, filledTo] = topology.edgeEndpoints[filledEdge];
        if (component.has(filledFrom) && component.has(filledTo)) cycleEdges.add(filledEdge);
      }
      const outsideFilled = assignments.some(
        (value, filledEdge) => value === 1 && !cycleEdges.has(filledEdge)
      );
      const satisfiesClues = clueConstraints.every(
        (constraint) =>
          constraint.edges.filter((cycleEdge) => cycleEdges.has(cycleEdge)).length ===
          constraint.target
      );

      let method;
      if (outsideFilled || !satisfiesClues) {
        assignments[edge] = 0;
        method = "M1";
      } else {
        assignments[edge] = 1;
        method = "Loop completion";
        for (let otherEdge = 0; otherEdge < assignments.length; otherEdge += 1) {
          if (assignments[otherEdge] === -1 && !cycleEdges.has(otherEdge)) {
            assignments[otherEdge] = 0;
          }
        }
      }
      return {
        changed: true,
        consistent: true,
        deduction: { edge, value: assignments[edge], method }
      };
    }

    return { changed: false, consistent: true };
  }

  function getPatternScopes(clues, mode) {
    const size = clues.length;
    const cells = [];
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        if (clues[row][column] !== null && clues[row][column] !== 0) {
          cells.push({ column, row, value: clues[row][column], index: row * size + column });
        }
      }
    }

    const scopes = cells
      .filter((cell) => mode === "hard" || cell.value !== 2)
      .map((cell) => [cell.index]);
    for (let first = 0; first < cells.length; first += 1) {
      for (let second = first + 1; second < cells.length; second += 1) {
        const left = cells[first];
        const right = cells[second];
        if (
          Math.abs(left.row - right.row) > 1 ||
          Math.abs(left.column - right.column) > 1
        ) {
          continue;
        }
        if (mode === "normal" && (left.value !== 3 || right.value !== 3)) {
          continue;
        }
        scopes.push([left.index, right.index]);
      }
    }

    return scopes;
  }

  function findLocalPatternDeductions(scope, clues, assignments, topology) {
    const vertices = new Set();
    const localEdges = new Set();
    for (const cell of scope) {
      for (const edge of topology.cellEdges[cell]) {
        localEdges.add(edge);
        for (const vertex of topology.edgeVertices[edge]) vertices.add(vertex);
      }
    }

    const vertexConstraints = Array.from(vertices, (vertex) => topology.vertexEdges[vertex]);
    for (const edges of vertexConstraints) {
      for (const edge of edges) localEdges.add(edge);
    }

    const size = clues.length;
    const clueConstraints = scope.map((cell) => ({
      edges: topology.cellEdges[cell],
      target: clues[Math.floor(cell / size)][cell % size]
    }));
    const edgeList = Array.from(localEdges);
    const initiallyUnknownEdges = edgeList.filter((edge) => assignments[edge] === -1);
    const possibilities = new Map(edgeList.map((edge) => [edge, 0]));
    let foundSolution = false;
    let exceededSearchLimit = false;
    let searchSteps = 0;

    function allUnknownEdgesCanVary() {
      return (
        initiallyUnknownEdges.length > 0 &&
        initiallyUnknownEdges.every((edge) => possibilities.get(edge) === 3)
      );
    }

    function search(localAssignments) {
      if (exceededSearchLimit || allUnknownEdgesCanVary()) return;
      searchSteps += 1;
      if (searchSteps > MAX_PATTERN_SEARCH_STEPS) {
        exceededSearchLimit = true;
        return;
      }
      if (!propagate(localAssignments, clueConstraints, vertexConstraints)) return;

      const edge = edgeList.find((candidate) => localAssignments[candidate] === -1);
      if (edge === undefined) {
        foundSolution = true;
        for (const localEdge of edgeList) {
          possibilities.set(
            localEdge,
            possibilities.get(localEdge) | (localAssignments[localEdge] === 1 ? 2 : 1)
          );
        }
        return;
      }

      for (const value of [0, 1]) {
        const nextAssignments = localAssignments.slice();
        nextAssignments[edge] = value;
        search(nextAssignments);
        if (exceededSearchLimit || allUnknownEdgesCanVary()) return;
      }
    }

    search(assignments.slice());
    if (exceededSearchLimit) {
      return { consistent: true, deductions: [] };
    }
    if (!foundSolution) {
      return { consistent: false, deductions: [] };
    }

    const deductions = [];
    for (const edge of edgeList) {
      if (assignments[edge] !== -1) continue;
      const possibleValues = possibilities.get(edge);
      if (possibleValues === 1) deductions.push({ edge, value: 0 });
      else if (possibleValues === 2) deductions.push({ edge, value: 1 });
    }

    return { consistent: true, deductions };
  }

  function hasOutsideCornerXs(cell, assignments, topology) {
    const cellEdges = new Set(topology.cellEdges[cell]);
    const vertices = new Set();
    for (const edge of cellEdges) {
      for (const vertex of topology.edgeVertices[edge]) vertices.add(vertex);
    }

    return Array.from(vertices).some((vertex) =>
      topology.vertexEdges[vertex]
        .filter((edge) => !cellEdges.has(edge))
        .every((edge) => assignments[edge] === 0)
    );
  }

  function hasOutsideLineAndXAtCorner(cell, assignments, topology) {
    const cellEdges = new Set(topology.cellEdges[cell]);
    const vertices = new Set();
    for (const edge of cellEdges) {
      for (const vertex of topology.edgeVertices[edge]) vertices.add(vertex);
    }

    return Array.from(vertices).some((vertex) => {
      const outsideEdges = topology.vertexEdges[vertex].filter((edge) => !cellEdges.has(edge));
      const missingOutsideEdges = 2 - outsideEdges.length;
      const outsideXs =
        missingOutsideEdges + outsideEdges.filter((edge) => assignments[edge] === 0).length;
      const outsideLines = outsideEdges.filter((edge) => assignments[edge] === 1).length;
      return outsideXs === 1 && outsideLines === 1;
    });
  }

  function countLinesAroundCell(cell, assignments, topology) {
    const edges = new Set(topology.cellEdges[cell]);
    for (const edge of topology.cellEdges[cell]) {
      for (const vertex of topology.edgeVertices[edge]) {
        for (const adjacentEdge of topology.vertexEdges[vertex]) edges.add(adjacentEdge);
      }
    }
    return Array.from(edges).filter((edge) => assignments[edge] === 1).length;
  }

  function isConstrainedTwoCornerPattern(cell, assignments, topology) {
    const cellEdges = new Set(topology.cellEdges[cell]);
    const vertices = new Set();
    for (const edge of cellEdges) {
      for (const vertex of topology.edgeVertices[edge]) vertices.add(vertex);
    }

    return Array.from(vertices).some((vertex) => {
      const outsideEdges = topology.vertexEdges[vertex].filter((edge) => !cellEdges.has(edge));
      if (!outsideEdges.every((edge) => assignments[edge] === 0)) return false;
      return Array.from(cellEdges).some(
        (edge) =>
          topology.edgeVertices[edge].includes(vertex) && assignments[edge] === 0
      );
    });
  }

  function getSingleCluePatternMethod(cell, clue, assignments, topology) {
    const lines = countLinesAroundCell(cell, assignments, topology);
    if (clue === 1) {
      if (hasOutsideCornerXs(cell, assignments, topology)) return "M2";
      if (lines === 0) return "H4";
      return hasOutsideLineAndXAtCorner(cell, assignments, topology) ? "H5" : "H6";
    }
    if (clue === 2) {
      if (isConstrainedTwoCornerPattern(cell, assignments, topology)) return "H1";
      return lines > 0 ? "V3" : "V2";
    }
    if (clue === 3) {
      if (hasOutsideCornerXs(cell, assignments, topology)) return "M3";
      return lines > 0 ? "V1" : "Local pattern";
    }
    return "Local pattern";
  }

  function getPatternMethod(scope, clues, assignments, topology) {
    const size = clues.length;
    const values = scope.map((cell) => clues[Math.floor(cell / size)][cell % size]);
    if (scope.length === 1) {
      return getSingleCluePatternMethod(scope[0], values[0], assignments, topology);
    }

    const [firstCell, secondCell] = scope;
    const firstRow = Math.floor(firstCell / size);
    const firstColumn = firstCell % size;
    const secondRow = Math.floor(secondCell / size);
    const secondColumn = secondCell % size;
    const rowDistance = Math.abs(firstRow - secondRow);
    const columnDistance = Math.abs(firstColumn - secondColumn);
    const sideAdjacent = rowDistance + columnDistance === 1;
    const diagonal = rowDistance === 1 && columnDistance === 1;
    const sortedValues = values.slice().sort();

    if (sideAdjacent && sortedValues[0] === 1 && sortedValues[1] === 1) return "H3";
    if (sideAdjacent && sortedValues[0] === 1 && sortedValues[1] === 3) return "H2";
    if (sideAdjacent && sortedValues[0] === 3 && sortedValues[1] === 3) return "M5";
    if (diagonal && sortedValues[0] === 3 && sortedValues[1] === 3) return "M4";
    if (diagonal && sortedValues[0] === 2 && sortedValues[1] === 3) return "V4";

    const twoCell = values[0] === 2 ? firstCell : values[1] === 2 ? secondCell : null;
    if (twoCell !== null) {
      const twoValue = clues[Math.floor(twoCell / size)][twoCell % size];
      return getSingleCluePatternMethod(twoCell, twoValue, assignments, topology);
    }
    return "Local pattern";
  }

  function applyPatternDeductions(clues, mode, assignments, topology) {
    for (const scope of getPatternScopes(clues, mode)) {
      const result = findLocalPatternDeductions(scope, clues, assignments, topology);
      if (!result.consistent) return { changed: false, consistent: false };
      if (result.deductions.length === 0) continue;

      const method = getPatternMethod(scope, clues, assignments, topology);
      if (mode === "normal" && !["M2", "M3", "M4", "M5"].includes(method)) {
        continue;
      }
      for (const deduction of result.deductions) {
        assignments[deduction.edge] = deduction.value;
      }
      return { changed: true, consistent: true, deductions: result.deductions, method };
    }

    return { changed: false, consistent: true };
  }

  function validateMode(mode) {
    if (mode !== "normal" && mode !== "hard") {
      throw new Error('Fences difficulty must be "normal" or "hard".');
    }
  }

  function canSolveByDeduction(clues, mode = "normal") {
    validateMode(mode);
    const size = validateClues(clues);
    const topology = createTopology(size);
    const clueConstraints = createClueConstraints(clues, topology);
    const assignments = new Array(topology.edgeEndpoints.length).fill(-1);

    while (true) {
      if (
        !propagate(assignments, clueConstraints, topology.vertexEdges) ||
        !isPotentiallyConnected(assignments, topology)
      ) {
        return false;
      }
      if (assignments.every((value) => value !== -1)) {
        return isSingleLoop(assignments, topology);
      }

      const loopResult = applyClosedLoopRule(assignments, clueConstraints, topology);
      if (!loopResult.consistent) return false;
      if (loopResult.changed) continue;

      const patternResult = applyPatternDeductions(clues, mode, assignments, topology);
      if (!patternResult.consistent) return false;
      if (!patternResult.changed) return false;
    }
  }

  function getNextDeduction(clues, mode = "normal", currentEdgeStates) {
    validateMode(mode);
    const size = validateClues(clues);
    const topology = createTopology(size);
    const edgeCount = topology.edgeEndpoints.length;
    const states = currentEdgeStates || new Array(edgeCount).fill(0);
    if (!Array.isArray(states) || states.length !== edgeCount) {
      throw new Error("Current Fences edge states do not match the puzzle size.");
    }

    const assignments = states.map((state) => {
      if (state === 0) return -1;
      if (state === 1) return 1;
      if (state === 2) return 0;
      throw new Error("Fences edge states must be empty, line, or X.");
    });
    const clueConstraints = createClueConstraints(clues, topology);
    let deduction = null;

    if (
      !propagate(assignments, clueConstraints, topology.vertexEdges, (edge, value, method) => {
        if (deduction === null) deduction = { edge, value, method };
      }) ||
      !isPotentiallyConnected(assignments, topology)
    ) {
      return null;
    }
    if (deduction) return deduction;
    if (assignments.every((value) => value !== -1)) return null;

    const loopResult = applyClosedLoopRule(assignments, clueConstraints, topology);
    if (!loopResult.consistent) return null;
    if (loopResult.deduction) return loopResult.deduction;

    const patternResult = applyPatternDeductions(clues, mode, assignments, topology);
    if (!patternResult.consistent) return null;
    if (patternResult.deductions && patternResult.deductions.length > 0) {
      const firstDeduction = patternResult.deductions[0];
      return { edge: firstDeduction.edge, value: firstDeduction.value, method: patternResult.method };
    }
    return null;
  }

  function shuffle(values) {
    for (let index = values.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
    }
    return values;
  }

  function createPuzzle(fullClues, mode = "normal") {
    validateMode(mode);
    const size = validateClues(fullClues);
    const clues = fullClues.map((row) => row.slice());
    if (countSolutions(clues, 2).count !== 1 || !canSolveByDeduction(clues, mode)) {
      return null;
    }

    const targetClueCount = Math.ceil((size * size) / 2);
    const cells = shuffle(
      Array.from({ length: size * size }, (_, index) => ({
        column: index % size,
        row: Math.floor(index / size)
      }))
    );
    let remainingClues = size * size;

    for (const { row, column } of cells) {
      if (remainingClues <= targetClueCount) break;

      const clue = clues[row][column];
      clues[row][column] = null;
      if (
        countSolutions(clues, 2).count === 1 &&
        canSolveByDeduction(clues, mode)
      ) {
        remainingClues -= 1;
      } else {
        clues[row][column] = clue;
      }
    }

    return remainingClues === targetClueCount ? clues : null;
  }

  window.FencesSolver = {
    canSolveByDeduction,
    countSolutions,
    createPuzzle,
    getNextDeduction
  };
})();
