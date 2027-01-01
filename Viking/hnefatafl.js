const HNEFATAFL_TERRAIN = [
  "HLLDDDDDLLH",
  "LLLLLDLLLLL",
  "LLLLLLLLLLL",
  "DLLLLDLLLLD",
  "DLLLDDDLLLD",
  "DDLDDHDDLDD",
  "DLLLDDDLLLD",
  "DLLLLDLLLLD",
  "LLLLLLLLLLL",
  "LLLLLDLLLLL",
  "HLLDDDDDLLH",
];

const HNEFATAFL_INITIAL_PIECES = [
  "XXXBBBBBXXX",
  "XXXXXBXXXXX",
  "XXXXXXXXXXX",
  "BXXXXWXXXXB",
  "BXXXWWWXXXB",
  "BBXWWKWWXBB",
  "BXXXWWWXXXB",
  "BXXXXWXXXXB",
  "XXXXXXXXXXX",
  "XXXXXBXXXXX",
  "XXXBBBBBXXX",
];

function initializeHnefataflGame() {
  const BOARD_SIZE = 11;
  const DIRECTIONS = [
    { row: -1, column: 0 },
    { row: 1, column: 0 },
    { row: 0, column: -1 },
    { row: 0, column: 1 },
  ];
  const CPU_DIFFICULTIES = {
    easy: { label: "Easy", searchDepth: 1 },
    medium: { label: "Medium", searchDepth: 3 },
    hard: { label: "Hard", searchDepth: 5 },
  };
  const board = document.getElementById("hnefatafl-board");
  const turnDisplay = document.getElementById("hnefatafl-turn");
  const messageDisplay = document.getElementById("hnefatafl-message");
  const darkCaptureDisplay = document.getElementById("dark-capture-count");
  const lightCaptureDisplay = document.getElementById("light-capture-count");
  const darkCaptureBox = document.getElementById("dark-captures");
  const lightCaptureBox = document.getElementById("light-captures");
  const gameOverOverlay = document.getElementById("hnefatafl-game-over");
  const winnerDisplay = document.getElementById("hnefatafl-winner");
  const resetButton = document.getElementById("hnefatafl-reset");
  const startOverlay = document.getElementById("hnefatafl-start-overlay");
  const startOptions = document.getElementById("hnefatafl-start-options");
  const localStartButton = document.getElementById("hnefatafl-local-start");
  const cpuChoiceButton = document.getElementById("hnefatafl-cpu-choice");
  const cpuDifficultyChoice = document.getElementById("hnefatafl-cpu-difficulty-choice");
  const cpuSideMessage = document.getElementById("hnefatafl-cpu-side-message");
  const cpuEasyButton = document.getElementById("hnefatafl-cpu-easy");
  const cpuMediumButton = document.getElementById("hnefatafl-cpu-medium");
  const cpuHardButton = document.getElementById("hnefatafl-cpu-hard");
  const cpuBackButton = document.getElementById("hnefatafl-cpu-back");
  const rewindButton = document.getElementById("hnefatafl-rewind");
  const forwardButton = document.getElementById("hnefatafl-forward");
  const returnLiveButton = document.getElementById("hnefatafl-return-live");

  if (
    !board ||
    !turnDisplay ||
    !messageDisplay ||
    !darkCaptureDisplay ||
    !lightCaptureDisplay ||
    !darkCaptureBox ||
    !lightCaptureBox ||
    !gameOverOverlay ||
    !winnerDisplay ||
    !resetButton ||
    !startOverlay ||
    !startOptions ||
    !localStartButton ||
    !cpuChoiceButton ||
    !cpuDifficultyChoice ||
    !cpuSideMessage ||
    !cpuEasyButton ||
    !cpuMediumButton ||
    !cpuHardButton ||
    !cpuBackButton ||
    !rewindButton ||
    !forwardButton ||
    !returnLiveButton
  ) {
    throw new Error("Hnefatafl game elements are missing.");
  }
  if (
    typeof VikingCPU === "undefined" ||
    typeof VikingCPU.evaluate !== "function" ||
    typeof VikingCPU.chooseMoves !== "function" ||
    typeof VikingCPU.selectMove !== "function"
  ) {
    throw new Error("VikingCPU evaluator is missing.");
  }

  if (
    HNEFATAFL_TERRAIN.length !== BOARD_SIZE ||
    HNEFATAFL_INITIAL_PIECES.length !== BOARD_SIZE ||
    HNEFATAFL_TERRAIN.some((row) => row.length !== BOARD_SIZE) ||
    HNEFATAFL_INITIAL_PIECES.some((row) => row.length !== BOARD_SIZE) ||
    HNEFATAFL_INITIAL_PIECES.join("").split("K").length !== 2
  ) {
    throw new Error("Hnefatafl board layout must contain one king on an 11 by 11 board.");
  }

  const pieces = HNEFATAFL_INITIAL_PIECES.map((row) => row.split(""));
  const captures = { dark: 0, light: 0 };
  let currentTurn = "dark";
  let selectedSquare = null;
  let activeSquare = { row: 0, column: 0 };
  let gameOver = false;
  let winner = null;
  let gameStarted = false;
  let gameMode = "local";
  let humanSide = null;
  let cpuSide = null;
  let cpuDifficulty = "medium";
  let cpuThinking = false;
  let cpuWorker = null;
  let moveHistory = [];
  let historyIndex = -1;
  let isReviewing = false;
  let reviewedMoveIndex = null;
  let message = "Select a dark piece, then choose its destination.";

  if (typeof Worker === "function") {
    try {
      cpuWorker = new Worker("VikingCPU.js");
    } catch (error) {
      console.error("Could not start the VikingCPU worker; using main-thread search.", error);
    }
  }

  board.setAttribute("inert", "");
  board.setAttribute("aria-hidden", "true");

  function isOnBoard(row, column) {
    return row >= 0 && row < BOARD_SIZE && column >= 0 && column < BOARD_SIZE;
  }

  function getPieceSide(piece) {
    if (piece === "B") return "dark";
    if (piece === "W" || piece === "K") return "light";
    return null;
  }

  function getLegalMoves(row, column) {
    const piece = pieces[row][column];
    if (!piece || getPieceSide(piece) !== currentTurn) return [];

    const moves = [];
    for (const direction of DIRECTIONS) {
      let nextRow = row + direction.row;
      let nextColumn = column + direction.column;

      while (isOnBoard(nextRow, nextColumn) && pieces[nextRow][nextColumn] === "X") {
        if (HNEFATAFL_TERRAIN[nextRow][nextColumn] !== "H" || piece === "K") {
          moves.push({ row: nextRow, column: nextColumn });
        }
        nextRow += direction.row;
        nextColumn += direction.column;
      }
    }

    return moves;
  }

  function hasCapturingSupport(row, column, side) {
    if (!isOnBoard(row, column)) return false;
    return (
      (HNEFATAFL_TERRAIN[row][column] === "H" && pieces[row][column] !== "K") ||
      getPieceSide(pieces[row][column]) === side
    );
  }

  function isKingSurroundedForCapture(row, column) {
    let darkSides = 0;
    let hashedSides = 0;

    for (const { row: rowOffset, column: columnOffset } of DIRECTIONS) {
      const adjacentRow = row + rowOffset;
      const adjacentColumn = column + columnOffset;
      if (!isOnBoard(adjacentRow, adjacentColumn)) return false;

      if (pieces[adjacentRow][adjacentColumn] === "B") {
        darkSides += 1;
      } else if (HNEFATAFL_TERRAIN[adjacentRow][adjacentColumn] === "H") {
        hashedSides += 1;
      } else {
        return false;
      }
    }

    return darkSides === 4 || (darkSides === 3 && hashedSides === 1);
  }

  function findKingPosition() {
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let column = 0; column < BOARD_SIZE; column += 1) {
        if (pieces[row][column] === "K") return { row, column };
      }
    }

    return null;
  }

  function captureSurroundedPieces(row, column, movingSide) {
    const captured = [];

    for (const direction of DIRECTIONS) {
      const enemyRow = row + direction.row;
      const enemyColumn = column + direction.column;
      if (!isOnBoard(enemyRow, enemyColumn)) continue;

      const enemyPiece = pieces[enemyRow][enemyColumn];
      const enemySide = getPieceSide(enemyPiece);
      if (!enemySide || enemySide === movingSide) continue;

      if (enemyPiece === "K") continue;

      const supportRow = enemyRow + direction.row;
      const supportColumn = enemyColumn + direction.column;
      if (hasCapturingSupport(supportRow, supportColumn, movingSide)) {
        captured.push({ row: enemyRow, column: enemyColumn, piece: enemyPiece });
      }
    }

    for (const piece of captured) {
      pieces[piece.row][piece.column] = "X";
      captures[getPieceSide(piece.piece)] += 1;
    }

    return captured;
  }

  function isCorner(row, column) {
    return (
      (row === 0 || row === BOARD_SIZE - 1) &&
      (column === 0 || column === BOARD_SIZE - 1)
    );
  }

  function recordPosition(lastMove = null) {
    moveHistory = moveHistory.slice(0, historyIndex + 1);
    moveHistory.push({
      pieces: pieces.map((row) => [...row]),
      captures: { ...captures },
      currentTurn,
      gameOver,
      winner,
      message,
      activeSquare: { ...activeSquare },
      lastMove,
    });
    historyIndex = moveHistory.length - 1;
  }

  function restorePosition(position) {
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      pieces[row] = [...position.pieces[row]];
    }
    captures.dark = position.captures.dark;
    captures.light = position.captures.light;
    currentTurn = position.currentTurn;
    gameOver = position.gameOver;
    winner = position.winner;
    message = position.message;
    activeSquare = { ...position.activeSquare };
    selectedSquare = null;
  }

  function getReviewMessage() {
    const positionAfterMove = moveHistory[reviewedMoveIndex];
    const reviewedMove = positionAfterMove?.lastMove;
    if (!reviewedMove) {
      return "Review mode: no move is available here. Board moves are disabled.";
    }

    const sideName = reviewedMove.side === "dark" ? "Dark" : "Light";
    const captureNote = reviewedMove.capturedCount
      ? ` Captured ${reviewedMove.capturedCount} piece${
          reviewedMove.capturedCount === 1 ? "" : "s"
        }.`
      : "";
    return `Reviewing move ${reviewedMoveIndex} of ${
      moveHistory.length - 1
    }: ${sideName} moved from row ${reviewedMove.fromRow + 1}, column ${
      reviewedMove.fromColumn + 1
    } to row ${reviewedMove.toRow + 1}, column ${
      reviewedMove.toColumn + 1
    }.${captureNote} Board moves are disabled.`;
  }

  function renderStatus() {
    const sideName = currentTurn === "dark" ? "Dark" : "Light";
    const selectingCpuDifficulty = !cpuDifficultyChoice.hidden;
    turnDisplay.textContent = !gameStarted
      ? selectingCpuDifficulty
        ? "Choose CPU difficulty"
        : "Choose a game mode"
      : isReviewing
        ? `Reviewing move ${historyIndex + 1} of ${moveHistory.length - 1}`
        : gameOver
          ? `${winner === "dark" ? "Dark" : "Light"} wins`
          : `${sideName} to move${
              gameMode === "cpu"
                ? currentTurn === cpuSide
                  ? ` (CPU: ${CPU_DIFFICULTIES[cpuDifficulty].label})`
                  : " (You)"
                : ""
            }`;
    messageDisplay.textContent = !gameStarted
      ? selectingCpuDifficulty
        ? "Choose a difficulty to begin."
        : "Choose a game mode to begin."
      : isReviewing
        ? getReviewMessage()
        : message;
    darkCaptureDisplay.textContent = `x${captures.dark}`;
    lightCaptureDisplay.textContent = `x${captures.light}`;
    darkCaptureBox.setAttribute("aria-label", `Dark pieces taken: ${captures.dark}`);
    lightCaptureBox.setAttribute("aria-label", `White pieces taken: ${captures.light}`);
    gameOverOverlay.hidden = !gameOver || isReviewing;
    startOverlay.hidden = gameStarted;
    rewindButton.disabled =
      !gameStarted || historyIndex <= 0 || cpuThinking;
    forwardButton.disabled =
      !isReviewing || historyIndex >= moveHistory.length - 1 || cpuThinking;
    returnLiveButton.hidden = !isReviewing;
    winnerDisplay.textContent = gameOver
      ? `${winner === "dark" ? "Dark" : "Light"} wins!`
      : "";
  }

  function renderBoard(restoreFocus) {
    const reviewedMove = isReviewing
      ? moveHistory[reviewedMoveIndex]?.lastMove
      : null;
    const legalDestinations = new Set(
      selectedSquare
        ? getLegalMoves(selectedSquare.row, selectedSquare.column).map(
            (move) => `${move.row},${move.column}`,
          )
        : [],
    );

    board.replaceChildren();
    const boardDisabled = !gameStarted || gameOver || cpuThinking || isReviewing;
    board.classList.toggle("game-finished", boardDisabled);
    board.setAttribute("aria-disabled", String(boardDisabled));
    if (!gameStarted || (gameOver && !isReviewing) || cpuThinking) {
      board.setAttribute("inert", "");
    } else {
      board.removeAttribute("inert");
    }

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let column = 0; column < BOARD_SIZE; column += 1) {
        const terrain = HNEFATAFL_TERRAIN[row][column];
        const piece = pieces[row][column];
        const side = getPieceSide(piece);
        const isKing = piece === "K";
        const isSelected =
          selectedSquare?.row === row && selectedSquare?.column === column;
        const isLegalDestination = legalDestinations.has(`${row},${column}`);
        const isReviewedMoveSource =
          reviewedMove?.fromRow === row && reviewedMove?.fromColumn === column;
        const isReviewedMoveDestination =
          reviewedMove?.toRow === row && reviewedMove?.toColumn === column;
        const terrainName = terrain === "H" ? "hashed" : terrain === "D" ? "dark" : "light";
        const pieceName = isKing
          ? "king"
          : side === "light"
            ? "white piece"
            : side === "dark"
              ? "dark piece"
              : "empty";
        const cell = document.createElement("div");

        cell.className = `hnefatafl-cell terrain-${terrainName}`;
        if (isSelected) cell.classList.add("is-selected");
        if (isLegalDestination) cell.classList.add("is-legal-destination");
        if (isReviewedMoveSource) cell.classList.add("is-review-source");
        if (isReviewedMoveDestination) cell.classList.add("is-review-destination");
        cell.dataset.row = String(row);
        cell.dataset.column = String(column);
        cell.tabIndex =
          activeSquare.row === row && activeSquare.column === column ? 0 : -1;
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-rowindex", String(row + 1));
        cell.setAttribute("aria-colindex", String(column + 1));
        cell.setAttribute("aria-selected", String(isSelected));
        cell.setAttribute(
          "aria-label",
          `Row ${row + 1}, column ${column + 1}: ${terrainName} square, ${pieceName}${
            isLegalDestination ? ", legal destination" : ""
          }${isReviewedMoveSource ? ", source of reviewed move" : ""}${
            isReviewedMoveDestination ? ", destination of reviewed move" : ""
          }`,
        );

        if (piece !== "X") {
          const pieceElement = document.createElement("span");
          pieceElement.className =
            side === "light"
              ? `hnefatafl-piece piece-white${isKing ? " piece-king" : ""}`
              : "hnefatafl-piece piece-black";
          pieceElement.setAttribute("aria-hidden", "true");
          cell.appendChild(pieceElement);
        }

        board.appendChild(cell);
      }
    }

    renderStatus();
    if (gameOver && !isReviewing) {
      resetButton.focus();
    } else if (restoreFocus) {
      board
        .querySelector(
          `[data-row="${activeSquare.row}"][data-column="${activeSquare.column}"]`,
        )
        ?.focus();
    }
  }

  function finishGame(side, resultMessage) {
    gameOver = true;
    winner = side;
    selectedSquare = null;
    message = resultMessage;
  }

  function makeMove(fromRow, fromColumn, toRow, toColumn, restoreFocus) {
    const movingPiece = pieces[fromRow][fromColumn];
    const movingSide = getPieceSide(movingPiece);
    pieces[toRow][toColumn] = movingPiece;
    pieces[fromRow][fromColumn] = "X";
    selectedSquare = null;
    activeSquare = { row: toRow, column: toColumn };

    const captured = captureSurroundedPieces(toRow, toColumn, movingSide);
    const kingPosition = findKingPosition();
    const kingCaptured =
      movingSide === "dark" &&
      kingPosition !== null &&
      isKingSurroundedForCapture(kingPosition.row, kingPosition.column);

    if (kingCaptured) {
      pieces[kingPosition.row][kingPosition.column] = "X";
      captures.light += 1;
    }

    if (kingCaptured) {
      finishGame("dark", "The king has been captured. Dark wins.");
    } else if (movingPiece === "K" && isCorner(toRow, toColumn)) {
      finishGame("light", "The king reached a corner. Light wins.");
    } else {
      currentTurn = movingSide === "dark" ? "light" : "dark";
      message = captured.length
        ? `Captured ${captured.length} ${getPieceSide(captured[0].piece)} piece${
            captured.length === 1 ? "" : "s"
          }.`
        : gameMode === "cpu" && movingSide === cpuSide
          ? "VikingCPU moved. Your turn."
          : "Move complete.";
    }

    recordPosition({
      side: movingSide,
      piece: movingPiece,
      fromRow,
      fromColumn,
      toRow,
      toColumn,
      capturedCount: captured.length + (kingCaptured ? 1 : 0),
    });
    renderBoard(restoreFocus);
    scheduleCpuMove();
  }

  function handleCellAction(row, column, restoreFocus) {
    if (
      !gameStarted ||
      gameOver ||
      cpuThinking ||
      isReviewing ||
      currentTurn === cpuSide
    ) {
      return;
    }

    const piece = pieces[row][column];
    const side = getPieceSide(piece);

    if (
      selectedSquare?.row === row &&
      selectedSquare?.column === column
    ) {
      selectedSquare = null;
      message = "Selection cleared. Select a piece to move.";
      renderBoard(restoreFocus);
      return;
    }

    if (side === currentTurn) {
      selectedSquare = { row, column };
      message = `Selected ${piece === "K" ? "the king" : `a ${side} piece`} at row ${
        row + 1
      }, column ${column + 1}. Choose a highlighted square.`;
      renderBoard(restoreFocus);
      return;
    }

    if (!selectedSquare) {
      message =
        side && side !== currentTurn
          ? `It is ${currentTurn}'s turn. Select a ${currentTurn} piece.`
          : `Select a ${currentTurn} piece to move.`;
      renderBoard(restoreFocus);
      return;
    }

    const isLegalDestination = getLegalMoves(
      selectedSquare.row,
      selectedSquare.column,
    ).some((move) => move.row === row && move.column === column);

    if (piece !== "X" || !isLegalDestination) {
      message = "That is not a legal move. Choose an empty highlighted square.";
      renderBoard(restoreFocus);
      return;
    }

    makeMove(
      selectedSquare.row,
      selectedSquare.column,
      row,
      column,
      restoreFocus,
    );
  }

  board.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const cell = event.target.closest(".hnefatafl-cell");
    if (!cell || !board.contains(cell)) return;

    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    activeSquare = { row, column };
    handleCellAction(row, column, false);
  });

  board.addEventListener("keydown", (event) => {
    if (!(event.target instanceof Element)) return;
    const cell = event.target.closest(".hnefatafl-cell");
    if (!cell || !board.contains(cell)) return;
    if (
      !gameStarted ||
      gameOver ||
      cpuThinking ||
      isReviewing ||
      currentTurn === cpuSide
    ) {
      return;
    }

    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    const offsets = {
      ArrowUp: { row: -1, column: 0 },
      ArrowDown: { row: 1, column: 0 },
      ArrowLeft: { row: 0, column: -1 },
      ArrowRight: { row: 0, column: 1 },
    };

    if (offsets[event.key]) {
      event.preventDefault();
      activeSquare = {
        row: Math.max(0, Math.min(BOARD_SIZE - 1, row + offsets[event.key].row)),
        column: Math.max(
          0,
          Math.min(BOARD_SIZE - 1, column + offsets[event.key].column),
        ),
      };
      renderBoard(true);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activeSquare = { row, column };
      handleCellAction(row, column, true);
    }
  });

  resetButton.addEventListener("click", () => {
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      pieces[row] = HNEFATAFL_INITIAL_PIECES[row].split("");
    }
    captures.dark = 0;
    captures.light = 0;
    currentTurn = "dark";
    selectedSquare = null;
    activeSquare = { row: 0, column: 0 };
    gameOver = false;
    winner = null;
    cpuThinking = false;
    isReviewing = false;
    reviewedMoveIndex = null;
    moveHistory = [];
    historyIndex = -1;
    message =
      gameMode === "cpu" && humanSide
        ? `You are ${humanSide === "dark" ? "Dark" : "Light"}. VikingCPU (${
            CPU_DIFFICULTIES[cpuDifficulty].label
          }) is ${cpuSide === "dark" ? "Dark" : "Light"}.`
        : "Select a dark piece, then choose its destination.";
    recordPosition();
    renderBoard(true);
    scheduleCpuMove();
  });

  function scheduleCpuMove() {
    if (
      !gameStarted ||
      gameOver ||
      isReviewing ||
      gameMode !== "cpu" ||
      currentTurn !== cpuSide ||
      cpuThinking
    ) {
      return;
    }

    cpuThinking = true;
    selectedSquare = null;
    message = `VikingCPU (${CPU_DIFFICULTIES[cpuDifficulty].label}) is thinking...`;
    renderBoard(false);
    if (cpuWorker) {
      cpuWorker.postMessage({
        board: pieces,
        side: cpuSide,
        terrain: HNEFATAFL_TERRAIN,
        searchDepth: CPU_DIFFICULTIES[cpuDifficulty].searchDepth,
      });
    } else {
      window.setTimeout(() => {
        const rankedMoves = VikingCPU.chooseMoves(
          pieces,
          cpuSide,
          HNEFATAFL_TERRAIN,
          CPU_DIFFICULTIES[cpuDifficulty].searchDepth,
        );
        completeCpuMove(VikingCPU.selectMove(rankedMoves, cpuDifficulty));
      }, 20);
    }
  }

  function completeCpuMove(move) {
    if (!gameStarted || gameOver || currentTurn !== cpuSide) return;
    cpuThinking = false;
    if (!move) {
      message = "VikingCPU has no legal move.";
      renderBoard(true);
      return;
    }
    makeMove(move.fromRow, move.fromColumn, move.toRow, move.toColumn, true);
  }

  if (cpuWorker) {
    cpuWorker.addEventListener("message", (event) => {
      const rankedMoves = event.data.moves || (event.data.move ? [event.data.move] : []);
      completeCpuMove(VikingCPU.selectMove(rankedMoves, cpuDifficulty));
    });
    cpuWorker.addEventListener("error", (event) => {
      cpuThinking = false;
      message = `VikingCPU search failed: ${event.message}`;
      console.error("VikingCPU worker failed.", event);
      renderBoard(true);
    });
  }

  function startGame(mode) {
    gameMode = mode;
    gameStarted = true;
    cpuThinking = false;
    isReviewing = false;
    reviewedMoveIndex = null;
    moveHistory = [];
    historyIndex = -1;
    startOverlay.hidden = true;
    board.removeAttribute("inert");
    board.removeAttribute("aria-hidden");
    message =
      gameMode === "cpu"
        ? `You are ${humanSide === "dark" ? "Dark" : "Light"}. VikingCPU (${
            CPU_DIFFICULTIES[cpuDifficulty].label
          }) is ${cpuSide === "dark" ? "Dark" : "Light"}.`
        : "Select a dark piece, then choose its destination.";
    recordPosition();
    renderBoard(false);
    board
      .querySelector(
        `[data-row="${activeSquare.row}"][data-column="${activeSquare.column}"]`,
      )
      ?.focus();
    scheduleCpuMove();
  }

  localStartButton.addEventListener("click", () => {
    humanSide = null;
    cpuSide = null;
    startGame("local");
  });

  cpuChoiceButton.addEventListener("click", () => {
    humanSide = Math.random() < 0.5 ? "dark" : "light";
    cpuSide = humanSide === "dark" ? "light" : "dark";
    cpuSideMessage.textContent = `You will play ${
      humanSide === "dark" ? "Dark" : "Light"
    }. VikingCPU will play ${cpuSide === "dark" ? "Dark" : "Light"}. Choose a difficulty.`;
    startOptions.hidden = true;
    cpuDifficultyChoice.hidden = false;
    startOverlay.setAttribute("aria-labelledby", "hnefatafl-cpu-difficulty-title");
    renderStatus();
    cpuEasyButton.focus();
  });

  cpuBackButton.addEventListener("click", () => {
    cpuDifficultyChoice.hidden = true;
    startOptions.hidden = false;
    humanSide = null;
    cpuSide = null;
    startOverlay.setAttribute("aria-labelledby", "hnefatafl-start-title");
    renderStatus();
    cpuChoiceButton.focus();
  });

  cpuEasyButton.addEventListener("click", () => {
    cpuDifficulty = "easy";
    startGame("cpu");
  });
  cpuMediumButton.addEventListener("click", () => {
    cpuDifficulty = "medium";
    startGame("cpu");
  });
  cpuHardButton.addEventListener("click", () => {
    cpuDifficulty = "hard";
    startGame("cpu");
  });

  rewindButton.addEventListener("click", () => {
    if (!gameStarted || cpuThinking || historyIndex <= 0) return;
    isReviewing = true;
    historyIndex -= 1;
    reviewedMoveIndex = historyIndex + 1;
    restorePosition(moveHistory[historyIndex]);
    renderBoard(false);
  });

  forwardButton.addEventListener("click", () => {
    if (!isReviewing || historyIndex >= moveHistory.length - 1) return;
    historyIndex += 1;
    isReviewing = historyIndex < moveHistory.length - 1;
    reviewedMoveIndex = isReviewing ? historyIndex : null;
    restorePosition(moveHistory[historyIndex]);
    renderBoard(!isReviewing);
    if (!isReviewing) scheduleCpuMove();
  });

  returnLiveButton.addEventListener("click", () => {
    if (!isReviewing || moveHistory.length === 0) return;
    historyIndex = moveHistory.length - 1;
    isReviewing = false;
    reviewedMoveIndex = null;
    restorePosition(moveHistory[historyIndex]);
    renderBoard(true);
    scheduleCpuMove();
  });

  renderBoard(false);
  localStartButton.focus();
}

if (typeof document !== "undefined") {
  initializeHnefataflGame();
}
