const VIKING_CPU_BOARD_SIZE = 11;
const VIKING_CPU_DIRECTIONS = [
  { row: -1, column: 0 },
  { row: 1, column: 0 },
  { row: 0, column: -1 },
  { row: 0, column: 1 },
];
const VIKING_CPU_CORNERS = [
  { row: 0, column: 0 },
  { row: 0, column: VIKING_CPU_BOARD_SIZE - 1 },
  { row: VIKING_CPU_BOARD_SIZE - 1, column: 0 },
  { row: VIKING_CPU_BOARD_SIZE - 1, column: VIKING_CPU_BOARD_SIZE - 1 },
];
const VIKING_CPU_SEARCH_DEPTH = 5;
const VIKING_CPU_WIN_SCORE = 100000;

function evaluateVikingCPU(board) {
  if (
    !Array.isArray(board) ||
    board.length !== VIKING_CPU_BOARD_SIZE ||
    board.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== VIKING_CPU_BOARD_SIZE ||
        row.some((piece) => !["X", "B", "W", "K"].includes(piece)),
    )
  ) {
    throw new TypeError("VikingCPU requires an 11 by 11 Hnefatafl board.");
  }

  let darkPieces = 0;
  let lightPieces = 0;
  let kingPosition = null;

  for (let row = 0; row < VIKING_CPU_BOARD_SIZE; row += 1) {
    for (let column = 0; column < VIKING_CPU_BOARD_SIZE; column += 1) {
      const piece = board[row][column];
      if (piece === "B") darkPieces += 1;
      if (piece === "W" || piece === "K") lightPieces += 1;
      if (piece === "K") {
        if (kingPosition) throw new TypeError("VikingCPU board has more than one king.");
        kingPosition = { row, column };
      }
    }
  }

  let darkPiecesAdjacentToKing = 0;
  let openEscapeRoutes = 0;
  let minimumKingMovesToEscape = null;

  if (kingPosition) {
    for (const { row: rowOffset, column: columnOffset } of VIKING_CPU_DIRECTIONS) {
      if (board[kingPosition.row + rowOffset]?.[kingPosition.column + columnOffset] === "B") {
        darkPiecesAdjacentToKing += 1;
      }
    }

    const distances = Array.from({ length: VIKING_CPU_BOARD_SIZE }, () =>
      Array(VIKING_CPU_BOARD_SIZE).fill(null),
    );
    const queue = [kingPosition];
    distances[kingPosition.row][kingPosition.column] = 0;

    for (let index = 0; index < queue.length; index += 1) {
      const position = queue[index];
      const distance = distances[position.row][position.column];

      for (const corner of VIKING_CPU_CORNERS) {
        if (corner.row === position.row && corner.column === position.column) {
          openEscapeRoutes += 1;
          if (minimumKingMovesToEscape === null || distance < minimumKingMovesToEscape) {
            minimumKingMovesToEscape = distance;
          }
        }
      }

      for (const direction of VIKING_CPU_DIRECTIONS) {
        let row = position.row + direction.row;
        let column = position.column + direction.column;

        while (
          row >= 0 &&
          row < VIKING_CPU_BOARD_SIZE &&
          column >= 0 &&
          column < VIKING_CPU_BOARD_SIZE &&
          board[row][column] === "X"
        ) {
          if (distances[row][column] === null) {
            distances[row][column] = distance + 1;
            queue.push({ row, column });
          }
          row += direction.row;
          column += direction.column;
        }
      }
    }
  }

  const score =
    darkPieces * 6.5 -
    lightPieces * 12 -
    openEscapeRoutes * 20 +
    darkPiecesAdjacentToKing * 15 -
    (minimumKingMovesToEscape ?? 0) * 5;

  return {
    score,
    darkPieces,
    lightPieces,
    openEscapeRoutes,
    darkPiecesAdjacentToKing,
    minimumKingMovesToEscape,
  };
}

function getVikingCPUSide(piece) {
  if (piece === "B") return "dark";
  if (piece === "W" || piece === "K") return "light";
  return null;
}

