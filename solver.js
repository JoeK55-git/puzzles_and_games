// Counts solutions up to two: 0 means none, 1 means unique, and 2 means multiple.
const SOLVER_GRID_SIZES = new Set([6, 8, 10]);

function getValidRowPatterns(gridSize) {
  const patterns = [];
  const quota = gridSize / 2;

  function build(prefix, blackCount) {
    if (prefix.length === gridSize) {
      if (blackCount === quota) patterns.push(prefix);
      return;
    }

    for (const dot of [0, 1]) {
      if (blackCount + dot > quota) continue;
      if (blackCount + dot + gridSize - prefix.length - 1 < quota) continue;
      if (
        prefix.length >= 2 &&
        prefix[prefix.length - 1] === dot &&
        prefix[prefix.length - 2] === dot
      ) {
        continue;
      }

      build([...prefix, dot], blackCount + dot);
    }
  }

  build([], 0);
  return patterns;
}

function solvePuzzle(puzzle) {
  const gridSize = Array.isArray(puzzle) ? puzzle.length : 0;
  if (
    !Array.isArray(puzzle) ||
    !SOLVER_GRID_SIZES.has(gridSize) ||
    puzzle.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== gridSize ||
        row.some((dot) => dot !== 0 && dot !== 1 && dot !== null),
    )
  ) {
    throw new TypeError("Puzzle must be a 6x6, 8x8, or 10x10 grid containing only 0, 1, or null.");
  }

  const patterns = getValidRowPatterns(gridSize);
  const candidates = puzzle.map((clues) =>
    patterns.filter((pattern) =>
      clues.every((clue, column) => clue === null || clue === pattern[column]),
    ),
  );
  const rows = [];
  const columnCounts = Array(gridSize).fill(0);
  let solutionCount = 0;
  let firstSolution = null;

  function hasUniqueColumns() {
    const columnPatterns = new Set();
    for (let column = 0; column < gridSize; column += 1) {
      const pattern = rows.map((row) => row[column]).join("");
      if (columnPatterns.has(pattern)) return false;
      columnPatterns.add(pattern);
    }
    return true;
  }

  function search(rowIndex) {
    if (solutionCount >= 2) return;
    if (rowIndex === gridSize) {
      if (!hasUniqueColumns()) return;
      solutionCount += 1;
      if (firstSolution === null) firstSolution = rows.map((row) => [...row]);
      return;
    }

    for (const pattern of candidates[rowIndex]) {
      if (rows.some((row) => row.every((dot, column) => dot === pattern[column]))) {
        continue;
      }

      let valid = true;
      for (let column = 0; column < gridSize; column += 1) {
        const nextCount = columnCounts[column] + pattern[column];
        const remainingRows = gridSize - rowIndex - 1;
        const quota = gridSize / 2;
        if (nextCount > quota || nextCount + remainingRows < quota) {
          valid = false;
          break;
        }
        if (
          rowIndex >= 2 &&
          rows[rowIndex - 1][column] === pattern[column] &&
          rows[rowIndex - 2][column] === pattern[column]
        ) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;

      for (let column = 0; column < gridSize; column += 1) {
        columnCounts[column] += pattern[column];
      }
      rows.push(pattern);
      search(rowIndex + 1);
      rows.pop();
      for (let column = 0; column < gridSize; column += 1) {
        columnCounts[column] -= pattern[column];
      }
      if (solutionCount >= 2) return;
    }
  }

  search(0);
  return { solutionCount, solution: firstSolution };
}

if (typeof module !== "undefined") {
  module.exports = { solvePuzzle };
}

if (typeof window !== "undefined") {
  window.solvePuzzle = solvePuzzle;
}
