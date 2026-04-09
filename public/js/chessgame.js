const socket = io();
const chess = new Chess();
const boardElement = document.querySelector(".chessboard");
const boardContainer = document.querySelector("#boardContainer");
const turnIndicator = document.querySelector("#turnIndicator");
const moveNotification = document.querySelector("#moveNotification");
const waitingOverlay = document.querySelector("#waitingOverlay");
const waitingTitle = document.querySelector("#waitingTitle");
const waitingRole = document.querySelector("#waitingRole");
const waitingSubtext = document.querySelector("#waitingSubtext");
const startOverlay = document.querySelector("#startOverlay");
const countdownNumber = document.querySelector("#countdownNumber");
const gameOverOverlay = document.querySelector("#gameOverOverlay");
const winnerText = document.querySelector("#winnerText");
const loserText = document.querySelector("#loserText");
const rematchStatus = document.querySelector("#rematchStatus");
const playAgainBtn = document.querySelector("#playAgainBtn");
const leaveGameBtn = document.querySelector("#leaveGameBtn");

let notificationTimeout = null;

let draggedPiece = null;
let sourceSquare = null;
let playerRole = null;
let gameOver = false;
let startAnimationRunning = false;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const dotsMarkup =
  '<span class="dots"><span>.</span><span>.</span><span>.</span></span>';

const setWaitingRoleText = () => {
  if (!waitingRole) {
    return;
  }

  if (playerRole === "w") {
    waitingRole.textContent = "You are playing as White";
  } else if (playerRole === "b") {
    waitingRole.textContent = "You are playing as Black";
  } else {
    waitingRole.textContent = "You are watching as Spectator";
  }
};

const showWaitingOverlay = (title, subtext = "") => {
  if (!waitingOverlay) {
    return;
  }

  waitingOverlay.classList.remove("hidden", "fade-out");
  if (waitingTitle) {
    waitingTitle.innerHTML = `${title}${dotsMarkup}`;
  }
  setWaitingRoleText();
  if (waitingSubtext) {
    waitingSubtext.textContent = subtext;
  }
};

const hideOverlayWithFade = async (overlay) => {
  if (!overlay || overlay.classList.contains("hidden")) {
    return;
  }

  overlay.classList.add("fade-out");
  await delay(350);
  overlay.classList.add("hidden");
  overlay.classList.remove("fade-out");
};

const hideGameOverOverlay = () => {
  if (!gameOverOverlay) {
    return;
  }

  gameOverOverlay.classList.add("hidden");
  gameOverOverlay.classList.remove("show-actions");
  if (rematchStatus) {
    rematchStatus.textContent = "";
  }
};

const startGameAnimation = async () => {
  if (startAnimationRunning || !startOverlay) {
    return;
  }

  startAnimationRunning = true;
  gameOver = false;
  hideGameOverOverlay();
  await hideOverlayWithFade(waitingOverlay);

  startOverlay.classList.remove("hidden");
  const steps = ["3", "2", "1", "GO!"];

  for (const step of steps) {
    countdownNumber.textContent = step;
    countdownNumber.classList.remove("count-animate");
    void countdownNumber.offsetWidth;
    countdownNumber.classList.add("count-animate");
    await delay(700);
  }

  await hideOverlayWithFade(startOverlay);
  if (boardContainer) {
    boardContainer.classList.remove("board-slide-in");
    void boardContainer.offsetWidth;
    boardContainer.classList.add("board-slide-in");
  }
  startAnimationRunning = false;
};

const renderBoard = () => {
  const board = chess.board();
  const inCheck = typeof chess.inCheck === "function"
    ? chess.inCheck()
    : typeof chess.in_check === "function"
      ? chess.in_check()
      : false;
  const checkedKingColor = inCheck ? chess.turn() : null;
  boardElement.innerHTML = "";

  if (playerRole === "b") {
    boardElement.classList.add("flipped");
  } else {
    boardElement.classList.remove("flipped");
  }

  board.forEach((row, rowIndex) => {
    row.forEach((square, squareIndex) => {
      const squareElement = document.createElement("div");
      squareElement.classList.add(
        "square",
        (rowIndex + squareIndex) % 2 === 0 ? "light" : "dark",
      );
      squareElement.dataset.row = rowIndex;
      squareElement.dataset.col = squareIndex;

      if (square && square.type === "k" && square.color === checkedKingColor) {
        squareElement.classList.add("in-check");
      }

      if (square) {
        const pieceElement = document.createElement("div");
        pieceElement.classList.add(
          "piece",
          square.color == "w" ? "white" : "black",
        );
        pieceElement.innerText = getPieceUnicode(square);
        pieceElement.draggable = !gameOver && playerRole === square.color && chess.turn() === playerRole;
        pieceElement.addEventListener("dragstart", (event) => {
          if (pieceElement.draggable) {
            draggedPiece = pieceElement;
            sourceSquare = { row: rowIndex, col: squareIndex };
            event.dataTransfer.setData("text/plain", "");
          }
        });
        pieceElement.addEventListener("dragend", (e) => {
          draggedPiece = null;
          sourceSquare = null;
        });
        squareElement.appendChild(pieceElement);
      }

      squareElement.addEventListener("dragover", (e) => {
        e.preventDefault();
      });

      squareElement.addEventListener("drop", (e) => {
        e.preventDefault();
        if (draggedPiece) {
          const targetSquare = {
            row: parseInt(squareElement.dataset.row),
            col: parseInt(squareElement.dataset.col),
          };
          handleMove(sourceSquare, targetSquare);
        }
      });
      boardElement.appendChild(squareElement);
    });
  });

  if (turnIndicator) {
    turnIndicator.textContent = chess.turn() === "w" ? "White to move" : "Black to move";
  }

  const isCheckmate = typeof chess.isCheckmate === "function"
    ? chess.isCheckmate()
    : typeof chess.in_checkmate === "function"
      ? chess.in_checkmate()
      : false;

  if (isCheckmate && !gameOver) {
    gameOver = true;
    const winner = chess.turn() === "w" ? "Black" : "White";

    if (winnerText) {
      winnerText.textContent = `${winner} Wins! 👑`;
    }
    if (loserText) {
      loserText.textContent = "Better luck next time!";
    }
    if (rematchStatus) {
      rematchStatus.textContent = "";
    }
    if (gameOverOverlay) {
      gameOverOverlay.classList.remove("hidden");
      gameOverOverlay.classList.add("show-actions");
    }
  }
};