function getVikingCPULegalMoves(board, side, terrain) {
  const moves = [];

  for (let row = 0; row < VIKING_CPU_BOARD_SIZE; row += 1) {
    for (let column = 0; column < VIKING_CPU_BOARD_SIZE; column += 1) {
      const piece = board[row][column];
      if (getVikingCPUSide(piece) !== side) continue;

      for (const direction of VIKING_CPU_DIRECTIONS) {
        let toRow = row + direction.row;
        let toColumn = column + direction.column;

        while (
          toRow >= 0 &&
          toRow < VIKING_CPU_BOARD_SIZE &&
          toColumn >= 0 &&
          toColumn < VIKING_CPU_BOARD_SIZE &&
          board[toRow][toColumn] === "X"
        ) {
          if (terrain[toRow][toColumn] !== "H" || piece === "K") {
            moves.push({ fromRow: row, fromColumn: column, toRow, toColumn });
          }
          toRow += direction.row;
          toColumn += direction.column;
        }
      }
    }
  }

  return moves;
}

function isVikingCPUKingCaptured(board, terrain, row, column) {
  let darkSides = 0;
  let hashedSides = 0;

  for (const direction of VIKING_CPU_DIRECTIONS) {
    const adjacentRow = row + direction.row;
    const adjacentColumn = column + direction.column;
    if (
      adjacentRow < 0 ||
      adjacentRow >= VIKING_CPU_BOARD_SIZE ||
      adjacentColumn < 0 ||
      adjacentColumn >= VIKING_CPU_BOARD_SIZE
    ) {
      return false;
    }

    if (board[adjacentRow][adjacentColumn] === "B") {
      darkSides += 1;
    } else if (terrain[adjacentRow][adjacentColumn] === "H") {
      hashedSides += 1;
    } else {
      return false;
    }
  }

  return darkSides === 4 || (darkSides === 3 && hashedSides === 1);
}

function applyVikingCPUMove(board, move, side, terrain) {
  const nextBoard = board.map((row) => [...row]);
  const movingPiece = nextBoard[move.fromRow][move.fromColumn];
  nextBoard[move.toRow][move.toColumn] = movingPiece;
  nextBoard[move.fromRow][move.fromColumn] = "X";

  const captured = [];
  for (const direction of VIKING_CPU_DIRECTIONS) {
    const enemyRow = move.toRow + direction.row;
    const enemyColumn = move.toColumn + direction.column;
    if (
      enemyRow < 0 ||
      enemyRow >= VIKING_CPU_BOARD_SIZE ||
      enemyColumn < 0 ||
      enemyColumn >= VIKING_CPU_BOARD_SIZE
    ) {
      continue;
    }

    const enemy = nextBoard[enemyRow][enemyColumn];
    const enemySide = getVikingCPUSide(enemy);
    if (!enemySide || enemySide === side || enemy === "K") continue;

    const supportRow = enemyRow + direction.row;
    const supportColumn = enemyColumn + direction.column;
    const hasSupport =
      supportRow >= 0 &&
      supportRow < VIKING_CPU_BOARD_SIZE &&
      supportColumn >= 0 &&
      supportColumn < VIKING_CPU_BOARD_SIZE &&
      ((terrain[supportRow][supportColumn] === "H" &&
        nextBoard[supportRow][supportColumn] !== "K") ||
        getVikingCPUSide(nextBoard[supportRow][supportColumn]) === side);

    if (hasSupport) captured.push({ row: enemyRow, column: enemyColumn });
  }

  for (const piece of captured) {
    nextBoard[piece.row][piece.column] = "X";
  }

  if (side === "dark") {
    for (let row = 0; row < VIKING_CPU_BOARD_SIZE; row += 1) {
      for (let column = 0; column < VIKING_CPU_BOARD_SIZE; column += 1) {
        if (
          nextBoard[row][column] === "K" &&
          isVikingCPUKingCaptured(nextBoard, terrain, row, column)
        ) {
          nextBoard[row][column] = "X";
          return { board: nextBoard, winner: "dark", captures: captured.length + 1 };
        }
      }
    }
  }

  const winner =
    movingPiece === "K" &&
    VIKING_CPU_CORNERS.some(
      (corner) => corner.row === move.toRow && corner.column === move.toColumn,
    )
      ? "light"
      : null;

  return { board: nextBoard, winner, captures: captured.length };
}

