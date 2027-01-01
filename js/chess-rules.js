/**
 * PocketChess — Complete FIDE Chess Rules Engine (Zero Dependencies)
 * Supports FEN, legal move generation, castling, en passant, promotion,
 * SAN/UCI notation, check/mate/stalemate/draw detection, and undo history.
 */
(function (root) {
  'use strict';

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const FILES = 'abcdefgh';
  const RANKS = '87654321'; // row 0 = rank 8, row 7 = rank 1

  const PIECE_TYPES = { p: 'p', n: 'n', b: 'b', r: 'r', q: 'q', k: 'k' };

  const KNIGHT_OFFSETS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];
  const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const QUEEN_DIRS = BISHOP_DIRS.concat(ROOK_DIRS);
  const KING_OFFSETS = QUEEN_DIRS;

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function sqToCoords(sq) {
    const file = FILES.indexOf(sq[0]);
    const rank = RANKS.indexOf(sq[1]);
    if (file === -1 || rank === -1) return null;
    return [rank, file];
  }

  function coordsToSq(r, c) {
    return FILES[c] + RANKS[r];
  }

  function opposite(color) {
    return color === 'w' ? 'b' : 'w';
  }

  class ChessGame {
    constructor(fen) {
      this.reset(fen || START_FEN);
    }

    reset(fen) {
      this.loadFen(fen || START_FEN);
    }

    loadFen(fen) {
      const parts = (fen || START_FEN).trim().split(/\s+/);
      const rows = parts[0].split('/');
      if (rows.length !== 8) throw new Error('Invalid FEN: ' + fen);

      this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
      for (let r = 0; r < 8; r++) {
        let c = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') {
            c += parseInt(ch, 10);
          } else {
            const color = ch === ch.toUpperCase() ? 'w' : 'b';
            const type = ch.toLowerCase();
            if (!PIECE_TYPES[type] || c >= 8) throw new Error('Invalid FEN piece: ' + ch);
            this.board[r][c] = { color, type };
            c++;
          }
        }
        if (c !== 8) throw new Error('Invalid FEN row width at row ' + r);
      }

      this.turn = parts[1] === 'b' ? 'b' : 'w';
      const castlingStr = parts[2] || '-';
      this.castling = {
        wK: castlingStr.includes('K'),
        wQ: castlingStr.includes('Q'),
        bK: castlingStr.includes('k'),
        bQ: castlingStr.includes('q')
      };
      this.epSquare = parts[3] && parts[3] !== '-' ? sqToCoords(parts[3]) : null;
      this.halfmoveClock = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
      this.fullmoveNumber = parts[5] ? parseInt(parts[5], 10) || 1 : 1;

      this.history = [];
      this.positionCounts = {};
      const key = this.positionKey();
      this.positionCounts[key] = 1;
    }

    clone() {
      const g = new ChessGame(this.toFen());
      g.positionCounts = Object.assign({}, this.positionCounts);
      return g;
    }

    positionKey() {
      let out = '';
      for (let r = 0; r < 8; r++) {
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (!p) {
            empty++;
          } else {
            if (empty) { out += empty; empty = 0; }
            out += p.color === 'w' ? p.type.toUpperCase() : p.type;
          }
        }
        if (empty) out += empty;
        if (r < 7) out += '/';
      }
      let castle = '';
      if (this.castling.wK) castle += 'K';
      if (this.castling.wQ) castle += 'Q';
      if (this.castling.bK) castle += 'k';
      if (this.castling.bQ) castle += 'q';
      if (!castle) castle = '-';
      const ep = this.epSquare ? coordsToSq(this.epSquare[0], this.epSquare[1]) : '-';
      return out + ' ' + this.turn + ' ' + castle + ' ' + ep;
    }

    toFen() {
      return this.positionKey() + ' ' + this.halfmoveClock + ' ' + this.fullmoveNumber;
    }

    get(sq) {
      const coords = typeof sq === 'string' ? sqToCoords(sq) : sq;
      if (!coords || !inBounds(coords[0], coords[1])) return null;
      return this.board[coords[0]][coords[1]];
    }

    findKing(color) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.color === color && p.type === 'k') return [r, c];
        }
      }
      return null;
    }

    isSquareAttacked(r, c, byColor) {
      // Pawn attacks
      const pawnDir = byColor === 'w' ? 1 : -1; // attacker sits one row behind target
      const pr = r + pawnDir;
      if (inBounds(pr, c - 1)) {
        const p = this.board[pr][c - 1];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
      if (inBounds(pr, c + 1)) {
        const p = this.board[pr][c + 1];
        if (p && p.color === byColor && p.type === 'p') return true;
      }

      // Knight attacks
      for (let i = 0; i < KNIGHT_OFFSETS.length; i++) {
        const nr = r + KNIGHT_OFFSETS[i][0];
        const nc = c + KNIGHT_OFFSETS[i][1];
        if (inBounds(nr, nc)) {
          const p = this.board[nr][nc];
          if (p && p.color === byColor && p.type === 'n') return true;
        }
      }

      // King attacks
      for (let i = 0; i < KING_OFFSETS.length; i++) {
        const kr = r + KING_OFFSETS[i][0];
        const kc = c + KING_OFFSETS[i][1];
        if (inBounds(kr, kc)) {
          const p = this.board[kr][kc];
          if (p && p.color === byColor && p.type === 'k') return true;
        }
      }

      // Diagonal sliders (bishop, queen)
      for (let i = 0; i < BISHOP_DIRS.length; i++) {
        let nr = r + BISHOP_DIRS[i][0];
        let nc = c + BISHOP_DIRS[i][1];
        while (inBounds(nr, nc)) {
          const p = this.board[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
            break;
          }
          nr += BISHOP_DIRS[i][0];
          nc += BISHOP_DIRS[i][1];
        }
      }

      // Orthogonal sliders (rook, queen)
      for (let i = 0; i < ROOK_DIRS.length; i++) {
        let nr = r + ROOK_DIRS[i][0];
        let nc = c + ROOK_DIRS[i][1];
        while (inBounds(nr, nc)) {
          const p = this.board[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
            break;
          }
          nr += ROOK_DIRS[i][0];
          nc += ROOK_DIRS[i][1];
        }
      }

      return false;
    }

    inCheck(color) {
      const col = color || this.turn;
      const king = this.findKing(col);
      if (!king) return false;
      return this.isSquareAttacked(king[0], king[1], opposite(col));
    }

    generatePseudoMoves(color, capturesOnly) {
      const moves = [];
      const enemy = opposite(color);

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (!p || p.color !== color) continue;

          if (p.type === 'p') {
            const dir = color === 'w' ? -1 : 1;
            const startRow = color === 'w' ? 6 : 1;
            const promoRow = color === 'w' ? 0 : 7;
            const nr = r + dir;

            // Quiet pushes
            if (!capturesOnly && inBounds(nr, c) && !this.board[nr][c]) {
              if (nr === promoRow) {
                for (const promo of ['q', 'r', 'b', 'n']) {
                  moves.push({ fr: r, fc: c, tr: nr, tc: c, piece: 'p', color, promotion: promo });
                }
              } else {
                moves.push({ fr: r, fc: c, tr: nr, tc: c, piece: 'p', color });
                if (r === startRow) {
                  const nr2 = r + dir * 2;
                  if (!this.board[nr2][c]) {
                    moves.push({ fr: r, fc: c, tr: nr2, tc: c, piece: 'p', color, doublePush: true });
                  }
                }
              }
            } else if (capturesOnly && nr === promoRow && inBounds(nr, c) && !this.board[nr][c]) {
              // Queen promotions are tactical in quiescence
              moves.push({ fr: r, fc: c, tr: nr, tc: c, piece: 'p', color, promotion: 'q' });
            }

            // Captures & en passant
            for (const dc of [-1, 1]) {
              const nc = c + dc;
              if (!inBounds(nr, nc)) continue;
              const target = this.board[nr][nc];
              if (target && target.color === enemy) {
                if (nr === promoRow) {
                  for (const promo of ['q', 'r', 'b', 'n']) {
                    moves.push({
                      fr: r, fc: c, tr: nr, tc: nc, piece: 'p', color,
                      captured: target.type, promotion: promo
                    });
                  }
                } else {
                  moves.push({
                    fr: r, fc: c, tr: nr, tc: nc, piece: 'p', color,
                    captured: target.type
                  });
                }
              } else if (this.epSquare && this.epSquare[0] === nr && this.epSquare[1] === nc) {
                moves.push({
                  fr: r, fc: c, tr: nr, tc: nc, piece: 'p', color,
                  captured: 'p', enPassant: true
                });
              }
            }
          } else if (p.type === 'n') {
            for (let i = 0; i < KNIGHT_OFFSETS.length; i++) {
              const nr = r + KNIGHT_OFFSETS[i][0];
              const nc = c + KNIGHT_OFFSETS[i][1];
              if (!inBounds(nr, nc)) continue;
              const target = this.board[nr][nc];
              if (!target) {
                if (!capturesOnly) moves.push({ fr: r, fc: c, tr: nr, tc: nc, piece: 'n', color });
              } else if (target.color === enemy) {
                moves.push({ fr: r, fc: c, tr: nr, tc: nc, piece: 'n', color, captured: target.type });
              }
            }
          } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
            const dirs = p.type === 'b' ? BISHOP_DIRS : p.type === 'r' ? ROOK_DIRS : QUEEN_DIRS;
            for (let i = 0; i < dirs.length; i++) {
              let nr = r + dirs[i][0];
              let nc = c + dirs[i][1];
              while (inBounds(nr, nc)) {
                const target = this.board[nr][nc];
                if (!target) {
                  if (!capturesOnly) moves.push({ fr: r, fc: c, tr: nr, tc: nc, piece: p.type, color });
                } else {
                  if (target.color === enemy) {
                    moves.push({ fr: r, fc: c, tr: nr, tc: nc, piece: p.type, color, captured: target.type });
                  }
                  break;
                }
                nr += dirs[i][0];
                nc += dirs[i][1];
              }
            }
          } else if (p.type === 'k') {
            for (let i = 0; i < KING_OFFSETS.length; i++) {
              const nr = r + KING_OFFSETS[i][0];
              const nc = c + KING_OFFSETS[i][1];
              if (!inBounds(nr, nc)) continue;
              const target = this.board[nr][nc];
              if (!target) {
                if (!capturesOnly) moves.push({ fr: r, fc: c, tr: nr, tc: nc, piece: 'k', color });
              } else if (target.color === enemy) {
                moves.push({ fr: r, fc: c, tr: nr, tc: nc, piece: 'k', color, captured: target.type });
              }
            }

            // Castling
            if (!capturesOnly) {
              const homeRow = color === 'w' ? 7 : 0;
              if (r === homeRow && c === 4 && !this.isSquareAttacked(homeRow, 4, enemy)) {
                const canK = color === 'w' ? this.castling.wK : this.castling.bK;
                const canQ = color === 'w' ? this.castling.wQ : this.castling.bQ;
                if (
                  canK &&
                  !this.board[homeRow][5] &&
                  !this.board[homeRow][6] &&
                  this.board[homeRow][7] &&
                  this.board[homeRow][7].color === color &&
                  this.board[homeRow][7].type === 'r' &&
                  !this.isSquareAttacked(homeRow, 5, enemy) &&
                  !this.isSquareAttacked(homeRow, 6, enemy)
                ) {
                  moves.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 6, piece: 'k', color, castle: 'K' });
                }
                if (
                  canQ &&
                  !this.board[homeRow][3] &&
                  !this.board[homeRow][2] &&
                  !this.board[homeRow][1] &&
                  this.board[homeRow][0] &&
                  this.board[homeRow][0].color === color &&
                  this.board[homeRow][0].type === 'r' &&
                  !this.isSquareAttacked(homeRow, 3, enemy) &&
                  !this.isSquareAttacked(homeRow, 2, enemy)
                ) {
                  moves.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 2, piece: 'k', color, castle: 'Q' });
                }
              }
            }
          }
        }
      }
      return moves;
    }

    // Fast raw apply/unapply for search & legality checks
    _applyMoveRaw(move) {
      const undo = {
        move,
        capturedPiece: null,
        castling: {
          wK: this.castling.wK,
          wQ: this.castling.wQ,
          bK: this.castling.bK,
          bQ: this.castling.bQ
        },
        epSquare: this.epSquare ? [this.epSquare[0], this.epSquare[1]] : null,
        halfmoveClock: this.halfmoveClock,
        fullmoveNumber: this.fullmoveNumber,
        turn: this.turn
      };

      const moving = this.board[move.fr][move.fc];
      undo.capturedPiece = this.board[move.tr][move.tc];

      this.board[move.fr][move.fc] = null;
      this.board[move.tr][move.tc] = move.promotion
        ? { color: moving.color, type: move.promotion }
        : moving;

      if (move.enPassant) {
        const capRow = move.color === 'w' ? move.tr + 1 : move.tr - 1;
        undo.capturedPiece = this.board[capRow][move.tc];
        this.board[capRow][move.tc] = null;
      }

      if (move.castle === 'K') {
        this.board[move.tr][5] = this.board[move.tr][7];
        this.board[move.tr][7] = null;
      } else if (move.castle === 'Q') {
        this.board[move.tr][3] = this.board[move.tr][0];
        this.board[move.tr][0] = null;
      }

      // Update castling rights
      if (moving.type === 'k') {
        if (moving.color === 'w') { this.castling.wK = false; this.castling.wQ = false; }
        else { this.castling.bK = false; this.castling.bQ = false; }
      }
      if ((move.fr === 7 && move.fc === 0) || (move.tr === 7 && move.tc === 0)) this.castling.wQ = false;
      if ((move.fr === 7 && move.fc === 7) || (move.tr === 7 && move.tc === 7)) this.castling.wK = false;
      if ((move.fr === 0 && move.fc === 0) || (move.tr === 0 && move.tc === 0)) this.castling.bQ = false;
      if ((move.fr === 0 && move.fc === 7) || (move.tr === 0 && move.tc === 7)) this.castling.bK = false;

      // En passant square
      if (move.doublePush) {
        this.epSquare = [(move.fr + move.tr) >> 1, move.fc];
      } else {
        this.epSquare = null;
      }

      // Clocks
      if (moving.type === 'p' || move.captured) {
        this.halfmoveClock = 0;
      } else {
        this.halfmoveClock++;
      }
      if (this.turn === 'b') {
        this.fullmoveNumber++;
      }
      this.turn = opposite(this.turn);

      return undo;
    }

    _unapplyMoveRaw(undo) {
      const move = undo.move;
      this.turn = undo.turn;
      this.castling = undo.castling;
      this.epSquare = undo.epSquare;
      this.halfmoveClock = undo.halfmoveClock;
      this.fullmoveNumber = undo.fullmoveNumber;

      const movedPiece = { color: move.color, type: move.piece };
      this.board[move.fr][move.fc] = movedPiece;

      if (move.enPassant) {
        this.board[move.tr][move.tc] = null;
        const capRow = move.color === 'w' ? move.tr + 1 : move.tr - 1;
        this.board[capRow][move.tc] = undo.capturedPiece;
      } else {
        this.board[move.tr][move.tc] = undo.capturedPiece;
      }

      if (move.castle === 'K') {
        this.board[move.tr][7] = this.board[move.tr][5];
        this.board[move.tr][5] = null;
      } else if (move.castle === 'Q') {
        this.board[move.tr][0] = this.board[move.tr][3];
        this.board[move.tr][3] = null;
      }
    }

    generateLegalMoves(capturesOnly) {
      const color = this.turn;
      const pseudo = this.generatePseudoMoves(color, capturesOnly);
      const legal = [];
      for (let i = 0; i < pseudo.length; i++) {
        const m = pseudo[i];
        const undo = this._applyMoveRaw(m);
        if (!this.inCheck(color)) {
          m.from = coordsToSq(m.fr, m.fc);
          m.to = coordsToSq(m.tr, m.tc);
          m.uci = m.from + m.to + (m.promotion || '');
          legal.push(m);
        }
        this._unapplyMoveRaw(undo);
      }
      return legal;
    }

    getMovesFromSquare(sq) {
      const all = this.generateLegalMoves(false);
      return all.filter(m => m.from === sq);
    }

    formatSan(move, allLegalMoves) {
      if (move.castle === 'K') return this._appendCheckSuffix(move, 'O-O');
      if (move.castle === 'Q') return this._appendCheckSuffix(move, 'O-O-O');

      const legal = allLegalMoves || this.generateLegalMoves(false);
      let san = '';

      if (move.piece === 'p') {
        if (move.captured) {
          san += FILES[move.fc] + 'x';
        }
        san += move.to;
        if (move.promotion) {
          san += '=' + move.promotion.toUpperCase();
        }
      } else {
        san += move.piece.toUpperCase();
        const ambiguous = legal.filter(
          m => m.piece === move.piece && m.tr === move.tr && m.tc === move.tc && (m.fr !== move.fr || m.fc !== move.fc)
        );
        if (ambiguous.length > 0) {
          const sameFile = ambiguous.some(m => m.fc === move.fc);
          const sameRank = ambiguous.some(m => m.fr === move.fr);
          if (!sameFile) {
            san += FILES[move.fc];
          } else if (!sameRank) {
            san += RANKS[move.fr];
          } else {
            san += FILES[move.fc] + RANKS[move.fr];
          }
        }
        if (move.captured) san += 'x';
        san += move.to;
      }

      return this._appendCheckSuffix(move, san);
    }

    _appendCheckSuffix(move, san) {
      const undo = this._applyMoveRaw(move);
      const givesCheck = this.inCheck(this.turn);
      let suffix = '';
      if (givesCheck) {
        const replies = this.generateLegalMoves(false);
        suffix = replies.length === 0 ? '#' : '+';
      }
      this._unapplyMoveRaw(undo);
      return san + suffix;
    }

    move(input) {
      const legal = this.generateLegalMoves(false);
      let chosen = null;

      if (typeof input === 'string') {
        const clean = input.trim();
        // Try UCI first (e.g. e2e4, e7e8q)
        chosen = legal.find(m => m.uci === clean.toLowerCase());
        if (!chosen) {
          // Try SAN (strip + / # / ! / ?)
          const stripped = clean.replace(/[+#!?]+$/g, '');
          for (let i = 0; i < legal.length; i++) {
            const san = this.formatSan(legal[i], legal);
            if (san === clean || san.replace(/[+#]+$/g, '') === stripped) {
              chosen = legal[i];
              break;
            }
          }
        }
      } else if (input && typeof input === 'object') {
        if (input.uci) {
          chosen = legal.find(m => m.uci === input.uci);
        } else {
          const promo = input.promotion ? input.promotion.toLowerCase() : undefined;
          chosen = legal.find(
            m => m.from === input.from && m.to === input.to && (!m.promotion || m.promotion === (promo || 'q'))
          );
        }
      }

      if (!chosen) return null;

      const san = this.formatSan(chosen, legal);
      const fenBefore = this.toFen();
      const undo = this._applyMoveRaw(chosen);
      const key = this.positionKey();
      this.positionCounts[key] = (this.positionCounts[key] || 0) + 1;

      const record = Object.assign({}, chosen, {
        san,
        fenBefore,
        fenAfter: this.toFen(),
        posKey: key,
        undo
      });
      this.history.push(record);
      return record;
    }

    undo() {
      if (this.history.length === 0) return null;
      const record = this.history.pop();
      if (this.positionCounts[record.posKey]) {
        this.positionCounts[record.posKey]--;
        if (this.positionCounts[record.posKey] <= 0) {
          delete this.positionCounts[record.posKey];
        }
      }
      this._unapplyMoveRaw(record.undo);
      return record;
    }

    isInsufficientMaterial() {
      const pieces = { w: [], b: [] };
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.type !== 'k') {
            pieces[p.color].push({ type: p.type, colorSq: (r + c) % 2 });
          }
        }
      }
      const w = pieces.w;
      const b = pieces.b;
      if (w.length === 0 && b.length === 0) return true;
      if (w.length === 1 && b.length === 0 && (w[0].type === 'n' || w[0].type === 'b')) return true;
      if (b.length === 1 && w.length === 0 && (b[0].type === 'n' || b[0].type === 'b')) return true;
      if (
        w.length === 1 && b.length === 1 &&
        w[0].type === 'b' && b[0].type === 'b' &&
        w[0].colorSq === b[0].colorSq
      ) {
        return true;
      }
      return false;
    }

    isThreefoldRepetition() {
      const key = this.positionKey();
      return (this.positionCounts[key] || 0) >= 3;
    }

    getStatus() {
      const legal = this.generateLegalMoves(false);
      const inCheck = this.inCheck(this.turn);
      if (legal.length === 0) {
        if (inCheck) {
          return {
            over: true,
            reason: 'checkmate',
            winner: opposite(this.turn),
            label: (this.turn === 'w' ? 'Black' : 'White') + ' wins by checkmate'
          };
        }
        return { over: true, reason: 'stalemate', winner: null, label: 'Draw by stalemate' };
      }
      if (this.halfmoveClock >= 100) {
        return { over: true, reason: 'fifty-move', winner: null, label: 'Draw (50-move rule)' };
      }
      if (this.isThreefoldRepetition()) {
        return { over: true, reason: 'repetition', winner: null, label: 'Draw by repetition' };
      }
      if (this.isInsufficientMaterial()) {
        return { over: true, reason: 'insufficient', winner: null, label: 'Draw (insufficient material)' };
      }
      return { over: false, inCheck, turn: this.turn };
    }

    getMaterialBalance() {
      const vals = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      const initial = { p: 8, n: 2, b: 2, r: 2, q: 1 };
      const onBoard = {
        w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
        b: { p: 0, n: 0, b: 0, r: 0, q: 0 }
      };
      let scoreW = 0;
      let scoreB = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (!p || p.type === 'k') continue;
          onBoard[p.color][p.type]++;
          if (p.color === 'w') scoreW += vals[p.type];
          else scoreB += vals[p.type];
        }
      }
      const capturedByW = []; // black pieces missing
      const capturedByB = []; // white pieces missing
      for (const t of ['q', 'r', 'b', 'n', 'p']) {
        const missB = Math.max(0, initial[t] - onBoard.b[t]);
        const missW = Math.max(0, initial[t] - onBoard.w[t]);
        for (let i = 0; i < missB; i++) capturedByW.push(t);
        for (let i = 0; i < missW; i++) capturedByB.push(t);
      }
      return {
        diff: scoreW - scoreB,
        capturedByW,
        capturedByB
      };
    }
  }

  root.PocketChess = root.PocketChess || {};
  root.PocketChess.ChessGame = ChessGame;
  root.PocketChess.START_FEN = START_FEN;
  root.PocketChess.FILES = FILES;
  root.PocketChess.RANKS = RANKS;
  root.PocketChess.sqToCoords = sqToCoords;
  root.PocketChess.coordsToSq = coordsToSq;
  root.PocketChess.opposite = opposite;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.PocketChess;
  }
})(typeof window !== 'undefined' ? window : globalThis);