const showMoveNotification = (message) => {
  if (!moveNotification) {
    return;
  }

  if (!message) {
    moveNotification.textContent = "";
    moveNotification.classList.remove("show", "error");
    return;
  }

  moveNotification.textContent = message;
  moveNotification.classList.add("show", "error");

  if (notificationTimeout) {
    clearTimeout(notificationTimeout);
  }

  notificationTimeout = setTimeout(() => {
    moveNotification.textContent = "";
    moveNotification.classList.remove("show", "error");
  }, 2000);
};

const handleMove = (source, target) => {
  if (gameOver || source.row === target.row && source.col === target.col) {
    return;
  }

  const move = {
    from: `${String.fromCharCode(97 + source.col)}${8 - source.row}`,
    to: `${String.fromCharCode(97 + target.col)}${8 - target.row}`,
    promotion: "q",
  };
  socket.emit("move", move);
};

const getPieceUnicode = (piece) => {
  const unicodePieces = {
    p: "♙",
    r: "♖",
    n: "♘",
    b: "♗",
    q: "♕",
    k: "♔",
  };

  return unicodePieces[piece.type] || "";
};

socket.on("playerRole", (payload) => {
  const role = typeof payload === "string" ? payload : payload.role;
  const ready = typeof payload === "object" ? payload.ready : false;

  playerRole = role;
  setWaitingRoleText();

  if (ready) {
    gameOver = false;
    hideGameOverOverlay();
    chess.reset();
    renderBoard();
    startGameAnimation();
  } else {
    gameOver = false;
    hideGameOverOverlay();
    showWaitingOverlay("Waiting for opponent...");
    renderBoard();
  }
});

socket.on("spectatorRole", () => {
  playerRole = null;
  gameOver = false;
  hideGameOverOverlay();
  showWaitingOverlay("Waiting for players...", "You are watching as spectator");
  renderBoard();
});

socket.on("boardState", (fen) => {
  chess.load(fen);
  renderBoard();
});

socket.on("move", (move) => {
  chess.move(move);
  renderBoard();
});

socket.on("opponentDisconnected", () => {
  gameOver = false;
  hideGameOverOverlay();
  chess.reset();
  boardElement.innerHTML = "";
  showWaitingOverlay("Opponent disconnected", "Waiting for a new opponent to join...");
  if (turnIndicator) {
    turnIndicator.textContent = "Waiting for opponent";
  }
});

socket.on("invalidMove", (message) => {
  showMoveNotification(message || "Invalid move");
});

socket.on("rematchWaiting", () => {
  if (rematchStatus) {
    rematchStatus.textContent = "Waiting for opponent to accept rematch...";
  }
});

socket.on("gameRestarted", (fen) => {
  gameOver = false;
  hideGameOverOverlay();
  chess.load(fen);
  renderBoard();
  startGameAnimation();
});

if (playAgainBtn) {
  playAgainBtn.addEventListener("click", () => {
    if (!playerRole) {
      return;
    }
    socket.emit("restartGame");
    if (rematchStatus) {
      rematchStatus.textContent = "Waiting for opponent to accept rematch...";
    }
  });
}

if (leaveGameBtn) {
  leaveGameBtn.addEventListener("click", () => {
    socket.emit("leaveGame");
    socket.disconnect();
    playerRole = null;
    gameOver = false;
    hideGameOverOverlay();
    chess.reset();
    boardElement.innerHTML = "";
    showWaitingOverlay("You left the game", "Refresh page to join again.");
    if (turnIndicator) {
      turnIndicator.textContent = "Disconnected";
    }
  });
}

renderBoard();
showWaitingOverlay("Waiting for opponent...");
