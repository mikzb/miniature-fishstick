/**
 * PocketChess — FishLite Pure-JS Chess Engine & Coach Analyzer
 * Zero Web Workers / Zero WASM — runs smoothly inside UE5 CEF / mobile webviews.
 * Features:
 *   - Tapered PeSTO-inspired piece-square tables (MG + EG)
 *   - Iterative deepening Negamax + Alpha-Beta + Quiescence search
 *   - MVV-LVA + Killer Moves + Transposition Table
 *   - Opening Book for natural, varied games
 *   - 4 difficulty levels (Novice -> Master)
 *   - Chess.com-style Move Quality Classifier & Coach Hints
 */
(function (root) {
  'use strict';

  const PIECE_VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const PHASE_WEIGHT = { p: 0, n: 1, b: 1, r: 2, q: 4, k: 0 };
  const MAX_PHASE = 24;
  const INF = 1000000;
  const MATE_SCORE = 900000;

  // Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST_MG = {
    p: [
       0,   0,   0,   0,   0,   0,   0,   0,
      50,  50,  50,  50,  50,  50,  50,  50,
      12,  12,  22,  32,  32,  22,  12,  12,
       6,   6,  12,  27,  27,  12,   6,   6,
       0,   0,   4,  24,  24,   4,   0,   0,
       5,  -4,  -8,   2,   2,  -8,  -4,   5,
       5,  10,  10, -20, -20,  10,  10,   5,
       0,   0,   0,   0,   0,   0,   0,   0
    ],
    n: [
     -50, -40, -30, -30, -30, -30, -40, -50,
     -40, -20,   0,   4,   4,   0, -20, -40,
     -30,   5,  14,  18,  18,  14,   5, -30,
     -30,   5,  16,  22,  22,  16,   5, -30,
     -30,   2,  15,  20,  20,  15,   2, -30,
     -30,   5,  10,  14,  14,  10,   5, -30,
     -40, -20,   0,   5,   5,   0, -20, -40,
     -50, -40, -30, -30, -30, -30, -40, -50
    ],
    b: [
     -20, -10, -10, -10, -10, -10, -10, -20,
     -10,   2,   0,   0,   0,   0,   2, -10,
     -10,   4,   8,  12,  12,   8,   4, -10,
     -10,   6,   6,  12,  12,   6,   6, -10,
     -10,   2,  12,  12,  12,  12,   2, -10,
     -10,  10,  10,  10,  10,  10,  10, -10,
     -10,   8,   0,   0,   0,   0,   8, -10,
     -20, -10, -10, -10, -10, -10, -10, -20
    ],
    r: [
       0,   0,   2,   6,   6,   2,   0,   0,
       8,  14,  14,  14,  14,  14,  14,   8,
      -5,   0,   0,   0,   0,   0,   0,  -5,
      -5,   0,   0,   0,   0,   0,   0,  -5,
      -5,   0,   0,   0,   0,   0,   0,  -5,
      -5,   0,   0,   0,   0,   0,   0,  -5,
      -5,   0,   0,   0,   0,   0,   0,  -5,
       0,   0,   2,   8,   8,   4,   0,   0
    ],
    q: [
     -20, -10, -10,  -5,  -5, -10, -10, -20,
     -10,   0,   0,   0,   0,   0,   0, -10,
     -10,   0,   6,   6,   6,   6,   0, -10,
      -5,   0,   6,   8,   8,   6,   0,  -5,
       0,   0,   6,   8,   8,   6,   0,  -5,
     -10,   4,   6,   6,   6,   6,   0, -10,
     -10,   0,   4,   0,   0,   0,   0, -10,
     -20, -10, -10,  -5,  -5, -10, -10, -20
    ],
    k: [
     -30, -40, -40, -50, -50, -40, -40, -30,
     -30, -40, -40, -50, -50, -40, -40, -30,
     -30, -40, -40, -50, -50, -40, -40, -30,
     -30, -40, -40, -50, -50, -40, -40, -30,
     -20, -30, -30, -40, -40, -30, -30, -20,
     -10, -20, -20, -20, -20, -20, -20, -10,
      18,  20,   0,   0,   0,   0,  20,  18,
      20,  32,  12,   0,   0,  12,  32,  20
    ]
  };

  const PST_EG = {
    p: [
       0,   0,   0,   0,   0,   0,   0,   0,
      85,  85,  85,  85,  85,  85,  85,  85,
      50,  50,  50,  50,  50,  50,  50,  50,
      30,  30,  30,  30,  30,  30,  30,  30,
      15,  15,  15,  15,  15,  15,  15,  15,
       5,   5,   5,   5,   5,   5,   5,   5,
       0,   0,   0,   0,   0,   0,   0,   0,
       0,   0,   0,   0,   0,   0,   0,   0
    ],
    k: [
     -50, -30, -20, -15, -15, -20, -30, -50,
     -30, -10,   5,  10,  10,   5, -10, -30,
     -20,   5,  22,  28,  28,  22,   5, -20,
     -15,  10,  28,  36,  36,  28,  10, -15,
     -15,  10,  28,  36,  36,  28,  10, -15,
     -20,   5,  22,  28,  28,  22,   5, -20,
     -30, -10,   5,  10,  10,   5, -10, -30,
     -50, -30, -20, -15, -15, -20, -30, -50
    ]
  };

  // Compact opening book (positionKey -> UCI candidate moves)
  const OPENING_BOOK = {
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['e7e5', 'c7c5', 'e7e6', 'c7c6'],
    'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['d7d5', 'g8f6', 'e7e6'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['g1f3', 'f1c4', 'b1c3'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['b8c6', 'g8f6'],
    'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': ['f1c4', 'f1b5', 'd2d4'],
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -': ['f8c5', 'g8f6'],
    'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq -': ['a7a6', 'g8f6'],
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6': ['g1f3', 'b1c3', 'c2c3'],
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['d7d6', 'b8c6', 'e7e6'],
    'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6': ['c2c4', 'g1f3', 'c1f4'],
    'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3': ['e7e6', 'c7c6', 'd5c4'],
    'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': ['c2c4', 'g1f3', 'c1f4'],
    'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4', 'b1c3'],
    'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4', 'b1c3']
  };

  // Bot difficulty levels
  const BOT_LEVELS = {
    novice: {
      id: 'novice',
      name: 'Pawn Bot',
      elo: 600,
      tagline: 'Makes occasional blunders — great for warming up.',
      maxDepth: 1,
      timeMs: 120,
      noiseCp: 160,
      blunderChance: 0.25,
      useBook: false
    },
    casual: {
      id: 'casual',
      name: 'Knight Bot',
      elo: 1050,
      tagline: 'Plays solid basics with human-like mistakes.',
      maxDepth: 2,
      timeMs: 220,
      noiseCp: 65,
      blunderChance: 0.08,
      useBook: true
    },
    club: {
      id: 'club',
      name: 'Rook Bot',
      elo: 1450,
      tagline: 'Spots 2-move tactics and punishes hanging pieces.',
      maxDepth: 3,
      timeMs: 420,
      noiseCp: 18,
      blunderChance: 0,
      useBook: true
    },
    master: {
      id: 'master',
      name: 'FishLite Pro',
      elo: 1850,
      tagline: 'Full tactical search + endgame precision.',
      maxDepth: 4,
      timeMs: 750,
      noiseCp: 0,
      blunderChance: 0,
      useBook: true
    }
  };

  // Simple deterministic PRNG for Zobrist hashing
  const ZOBRIST_PIECES = {};
  const PIECE_KEYS = ['wp', 'wn', 'wb', 'wr', 'wq', 'wk', 'bp', 'bn', 'bb', 'br', 'bq', 'bk'];
  let zSeed = 0x9e3779b9;
  function nextRand32() {
    zSeed ^= zSeed << 13;
    zSeed ^= zSeed >>> 17;
    zSeed ^= zSeed << 5;
    return zSeed >>> 0;
  }
  for (const pk of PIECE_KEYS) {
    ZOBRIST_PIECES[pk] = new Uint32Array(64);
    for (let i = 0; i < 64; i++) ZOBRIST_PIECES[pk][i] = nextRand32();
  }
  const ZOBRIST_SIDE = nextRand32();

  function computeHash(game) {
    let h = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = game.board[r][c];
        if (p) {
          h ^= ZOBRIST_PIECES[p.color + p.type][r * 8 + c];
        }
      }
    }
    if (game.turn === 'b') h ^= ZOBRIST_SIDE;
    return h >>> 0;
  }

  function evaluate(game) {
    let mgW = 0, egW = 0, mgB = 0, egB = 0;
    let phase = 0;
    let bishopsW = 0, bishopsB = 0;
    const pawnFilesW = [0, 0, 0, 0, 0, 0, 0, 0];
    const pawnFilesB = [0, 0, 0, 0, 0, 0, 0, 0];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = game.board[r][c];
        if (!p) continue;
        const idxW = r * 8 + c;
        const idxB = (7 - r) * 8 + c;
        const val = PIECE_VALUE[p.type];
        phase += PHASE_WEIGHT[p.type];

        if (p.color === 'w') {
          mgW += val + PST_MG[p.type][idxW];
          egW += val + (PST_EG[p.type] ? PST_EG[p.type][idxW] : PST_MG[p.type][idxW]);
          if (p.type === 'b') bishopsW++;
          if (p.type === 'p') pawnFilesW[c]++;
        } else {
          mgB += val + PST_MG[p.type][idxB];
          egB += val + (PST_EG[p.type] ? PST_EG[p.type][idxB] : PST_MG[p.type][idxB]);
          if (p.type === 'b') bishopsB++;
          if (p.type === 'p') pawnFilesB[c]++;
        }
      }
    }

    // Bishop pair bonus
    if (bishopsW >= 2) { mgW += 30; egW += 40; }
    if (bishopsB >= 2) { mgB += 30; egB += 40; }

    // Doubled pawn penalty & rook on open file bonus
    for (let c = 0; c < 8; c++) {
      if (pawnFilesW[c] > 1) { mgW -= 14 * (pawnFilesW[c] - 1); egW -= 18 * (pawnFilesW[c] - 1); }
      if (pawnFilesB[c] > 1) { mgB -= 14 * (pawnFilesB[c] - 1); egB -= 18 * (pawnFilesB[c] - 1); }
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = game.board[r][c];
        if (!p || p.type !== 'r') continue;
        if (p.color === 'w') {
          if (pawnFilesW[c] === 0) {
            mgW += pawnFilesB[c] === 0 ? 18 : 10;
          }
        } else {
          if (pawnFilesB[c] === 0) {
            mgB += pawnFilesW[c] === 0 ? 18 : 10;
          }
        }
      }
    }

    const clampedPhase = Math.min(phase, MAX_PHASE);
    const scoreW = Math.round((mgW * clampedPhase + egW * (MAX_PHASE - clampedPhase)) / MAX_PHASE);
    const scoreB = Math.round((mgB * clampedPhase + egB * (MAX_PHASE - clampedPhase)) / MAX_PHASE);
    const whitePerspective = scoreW - scoreB;
    return game.turn === 'w' ? whitePerspective : -whitePerspective;
  }

  class ChessEngine {
    constructor() {
      this.tt = new Map();
      this.killers = Array.from({ length: 32 }, () => [null, null]);
      this.nodes = 0;
      this.stopTime = 0;
      this.aborted = false;
      this.searchId = 0;
    }

    cancel() {
      this.searchId++;
      this.aborted = true;
    }

    _scoreMove(m, ttBestUci, ply) {
      if (ttBestUci && m.uci === ttBestUci) return 1000000;
      let score = 0;
      if (m.captured) {
        score += 100000 + PIECE_VALUE[m.captured] * 10 - PIECE_VALUE[m.piece];
      }
      if (m.promotion) {
        score += 90000 + PIECE_VALUE[m.promotion];
      }
      if (!m.captured && ply < 32) {
        if (this.killers[ply][0] === m.uci) score += 50000;
        else if (this.killers[ply][1] === m.uci) score += 40000;
      }
      if (m.castle) score += 600;
      return score;
    }

    _orderMoves(moves, ttBestUci, ply) {
      for (let i = 0; i < moves.length; i++) {
        moves[i]._ord = this._scoreMove(moves[i], ttBestUci, ply);
      }
      moves.sort((a, b) => b._ord - a._ord);
      return moves;
    }

    _quiescence(game, alpha, beta, qPly) {
      this.nodes++;
      if ((this.nodes & 2047) === 0 && Date.now() >= this.stopTime) {
        this.aborted = true;
        return 0;
      }

      const standPat = evaluate(game);
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
      if (qPly >= 6) return alpha;

      const captures = this._orderMoves(game.generateLegalMoves(true), null, 31);
      for (let i = 0; i < captures.length; i++) {
        const m = captures[i];
        // Delta pruning
        if (m.captured && !m.promotion && standPat + PIECE_VALUE[m.captured] + 220 < alpha) {
          continue;
        }
        const undo = game._applyMoveRaw(m);
        const score = -this._quiescence(game, -beta, -alpha, qPly + 1);
        game._unapplyMoveRaw(undo);
        if (this.aborted) return 0;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    _negamax(game, depth, alpha, beta, ply) {
      this.nodes++;
      if ((this.nodes & 2047) === 0 && Date.now() >= this.stopTime) {
        this.aborted = true;
        return 0;
      }

      // Check threefold/50-move draw inside search
      if (ply > 0 && game.halfmoveClock >= 100) return 0;

      const hash = computeHash(game);
      const ttEntry = this.tt.get(hash);
      let ttBestUci = null;
      if (ttEntry) {
        ttBestUci = ttEntry.bestUci;
        if (ttEntry.depth >= depth && ply > 0) {
          if (ttEntry.flag === 0) return ttEntry.score;
          if (ttEntry.flag === 1 && ttEntry.score >= beta) return ttEntry.score;
          if (ttEntry.flag === 2 && ttEntry.score <= alpha) return ttEntry.score;
        }
      }

      const inCheck = game.inCheck(game.turn);
      if (depth <= 0) {
        if (inCheck && ply < 12) {
          depth = 1; // Check extension
        } else {
          return this._quiescence(game, alpha, beta, 0);
        }
      }

      const moves = game.generateLegalMoves(false);
      if (moves.length === 0) {
        return inCheck ? -(MATE_SCORE - ply) : 0;
      }

      this._orderMoves(moves, ttBestUci, ply);

      const origAlpha = alpha;
      let bestScore = -INF;
      let bestUci = moves[0].uci;

      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        const undo = game._applyMoveRaw(m);
        const score = -this._negamax(game, depth - 1, -beta, -alpha, ply + 1);
        game._unapplyMoveRaw(undo);

        if (this.aborted) return 0;

        if (score > bestScore) {
          bestScore = score;
          bestUci = m.uci;
        }
        if (score > alpha) {
          alpha = score;
        }
        if (alpha >= beta) {
          if (!m.captured && ply < 32) {
            this.killers[ply][1] = this.killers[ply][0];
            this.killers[ply][0] = m.uci;
          }
          break;
        }
      }

      if (this.tt.size > 40000) {
        this.tt.clear();
      }
      const flag = bestScore <= origAlpha ? 2 : bestScore >= beta ? 1 : 0;
      this.tt.set(hash, { depth, score: bestScore, flag, bestUci });
      return bestScore;
    }

    /**
     * Synchronous search (used for analysis & tests).
     * Returns { bestMove, scoreCp (White's perspective), mateIn, depth, candidates }
     */
    searchSync(game, opts) {
      const options = opts || {};
      const maxDepth = options.maxDepth || 3;
      const timeMs = options.timeMs || 450;
      const useBook = Boolean(options.useBook);
      const clone = game.clone();
      const legal = clone.generateLegalMoves(false);

      if (legal.length === 0) {
        return { bestMove: null, scoreCp: 0, mateIn: null, depth: 0, candidates: [] };
      }

      // Opening book lookup
      if (useBook && game.history.length < 8) {
        const key = clone.positionKey();
        const bookMoves = OPENING_BOOK[key];
        if (bookMoves && bookMoves.length > 0) {
          const validBook = bookMoves
            .map(uci => legal.find(m => m.uci === uci))
            .filter(Boolean);
          if (validBook.length > 0) {
            const pick = validBook[Math.floor(Math.random() * validBook.length)];
            const rawEval = evaluate(clone);
            const whiteScore = clone.turn === 'w' ? rawEval : -rawEval;
            return {
              bestMove: pick,
              scoreCp: whiteScore,
              mateIn: null,
              depth: 0,
              fromBook: true,
              candidates: [{ move: pick, score: rawEval }]
            };
          }
        }
      }

      this.nodes = 0;
      this.aborted = false;
      this.stopTime = Date.now() + timeMs;

      let bestMove = legal[0];
      let bestScoreTurn = -INF;
      let completedDepth = 0;
      let rootCandidates = [];

      for (let depth = 1; depth <= maxDepth; depth++) {
        const ordered = this._orderMoves(legal.slice(), bestMove ? bestMove.uci : null, 0);
        let alpha = -INF;
        const beta = INF;
        let iterBest = ordered[0];
        let iterScore = -INF;
        const iterCandidates = [];

        for (let i = 0; i < ordered.length; i++) {
          const m = ordered[i];
          const undo = clone._applyMoveRaw(m);
          const score = -this._negamax(clone, depth - 1, -beta, -alpha, 1);
          clone._unapplyMoveRaw(undo);

          if (this.aborted) break;

          iterCandidates.push({ move: m, score });
          if (score > iterScore) {
            iterScore = score;
            iterBest = m;
          }
          if (score > alpha) {
            alpha = score;
          }
        }

        if (this.aborted && depth > 1) break;

        bestMove = iterBest;
        bestScoreTurn = iterScore;
        completedDepth = depth;
        iterCandidates.sort((a, b) => b.score - a.score);
        rootCandidates = iterCandidates;

        // Stop early if forced mate found
        if (Math.abs(bestScoreTurn) > MATE_SCORE - 100) break;
        if (Date.now() >= this.stopTime) break;
      }

      const whiteScore = clone.turn === 'w' ? bestScoreTurn : -bestScoreTurn;
      let mateIn = null;
      if (Math.abs(whiteScore) > MATE_SCORE - 500) {
        const plies = MATE_SCORE - Math.abs(whiteScore);
        const movesToMate = Math.max(1, Math.ceil(plies / 2));
        mateIn = whiteScore > 0 ? movesToMate : -movesToMate;
      }

      return {
        bestMove,
        scoreCp: whiteScore,
        mateIn,
        depth: completedDepth,
        nodes: this.nodes,
        candidates: rootCandidates
      };
    }

    /**
     * Non-blocking search for responsive UE5 UI.
     * Picks a move calibrated to `levelId` (novice/casual/club/master).
     */
    searchAsync(game, levelId, callback) {
      const level = BOT_LEVELS[levelId] || BOT_LEVELS.club;
      const mySearchId = ++this.searchId;
      const clone = game.clone();

      // Defer slightly so the player's move paints cleanly first
      setTimeout(() => {
        if (mySearchId !== this.searchId) return;

        const res = this.searchSync(clone, {
          maxDepth: level.maxDepth,
          timeMs: level.timeMs,
          useBook: level.useBook
        });

        if (mySearchId !== this.searchId) return;

        let chosen = res.bestMove;
        if (!res.fromBook && res.candidates && res.candidates.length > 1) {
          // Occasional blunder on novice/casual
          if (level.blunderChance > 0 && Math.random() < level.blunderChance) {
            const poolSize = Math.min(res.candidates.length, 6);
            const idx = Math.min(res.candidates.length - 1, 1 + Math.floor(Math.random() * (poolSize - 1)));
            chosen = res.candidates[idx].move;
          } else if (level.noiseCp > 0) {
            // Pick among moves within noiseCp of best
            const bestSc = res.candidates[0].score;
            const viable = res.candidates.filter(c => bestSc - c.score <= level.noiseCp);
            if (viable.length > 1) {
              chosen = viable[Math.floor(Math.random() * viable.length)].move;
            }
          }
        }

        callback({
          move: chosen,
          scoreCp: res.scoreCp,
          mateIn: res.mateIn,
          depth: res.depth
        });
      }, 35);
    }

    /**
     * Evaluates a player's move in Trainer Mode against the engine's best move.
     * Returns Chess.com-style move classification + short coach insight.
     */
    analyzePlayerMove(fenBefore, playedMove, gameAfter) {
      const beforeGame = new root.PocketChess.ChessGame(fenBefore);
      const moverColor = beforeGame.turn;
      const sign = moverColor === 'w' ? 1 : -1;

      const bestBefore = this.searchSync(beforeGame, { maxDepth: 2, timeMs: 140, useBook: false });
      const bestMove = bestBefore.bestMove;
      const bestScoreForMover = bestBefore.scoreCp * sign;

      // Evaluate resulting position
      let afterScoreForMover;
      const statusAfter = gameAfter.getStatus();
      if (statusAfter.over) {
        if (statusAfter.reason === 'checkmate') {
          afterScoreForMover = statusAfter.winner === moverColor ? MATE_SCORE : -MATE_SCORE;
        } else {
          afterScoreForMover = 0;
        }
      } else {
        const afterEval = this.searchSync(gameAfter, { maxDepth: 2, timeMs: 110, useBook: false });
        afterScoreForMover = afterEval.scoreCp * sign;
      }

      const bestSan = bestMove ? beforeGame.formatSan(bestMove) : '';
      const playedBest = bestMove && playedMove.uci === bestMove.uci;
      const cpLoss = Math.max(0, bestScoreForMover - afterScoreForMover);

      let category, badge, label, tip;

      if (statusAfter.over && statusAfter.reason === 'checkmate' && statusAfter.winner === moverColor) {
        category = 'best';
        badge = '★';
        label = 'Checkmate!';
        tip = playedMove.san + ' delivers checkmate — great finish!';
      } else if (playedBest || cpLoss <= 18) {
        category = 'best';
        badge = '★';
        label = 'Best Move';
        tip = playedMove.san + ' is the strongest move in the position.';
      } else if (cpLoss <= 45) {
        category = 'excellent';
        badge = '!';
        label = 'Excellent';
        tip = playedMove.san + ' keeps a strong position.' + (bestSan ? ' (' + bestSan + ' was slightly sharper.)' : '');
      } else if (cpLoss <= 95) {
        category = 'good';
        badge = '✓';
        label = 'Good';
        tip = 'Solid move.' + (bestSan ? ' Engine slightly preferred ' + bestSan + '.' : '');
      } else if (cpLoss <= 190) {
        category = 'inaccuracy';
        badge = '?!';
        label = 'Inaccuracy';
        tip = bestSan ? bestSan + ' was more accurate here.' : 'Slight slip — check for more active squares.';
      } else if (cpLoss <= 340) {
        category = 'mistake';
        badge = '?';
        label = 'Mistake';
        tip = bestSan ? 'This gives away an advantage. Try ' + bestSan + ' instead.' : 'Careful — that weakens your position.';
      } else {
        category = 'blunder';
        badge = '??';
        label = 'Blunder';
        if (bestScoreForMover > MATE_SCORE - 500) {
          tip = 'You missed a forced checkmate starting with ' + bestSan + '!';
        } else if (afterScoreForMover < -(MATE_SCORE - 500)) {
          tip = 'Watch out! That allows a forced checkmate. ' + bestSan + ' defended it.';
        } else {
          tip = bestSan ? 'Loses significant material or position. ' + bestSan + ' was much better.' : 'Major tactical error!';
        }
      }

      return {
        category,
        badge,
        label,
        tip,
        cpLoss,
        bestMove,
        bestSan,
        evalAfterCp: afterScoreForMover * sign
      };
    }

    quickEval(game) {
      const status = game.getStatus();
      if (status.over) {
        if (status.reason === 'checkmate') {
          return { scoreCp: status.winner === 'w' ? MATE_SCORE : -MATE_SCORE, mateIn: 0 };
        }
        return { scoreCp: 0, mateIn: null };
      }
      const res = this.searchSync(game, { maxDepth: 2, timeMs: 85, useBook: false });
      return { scoreCp: res.scoreCp, mateIn: res.mateIn };
    }
  }

  root.PocketChess = root.PocketChess || {};
  root.PocketChess.ChessEngine = ChessEngine;
  root.PocketChess.BOT_LEVELS = BOT_LEVELS;
  root.PocketChess.evaluate = evaluate;
  root.PocketChess.MATE_SCORE = MATE_SCORE;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.PocketChess;
  }
})(typeof window !== 'undefined' ? window : globalThis);
