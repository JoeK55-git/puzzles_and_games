// generates a grid and removes dots
const GRID_SIZES = new Set([6, 8, 10]);

function generateValidRows(gridSize) {
  const rows = [];
  const quota = gridSize / 2;

  function build(prefix, remainingBlack, remainingWhite) {
    if (prefix.length === gridSize) {
      rows.push(prefix);
      return;
    }

    for (const dot of [1, 0]) {
      if (dot === 1 && remainingBlack === 0) continue;
      if (dot === 0 && remainingWhite === 0) continue;
      if (
        prefix.length >= 2 &&
        prefix[prefix.length - 1] === dot &&
        prefix[prefix.length - 2] === dot
      ) {
        continue;
      }

      build(
        [...prefix, dot],
        remainingBlack - (dot === 1 ? 1 : 0),
        remainingWhite - (dot === 0 ? 1 : 0),
      );
    }
  }

  build([], quota, quota);
  return rows;
}

function generateGrid(random = Math.random, gridSize = 6) {
  if (typeof random === "number") {
    gridSize = random;
    random = Math.random;
  }
  if (!GRID_SIZES.has(gridSize)) {
    throw new TypeError("Grid size must be 6, 8, or 10.");
  }

  const candidates = generateValidRows(gridSize);
  const columnCounts = Array(gridSize).fill(0);

  function search(rows) {
    if (rows.length === gridSize) {
      const columns = Array.from({ length: gridSize }, (_, column) =>
        rows.map((row) => row[column]).join(""),
      );
      if (new Set(columns).size !== gridSize) return null;
      return rows;
    }

    const shuffledCandidates = [...candidates];
    for (let index = shuffledCandidates.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [shuffledCandidates[index], shuffledCandidates[swapIndex]] =
        [shuffledCandidates[swapIndex], shuffledCandidates[index]];
    }

    for (const row of shuffledCandidates) {
      if (rows.some((existingRow) => existingRow.every((dot, index) => dot === row[index]))) {
        continue;
      }

      let valid = true;
      for (let column = 0; column < gridSize; column += 1) {
        const nextCount = columnCounts[column] + row[column];
        const remainingRows = gridSize - rows.length - 1;
        if (
          nextCount > gridSize / 2 ||
          nextCount + remainingRows < gridSize / 2
        ) {
          valid = false;
          break;
        }

        if (rows.length >= 2) {
          if (
            rows[rows.length - 1][column] === row[column] &&
            rows[rows.length - 2][column] === row[column]
          ) {
            valid = false;
            break;
          }
        }
      }
      if (!valid) continue;

      for (let column = 0; column < gridSize; column += 1) {
        columnCounts[column] += row[column];
      }

      const result = search([...rows, row]);
      if (result) return result;

      for (let column = 0; column < gridSize; column += 1) {
        columnCounts[column] -= row[column];
      }
    }

    return null;
  }

  return search([]);
}

function validateGrid(grid) {
  const gridSize = Array.isArray(grid) ? grid.length : 0;
  if (!GRID_SIZES.has(gridSize)) return false;

  for (let row = 0; row < gridSize; row += 1) {
    if (!Array.isArray(grid[row]) || grid[row].length !== gridSize) return false;
    if (grid[row].filter((dot) => dot === 1).length !== gridSize / 2) return false;

    for (let column = 0; column < gridSize - 2; column += 1) {
      if (
        grid[row][column] === grid[row][column + 1] &&
        grid[row][column] === grid[row][column + 2]
      ) {
        return false;
      }
    }
  }

  for (let column = 0; column < gridSize; column += 1) {
    let blackCount = 0;
    let columnPattern = "";
    for (let row = 0; row < gridSize; row += 1) {
      if (grid[row][column] !== 0 && grid[row][column] !== 1) return false;
      blackCount += grid[row][column];
      columnPattern += grid[row][column];

      if (
        row < gridSize - 2 &&
        grid[row][column] === grid[row + 1][column] &&
        grid[row][column] === grid[row + 2][column]
      ) {
        return false;
      }
    }
    if (blackCount !== gridSize / 2) return false;
    if (grid.some((_, otherColumn) =>
      otherColumn < column &&
      grid.map((row) => row[otherColumn]).join("") === columnPattern
    )) {
      return false;
    }
  }

  const uniqueRows = new Set(grid.map((row) => row.join("")));
  return uniqueRows.size === gridSize;
}

