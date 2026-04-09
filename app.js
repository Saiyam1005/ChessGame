const express = require("express");
const socket = require("socket.io");
const http = require("http");
const { Chess } = require("chess.js");
const path = require("path");
const { title } = require("process");

const app = express();
const server = http.createServer(app);
const io = socket(server);

const chess = new Chess();
let players = {};
let rematchVotes = { white: false, black: false };

app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.render("index", { title: "Chess Game" });
});

io.on("connection", (unisocket) => {
  console.log("A user connected: ");

  const emitRoles = () => {
    const isReady = Boolean(players.white && players.black);

    if (players.white) {
      io.to(players.white).emit("playerRole", { role: "w", ready: isReady });
    }

    if (players.black) {
      io.to(players.black).emit("playerRole", { role: "b", ready: isReady });
    }

    const fen = chess.fen();
    if (players.white) {
      io.to(players.white).emit("boardState", fen);
    }
    if (players.black) {
      io.to(players.black).emit("boardState", fen);
    }
  };

  const clearMatchState = () => {
    chess.reset();
    rematchVotes = { white: false, black: false };
  };

  const handlePlayerExit = (socketId) => {
    let opponentId = null;
    let removed = false;

    if (players.white === socketId) {
      opponentId = players.black || null;
      delete players.white;
      removed = true;
    } else if (players.black === socketId) {
      opponentId = players.white || null;
      delete players.black;
      removed = true;
    }

    if (!removed) {
      return;
    }

    clearMatchState();

    if (opponentId) {
      io.to(opponentId).emit("opponentDisconnected");
    }

    emitRoles();
  };

  if (!players.white) {
    players.white = unisocket.id;
  } else if (!players.black) {
    players.black = unisocket.id;
    clearMatchState();
  } else {
    unisocket.emit("spectatorRole");
    unisocket.emit("boardState", chess.fen());
    return;
  }

  emitRoles();

  unisocket.on("disconnect", function () {
    handlePlayerExit(unisocket.id);
  });

  unisocket.on("leaveGame", () => {
    handlePlayerExit(unisocket.id);
  });

  unisocket.on("move", (move) => {
    try {
      if (chess.turn() === "w" && players.white !== unisocket.id) {
        unisocket.emit("invalidMove", "Wrong turn: White to move");
        return;
      }

      if (chess.turn() === "b" && players.black !== unisocket.id) {
        unisocket.emit("invalidMove", "Wrong turn: Black to move");
        return;
      }

      const result = chess.move(move);
      if (result) {
        io.emit("move", result);
        io.emit("boardState", chess.fen());
      } else {
        console.log("Invalid move: ", move);
        unisocket.emit("invalidMove", "Invalid move");
      }
    } catch (e) {
      console.log(e);
      unisocket.emit("invalidMove", "Invalid move");
    }
  });

  unisocket.on("restartGame", () => {
    if (unisocket.id === players.white) {
      rematchVotes.white = true;
    } else if (unisocket.id === players.black) {
      rematchVotes.black = true;
    } else {
      return;
    }

    if (rematchVotes.white && rematchVotes.black) {
      clearMatchState();
      io.to(players.white).emit("gameRestarted", chess.fen());
      io.to(players.black).emit("gameRestarted", chess.fen());
      emitRoles();
    } else {
      unisocket.emit("rematchWaiting");
    }
  });
});

server.listen(3000, () => {
  console.log("Server is running on port 3000");
});
