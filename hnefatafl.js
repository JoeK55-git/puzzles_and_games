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

const HNEFATAFL_PIECES = [
  "XXXBBBBBXXX",
  "XXXXXBXXXXX",
  "XXXXXXXXXXX",
  "BXXXXWXXXXB",
  "BXXXWWWXXXB",
  "BBXWWWWWXBB",
  "BXXXWWWXXXB",
  "BXXXXWXXXXB",
  "XXXXXXXXXXX",
  "XXXXXBXXXXX",
  "XXXBBBBBXXX",
];

function renderHnefataflBoard() {
  const board = document.getElementById("hnefatafl-board");
  if (!board) throw new Error("Hnefatafl board element is missing.");

  if (
    HNEFATAFL_TERRAIN.length !== 11 ||
    HNEFATAFL_PIECES.length !== 11 ||
    HNEFATAFL_TERRAIN.some((row) => row.length !== 11) ||
    HNEFATAFL_PIECES.some((row) => row.length !== 11)
  ) {
    throw new Error("Hnefatafl board layout must contain 11 rows of 11 squares.");
  }

  board.replaceChildren();
  for (let row = 0; row < 11; row += 1) {
    for (let column = 0; column < 11; column += 1) {
      const terrain = HNEFATAFL_TERRAIN[row][column];
      const piece = HNEFATAFL_PIECES[row][column];
      const isKing = row === 5 && column === 5 && piece === "W";
      const cell = document.createElement("div");
      const terrainName =
        terrain === "H" ? "hashed" : terrain === "D" ? "dark" : "light";
      const pieceName =
        piece === "W"
          ? isKing
            ? "king piece"
            : "white piece"
          : piece === "B"
            ? "black piece"
            : "empty";

      cell.className = `hnefatafl-cell terrain-${terrainName}`;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute(
        "aria-label",
        `Row ${row + 1}, column ${column + 1}: ${terrainName} square, ${pieceName}`,
      );

      if (piece !== "X") {
        const pieceElement = document.createElement("span");
        pieceElement.className =
          piece === "W"
            ? `hnefatafl-piece piece-white${isKing ? " piece-king" : ""}`
            : "hnefatafl-piece piece-black";
        pieceElement.setAttribute("aria-hidden", "true");
        cell.appendChild(pieceElement);
      }

      board.appendChild(cell);
    }
  }
}

if (typeof document !== "undefined") {
  renderHnefataflBoard();
}