function renderGrid(grid, solution = null) {
  const gridSize = grid.length;
  if (!GRID_SIZES.has(gridSize) || grid.some((row) => row.length !== gridSize)) {
    throw new TypeError("Grid must be 6x6, 8x8, or 10x10.");
  }

  let gridElement = document.getElementById("dot-grid");
  if (!gridElement) {
    gridElement = document.createElement("div");
    gridElement.id = "dot-grid";
    document.body.appendChild(gridElement);
  }

  gridElement.hidden = false;
  gridElement.replaceChildren();
  gridElement.style.setProperty("--grid-size", gridSize);
  gridElement.style.setProperty(
    "--dot-size",
    `${Math.max(28, 48 - (gridSize - 6) * 3)}px`,
  );
  gridElement.style.setProperty("--dot-gap", `${Math.max(4, 8 - (gridSize - 6))}px`);
  gridElement.setAttribute("aria-label", `${gridSize} by ${gridSize} puzzle board`);
  gridElement.dataset.gridSize = String(gridSize);
  if (solution) {
    gridElement.puzzleSolution = solution.map((row) => [...row]);
  }
  for (const row of grid) {
    for (const dot of row) {
      const dotElement = document.createElement("div");
      const dotType = dot === 1 ? "black" : dot === 0 ? "white" : "empty";
      dotElement.className = `dot ${dotType}`;
      dotElement.setAttribute("data-state", dotType);
      dotElement.setAttribute("data-given", dot === null ? "false" : "true");
      dotElement.setAttribute("role", "button");
      dotElement.setAttribute("tabindex", dot === null ? "0" : "-1");
      dotElement.setAttribute("aria-disabled", dot === null ? "false" : "true");
      dotElement.setAttribute(
        "aria-label",
        dot === 1
          ? "Black dot, fixed clue"
          : dot === 0
            ? "White dot, fixed clue"
            : "Empty square, click to place a black dot",
      );
      gridElement.appendChild(dotElement);
    }
  }
}

// Remove 60% to 90% of the dots while preserving a unique, human-solvable puzzle.
function removeDots(grid, random = Math.random) {
  if (!validateGrid(grid)) {
    throw new Error("Can only remove dots from a valid grid.");
  }

  const assessDifficultyFn =
    typeof module !== "undefined"
      ? require("./difficulty.js").assessDifficulty
      : window.assessDifficulty;
  const gridSize = grid.length;
  const cellCount = gridSize * gridSize;
  const minimumRemovals = Math.ceil(cellCount * 0.6);
  const maximumRemovals = Math.floor(cellCount * 0.9);

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const puzzle = grid.map((row) => [...row]);
    const positions = [];
    for (let row = 0; row < gridSize; row += 1) {
      for (let column = 0; column < gridSize; column += 1) {
        positions.push([row, column]);
      }
    }

    for (let index = positions.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [positions[index], positions[swapIndex]] =
        [positions[swapIndex], positions[index]];
    }

    let removed = 0;
    for (let index = 0; index < positions.length; index += 1) {
      const [row, column] = positions[index];
      puzzle[row][column] = null;

      const result = assessDifficultyFn(puzzle);
      if (result.solutionCount === 1 && result.humanSolvable) {
        removed += 1;
        if (removed === maximumRemovals) return puzzle;
      } else {
        puzzle[row][column] = grid[row][column];
      }
    }

    if (removed >= minimumRemovals) return puzzle;
  }

  throw new Error(
    "Could not create a unique, human-solvable puzzle with at least 60% of dots removed.",
  );
}

function generatePuzzle(targetCategory, random = Math.random, gridSize = 6) {
  if (targetCategory !== "Normal" && targetCategory !== "Hard") {
    throw new TypeError('Puzzle difficulty must be "Normal" or "Hard".');
  }
  if (typeof random === "number") {
    gridSize = random;
    random = Math.random;
  }
  if (!GRID_SIZES.has(gridSize)) {
    throw new TypeError("Grid size must be 6, 8, or 10.");
  }

  const assessDifficulty =
    typeof module !== "undefined"
      ? require("./difficulty.js").assessDifficulty
      : window.assessDifficulty;

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const grid = generateGrid(random, gridSize);
    if (!validateGrid(grid)) {
      throw new Error("Failed to generate a valid grid.");
    }

    const puzzle = removeDots(grid, random);
    const result = assessDifficulty(puzzle);
    if (!result.humanSolvable || result.category !== targetCategory) continue;

    return { grid, puzzle, category: result.category };
  }

  throw new Error(`Could not generate a ${targetCategory} puzzle after 1000 attempts.`);
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    const choices = document.getElementById("difficulty-choices");
    if (!choices) throw new Error("Puzzle difficulty buttons are missing.");
    const gridSizeChoice = document.getElementById("grid-size");
    if (!gridSizeChoice) throw new Error("Puzzle grid size selector is missing.");

    function startPuzzle(category) {
      const gridSize = Number(gridSizeChoice.value);
      const { grid, puzzle } = generatePuzzle(category, Math.random, gridSize);
      renderGrid(puzzle, grid);
      document.getElementById("dot-grid").dataset.difficulty = category;
      for (const choice of choices.querySelectorAll("[data-difficulty]")) {
        choice.setAttribute(
          "aria-pressed",
          String(choice.getAttribute("data-difficulty") === category),
        );
      }
      document.dispatchEvent(new Event("puzzle-generated"));
    }

    for (const button of choices.querySelectorAll("[data-difficulty]")) {
      button.addEventListener("click", () => {
        const category = button.getAttribute("data-difficulty");
        startPuzzle(category);
      });
    }

    gridSizeChoice.addEventListener("change", () => {
      const activeChoice = choices.querySelector('[aria-pressed="true"]');
      if (activeChoice) startPuzzle(activeChoice.getAttribute("data-difficulty"));
    });
  });
}

if (typeof module !== "undefined") {
  module.exports = { generateGrid, validateGrid, removeDots, generatePuzzle, renderGrid };
}