function chooseVikingCPUMoves(board, side, terrain, searchDepth = VIKING_CPU_SEARCH_DEPTH) {
  if (side !== "dark" && side !== "light") {
    throw new TypeError('VikingCPU side must be "dark" or "light".');
  }
  if (
    !Array.isArray(terrain) ||
    terrain.length !== VIKING_CPU_BOARD_SIZE ||
    terrain.some((row) => typeof row !== "string" || row.length !== VIKING_CPU_BOARD_SIZE)
  ) {
    throw new TypeError("VikingCPU requires an 11 by 11 terrain layout.");
  }
  if (!Number.isInteger(searchDepth) || searchDepth < 1) {
    throw new TypeError("VikingCPU search depth must be a positive integer.");
  }
  evaluateVikingCPU(board);

  const transpositions = new Map();
  const killerMoves = new Map();
  const historyScores = new Map();

  function terminalScore(winner, ply) {
    return winner === "dark"
      ? VIKING_CPU_WIN_SCORE - ply
      : -VIKING_CPU_WIN_SCORE + ply;
  }

  function sameMove(left, right) {
    return (
      left &&
      right &&
      left.fromRow === right.fromRow &&
      left.fromColumn === right.fromColumn &&
      left.toRow === right.toRow &&
      left.toColumn === right.toColumn
    );
  }

  function moveKey(move, sideToMove) {
    return `${sideToMove}:${move.fromRow},${move.fromColumn}-${move.toRow},${move.toColumn}`;
  }

  function countMoveCaptures(position, move, sideToMove) {
    let captures = 0;
    for (const direction of VIKING_CPU_DIRECTIONS) {
      const enemyRow = move.toRow + direction.row;
      const enemyColumn = move.toColumn + direction.column;
      if (
        enemyRow < 0 ||
        enemyRow >= VIKING_CPU_BOARD_SIZE ||
        enemyColumn < 0 ||
        enemyColumn >= VIKING_CPU_BOARD_SIZE
      ) {
        continue;
      }

      const enemy = position[enemyRow][enemyColumn];
      const enemySide = getVikingCPUSide(enemy);
      if (!enemySide || enemySide === sideToMove || enemy === "K") continue;

      const supportRow = enemyRow + direction.row;
      const supportColumn = enemyColumn + direction.column;
      if (
        supportRow >= 0 &&
        supportRow < VIKING_CPU_BOARD_SIZE &&
        supportColumn >= 0 &&
        supportColumn < VIKING_CPU_BOARD_SIZE &&
        ((terrain[supportRow][supportColumn] === "H" &&
          position[supportRow][supportColumn] !== "K") ||
          ((supportRow !== move.fromRow || supportColumn !== move.fromColumn) &&
            getVikingCPUSide(position[supportRow][supportColumn]) === sideToMove))
      ) {
        captures += 1;
      }
    }
    return captures;
  }

  function orderMoves(position, moves, sideToMove, ply, preferredMove) {
    const killers = killerMoves.get(ply) || [];
    return moves
      .map((move) => {
        let score = sameMove(move, preferredMove) ? 1000000000 : 0;
        if (sameMove(move, killers[0])) score += 10000000;
        else if (sameMove(move, killers[1])) score += 5000000;
        score += countMoveCaptures(position, move, sideToMove) * 10000;

        const movedPiece = position[move.fromRow][move.fromColumn];
        if (movedPiece === "B") {
          const kingRow = position.findIndex((row) => row.includes("K"));
          if (kingRow >= 0) {
            const kingColumn = position[kingRow].indexOf("K");
            const wasAdjacent =
              Math.abs(move.fromRow - kingRow) +
                Math.abs(move.fromColumn - kingColumn) ===
              1;
            const willBeAdjacent =
              Math.abs(move.toRow - kingRow) +
                Math.abs(move.toColumn - kingColumn) ===
              1;
            score += (Number(willBeAdjacent) - Number(wasAdjacent)) * 100;
          }
        }

        score += historyScores.get(moveKey(move, sideToMove)) || 0;
        return { move, score };
      })
      .sort((left, right) => right.score - left.score)
      .map(({ move }) => move);
  }

  function search(position, sideToMove, depth, alpha, beta, ply) {
    const kingIsPresent = position.some((row) => row.includes("K"));
    if (!kingIsPresent) return terminalScore("dark", ply);

    const kingRow = position.findIndex((row) => row.includes("K"));
    const kingColumn = position[kingRow].indexOf("K");
    if (
      VIKING_CPU_CORNERS.some(
        (corner) => corner.row === kingRow && corner.column === kingColumn,
      )
    ) {
      return terminalScore("light", ply);
    }
    if (depth === 0) return evaluateVikingCPU(position).score;

    const key = `${position.map((row) => row.join("")).join("")}${sideToMove}${ply}`;
    const cached = transpositions.get(key);
    const originalAlpha = alpha;
    const originalBeta = beta;
    if (cached && cached.depth >= depth) {
      if (cached.flag === "exact") return cached.score;
      if (cached.flag === "lower") alpha = Math.max(alpha, cached.score);
      if (cached.flag === "upper") beta = Math.min(beta, cached.score);
      if (beta <= alpha) return cached.score;
    }

    const moves = getVikingCPULegalMoves(position, sideToMove, terrain);
    if (moves.length === 0) return evaluateVikingCPU(position).score;

    const maximizing = sideToMove === "dark";
    const orderedMoves = orderMoves(position, moves, sideToMove, ply, cached?.move);
    let bestScore = maximizing ? -Infinity : Infinity;
    let bestMove = null;
    let moveIndex = 0;

    for (const move of orderedMoves) {
      const result = applyVikingCPUMove(position, move, sideToMove, terrain);
      let score;
      if (result.winner) {
        score = terminalScore(result.winner, ply + 1);
      } else if (moveIndex === 0) {
        score = search(
          result.board,
          sideToMove === "dark" ? "light" : "dark",
          depth - 1,
          alpha,
          beta,
          ply + 1,
        );
      } else if (maximizing) {
        score = search(
          result.board,
          "light",
          depth - 1,
          alpha,
          Math.min(beta, alpha + 0.1),
          ply + 1,
        );
        if (score > alpha && score < beta) {
          score = search(
            result.board,
            "light",
            depth - 1,
            alpha,
            beta,
            ply + 1,
          );
        }
      } else {
        score = search(
          result.board,
          "dark",
          depth - 1,
          Math.max(alpha, beta - 0.1),
          beta,
          ply + 1,
        );
        if (score < beta && score > alpha) {
          score = search(
            result.board,
            "dark",
            depth - 1,
            alpha,
            beta,
            ply + 1,
          );
        }
      }
      moveIndex += 1;

      if (maximizing) {
        if (score > bestScore) {
          bestScore = score;
          bestMove = move;
        }
        alpha = Math.max(alpha, score);
      } else {
        if (score < bestScore) {
          bestScore = score;
          bestMove = move;
        }
        beta = Math.min(beta, score);
      }
      if (beta <= alpha) {
        const keyForHistory = moveKey(move, sideToMove);
        const currentKillers = killerMoves.get(ply) || [];
        if (!sameMove(move, currentKillers[0])) {
          killerMoves.set(ply, [move, currentKillers[0]].filter(Boolean).slice(0, 2));
        }
        historyScores.set(
          keyForHistory,
          (historyScores.get(keyForHistory) || 0) + depth * depth,
        );
        break;
      }
    }

    transpositions.set(key, {
      score: bestScore,
      depth,
      move: bestMove,
      flag:
        bestScore <= originalAlpha
          ? "upper"
          : bestScore >= originalBeta
            ? "lower"
            : "exact",
    });
    return bestScore;
  }

  const moves = getVikingCPULegalMoves(board, side, terrain);
  if (moves.length === 0) return [];

  const maximizing = side === "dark";
  let bestMove = null;
  let preferredMove = null;
  let rankedMoves = [];

  for (let depth = 1; depth <= searchDepth; depth += 1) {
    let bestScore = maximizing ? -Infinity : Infinity;
    let alpha = -Infinity;
    let beta = Infinity;
    const orderedMoves = orderMoves(board, moves, side, 0, preferredMove);
    const scoredMoves = [];
    let moveIndex = 0;

    for (const move of orderedMoves) {
      const result = applyVikingCPUMove(board, move, side, terrain);
      let score;
      if (result.winner) {
        score = terminalScore(result.winner, 1);
      } else if (moveIndex === 0) {
        score = search(
            result.board,
            side === "dark" ? "light" : "dark",
            depth - 1,
            alpha,
            beta,
            1,
          );
      } else if (maximizing) {
        score = search(
          result.board,
          "light",
          depth - 1,
          alpha,
          Math.min(beta, alpha + 0.1),
          1,
        );
        if (score > alpha && score < beta) {
          score = search(
            result.board,
            "light",
            depth - 1,
            alpha,
            beta,
            1,
          );
        }
      } else {
        score = search(
          result.board,
          "dark",
          depth - 1,
          Math.max(alpha, beta - 0.1),
          beta,
          1,
        );
        if (score < beta && score > alpha) {
          score = search(
            result.board,
            "dark",
            depth - 1,
            alpha,
            beta,
            1,
          );
        }
      }
      scoredMoves.push({ move, score, order: moveIndex });
      moveIndex += 1;

      if (
        bestMove === null ||
        (maximizing ? score > bestScore : score < bestScore)
      ) {
        bestMove = move;
        bestScore = score;
      }
      if (maximizing) alpha = Math.max(alpha, bestScore);
      else beta = Math.min(beta, bestScore);
    }

    preferredMove = bestMove;
    if (depth === searchDepth) {
      rankedMoves = scoredMoves
        .sort(
          (left, right) =>
            (maximizing ? right.score - left.score : left.score - right.score) ||
            left.order - right.order,
        )
        .map(({ move }) => move);
    }
  }

  return rankedMoves;
}

