// Estimates puzzle difficulty by applying human-style deductions in order.
const DIFFICULTY_GRID_SIZES = new Set([6, 8, 10]);
const MAX_DIFFICULTY_SCORE = 149;
const HARD_DIFFICULTY_SCORE = 38;
const solvePuzzleForDifficulty =
  typeof module !== "undefined" ? require("./solver.js").solvePuzzle : window.solvePuzzle;

const DIFFICULTY_STRATEGIES = [
  {
    id: "three-in-a-row",
    name: "Three-in-a-row",
    method: "Two adjacent matching clues in a three-cell window force the third cell opposite.",
    points: 1,
    level: "Easy",
  },
  {
    id: "row-column-balancing",
    name: "Row/column balancing",
    method: "Use the three-of-each quota to fill the remaining cells in a row or column.",
    points: 1,
    level: "Easy",
  },
  {
    id: "avoid-triples",
    name: "Avoid triples",
    method: "Matching clues at both ends of a three-cell window force its middle cell opposite.",
    points: 2,
    level: "Medium",
  },
  {
    id: "duplicate-prevention",
    name: "Duplicate prevention",
    method: "Remove a row or column pattern when a complete line already uses that pattern.",
    points: 3,
    level: "Hard",
  },
  {
    id: "interdependent-deductions",
    name: "Interdependent deductions",
    method: "Propagate candidate patterns between crossing rows and columns.",
    points: 4,
    level: "Hard",
  },
  {
    id: "multiline-reasoning",
    name: "Multiline reasoning",
    method: "Search combinations across the grid when direct deductions stall.",
    points: 5,
    level: "Hard",
  },
];

function getLines(grid, direction) {
  const gridSize = grid.length;
  return Array.from({ length: gridSize }, (_, lineIndex) =>
    Array.from({ length: gridSize }, (_, cellIndex) =>
      direction === "row" ? grid[lineIndex][cellIndex] : grid[cellIndex][lineIndex],
    ),
  );
}

function addAssignment(assignments, row, column, value) {
  const key = `${row}:${column}`;
  if (assignments.has(key) && assignments.get(key) !== value) {
    throw new Error("Conflicting deductions; puzzle clues are inconsistent.");
  }
  assignments.set(key, value);
}

function findDirectDeductions(grid, strategy) {
  const assignments = new Map();
  const gridSize = grid.length;

  for (const direction of ["row", "column"]) {
    const lines = getLines(grid, direction);
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex];

      if (strategy === "row-column-balancing") {
        const blackCount = line.filter((dot) => dot === 1).length;
        const whiteCount = line.filter((dot) => dot === 0).length;
        const emptyCount = line.filter((dot) => dot === null).length;
        let forcedColour = null;
        const quota = gridSize / 2;
        if (blackCount === quota || whiteCount + emptyCount === quota) {
          forcedColour = 0;
        } else if (whiteCount === quota || blackCount + emptyCount === quota) {
          forcedColour = 1;
        }

        if (forcedColour !== null) {
          for (let index = 0; index < line.length; index += 1) {
            if (line[index] === null) {
              const row = direction === "row" ? lineIndex : index;
              const column = direction === "row" ? index : lineIndex;
              addAssignment(assignments, row, column, forcedColour);
            }
          }
        }
        continue;
      }

      for (let start = 0; start < gridSize - 2; start += 1) {
        const triple = line.slice(start, start + 3);
        let forcedColour = null;
        let targetIndex = -1;

        if (strategy === "three-in-a-row") {
          const knownAdjacentPair =
            triple[0] !== null && triple[0] === triple[1] && triple[2] === null
              ? [triple[0], start + 2]
              : triple[1] !== null && triple[1] === triple[2] && triple[0] === null
                ? [triple[1], start]
                : null;
          if (knownAdjacentPair) {
            forcedColour = 1 - knownAdjacentPair[0];
            targetIndex = knownAdjacentPair[1];
          }
        } else if (
          strategy === "avoid-triples" &&
          triple[0] !== null &&
          triple[0] === triple[2] &&
          triple[1] === null
        ) {
          forcedColour = 1 - triple[0];
          targetIndex = start + 1;
        }

        if (forcedColour !== null) {
          const row = direction === "row" ? lineIndex : targetIndex;
          const column = direction === "row" ? targetIndex : lineIndex;
          addAssignment(assignments, row, column, forcedColour);
        }
      }
    }
  }

  return [...assignments].map(([key, value]) => {
    const [row, column] = key.split(":").map(Number);
    return { row, column, value };
  });
}

