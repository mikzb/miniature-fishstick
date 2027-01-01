/**
 * PocketChess (FishLite) — Main Mobile App Controller
 * Modes:
 *   1. Trainer Mode — Play vs FishLite Engine with live Eval Bar, Coach Move Ratings, Hints & Undo
 *   2. Puzzle Mode  — Curated tactical puzzles with preset solutions & interactive Move-by-Move Explanation Walkthrough
 */
(function (root) {
  'use strict';

  const PC = root.PocketChess;
  const { ChessGame, ChessEngine, BOT_LEVELS, PUZZLES, PIECE_SVG, SoundFX, FILES, RANKS, coordsToSq, sqToCoords } = PC;

  const CAPTURED_UNICODE = { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

  function safeGetStorage(key, fallback) {
    try {
      const val = window.localStorage && window.localStorage.getItem(key);
      return val ? JSON.parse(val) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeSetStorage(key, value) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage disabled in embedded UE5 browser */ }
  }

  class PocketChessApp {
    constructor() {
      this.engine = new ChessEngine();
      this.sound = new SoundFX();

      // Shared UI state
      this.mode = 'puzzle'; // 'puzzle' (default) | 'play'
      this.flipped = false;
      this.selectedSq = null;
      this.legalFromSelected = [];
      this.arrows = [];
      this.hintSquare = null;
      this.wrongSquare = null;
      this.pendingPromo = null;
      this.dragState = null;

      // Trainer state
      this.game = new ChessGame();
      this.botLevel = 'club';
      this.selectedSidePref = 'w'; // 'w' | 'b' | 'r'
      this.playerColor = 'w';
      this.coachEnabled = true;
      this.engineBusy = false;
      this.evalCp = 0;
      this.evalMate = null;
      this.moveReviews = []; // parallel to game.history
      this.lastCoachReview = null;
      this.reviewPly = null; // null = live board, number = inspecting history index

      // Puzzle state
      this.puzzleIndex = 0;
      this.puzzleFilter = 'All';
      const validIds = new Set(PUZZLES.map(p => p.id));
      const savedSolved = safeGetStorage('pocketchess_solved_puzzles', []).filter(id => validIds.has(id));
      this.solvedIds = new Set(savedSolved);
      this.puzzleGame = new ChessGame();
      this.puzzlePhase = 'solving'; // 'setup' | 'solving' | 'explaining'
      this.puzzleSolIdx = 0;
      this.puzzleHintStage = 0;
      this.puzzleBusy = false;
      this.explainSteps = []; // [{ fen, lastMove, san, role, title, explanation, arrows, isFinal }]
      this.explainIdx = 0;
      this.explainTimer = null;

      this._cacheDom();
      this._bindEvents();
      this._buildBotGrid();
      this._updateSoundIcon();

      // Prepare Trainer state quietly, then boot directly into Puzzle Mode
      this._prepareTrainerDefaults();
      this._loadPuzzle(this._findFirstUnsolvedIndex());
    }

    _findFirstUnsolvedIndex() {
      const idx = PUZZLES.findIndex(p => !this.solvedIds.has(p.id));
      return idx >= 0 ? idx : 0;
    }

    _prepareTrainerDefaults() {
      const bot = BOT_LEVELS[this.botLevel];
      this.el.botName.textContent = bot.name;
      this.el.botElo.textContent = bot.elo;
      this.el.userName.textContent = 'You (White)';
    }

    _cacheDom() {
      const $ = id => document.getElementById(id);
      this.el = {
        tabPlay: $('tab-play'),
        tabPuzzle: $('tab-puzzle'),
        btnFlip: $('btn-flip'),
        btnSound: $('btn-sound'),

        trainerTopStrip: $('trainer-top-strip'),
        puzzleTopStrip: $('puzzle-top-strip'),
        botName: $('bot-name'),
        botElo: $('bot-elo'),
        thinkingDot: $('thinking-dot'),
        topCaptured: $('top-captured'),
        bottomCaptured: $('bottom-captured'),
        btnOpenSettings: $('btn-open-settings'),

        puzzleTitle: $('puzzle-title'),
        puzzleSolvedBadge: $('puzzle-solved-badge'),
        puzzleDiffBadge: $('puzzle-diff-badge'),
        puzzleRatingBadge: $('puzzle-rating-badge'),
        puzzleThemeBadge: $('puzzle-theme-badge'),
        puzzleProgressCount: $('puzzle-progress-count'),
        btnPuzzleListTop: $('btn-puzzle-list-top'),

        coachBanner: $('coach-banner'),
        coachBadge: $('coach-badge'),
        coachLabel: $('coach-label'),
        coachEvalText: $('coach-eval-text'),
        coachTip: $('coach-tip'),
        coachActions: $('coach-actions'),
        btnShowBest: $('btn-show-best'),
        btnRetryMove: $('btn-retry-move'),

        puzzleStatusBanner: $('puzzle-status-banner'),
        puzzleStatusBadge: $('puzzle-status-badge'),
        puzzleStatusTitle: $('puzzle-status-title'),
        puzzleStepIndicator: $('puzzle-step-indicator'),
        puzzleStatusText: $('puzzle-status-text'),

        evalBarWrap: $('eval-bar-wrap'),
        evalBar: document.querySelector('.eval-bar'),
        evalBarWhite: $('eval-bar-white'),
        evalBarLabel: $('eval-bar-label'),
        boardWrapper: $('board-wrapper'),
        board: $('board'),
        boardArrows: $('board-arrows'),

        promoOverlay: $('promo-overlay'),
        promoChoices: $('promo-choices'),
        promoCancel: $('promo-cancel'),

        trainerBottomPanel: $('trainer-bottom-panel'),
        userName: $('user-name'),
        userTurnPill: $('user-turn-pill'),
        reviewLiveWrap: $('review-live-wrap'),
        btnBackToLive: $('btn-back-to-live'),
        moveRibbon: $('move-ribbon'),

        puzzleExplainPanel: $('puzzle-explain-panel'),
        explainStepBadge: $('explain-step-badge'),
        explainMoveSan: $('explain-move-san'),
        explainRoleTag: $('explain-role-tag'),
        explainMoveTitle: $('explain-move-title'),
        explainMoveText: $('explain-move-text'),
        explainTakeaway: $('explain-takeaway'),
        btnNextPuzzleInline: $('btn-next-puzzle-inline'),
        btnExpFirst: $('btn-exp-first'),
        btnExpPrev: $('btn-exp-prev'),
        btnExpPlay: $('btn-exp-play'),
        btnExpNext: $('btn-exp-next'),
        btnExpLast: $('btn-exp-last'),

        trainerControls: $('trainer-controls'),
        puzzleControls: $('puzzle-controls'),
        btnNewGame: $('btn-new-game'),
        btnHint: $('btn-hint'),
        btnUndo: $('btn-undo'),
        btnCoachToggle: $('btn-coach-toggle'),

        btnPuzzleList: $('btn-puzzle-list'),
        btnPuzzleHint: $('btn-puzzle-hint'),
        btnPuzzleSolution: $('btn-puzzle-solution'),
        btnPuzzleRetry: $('btn-puzzle-retry'),

        modalSettings: $('modal-settings'),
        botGrid: $('bot-grid'),
        btnStartGame: $('btn-start-game'),

        modalPuzzles: $('modal-puzzles'),
        puzzleFilterBar: $('puzzle-filter-bar'),
        puzzleListContainer: $('puzzle-list-container'),

        modalGameover: $('modal-gameover'),
        gameoverTitle: $('gameover-title'),
        gameoverSubtitle: $('gameover-subtitle'),
        gameoverStats: $('gameover-stats'),
        btnGameoverReview: $('btn-gameover-review'),
        btnGameoverRematch: $('btn-gameover-rematch')
      };
    }

    _bindEvents() {
      // Mode tabs
      this.el.tabPlay.addEventListener('click', () => this.switchMode('play'));
      this.el.tabPuzzle.addEventListener('click', () => this.switchMode('puzzle'));

      // Top bar
      this.el.btnFlip.addEventListener('click', () => {
        this.flipped = !this.flipped;
        this.render();
      });
      this.el.btnSound.addEventListener('click', () => {
        this.sound.toggleMute();
        this._updateSoundIcon();
      });

      // Trainer buttons
      this.el.btnOpenSettings.addEventListener('click', () => this._openModal('modal-settings'));
      this.el.btnNewGame.addEventListener('click', () => this._openModal('modal-settings'));
      this.el.btnHint.addEventListener('click', () => this._showTrainerHint());
      this.el.btnUndo.addEventListener('click', () => this._undoTrainerMove());
      this.el.btnCoachToggle.addEventListener('click', () => this._toggleCoach());
      this.el.btnShowBest.addEventListener('click', () => this._toggleBestArrow());
      this.el.btnRetryMove.addEventListener('click', () => this._undoTrainerMove());
      this.el.btnBackToLive.addEventListener('click', () => {
        this.reviewPly = null;
        this.render();
      });

      // Settings modal
      document.querySelectorAll('.side-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.side-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.selectedSidePref = btn.dataset.side;
        });
      });
      this.el.btnStartGame.addEventListener('click', () => {
        this._closeModal('modal-settings');
        this._startTrainerGame();
      });

      // Puzzle controls
      this.el.btnPuzzleList.addEventListener('click', () => this._openPuzzleLibrary());
      this.el.btnPuzzleListTop.addEventListener('click', () => this._openPuzzleLibrary());
      this.el.btnPuzzleHint.addEventListener('click', () => this._showPuzzleHint());
      this.el.btnPuzzleSolution.addEventListener('click', () => this._enterExplanationWalkthrough(0));
      this.el.btnPuzzleRetry.addEventListener('click', () => this._loadPuzzle(this.puzzleIndex));
      this.el.btnNextPuzzleInline.addEventListener('click', () => {
        const nextIdx = (this.puzzleIndex + 1) % PUZZLES.length;
        this._loadPuzzle(nextIdx);
      });

      // Walkthrough nav
      this.el.btnExpFirst.addEventListener('click', () => this._goExplainStep(0));
      this.el.btnExpPrev.addEventListener('click', () => this._goExplainStep(this.explainIdx - 1));
      this.el.btnExpNext.addEventListener('click', () => this._goExplainStep(this.explainIdx + 1));
      this.el.btnExpLast.addEventListener('click', () => this._goExplainStep(this.explainSteps.length - 1));
      this.el.btnExpPlay.addEventListener('click', () => this._toggleExplainAutoplay());

      // Puzzle filter chips
      this.el.puzzleFilterBar.addEventListener('click', e => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;
        this.puzzleFilter = chip.dataset.diff;
        this.el.puzzleFilterBar.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this._renderPuzzleList();
      });

      // Game over modal
      this.el.btnGameoverReview.addEventListener('click', () => this._closeModal('modal-gameover'));
      this.el.btnGameoverRematch.addEventListener('click', () => {
        this._closeModal('modal-gameover');
        this._startTrainerGame();
      });

      // Close modals via X or backdrop
      document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => this._closeModal(btn.dataset.close));
      });
      document.querySelectorAll('.modal-backdrop').forEach(bg => {
        bg.addEventListener('click', e => {
          if (e.target === bg) bg.classList.add('hidden');
        });
      });

      // Promotion cancel
      this.el.promoCancel.addEventListener('click', () => {
        this.pendingPromo = null;
        this.el.promoOverlay.classList.add('hidden');
      });

      // Pointer drag & click interaction on board
      this.el.board.addEventListener('pointerdown', e => this._onBoardPointerDown(e));
      window.addEventListener('pointermove', e => this._onPointerMove(e));
      window.addEventListener('pointerup', e => this._onPointerUp(e));
    }

    _updateSoundIcon() {
      this.el.btnSound.textContent = this.sound.muted ? '🔇' : '🔊';
    }

    _openModal(id) {
      document.getElementById(id).classList.remove('hidden');
    }

    _closeModal(id) {
      document.getElementById(id).classList.add('hidden');
    }

    _buildBotGrid() {
      this.el.botGrid.innerHTML = '';
      Object.values(BOT_LEVELS).forEach(bot => {
        const card = document.createElement('button');
        card.className = 'bot-card' + (bot.id === this.botLevel ? ' selected' : '');
        card.dataset.bot = bot.id;
        card.innerHTML = `
          <div class="bot-card-top">
            <span>${bot.name}</span>
            <span class="bot-card-elo">${bot.elo}</span>
          </div>
          <div class="bot-card-desc">${bot.tagline}</div>
        `;
        card.addEventListener('click', () => {
          this.botLevel = bot.id;
          this.el.botGrid.querySelectorAll('.bot-card').forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
        });
        this.el.botGrid.appendChild(card);
      });
    }

    switchMode(newMode) {
      if (this.mode === newMode) return;
      this.engine.cancel();
      this._stopExplainAutoplay();
      this.mode = newMode;
      this.selectedSq = null;
      this.legalFromSelected = [];
      this.arrows = [];
      this.hintSquare = null;
      this.wrongSquare = null;
      this.pendingPromo = null;
      this.el.promoOverlay.classList.add('hidden');

      const isPlay = newMode === 'play';
      this.el.tabPlay.classList.toggle('active', isPlay);
      this.el.tabPlay.setAttribute('aria-selected', String(isPlay));
      this.el.tabPuzzle.classList.toggle('active', !isPlay);
      this.el.tabPuzzle.setAttribute('aria-selected', String(!isPlay));

      this.el.trainerTopStrip.classList.toggle('hidden', !isPlay);
      this.el.puzzleTopStrip.classList.toggle('hidden', isPlay);
      this.el.coachBanner.classList.toggle('hidden', !isPlay);
      this.el.trainerBottomPanel.classList.toggle('hidden', !isPlay);
      this.el.trainerControls.classList.toggle('hidden', !isPlay);
      this.el.puzzleControls.classList.toggle('hidden', isPlay);
      this.el.evalBarWrap.classList.toggle('hidden', !isPlay);

      if (isPlay) {
        this.el.puzzleStatusBanner.classList.add('hidden');
        this.el.puzzleExplainPanel.classList.add('hidden');
        this.flipped = this.playerColor === 'b';
        this.render();
      } else {
        this._loadPuzzle(this.puzzleIndex);
      }
    }

    // =========================================================================
    // TRAINER MODE
    // =========================================================================
    _startTrainerGame() {
      this.engine.cancel();
      this.game = new ChessGame();
      this.engineBusy = false;
      this.selectedSq = null;
      this.legalFromSelected = [];
      this.arrows = [];
      this.hintSquare = null;
      this.wrongSquare = null;
      this.moveReviews = [];
      this.lastCoachReview = null;
      this.reviewPly = null;
      this.evalCp = 0;
      this.evalMate = null;

      if (this.selectedSidePref === 'r') {
        this.playerColor = Math.random() < 0.5 ? 'w' : 'b';
      } else {
        this.playerColor = this.selectedSidePref;
      }
      this.flipped = this.playerColor === 'b';

      const bot = BOT_LEVELS[this.botLevel];
      this.el.botName.textContent = bot.name;
      this.el.botElo.textContent = bot.elo;
      this.el.userName.textContent = this.playerColor === 'w' ? 'You (White)' : 'You (Black)';

      this._setCoachMessage('info', '♞', 'Ready to Train',
        'Playing as ' + (this.playerColor === 'w' ? 'White' : 'Black') + ' vs ' + bot.name + ' (' + bot.elo + ').', false);

      this.render();

      if (this.game.turn !== this.playerColor) {
        this._triggerEngineMove();
      }
    }

    _toggleCoach() {
      this.coachEnabled = !this.coachEnabled;
      this.el.btnCoachToggle.classList.toggle('active-toggle', this.coachEnabled);
      this.el.btnCoachToggle.querySelector('.act-lbl').textContent = this.coachEnabled ? 'Coach On' : 'Coach Off';
      if (!this.coachEnabled) {
        this._setCoachMessage('info', '♞', 'Coach Paused', 'Tap "Coach Off" anytime to re-enable live move ratings.', false);
      } else {
        this._setCoachMessage('best', '★', 'Coach Enabled', 'Every move you play will be analyzed and graded.', false);
      }
    }

    _setCoachMessage(cat, badge, label, tip, showActions) {
      this.el.coachBadge.className = 'coach-badge cat-' + cat;
      this.el.coachBadge.textContent = badge;
      this.el.coachLabel.textContent = label;
      this.el.coachTip.textContent = tip;
      this.el.coachActions.classList.toggle('hidden', !showActions);
    }

    _toggleBestArrow() {
      if (!this.lastCoachReview || !this.lastCoachReview.bestMove) return;
      const bm = this.lastCoachReview.bestMove;
      if (this.arrows.length > 0 && this.arrows[0].from === bm.from && this.arrows[0].to === bm.to) {
        this.arrows = [];
      } else {
        this.arrows = [{ from: bm.from, to: bm.to, color: 'green' }];
      }
      this._renderArrows();
    }

    _showTrainerHint() {
      if (this.mode !== 'play' || this.engineBusy || this.reviewPly !== null) return;
      const status = this.game.getStatus();
      if (status.over || this.game.turn !== this.playerColor) return;

      const res = this.engine.searchSync(this.game, { maxDepth: 3, timeMs: 260, useBook: false });
      if (res.bestMove) {
        const san = this.game.formatSan(res.bestMove);
        this.arrows = [{ from: res.bestMove.from, to: res.bestMove.to, color: 'green' }];
        this.hintSquare = res.bestMove.from;
        this._setCoachMessage('best', '💡', 'Coach Hint: ' + san,
          'Try playing ' + san + ' (' + res.bestMove.from + ' → ' + res.bestMove.to + ').', false);
        this.render();
      }
    }

    _undoTrainerMove() {
      if (this.mode !== 'play') return;
      this.engine.cancel();
      this.engineBusy = false;
      this.reviewPly = null;
      this.selectedSq = null;
      this.legalFromSelected = [];
      this.arrows = [];
      this.hintSquare = null;

      if (this.game.history.length === 0) return;

      // Undo back to player's turn (usually 2 plies, or 1 if bot hasn't moved yet)
      this.game.undo();
      this.moveReviews.pop();
      if (this.game.history.length > 0 && this.game.turn !== this.playerColor) {
        this.game.undo();
        this.moveReviews.pop();
      }

      this.lastCoachReview = null;
      const q = this.engine.quickEval(this.game);
      this.evalCp = q.scoreCp;
      this.evalMate = q.mateIn;
      this._setCoachMessage('info', '↶', 'Move Taken Back', 'Try a different continuation!', false);
      this.render();
    }

    _playTrainerPlayerMove(from, to, promotion) {
      const fenBefore = this.game.toFen();
      const rec = this.game.move({ from, to, promotion });
      if (!rec) return false;

      this.selectedSq = null;
      this.legalFromSelected = [];
      this.arrows = [];
      this.hintSquare = null;
      this.reviewPly = null;

      this._playMoveSound(rec, this.game);

      // Coach evaluation of the player's move
      if (this.coachEnabled) {
        const review = this.engine.analyzePlayerMove(fenBefore, rec, this.game);
        this.moveReviews.push(review);
        this.lastCoachReview = review;
        this.evalCp = review.evalAfterCp;
        this.evalMate = null;
        const needsHelp = review.category === 'inaccuracy' || review.category === 'mistake' || review.category === 'blunder';
        this._setCoachMessage(review.category, review.badge, review.label, review.tip, needsHelp);
      } else {
        this.moveReviews.push(null);
        const q = this.engine.quickEval(this.game);
        this.evalCp = q.scoreCp;
        this.evalMate = q.mateIn;
      }

      this.render();

      const status = this.game.getStatus();
      if (status.over) {
        this._handleTrainerGameOver(status);
        return true;
      }

      this._triggerEngineMove();
      return true;
    }

    _triggerEngineMove() {
      this.engineBusy = true;
      this.el.thinkingDot.classList.remove('hidden');
      this._updateTurnPill();

      this.engine.searchAsync(this.game, this.botLevel, result => {
        this.engineBusy = false;
        this.el.thinkingDot.classList.add('hidden');

        if (this.mode !== 'play' || !result.move) {
          this.render();
          return;
        }

        const rec = this.game.move({ uci: result.move.uci });
        this.moveReviews.push(null);
        this.evalCp = result.scoreCp;
        this.evalMate = result.mateIn;
        if (rec) this._playMoveSound(rec, this.game);

        this.render();

        const status = this.game.getStatus();
        if (status.over) {
          this._handleTrainerGameOver(status);
        }
      });
    }

    _handleTrainerGameOver(status) {
      this.sound.gameEnd();
      let title = 'Draw';
      if (status.winner) {
        title = status.winner === this.playerColor ? 'Victory! 🏆' : 'Defeat';
      }
      this.el.gameoverTitle.textContent = title;
      this.el.gameoverSubtitle.textContent = status.label;

      // Tally coach ratings for player moves
      let best = 0, good = 0, errors = 0, totalLoss = 0, count = 0;
      for (const rev of this.moveReviews) {
        if (!rev) continue;
        count++;
        totalLoss += Math.min(rev.cpLoss, 400);
        if (rev.category === 'best' || rev.category === 'excellent') best++;
        else if (rev.category === 'good') good++;
        else errors++;
      }
      const accuracy = count > 0 ? Math.max(15, Math.min(100, Math.round(100 - (totalLoss / count) * 0.28))) : 100;

      this.el.gameoverStats.innerHTML = `
        <div class="stat-box">
          <div class="stat-num" style="color: var(--accent-green)">${accuracy}%</div>
          <div class="stat-lbl">Accuracy</div>
        </div>
        <div class="stat-box">
          <div class="stat-num" style="color: var(--cat-good)">${best + good}</div>
          <div class="stat-lbl">Strong Moves</div>
        </div>
        <div class="stat-box">
          <div class="stat-num" style="color: var(--cat-blunder)">${errors}</div>
          <div class="stat-lbl">Mistakes</div>
        </div>
      `;

      setTimeout(() => {
        if (this.mode === 'play') this._openModal('modal-gameover');
      }, 450);
    }

    // =========================================================================
    // PUZZLE MODE + MOVE-BY-MOVE EXPLANATION WALKTHROUGH
    // =========================================================================
    _loadPuzzle(index) {
      this._stopExplainAutoplay();
      this.puzzleIndex = ((index % PUZZLES.length) + PUZZLES.length) % PUZZLES.length;
      const puz = PUZZLES[this.puzzleIndex];

      this.puzzleGame = new ChessGame(puz.fen);
      this.flipped = puz.playerColor === 'b';
      this.puzzleSolIdx = 0;
      this.puzzleHintStage = 0;
      this.puzzleBusy = false;
      this.selectedSq = null;
      this.legalFromSelected = [];
      this.arrows = [];
      this.hintSquare = null;
      this.wrongSquare = null;
      this.pendingPromo = null;

      // Update header metadata
      this.el.puzzleTitle.textContent = puz.title;
      this.el.puzzleDiffBadge.textContent = puz.difficulty;
      this.el.puzzleDiffBadge.className = 'tag-pill diff-' + puz.difficulty.toLowerCase();
      this.el.puzzleRatingBadge.textContent = '★ ' + puz.rating;
      this.el.puzzleThemeBadge.textContent = puz.theme;
      this.el.puzzleSolvedBadge.classList.toggle('hidden', !this.solvedIds.has(puz.id));
      this.el.puzzleProgressCount.textContent = this.solvedIds.size + '/' + PUZZLES.length;

      // Show solving banner, hide explanation panel
      this.el.puzzleStatusBanner.classList.remove('hidden');
      this.el.puzzleExplainPanel.classList.add('hidden');
      this.el.btnPuzzleHint.disabled = false;

      const sideName = puz.playerColor === 'w' ? 'White' : 'Black';
      const playerMovesTotal = puz.solution.filter(s => s.role === 'player').length;

      if (puz.setupMove) {
        this.puzzlePhase = 'setup';
        this.puzzleBusy = true;
        this._setPuzzleStatus('info', '👀', 'Watch the Setup…', 'Move 1/' + playerMovesTotal, puz.setupMove.explanation);
        this.render();

        setTimeout(() => {
          if (this.mode !== 'puzzle' || PUZZLES[this.puzzleIndex].id !== puz.id) return;
          const rec = this.puzzleGame.move(puz.setupMove.uci);
          if (rec) this._playMoveSound(rec, this.puzzleGame);
          this.puzzlePhase = 'solving';
          this.puzzleBusy = false;
          this._setPuzzleStatus(
            'info',
            puz.playerColor === 'w' ? '♔' : '♚',
            sideName + ' to Move',
            'Move 1/' + playerMovesTotal,
            'Find the winning tactic! (' + puz.theme + ')'
          );
          this.render();
        }, 550);
      } else {
        this.puzzlePhase = 'solving';
        this._setPuzzleStatus(
          'info',
          puz.playerColor === 'w' ? '♔' : '♚',
          sideName + ' to Move',
          'Move 1/' + playerMovesTotal,
          'Find the winning tactic! (' + puz.theme + ')'
        );
        this.render();
      }
    }

    _setPuzzleStatus(cat, badge, title, stepText, tip) {
      this.el.puzzleStatusBadge.className = 'coach-badge cat-' + cat;
      this.el.puzzleStatusBadge.textContent = badge;
      this.el.puzzleStatusTitle.textContent = title;
      this.el.puzzleStepIndicator.textContent = stepText;
      this.el.puzzleStatusText.textContent = tip;
    }

    _playPuzzleMove(from, to, promotion) {
      if (this.puzzlePhase !== 'solving' || this.puzzleBusy) return false;
      const puz = PUZZLES[this.puzzleIndex];
      const expected = puz.solution[this.puzzleSolIdx];
      if (!expected) return false;

      const uciAttempt = from + to + (promotion || '');
      const testClone = this.puzzleGame.clone();
      const testRec = testClone.move({ from, to, promotion });
      if (!testRec) return false;

      // Accept preset solution move OR any alternate immediate checkmate on the final ply
      const isExpected = testRec.uci === expected.uci;
      const isAltMate = this.puzzleSolIdx === puz.solution.length - 1 &&
        testClone.getStatus().reason === 'checkmate';

      if (!isExpected && !isAltMate) {
        // Wrong move feedback
        this.sound.wrong();
        this.selectedSq = null;
        this.legalFromSelected = [];
        this.wrongSquare = to;
        this.el.boardWrapper.classList.remove('shake');
        void this.el.boardWrapper.offsetWidth;
        this.el.boardWrapper.classList.add('shake');

        const playerMovesDone = puz.solution.slice(0, this.puzzleSolIdx).filter(s => s.role === 'player').length + 1;
        const playerMovesTotal = puz.solution.filter(s => s.role === 'player').length;
        this._setPuzzleStatus(
          'blunder', '✕', 'Not Quite!',
          'Move ' + playerMovesDone + '/' + playerMovesTotal,
          testRec.san + ' misses the tactic. Try again — or tap Hint!'
        );
        this.render();
        setTimeout(() => {
          this.wrongSquare = null;
          this.render();
        }, 650);
        return false;
      }

      // Correct move!
      const rec = this.puzzleGame.move({ uci: testRec.uci });
      this.selectedSq = null;
      this.legalFromSelected = [];
      this.arrows = [];
      this.hintSquare = null;
      this.wrongSquare = null;
      this.puzzleHintStage = 0;
      this.puzzleSolIdx++;

      // Check if puzzle is finished
      if (this.puzzleSolIdx >= puz.solution.length) {
        this.sound.solved();
        this.solvedIds.add(puz.id);
        safeSetStorage('pocketchess_solved_puzzles', Array.from(this.solvedIds));
        this.el.puzzleSolvedBadge.classList.remove('hidden');
        this.el.puzzleProgressCount.textContent = this.solvedIds.size + '/' + PUZZLES.length;

        this._setPuzzleStatus('best', '★', 'Puzzle Solved!', 'Complete', 'Review the move-by-move breakdown below!');
        this.render();

        // Automatically open Move-by-Move Explanation Walkthrough at the final winning move (and user can step from Start -> End)
        setTimeout(() => {
          if (this.mode === 'puzzle' && PUZZLES[this.puzzleIndex].id === puz.id) {
            this._enterExplanationWalkthrough(null, true);
          }
        }, 420);
        return true;
      }

      // Play opponent's preset reply automatically
      this.sound.correct();
      const playerMovesDone = puz.solution.slice(0, this.puzzleSolIdx).filter(s => s.role === 'player').length;
      const playerMovesTotal = puz.solution.filter(s => s.role === 'player').length;
      this._setPuzzleStatus('best', '✓', 'Great Move! ' + rec.san,
        'Move ' + playerMovesDone + '/' + playerMovesTotal,
        'Keep going — watch your opponent’s forced reply…');
      this.puzzleBusy = true;
      this.render();

      const oppStep = puz.solution[this.puzzleSolIdx];
      setTimeout(() => {
        if (this.mode !== 'puzzle' || PUZZLES[this.puzzleIndex].id !== puz.id) return;
        const oppRec = this.puzzleGame.move(oppStep.uci);
        if (oppRec) this._playMoveSound(oppRec, this.puzzleGame);
        this.puzzleSolIdx++;
        this.puzzleBusy = false;

        const nextPlayerNum = puz.solution.slice(0, this.puzzleSolIdx).filter(s => s.role === 'player').length + 1;
        this._setPuzzleStatus('info', '★', 'Find the Follow-Up!',
          'Move ' + nextPlayerNum + '/' + playerMovesTotal,
          'Opponent replied ' + (oppRec ? oppRec.san : oppStep.uci) + '. Finish the tactic!');
        this.render();
      }, 480);

      return true;
    }

    _showPuzzleHint() {
      if (this.mode !== 'puzzle' || this.puzzlePhase !== 'solving' || this.puzzleBusy) return;
      const puz = PUZZLES[this.puzzleIndex];
      const expected = puz.solution[this.puzzleSolIdx];
      if (!expected) return;

      const from = expected.uci.slice(0, 2);
      const to = expected.uci.slice(2, 4);
      const playerMovesNum = puz.solution.slice(0, this.puzzleSolIdx).filter(s => s.role === 'player').length + 1;
      const playerMovesTotal = puz.solution.filter(s => s.role === 'player').length;

      if (this.puzzleHintStage === 0) {
        this.puzzleHintStage = 1;
        this.hintSquare = from;
        this.arrows = [];
        this._setPuzzleStatus('inaccuracy', '💡', 'Hint (Piece)',
          'Move ' + playerMovesNum + '/' + playerMovesTotal,
          'Look closely at the piece on ' + from + '. Tap Hint again to see the exact move.');
      } else {
        this.puzzleHintStage = 2;
        this.hintSquare = from;
        this.arrows = [{ from, to, color: 'green' }];
        this._setPuzzleStatus('inaccuracy', '💡', 'Hint (Move)',
          'Move ' + playerMovesNum + '/' + playerMovesTotal,
          'Move from ' + from + ' to ' + to + (expected.uci.length === 5 ? ' and promote to ' + expected.uci[4].toUpperCase() : '') + '.');
      }
      this.render();
    }

    /**
     * Builds the full move-by-move walkthrough timeline for the current puzzle
     * and opens the interactive Explanation Panel below the board.
     */
    _enterExplanationWalkthrough(startIndex, justSolved) {
      this._stopExplainAutoplay();
      const puz = PUZZLES[this.puzzleIndex];
      const g = new ChessGame(puz.fen);
      const steps = [];

      if (puz.setupMove) {
        const rec = g.move(puz.setupMove.uci);
        steps.push({
          fen: g.toFen(),
          lastMove: rec ? { from: rec.from, to: rec.to } : null,
          san: rec ? rec.san : puz.setupMove.uci,
          role: 'setup',
          title: 'The Setup Position',
          explanation: puz.setupMove.explanation,
          arrows: rec ? [{ from: rec.from, to: rec.to, color: 'yellow' }] : [],
          isFinal: false
        });
      } else {
        steps.push({
          fen: g.toFen(),
          lastMove: null,
          san: 'Start',
          role: 'setup',
          title: 'Starting Position',
          explanation: 'Study the position carefully before stepping through the winning combination.',
          arrows: [],
          isFinal: false
        });
      }

      for (let i = 0; i < puz.solution.length; i++) {
        const s = puz.solution[i];
        const rec = g.move(s.uci);
        steps.push({
          fen: g.toFen(),
          lastMove: rec ? { from: rec.from, to: rec.to } : null,
          san: rec ? rec.san : s.uci,
          role: s.role,
          title: s.title,
          explanation: s.explanation,
          arrows: s.arrows || [],
          isFinal: i === puz.solution.length - 1
        });
      }

      this.explainSteps = steps;
      this.puzzlePhase = 'explaining';
      this.puzzleBusy = false;
      this.selectedSq = null;
      this.legalFromSelected = [];
      this.hintSquare = null;
      this.wrongSquare = null;

      this.el.puzzleStatusBanner.classList.add('hidden');
      this.el.puzzleExplainPanel.classList.remove('hidden');
      this.el.btnPuzzleHint.disabled = true;

      // Start at step 1 (the first player move) if just solved or requested, so user immediately sees move-by-move explanation from move 1!
      const targetIdx = typeof startIndex === 'number'
        ? startIndex
        : (justSolved ? Math.min(1, steps.length - 1) : Math.min(1, steps.length - 1));
      this._goExplainStep(targetIdx);
    }

    _goExplainStep(idx) {
      if (!this.explainSteps.length) return;
      const clamped = Math.max(0, Math.min(this.explainSteps.length - 1, idx));
      this.explainIdx = clamped;
      const step = this.explainSteps[clamped];
      const puz = PUZZLES[this.puzzleIndex];

      this.puzzleGame = new ChessGame(step.fen);
      this.arrows = step.arrows || [];

      this.el.explainStepBadge.textContent = 'Step ' + (clamped + 1) + '/' + this.explainSteps.length;
      this.el.explainMoveSan.textContent = step.san;
      this.el.explainRoleTag.className = 'role-tag role-' + step.role;
      this.el.explainRoleTag.textContent =
        step.role === 'player' ? 'Key Move' : step.role === 'opponent' ? 'Opponent Reply' : 'Setup';

      this.el.explainMoveTitle.textContent = step.title;
      this.el.explainMoveText.textContent = step.explanation;

      if (step.isFinal && puz.summary) {
        this.el.explainTakeaway.textContent = 'Key Takeaway: ' + puz.summary;
        this.el.explainTakeaway.classList.remove('hidden');
      } else {
        this.el.explainTakeaway.classList.add('hidden');
      }

      this.el.btnExpFirst.disabled = clamped === 0;
      this.el.btnExpPrev.disabled = clamped === 0;
      this.el.btnExpNext.disabled = clamped === this.explainSteps.length - 1;
      this.el.btnExpLast.disabled = clamped === this.explainSteps.length - 1;

      this.render();
    }

    _toggleExplainAutoplay() {
      if (this.explainTimer) {
        this._stopExplainAutoplay();
        return;
      }
      if (this.explainIdx >= this.explainSteps.length - 1) {
        this._goExplainStep(0);
      }
      this.el.btnExpPlay.textContent = '⏸ Pause';
      this.explainTimer = setInterval(() => {
        if (this.explainIdx < this.explainSteps.length - 1) {
          this._goExplainStep(this.explainIdx + 1);
          this.sound.move();
        } else {
          this._stopExplainAutoplay();
        }
      }, 1700);
    }

    _stopExplainAutoplay() {
      if (this.explainTimer) {
        clearInterval(this.explainTimer);
        this.explainTimer = null;
      }
      if (this.el && this.el.btnExpPlay) {
        this.el.btnExpPlay.textContent = '▶ Play';
      }
    }

    _openPuzzleLibrary() {
      this._renderPuzzleList();
      this._openModal('modal-puzzles');
    }

    _renderPuzzleList() {
      this.el.puzzleListContainer.innerHTML = '';
      PUZZLES.forEach((puz, idx) => {
        if (this.puzzleFilter !== 'All' && puz.difficulty !== this.puzzleFilter) return;
        const solved = this.solvedIds.has(puz.id);
        const item = document.createElement('button');
        item.className = 'puzzle-item' + (idx === this.puzzleIndex ? ' current' : '');
        item.innerHTML = `
          <div class="puzzle-item-left">
            <div class="puzzle-item-title">${idx + 1}. ${puz.title}</div>
            <div class="puzzle-item-sub">
              <span class="tag-pill diff-${puz.difficulty.toLowerCase()}">${puz.difficulty}</span>
              <span class="tag-pill">★ ${puz.rating}</span>
              <span>${puz.theme}</span>
            </div>
          </div>
          <div class="puzzle-item-status ${solved ? 'solved' : ''}">
            ${solved ? '✓ Solved' : 'Play →'}
          </div>
        `;
        item.addEventListener('click', () => {
          this._closeModal('modal-puzzles');
          this._loadPuzzle(idx);
        });
        this.el.puzzleListContainer.appendChild(item);
      });
    }

    // =========================================================================
    // BOARD INTERACTION (CLICK-TO-MOVE + POINTER DRAG-AND-DROP)
    // =========================================================================
    _getActiveGame() {
      if (this.mode === 'puzzle') return this.puzzleGame;
      if (this.reviewPly !== null) {
        if (this.reviewPly < 0) return new ChessGame();
        return new ChessGame(this.game.history[this.reviewPly].fenAfter);
      }
      return this.game;
    }

    _canInteractNow() {
      if (this.pendingPromo) return false;
      if (this.mode === 'play') {
        if (this.engineBusy || this.reviewPly !== null) return false;
        const status = this.game.getStatus();
        return !status.over && this.game.turn === this.playerColor;
      } else {
        return this.puzzlePhase === 'solving' && !this.puzzleBusy;
      }
    }

    _squareFromPoint(clientX, clientY) {
      const rect = this.el.board.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
        return null;
      }
      const colVis = Math.floor(((clientX - rect.left) / rect.width) * 8);
      const rowVis = Math.floor(((clientY - rect.top) / rect.height) * 8);
      if (colVis < 0 || colVis > 7 || rowVis < 0 || rowVis > 7) return null;
      const r = this.flipped ? 7 - rowVis : rowVis;
      const c = this.flipped ? 7 - colVis : colVis;
      return coordsToSq(r, c);
    }

    _onBoardPointerDown(e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (!this._canInteractNow()) return;

      const sq = this._squareFromPoint(e.clientX, e.clientY);
      if (!sq) return;

      const activeGame = this._getActiveGame();
      const piece = activeGame.get(sq);

      // If a square is already selected and user tapped a legal target square, move immediately
      if (this.selectedSq && this.legalFromSelected.some(m => m.to === sq)) {
        this._attemptMove(this.selectedSq, sq);
        return;
      }

      // Select own piece & prepare possible drag
      if (piece && piece.color === activeGame.turn) {
        const wasSelected = this.selectedSq === sq;
        this.selectedSq = sq;
        this.legalFromSelected = activeGame.getMovesFromSquare(sq);
        this.render();

        this.dragState = {
          fromSq: sq,
          pieceKey: piece.color + piece.type,
          startX: e.clientX,
          startY: e.clientY,
          dragging: false,
          wasSelected,
          ghostEl: null
        };
      } else {
        this.selectedSq = null;
        this.legalFromSelected = [];
        this.render();
      }
    }

    _onPointerMove(e) {
      if (!this.dragState) return;
      const dx = e.clientX - this.dragState.startX;
      const dy = e.clientY - this.dragState.startY;
      if (!this.dragState.dragging && Math.hypot(dx, dy) > 6) {
        this.dragState.dragging = true;
        const sqSize = this.el.board.getBoundingClientRect().width / 8;
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.style.width = sqSize + 'px';
        ghost.style.height = sqSize + 'px';
        ghost.innerHTML = PIECE_SVG[this.dragState.pieceKey];
        document.body.appendChild(ghost);
        this.dragState.ghostEl = ghost;

        const originEl = this.el.board.querySelector('[data-sq="' + this.dragState.fromSq + '"] .piece');
        if (originEl) originEl.classList.add('dragging-origin');
      }

      if (this.dragState.dragging && this.dragState.ghostEl) {
        this.dragState.ghostEl.style.left = e.clientX + 'px';
        this.dragState.ghostEl.style.top = e.clientY + 'px';
      }
    }

    _onPointerUp(e) {
      if (!this.dragState) return;
      const ds = this.dragState;
      this.dragState = null;

      if (ds.ghostEl) {
        ds.ghostEl.remove();
      }
      const originEl = this.el.board.querySelector('[data-sq="' + ds.fromSq + '"] .piece');
      if (originEl) originEl.classList.remove('dragging-origin');

      if (ds.dragging) {
        const dropSq = this._squareFromPoint(e.clientX, e.clientY);
        if (dropSq && dropSq !== ds.fromSq && this.legalFromSelected.some(m => m.to === dropSq)) {
          this._attemptMove(ds.fromSq, dropSq);
        } else {
          this.render();
        }
      } else if (ds.wasSelected) {
        // Clicking the already selected piece toggles selection off
        this.selectedSq = null;
        this.legalFromSelected = [];
        this.render();
      }
    }

    _attemptMove(from, to) {
      const matching = this.legalFromSelected.filter(m => m.to === to);
      if (matching.length === 0) return;

      // Check if pawn promotion
      if (matching.some(m => m.promotion)) {
        this._openPromotionPicker(from, to, matching[0].color);
        return;
      }

      if (this.mode === 'play') {
        this._playTrainerPlayerMove(from, to);
      } else {
        this._playPuzzleMove(from, to);
      }
    }

    _openPromotionPicker(from, to, color) {
      this.pendingPromo = { from, to, color };
      this.el.promoChoices.innerHTML = '';
      for (const type of ['q', 'r', 'b', 'n']) {
        const btn = document.createElement('button');
        btn.className = 'promo-btn';
        btn.innerHTML = PIECE_SVG[color + type];
        btn.title = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[type];
        btn.addEventListener('click', () => {
          const p = this.pendingPromo;
          this.pendingPromo = null;
          this.el.promoOverlay.classList.add('hidden');
          if (this.mode === 'play') {
            this._playTrainerPlayerMove(p.from, p.to, type);
          } else {
            this._playPuzzleMove(p.from, p.to, type);
          }
        });
        this.el.promoChoices.appendChild(btn);
      }
      this.el.promoOverlay.classList.remove('hidden');
    }

    _playMoveSound(rec, gameAfter) {
      if (gameAfter.inCheck(gameAfter.turn)) {
        this.sound.check();
      } else if (rec.castle) {
        this.sound.castle();
      } else if (rec.captured) {
        this.sound.capture();
      } else {
        this.sound.move();
      }
    }

    // =========================================================================
    // RENDERING
    // =========================================================================
    render() {
      this._renderBoard();
      this._renderArrows();
      if (this.mode === 'play') {
        this._renderEvalBar();
        this._renderCaptured();
        this._renderMoveRibbon();
        this._updateTurnPill();
      }
    }

    _renderBoard() {
      const activeGame = this._getActiveGame();
      let lastMove = null;
      if (this.mode === 'play') {
        if (this.reviewPly !== null) {
          lastMove = this.reviewPly >= 0 ? this.game.history[this.reviewPly] : null;
        } else if (this.game.history.length > 0) {
          lastMove = this.game.history[this.game.history.length - 1];
        }
      } else if (this.puzzlePhase === 'explaining' && this.explainSteps[this.explainIdx]) {
        lastMove = this.explainSteps[this.explainIdx].lastMove;
      } else if (this.puzzleGame.history.length > 0) {
        lastMove = this.puzzleGame.history[this.puzzleGame.history.length - 1];
      }

      const kingInCheckSq = activeGame.inCheck(activeGame.turn)
        ? (() => { const k = activeGame.findKing(activeGame.turn); return k ? coordsToSq(k[0], k[1]) : null; })()
        : null;

      const legalTargets = new Map();
      for (const m of this.legalFromSelected) {
        legalTargets.set(m.to, Boolean(m.captured));
      }

      const frag = document.createDocumentFragment();
      for (let visR = 0; visR < 8; visR++) {
        for (let visC = 0; visC < 8; visC++) {
          const r = this.flipped ? 7 - visR : visR;
          const c = this.flipped ? 7 - visC : visC;
          const sq = coordsToSq(r, c);
          const isLight = (r + c) % 2 === 0;

          const div = document.createElement('div');
          div.className = 'square ' + (isLight ? 'light' : 'dark');
          div.dataset.sq = sq;

          if (lastMove && (lastMove.from === sq || lastMove.to === sq)) {
            div.classList.add('last-move');
          }
          if (this.selectedSq === sq) {
            div.classList.add('selected');
          }
          if (this.hintSquare === sq) {
            div.classList.add('hint-sq');
          }
          if (this.wrongSquare === sq) {
            div.classList.add('wrong-sq');
          }
          if (kingInCheckSq === sq) {
            div.classList.add('in-check');
          }

          // Edge coordinates
          if (visC === 0) {
            const rankLbl = document.createElement('span');
            rankLbl.className = 'coord-rank';
            rankLbl.textContent = RANKS[r];
            div.appendChild(rankLbl);
          }
          if (visR === 7) {
            const fileLbl = document.createElement('span');
            fileLbl.className = 'coord-file';
            fileLbl.textContent = FILES[c];
            div.appendChild(fileLbl);
          }

          const piece = activeGame.board[r][c];
          if (piece) {
            const pEl = document.createElement('div');
            pEl.className = 'piece';
            pEl.innerHTML = PIECE_SVG[piece.color + piece.type];
            div.appendChild(pEl);
          }

          if (legalTargets.has(sq)) {
            const ind = document.createElement('span');
            ind.className = legalTargets.get(sq) ? 'legal-ring' : 'legal-dot';
            div.appendChild(ind);
          }

          frag.appendChild(div);
        }
      }

      this.el.board.innerHTML = '';
      this.el.board.appendChild(frag);
    }

    _renderArrows() {
      const svg = this.el.boardArrows;
      if (!this.arrows || this.arrows.length === 0) {
        svg.innerHTML = '';
        return;
      }

      const colorMap = {
        green: 'rgba(129, 182, 76, 0.88)',
        red: 'rgba(229, 57, 53, 0.82)',
        yellow: 'rgba(246, 198, 72, 0.85)',
        blue: 'rgba(78, 165, 224, 0.85)'
      };

      let markup = '';
      this.arrows.forEach(arr => {
        const fromC = sqToCoords(arr.from);
        const toC = sqToCoords(arr.to);
        if (!fromC || !toC) return;

        const fx = ((this.flipped ? 7 - fromC[1] : fromC[1]) + 0.5) * 100;
        const fy = ((this.flipped ? 7 - fromC[0] : fromC[0]) + 0.5) * 100;
        const tx = ((this.flipped ? 7 - toC[1] : toC[1]) + 0.5) * 100;
        const ty = ((this.flipped ? 7 - toC[0] : toC[0]) + 0.5) * 100;

        const dx = tx - fx;
        const dy = ty - fy;
        const len = Math.hypot(dx, dy);
        if (len < 1) return;

        const ux = dx / len;
        const uy = dy / len;
        const px = -uy;
        const py = ux;

        const headLen = 34;
        const headHalfW = 24;
        const shaftHalfW = 10;
        const startPad = 18;
        const endPad = 12;

        const sx = fx + ux * startPad;
        const sy = fy + uy * startPad;
        const ex = tx - ux * endPad;
        const ey = ty - uy * endPad;
        const bx = ex - ux * headLen;
        const by = ey - uy * headLen;

        const pts = [
          [sx + px * shaftHalfW, sy + py * shaftHalfW],
          [bx + px * shaftHalfW, by + py * shaftHalfW],
          [bx + px * headHalfW, by + py * headHalfW],
          [ex, ey],
          [bx - px * headHalfW, by - py * headHalfW],
          [bx - px * shaftHalfW, by - py * shaftHalfW],
          [sx - px * shaftHalfW, sy - py * shaftHalfW]
        ].map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

        const fill = colorMap[arr.color] || colorMap.green;
        markup += `<polygon points="${pts}" fill="${fill}" stroke="rgba(0,0,0,0.28)" stroke-width="2" />`;
      });

      svg.innerHTML = markup;
    }

    _renderEvalBar() {
      let whitePct = 50;
      let label = '0.0';

      if (this.evalMate !== null && this.evalMate !== 0) {
        whitePct = this.evalMate > 0 ? 98 : 2;
        label = 'M' + Math.abs(this.evalMate);
      } else if (Math.abs(this.evalCp) > 50000) {
        whitePct = this.evalCp > 0 ? 100 : 0;
        label = 'M';
      } else {
        // Sigmoid-like mapping of centipawns to bar height
        const clamped = Math.max(-1000, Math.min(1000, this.evalCp));
        whitePct = 50 + 46 * Math.tanh(clamped / 420);
        const pawns = this.evalCp / 100;
        label = (pawns > 0.05 ? '+' : '') + pawns.toFixed(1);
      }

      this.el.evalBar.classList.toggle('flipped', this.flipped);
      this.el.evalBarWhite.style.height = whitePct.toFixed(1) + '%';
      this.el.evalBarLabel.textContent = label;
      const darkAdvantage = whitePct < 50;
      this.el.evalBarLabel.classList.toggle('dark-lead', this.flipped ? !darkAdvantage : darkAdvantage);
      this.el.coachEvalText.textContent = label;
    }

    _renderCaptured() {
      const bal = this._getActiveGame().getMaterialBalance();
      const topColor = this.flipped ? 'w' : 'b';
      const topList = topColor === 'w' ? bal.capturedByW : bal.capturedByB;
      const botList = topColor === 'w' ? bal.capturedByB : bal.capturedByW;
      const topDiff = topColor === 'w' ? bal.diff : -bal.diff;
      const botDiff = -topDiff;

      const formatRow = (list, diff) => {
        let html = list.map(t => `<span class="cap-piece">${CAPTURED_UNICODE[t]}</span>`).join('');
        if (diff > 0) html += `<span class="mat-diff">+${diff}</span>`;
        return html;
      };

      this.el.topCaptured.innerHTML = formatRow(topList, topDiff);
      this.el.bottomCaptured.innerHTML = formatRow(botList, botDiff);
    }

    _renderMoveRibbon() {
      const hist = this.game.history;
      if (hist.length === 0) {
        this.el.moveRibbon.innerHTML = '<span class="move-ribbon-empty">Make a move to begin…</span>';
        this.el.reviewLiveWrap.classList.add('hidden');
        return;
      }

      this.el.reviewLiveWrap.classList.toggle('hidden', this.reviewPly === null);

      const frag = document.createDocumentFragment();
      for (let i = 0; i < hist.length; i++) {
        if (i % 2 === 0) {
          const num = document.createElement('span');
          num.className = 'move-num';
          num.textContent = (Math.floor(i / 2) + 1) + '.';
          frag.appendChild(num);
        }

        const chip = document.createElement('button');
        const isActive = this.reviewPly === null ? i === hist.length - 1 : i === this.reviewPly;
        chip.className = 'move-chip' + (isActive ? ' active' : '');
        const rev = this.moveReviews[i];
        chip.innerHTML = hist[i].san + (rev ? `<span class="chip-dot cat-${rev.category}"></span>` : '');
        chip.addEventListener('click', () => {
          this.reviewPly = i === hist.length - 1 ? null : i;
          this.selectedSq = null;
          this.legalFromSelected = [];
          this.arrows = [];
          this.render();
        });
        frag.appendChild(chip);
      }

      this.el.moveRibbon.innerHTML = '';
      this.el.moveRibbon.appendChild(frag);
      if (this.reviewPly === null) {
        this.el.moveRibbon.scrollLeft = this.el.moveRibbon.scrollWidth;
      }
    }

    _updateTurnPill() {
      const status = this.game.getStatus();
      if (status.over) {
        this.el.userTurnPill.textContent = 'Game Over';
        this.el.userTurnPill.classList.remove('hidden');
      } else if (this.reviewPly !== null) {
        this.el.userTurnPill.textContent = 'Reviewing';
        this.el.userTurnPill.classList.remove('hidden');
      } else if (this.game.turn === this.playerColor && !this.engineBusy) {
        this.el.userTurnPill.textContent = 'Your turn';
        this.el.userTurnPill.classList.remove('hidden');
      } else {
        this.el.userTurnPill.classList.add('hidden');
      }

      this.el.btnUndo.disabled = this.game.history.length === 0;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    root.pocketChessApp = new PocketChessApp();
  });
})(window);
