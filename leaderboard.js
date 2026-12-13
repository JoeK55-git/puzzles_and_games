(function () {
  const STORAGE_KEY = "kings-takuzu-leaderboard-v1";
  const validGridSizes = new Set([6, 8, 10]);
  const validDifficulties = new Set(["Normal", "Hard"]);
  let entriesElement = null;
  let statusElement = null;
  let sizeFilter = null;
  let difficultyFilter = null;
  let clearButton = null;

  function formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function readEntries() {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (serialized === null) return [];

    const entries = JSON.parse(serialized);
    if (
      !Array.isArray(entries) ||
      entries.some(
        (entry) =>
          entry === null ||
          !Number.isInteger(entry.elapsedSeconds) ||
          entry.elapsedSeconds < 0 ||
          !validGridSizes.has(entry.gridSize) ||
          !validDifficulties.has(entry.difficulty) ||
          !Number.isFinite(entry.completedAt),
      )
    ) {
      throw new Error("Saved leaderboard data is invalid.");
    }

    return entries;
  }

  function showStorageError(error) {
    entriesElement.replaceChildren();
    statusElement.textContent =
      `Leaderboard unavailable: ${error instanceof Error ? error.message : String(error)}`;
  }

  function renderLeaderboard() {
    try {
      const selectedSize = sizeFilter.value;
      const selectedDifficulty = difficultyFilter.value;
      const entries = readEntries()
        .filter(
          (entry) =>
            (selectedSize === "all" || entry.gridSize === Number(selectedSize)) &&
            (selectedDifficulty === "all" ||
              entry.difficulty === selectedDifficulty),
        )
        .sort(
          (left, right) =>
            left.elapsedSeconds - right.elapsedSeconds ||
            right.completedAt - left.completedAt,
        );

      entriesElement.replaceChildren();
      statusElement.textContent = "";
      if (entries.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 3;
        cell.textContent = "No matching completions yet.";
        row.appendChild(cell);
        entriesElement.appendChild(row);
        return;
      }

      for (const entry of entries) {
        const row = document.createElement("tr");
        for (const value of [
          formatTime(entry.elapsedSeconds),
          `${entry.gridSize} × ${entry.gridSize}`,
          entry.difficulty,
        ]) {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        }
        entriesElement.appendChild(row);
      }
    } catch (error) {
      showStorageError(error);
    }
  }

  function recordCompletion(event) {
    const { elapsedSeconds, gridSize, difficulty } = event.detail || {};
    if (
      !Number.isInteger(elapsedSeconds) ||
      elapsedSeconds < 0 ||
      !validGridSizes.has(gridSize) ||
      !validDifficulties.has(difficulty)
    ) {
      showStorageError(new Error("Completion details are invalid."));
      return;
    }

    try {
      const entries = readEntries();
      entries.push({
        elapsedSeconds,
        gridSize,
        difficulty,
        completedAt: Date.now(),
      });
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      renderLeaderboard();
    } catch (error) {
      showStorageError(error);
    }
  }

  function clearLeaderboard() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      renderLeaderboard();
      statusElement.textContent = "Leaderboard cleared.";
    } catch (error) {
      showStorageError(error);
    }
  }

  function initializeLeaderboard() {
    entriesElement = document.getElementById("leaderboard-entries");
    statusElement = document.getElementById("leaderboard-status");
    sizeFilter = document.getElementById("leaderboard-size");
    difficultyFilter = document.getElementById("leaderboard-difficulty");
    clearButton = document.getElementById("leaderboard-clear");
    if (
      !entriesElement ||
      !statusElement ||
      !sizeFilter ||
      !difficultyFilter ||
      !clearButton
    ) {
      throw new Error("Leaderboard elements are missing.");
    }

    sizeFilter.addEventListener("change", renderLeaderboard);
    difficultyFilter.addEventListener("change", renderLeaderboard);
    clearButton.addEventListener("click", clearLeaderboard);
    document.addEventListener("puzzle-completed", recordCompletion);
    renderLeaderboard();
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", initializeLeaderboard);
  }
})();