function buildValidPatterns(gridSize) {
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

const DIFFICULTY_LINE_PATTERNS = new Map();

function getCandidateDomains(grid, direction) {
  const gridSize = grid.length;
  if (!DIFFICULTY_LINE_PATTERNS.has(gridSize)) {
    DIFFICULTY_LINE_PATTERNS.set(gridSize, buildValidPatterns(gridSize));
  }
  const patterns = DIFFICULTY_LINE_PATTERNS.get(gridSize);
  return getLines(grid, direction).map((line) =>
    patterns.filter((pattern) =>
      line.every((clue, index) => clue === null || clue === pattern[index]),
    ),
  );
}

function hasDistinctAssignment(domains, fixedLine, fixedPattern) {
  const matchedLines = new Map();
  const lineOrder = domains
    .map((_, index) => index)
    .filter((index) => index !== fixedLine)
    .sort((left, right) => domains[left].length - domains[right].length);

  function assign(lineIndex, seenPatterns) {
    for (const pattern of domains[lineIndex]) {
      const key = pattern.join("");
      if (key === fixedPattern || seenPatterns.has(key)) continue;
      seenPatterns.add(key);

      const previousLine = matchedLines.get(key);
      if (previousLine === undefined || assign(previousLine, seenPatterns)) {
        matchedLines.set(key, lineIndex);
        return true;
      }
    }
    return false;
  }

  return lineOrder.every((lineIndex) => assign(lineIndex, new Set()));
}

function removeDuplicateCandidates(domains) {
  return domains.map((domain, lineIndex) =>
    domain.filter((pattern) =>
      hasDistinctAssignment(domains, lineIndex, pattern.join("")),
    ),
  );
}

function getForcedAssignments(rowDomains, columnDomains) {
  const assignments = new Map();
  const gridSize = rowDomains.length;

  function addIfForced(row, column, values) {
    if (values.length === 0 || !values.every((value) => value === values[0])) return;
    addAssignment(assignments, row, column, values[0]);
  }

  for (let row = 0; row < gridSize; row += 1) {
    for (let column = 0; column < gridSize; column += 1) {
      addIfForced(row, column, rowDomains[row].map((pattern) => pattern[column]));
      addIfForced(row, column, columnDomains[column].map((pattern) => pattern[row]));
    }
  }

  return [...assignments].map(([key, value]) => {
    const [row, column] = key.split(":").map(Number);
    return { row, column, value };
  });
}

function findDuplicatePreventionDeductions(grid) {
  const gridSize = grid.length;
  const rowLines = getLines(grid, "row");
  const columnLines = getLines(grid, "column");
  const completeRows = rowLines
    .map((line, lineIndex) => ({
      lineIndex,
      pattern: line.join(""),
    }))
    .filter(({ lineIndex }) => rowLines[lineIndex].every((dot) => dot !== null));
  const completeColumns = columnLines
    .map((line, lineIndex) => ({
      lineIndex,
      pattern: line.join(""),
    }))
    .filter(({ lineIndex }) =>
      columnLines[lineIndex].every((dot) => dot !== null),
    );

  const rowDomains = getCandidateDomains(grid, "row");
  const columnDomains = getCandidateDomains(grid, "column");
  const duplicateLines = [];
  const rowDuplicateLines = new Map();
  const columnDuplicateLines = new Map();

  for (let targetRow = 0; targetRow < gridSize; targetRow += 1) {
    for (const completeRow of completeRows) {
      if (completeRow.lineIndex === targetRow) continue;
      const nextDomain = rowDomains[targetRow].filter(
        (pattern) => pattern.join("") !== completeRow.pattern,
      );
      if (nextDomain.length === rowDomains[targetRow].length) continue;
      rowDomains[targetRow] = nextDomain;
      for (let column = 0; column < gridSize; column += 1) {
        if (grid[targetRow][column] !== null) continue;
        const values = nextDomain.map((pattern) => pattern[column]);
        if (values.length > 0 && values.every((value) => value === values[0])) {
          const key = `${targetRow}:${column}`;
          if (!rowDuplicateLines.has(key)) rowDuplicateLines.set(key, []);
          rowDuplicateLines.get(key).push({
            direction: "row",
            lineIndex: completeRow.lineIndex,
          });
        }
      }
    }
  }

  for (
    let targetColumn = 0;
    targetColumn < gridSize;
    targetColumn += 1
  ) {
    for (const completeColumn of completeColumns) {
      if (completeColumn.lineIndex === targetColumn) continue;
      const nextDomain = columnDomains[targetColumn].filter(
        (pattern) => pattern.join("") !== completeColumn.pattern,
      );
      if (nextDomain.length === columnDomains[targetColumn].length) continue;
      columnDomains[targetColumn] = nextDomain;
      for (let row = 0; row < gridSize; row += 1) {
        if (grid[row][targetColumn] !== null) continue;
        const values = nextDomain.map((pattern) => pattern[row]);
        if (values.length > 0 && values.every((value) => value === values[0])) {
          const key = `${row}:${targetColumn}`;
          if (!columnDuplicateLines.has(key)) columnDuplicateLines.set(key, []);
          columnDuplicateLines.get(key).push({
            direction: "column",
            lineIndex: completeColumn.lineIndex,
          });
        }
      }
    }
  }

  const assignments = [];
  for (const assignment of getForcedAssignments(rowDomains, columnDomains)) {
    const key = `${assignment.row}:${assignment.column}`;
    const rowMatches = rowDuplicateLines.get(key);
    const columnMatches = columnDuplicateLines.get(key);
    const match =
      rowMatches?.find((line) => line.lineIndex !== assignment.row) ||
      columnMatches?.find((line) => line.lineIndex !== assignment.column);
    if (match) {
      assignments.push(assignment);
      duplicateLines.push({ ...assignment, ...match });
    }
  }

  return { assignments, duplicateLines };
}

function findInterdependentDeductions(grid) {
  const gridSize = grid.length;
  let rowDomains = removeDuplicateCandidates(getCandidateDomains(grid, "row"));
  let columnDomains = removeDuplicateCandidates(getCandidateDomains(grid, "column"));
  const startingCandidateCount =
    rowDomains.reduce((count, domain) => count + domain.length, 0) +
    columnDomains.reduce((count, domain) => count + domain.length, 0);
  let changed = true;
  let iterations = 0;

  while (changed && iterations < gridSize * gridSize) {
    changed = false;
    iterations += 1;

    const nextRows = rowDomains.map((domain) =>
      domain.filter((pattern, row) =>
        pattern.every((dot, column) =>
          columnDomains[column].some((columnPattern) => columnPattern[row] === dot),
        ),
      ),
    );
    if (nextRows.some((domain, index) => domain.length !== rowDomains[index].length)) {
      changed = true;
    }
    rowDomains = nextRows;

    const nextColumns = columnDomains.map((domain) =>
      domain.filter((pattern, column) =>
        pattern.every((dot, row) =>
          rowDomains[row].some((rowPattern) => rowPattern[column] === dot),
        ),
      ),
    );
    if (
      nextColumns.some((domain, index) => domain.length !== columnDomains[index].length)
    ) {
      changed = true;
    }
    columnDomains = nextColumns;

    const uniqueRows = removeDuplicateCandidates(rowDomains);
    const uniqueColumns = removeDuplicateCandidates(columnDomains);
    if (
      uniqueRows.some((domain, index) => domain.length !== rowDomains[index].length) ||
      uniqueColumns.some((domain, index) => domain.length !== columnDomains[index].length)
    ) {
      changed = true;
    }
    rowDomains = uniqueRows;
    columnDomains = uniqueColumns;
  }

  const endingCandidateCount =
    rowDomains.reduce((count, domain) => count + domain.length, 0) +
    columnDomains.reduce((count, domain) => count + domain.length, 0);
  return {
    assignments: getForcedAssignments(rowDomains, columnDomains),
    eliminations: startingCandidateCount - endingCandidateCount,
  };
}

function applyAssignments(grid, assignments) {
  let applied = 0;
  for (const { row, column, value } of assignments) {
    if (grid[row][column] === null) {
      grid[row][column] = value;
      applied += 1;
    } else if (grid[row][column] !== value) {
      throw new Error("Conflicting deductions; puzzle clues are inconsistent.");
    }
  }
  return applied;
}

function findNextHumanHint(puzzle) {
  const gridSize = Array.isArray(puzzle) ? puzzle.length : 0;
  if (
    !Array.isArray(puzzle) ||
    !DIFFICULTY_GRID_SIZES.has(gridSize) ||
    puzzle.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== gridSize ||
        row.some((dot) => dot !== 0 && dot !== 1 && dot !== null),
    )
  ) {
    throw new TypeError("Puzzle must be a 6x6, 8x8, or 10x10 grid containing only 0, 1, or null.");
  }

  const grid = puzzle.map((row) => [...row]);
  const deductions = [
    ["three-in-a-row", () => findDirectDeductions(grid, "three-in-a-row")],
    ["row-column-balancing", () => findDirectDeductions(grid, "row-column-balancing")],
    ["avoid-triples", () => findDirectDeductions(grid, "avoid-triples")],
    ["duplicate-prevention", () => findDuplicatePreventionDeductions(grid)],
    ["interdependent-deductions", () => findInterdependentDeductions(grid)],
  ];

  for (const [strategyId, findDeductions] of deductions) {
    const result = findDeductions();
    const assignments = Array.isArray(result) ? result : result.assignments;
    const assignment = assignments.find(
      ({ row, column }) => grid[row][column] === null,
    );
    if (!assignment) continue;

    const strategy = DIFFICULTY_STRATEGIES.find(({ id }) => id === strategyId);
    const duplicateLine =
      strategyId === "duplicate-prevention" && !Array.isArray(result)
        ? result.duplicateLines.find(
            (line) =>
              line.row === assignment.row && line.column === assignment.column,
          )
        : null;
    return {
      row: assignment.row,
      column: assignment.column,
      value: assignment.value,
      strategy,
      duplicateLine,
    };
  }

  return null;
}

