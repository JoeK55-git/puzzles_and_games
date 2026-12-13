// Allows interaction with empty puzzle cells without changing the original clues.
(function () {
  let startedAt = Date.now();
  let clockInterval = null;
  let incorrectTimeout = null;
  let activeHintCell = null;
  let activeHintLabel = "";
  let clockElement = null;
  let hintMessage = null;
  let puzzleSolved = false;
  const nextState = {
    empty: "black",
    black: "white",
    white: "empty",
  };

  function updateClock() {
    if (!clockElement) return;
    const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
    const minutes = Math.floor(elapsedSeconds / 60);
    const seconds = elapsedSeconds % 60;
    clockElement.textContent =
      `Time: ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function startClock() {
    clockElement = document.getElementById("elapsed-time");
    if (!clockElement) return;
    updateClock();
    clockInterval = setInterval(updateClock, 1000);
  }

  function resetClock() {
    startedAt = Date.now();
    updateClock();
    if (clockInterval === null) {
      clockInterval = setInterval(updateClock, 1000);
    }
  }

  function setDotState(dot, state) {
    dot.classList.remove("empty", "black", "white");
    dot.classList.add(state);
    dot.setAttribute("data-state", state);
    dot.setAttribute(
      "aria-label",
      state === "black"
        ? "Black dot, click to change it to white"
        : state === "white"
          ? "White dot, click to clear it"
          : "Empty square, click to place a black dot",
    );
  }

  function clearHint() {
    if (activeHintCell) {
      activeHintCell.classList.remove("hint-black", "hint-white");
      activeHintCell.setAttribute("aria-label", activeHintLabel);
      activeHintCell = null;
    }
    if (hintMessage) hintMessage.textContent = "";
  }

  function clearIncorrectTimeout() {
    if (incorrectTimeout !== null) {
      clearTimeout(incorrectTimeout);
      incorrectTimeout = null;
    }
  }

  function showHint(grid) {
    clearHint();
    const solution = grid.puzzleSolution;
    if (!Array.isArray(solution) || solution.length !== Number(grid.dataset.gridSize)) return;
    const gridSize = solution.length;

    const dots = Array.from(grid.children);
    let index = -1;
    let isCorrection = false;

    index = dots.findIndex((dot, dotIndex) => {
      if (dot.getAttribute("data-given") !== "false") return false;
      const row = Math.floor(dotIndex / gridSize);
      const column = dotIndex % gridSize;
      const state = dot.getAttribute("data-state");
      if (state === "empty") return false;
      const expected = solution[row][column] === 1 ? "black" : "white";
      return state !== expected;
    });
    isCorrection = index !== -1;

    if (index === -1) {
      const puzzle = Array.from({ length: gridSize }, (_, row) =>
        Array.from({ length: gridSize }, (_, column) => {
          const dot = dots[row * gridSize + column];
          if (dot.getAttribute("data-given") === "true") {
            return solution[row][column];
          }
          const state = dot.getAttribute("data-state");
          return state === "black" ? 1 : state === "white" ? 0 : null;
        }),
      );

      if (typeof window.findNextHumanHint === "function") {
        const hint = window.findNextHumanHint(puzzle);
        if (hint) {
          index = hint.row * gridSize + hint.column;
          activeHintCell = dots[index];
          activeHintLabel = activeHintCell.getAttribute("aria-label");
          const colour = hint.value === 1 ? "black" : "white";
          activeHintCell.classList.add(`hint-${colour}`);
          activeHintCell.setAttribute(
            "aria-label",
            `Hint: ${colour} dot at row ${hint.row + 1}, column ${hint.column + 1}. ${hint.strategy.name}`,
          );
          hintMessage.textContent =
            `Next step — ${hint.strategy.name}: ${hint.strategy.method} ` +
            `This determines row ${hint.row + 1}, column ${hint.column + 1} as ${colour}.`;
          if (hint.duplicateLine) {
            const { direction, lineIndex } = hint.duplicateLine;
            hintMessage.textContent =
              `Next step — Duplicate prevention: This completes row ${hint.row + 1}, ` +
              `column ${hint.column + 1} as ${colour}, preventing a duplicate ` +
              `${direction} ${lineIndex + 1}.`;
          }
          return;
        }
      }

      hintMessage.textContent =
        "No direct human deduction is available. Try searching across the whole grid.";
      return;
    }

    const row = Math.floor(index / gridSize);
    const column = index % gridSize;
    const colour = solution[row][column] === 1 ? "black" : "white";
    activeHintCell = dots[index];
    activeHintLabel = activeHintCell.getAttribute("aria-label");
    activeHintCell.classList.add(`hint-${colour}`);
    activeHintCell.setAttribute(
      "aria-label",
      `Hint: ${colour} dot at row ${row + 1}, column ${column + 1}`,
    );
    hintMessage.textContent =
      `${isCorrection ? "Correction" : "Next cell"}: ${colour} dot at row ${row + 1}, column ${column + 1}.`;
  }

  function canCycleDot(dot) {
    return (
      !puzzleSolved &&
      dot.getAttribute("data-given") === "false" &&
      Boolean(nextState[dot.getAttribute("data-state")])
    );
  }

  function cycleDot(dot) {
    if (!canCycleDot(dot)) return;

    const state = dot.getAttribute("data-state");
    const next = nextState[state];
    setDotState(dot, next);
  }

  function checkPuzzle(grid, resetButton, hintButton) {
    clearIncorrectTimeout();
    const solution = grid.puzzleSolution;
    if (!Array.isArray(solution) || solution.length !== Number(grid.dataset.gridSize)) return;
    const gridSize = solution.length;

    const dots = Array.from(grid.children);
    const isComplete = dots.every((dot) => dot.getAttribute("data-state") !== "empty");
    grid.classList.remove("solved", "incorrect");
    if (!isComplete) return;

    const isCorrect = dots.every((dot, index) => {
      const row = Math.floor(index / gridSize);
      const column = index % gridSize;
      const expectedState = solution[row][column] === 1 ? "black" : "white";
      return dot.getAttribute("data-state") === expectedState;
    });

    if (isCorrect) {
      grid.classList.add("solved");
      puzzleSolved = true;
      if (clockInterval !== null) {
        clearInterval(clockInterval);
        clockInterval = null;
      }
      resetButton.disabled = true;
      hintButton.disabled = true;
      document.dispatchEvent(
        new CustomEvent("puzzle-completed", {
          detail: {
            elapsedSeconds: Math.floor((Date.now() - startedAt) / 1000),
            gridSize,
            difficulty: grid.dataset.difficulty,
          },
        }),
      );
      return;
    }

    incorrectTimeout = setTimeout(() => {
      incorrectTimeout = null;
      const currentDots = Array.from(grid.children);
      const stillComplete = currentDots.every(
        (dot) => dot.getAttribute("data-state") !== "empty",
      );
      const stillIncorrect = currentDots.some((dot, index) => {
        const row = Math.floor(index / gridSize);
        const column = index % gridSize;
        const expectedState = solution[row][column] === 1 ? "black" : "white";
        return dot.getAttribute("data-state") !== expectedState;
      });
      if (stillComplete && stillIncorrect) grid.classList.add("incorrect");
    }, 3000);
  }

  function initializeInteractions() {
    const grid = document.getElementById("dot-grid");
    if (!grid) return;

    let resetButton = document.getElementById("reset-puzzle");
    if (!resetButton) {
      resetButton = document.createElement("button");
      resetButton.id = "reset-puzzle";
      resetButton.type = "button";
      resetButton.textContent = "Reset";
      resetButton.setAttribute("aria-label", "Reset puzzle");
      resetButton.hidden = true;
      grid.parentNode.insertBefore(resetButton, grid.nextSibling);
    }

    let hintButton = document.getElementById("hint-puzzle");
    if (!hintButton) {
      hintButton = document.createElement("button");
      hintButton.id = "hint-puzzle";
      hintButton.type = "button";
      hintButton.textContent = "Hint";
      hintButton.setAttribute("aria-label", "Show a hint");
      hintButton.hidden = true;
      grid.parentNode.insertBefore(hintButton, resetButton.nextSibling);
    }

    hintMessage = document.getElementById("hint-message");
    if (!hintMessage) {
      hintMessage = document.createElement("p");
      hintMessage.id = "hint-message";
      hintMessage.setAttribute("role", "status");
      grid.parentNode.insertBefore(hintMessage, hintButton.nextSibling);
    }

    resetButton.addEventListener("click", () => {
      if (puzzleSolved) return;
      clearHint();
      for (const dot of grid.children) {
        if (dot.getAttribute("data-given") === "false") {
          setDotState(dot, "empty");
        }
      }
      checkPuzzle(grid, resetButton, hintButton);
    });

    hintButton.addEventListener("click", () => showHint(grid));

    document.addEventListener("puzzle-generated", () => {
      clearIncorrectTimeout();
      clearHint();
      puzzleSolved = false;
      grid.classList.remove("solved", "incorrect");
      resetButton.disabled = false;
      resetButton.hidden = false;
      hintButton.disabled = false;
      hintButton.hidden = false;
      resetClock();
    });

    grid.addEventListener("click", (event) => {
      if (event.target.classList.contains("dot") && canCycleDot(event.target)) {
        clearHint();
        cycleDot(event.target);
        checkPuzzle(grid, resetButton, hintButton);
      }
    });

    grid.addEventListener("keydown", (event) => {
      if (
        event.target.classList.contains("dot") &&
        (event.key === "Enter" || event.key === " ")
      ) {
        event.preventDefault();
        if (!canCycleDot(event.target)) return;
        clearHint();
        cycleDot(event.target);
        checkPuzzle(grid, resetButton, hintButton);
      }
    });
  }

  if (typeof document !== "undefined") {
    startClock();
    document.addEventListener("DOMContentLoaded", initializeInteractions);
  }
})();