function chooseVikingCPUMove(board, side, terrain, searchDepth = VIKING_CPU_SEARCH_DEPTH) {
  return chooseVikingCPUMoves(board, side, terrain, searchDepth)[0] || null;
}

function selectVikingCPUMove(rankedMoves, difficulty, randomSource = Math.random) {
  if (!Array.isArray(rankedMoves)) {
    throw new TypeError("VikingCPU requires a ranked move list.");
  }
  if (!["easy", "medium", "hard"].includes(difficulty)) {
    throw new TypeError('VikingCPU difficulty must be "easy", "medium", or "hard".');
  }
  if (typeof randomSource !== "function") {
    throw new TypeError("VikingCPU requires a random number source.");
  }
  if (rankedMoves.length === 0) return null;

  function getRandomValue() {
    const value = randomSource();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError("VikingCPU random source must return a number from 0 to less than 1.");
    }
    return value;
  }

  const weights = difficulty === "hard" ? [0.5, 0.25, 0.25] : [0.5, 0.25, 0.1, 0.1, 0.05];
  const selection = getRandomValue();
  let cumulativeWeight = 0;

  for (let rank = 0; rank < weights.length; rank += 1) {
    cumulativeWeight += weights[rank];
    if (selection < cumulativeWeight) {
      if (difficulty !== "hard" && rank === 4) {
        return rankedMoves[Math.floor(getRandomValue() * rankedMoves.length)];
      }
      return rankedMoves[Math.min(rank, rankedMoves.length - 1)];
    }
  }

  return rankedMoves[0];
}

if (typeof globalThis !== "undefined") {
  globalThis.VikingCPU = {
    evaluate: evaluateVikingCPU,
    chooseMove: chooseVikingCPUMove,
    chooseMoves: chooseVikingCPUMoves,
    selectMove: selectVikingCPUMove,
  };
}

if (
  typeof WorkerGlobalScope !== "undefined" &&
  globalThis instanceof WorkerGlobalScope
) {
  globalThis.addEventListener("message", (event) => {
    const { board, side, terrain, searchDepth } = event.data;
    const moves = chooseVikingCPUMoves(board, side, terrain, searchDepth);
    globalThis.postMessage({ move: moves[0] || null, moves });
  });
}

if (typeof module !== "undefined") {
  module.exports = {
    evaluateVikingCPU,
    chooseVikingCPUMove,
    chooseVikingCPUMoves,
    selectVikingCPUMove,
  };
}