function getDifficultyLevel(techniques, score, gridSize) {
  if (techniques.some((technique) => technique.uses > 0 && technique.level === "Hard")) {
    return "Hard";
  }
  const scaledHardScore = HARD_DIFFICULTY_SCORE * (gridSize * gridSize / 36);
  if (score >= scaledHardScore) return "Hard";
  if (techniques.some((technique) => technique.uses > 0 && technique.level === "Medium")) {
    return "Medium";
  }
  return "Easy";
}

function getTechniqueTally(tally, gridSize) {
  return DIFFICULTY_STRATEGIES.map((strategy) => ({
    ...strategy,
    level:
      strategy.id === "duplicate-prevention" && gridSize > 6
        ? "Medium"
        : strategy.level,
    uses: tally.has(strategy.id) ? tally.get(strategy.id).uses : 0,
    deductions: tally.has(strategy.id) ? tally.get(strategy.id).deductions : 0,
    eliminations: tally.has(strategy.id) ? tally.get(strategy.id).eliminations || 0 : 0,
  }));
}

function assessDifficulty(puzzle) {
  const gridSize = Array.isArray(puzzle) ? puzzle.length : 0;
  if (
    !Array.isArray(puzzle) ||
    !DIFFICULTY_GRID_SIZES.has(gridSize) ||
    puzzle.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== gridSize ||
        row.some((dot) => dot !== 0 && dot !== 1 && dot !== null),
    )
  ) {
    throw new TypeError("Puzzle must be a 6x6, 8x8, or 10x10 grid containing only 0, 1, or null.");
  }

  const originalPuzzle = puzzle.map((row) => [...row]);
  const grid = originalPuzzle.map((row) => [...row]);
  const tally = new Map();
  const deductions = [
    ["three-in-a-row", () => findDirectDeductions(grid, "three-in-a-row")],
    ["row-column-balancing", () => findDirectDeductions(grid, "row-column-balancing")],
    ["avoid-triples", () => findDirectDeductions(grid, "avoid-triples")],
    ["duplicate-prevention", () => findDuplicatePreventionDeductions(grid)],
    ["interdependent-deductions", () => findInterdependentDeductions(grid)],
  ];

  let remaining = grid.flat().filter((dot) => dot === null).length;
  while (remaining > 0) {
    let madeProgress = false;
    let interdependentResult = null;
    for (const [strategyId, findDeductions] of deductions) {
      const result = findDeductions();
      if (strategyId === "interdependent-deductions") {
        interdependentResult = result;
      }
      const assignments = Array.isArray(result) ? result : result.assignments;
      const applied = applyAssignments(grid, assignments);
      if (applied === 0) continue;

      const strategy = DIFFICULTY_STRATEGIES.find(({ id }) => id === strategyId);
      const record = tally.get(strategyId) || { ...strategy, uses: 0, deductions: 0 };
      record.uses += applied;
      record.deductions += applied;
      if (!Array.isArray(result)) record.eliminations = result.eliminations;
      tally.set(strategyId, record);
      remaining -= applied;
      madeProgress = true;
      break;
    }
    if (
      !madeProgress &&
      interdependentResult &&
      interdependentResult.eliminations > 0
    ) {
      const strategy = DIFFICULTY_STRATEGIES.find(
        ({ id }) => id === "interdependent-deductions",
      );
      tally.set(strategy.id, {
        ...strategy,
        uses: 1,
        deductions: 0,
        eliminations: interdependentResult.eliminations,
      });
    }
    if (!madeProgress) break;
  }

  const humanUnresolvedCells = remaining;
  const humanSolvable = humanUnresolvedCells === 0;
  const solverResult = solvePuzzleForDifficulty(originalPuzzle);
  if (remaining > 0) {
    const strategy = DIFFICULTY_STRATEGIES.find(({ id }) => id === "multiline-reasoning");
    tally.set(strategy.id, {
      ...strategy,
      uses: 1,
      deductions: solverResult.solutionCount === 1 ? remaining : 0,
    });
  }
  if (remaining > 0 && solverResult.solutionCount === 1 && solverResult.solution) {
    for (let row = 0; row < gridSize; row += 1) {
      for (let column = 0; column < gridSize; column += 1) {
        grid[row][column] = solverResult.solution[row][column];
      }
    }
    remaining = 0;
  }

  const techniques = getTechniqueTally(tally, gridSize);
  const score = techniques.reduce(
    (total, technique) => total + technique.points * technique.uses,
    0,
  );
  const percentage = Math.max(
    0,
    Math.min(100, Math.round((score / MAX_DIFFICULTY_SCORE) * 100)),
  );
  const level =
    solverResult.solutionCount === 0
      ? "Unsolvable"
      : getDifficultyLevel(techniques, score, gridSize);
  return {
    score,
    percentage,
    level,
    category: level === "Hard" ? "Hard" : "Normal",
    techniques,
    solutionCount: solverResult.solutionCount,
    solved: solverResult.solutionCount === 1 && remaining === 0,
    humanSolvable,
    solution: solverResult.solutionCount === 1 ? solverResult.solution : null,
    unresolvedCells: humanUnresolvedCells,
  };
}

if (typeof module !== "undefined") {
  module.exports = { assessDifficulty, findNextHumanHint };
}

if (typeof window !== "undefined") {
  window.assessDifficulty = assessDifficulty;
  window.findNextHumanHint = findNextHumanHint;
}


