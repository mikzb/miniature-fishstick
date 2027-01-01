/**
 * PocketChess — Curated Tactical Puzzles with Preset Solutions
 * & Interactive Move-by-Move Explanations.
 *
 * Adding a new puzzle is frictionless — append an object to PUZZLES with:
 *   - id, title, difficulty ('Beginner'|'Intermediate'|'Advanced'|'Master'), rating, theme
 *   - playerColor: 'w' | 'b'
 *   - fen: Position BEFORE setupMove (or starting position if setupMove is null)
 *   - setupMove: Optional { uci, explanation } animated when the puzzle opens
 *   - summary: Key tactical takeaway shown in the post-solve review
 *   - solution: Ordered plies alternating player & opponent moves:
 *       { uci, role: 'player'|'opponent', title, explanation, arrows?: [{from,to,color}] }
 */
(function (root) {
  'use strict';

  const PUZZLES = [
    // 1. Beginner (650) — Back-Rank Mate in 1 (White)
    {
      id: 'p01-back-rank',
      title: 'Back-Rank Knock-Out',
      difficulty: 'Beginner',
      rating: 650,
      theme: 'Back-Rank Mate',
      playerColor: 'w',
      fen: '6k1/5ppp/8/8/8/8/1r3PPP/3R2K1 b - - 0 1',
      setupMove: {
        uci: 'b2b3',
        explanation: 'Black drifts their rook to b3, abandoning the defense of the 8th rank while their own pawns box the king in.'
      },
      summary: 'When an enemy king has no escape square ("luft") behind its pawns, an undefended back rank means instant checkmate.',
      solution: [
        {
          uci: 'd1d8',
          role: 'player',
          title: 'Back-Rank Checkmate',
          explanation: 'Rd8# ends the game immediately! Black’s pawns on f7, g7, and h7 seal every escape square, and no piece can block or capture on d8.',
          arrows: [
            { from: 'd1', to: 'd8', color: 'green' },
            { from: 'd8', to: 'g8', color: 'red' }
          ]
        }
      ]
    },

    // 2. Beginner (740) — Royal Knight Fork (White)
    {
      id: 'p02-royal-fork',
      title: 'The Royal Fork',
      difficulty: 'Beginner',
      rating: 740,
      theme: 'Knight Fork',
      playerColor: 'w',
      fen: '4k3/pp3ppp/8/3N4/4q3/8/PPP2PPP/6K1 b - - 0 1',
      setupMove: {
        uci: 'e4e6',
        explanation: 'Black retreats the queen to e6, aligning both king (e8) and queen (e6) with White’s knight fork square on c7.'
      },
      summary: 'A Royal Fork checks the king and attacks the queen simultaneously. Because check must be answered first, the queen falls.',
      solution: [
        {
          uci: 'd5c7',
          role: 'player',
          title: 'Forking King & Queen',
          explanation: 'Nc7+ delivers check to the king on e8 while attacking the queen on e6 at the exact same moment.',
          arrows: [
            { from: 'd5', to: 'c7', color: 'green' },
            { from: 'c7', to: 'e8', color: 'red' },
            { from: 'c7', to: 'e6', color: 'red' }
          ]
        },
        {
          uci: 'e8d7',
          role: 'opponent',
          title: 'Forced King Escape',
          explanation: 'Nothing defends c7, so Black’s king must step out of check and abandon the queen.',
          arrows: [{ from: 'e8', to: 'd7', color: 'yellow' }]
        },
        {
          uci: 'c7e6',
          role: 'player',
          title: 'Capture the Queen',
          explanation: 'Nxe6! White captures the queen cleanly and enters a completely winning endgame.',
          arrows: [{ from: 'c7', to: 'e6', color: 'green' }]
        }
      ]
    },

    // 3. Beginner (810) — Absolute Pin (White)
    {
      id: 'p03-absolute-pin',
      title: 'The Deadly Pin',
      difficulty: 'Beginner',
      rating: 810,
      theme: 'Absolute Pin',
      playerColor: 'w',
      fen: '8/5k2/8/8/5q2/8/6PP/2R3K1 b - - 0 1',
      setupMove: {
        uci: 'f4f5',
        explanation: 'Black keeps the queen on f5, lined up directly in front of their own king on f7.'
      },
      summary: 'An absolute pin freezes a piece against its own king so it cannot legally leave the line of attack.',
      solution: [
        {
          uci: 'c1f1',
          role: 'player',
          title: 'Pin the Queen to the King',
          explanation: 'Rf1! White pins Black’s queen on f5 directly against the king on f7. Moving the queen off the f-file is illegal.',
          arrows: [
            { from: 'c1', to: 'f1', color: 'green' },
            { from: 'f1', to: 'f7', color: 'red' }
          ]
        },
        {
          uci: 'f5f1',
          role: 'opponent',
          title: 'Forced Trade',
          explanation: 'Unable to escape the pin, Black’s best try is trading the queen for the attacking rook.',
          arrows: [{ from: 'f5', to: 'f1', color: 'yellow' }]
        },
        {
          uci: 'g1f1',
          role: 'player',
          title: 'Recapture & Win',
          explanation: 'Kxf1 removes the queen. White traded a rook for a queen and wins easily with two passed pawns.',
          arrows: [{ from: 'g1', to: 'f1', color: 'green' }]
        }
      ]
    },

    // 4. Beginner (880) — 1st-Rank Skewer (Play as Black)
    {
      id: 'p04-black-skewer',
      title: '1st-Rank Skewer',
      difficulty: 'Beginner',
      rating: 880,
      theme: 'Skewer',
      playerColor: 'b',
      fen: 'r5k1/5ppp/8/8/8/8/4P1PP/4K2R w - - 0 1',
      setupMove: {
        uci: 'e1f1',
        explanation: 'White steps the king to f1, aligning the king (f1) and rook (h1) along the open 1st rank.'
      },
      summary: 'A skewer checks the king in front of an undefended piece. Once the king moves out of check, the piece behind it falls.',
      solution: [
        {
          uci: 'a8a1',
          role: 'player',
          title: 'Skewer King and Rook',
          explanation: 'Ra1+! Black checks the white king on f1 while X-raying the unprotected rook sitting behind it on h1.',
          arrows: [
            { from: 'a8', to: 'a1', color: 'green' },
            { from: 'a1', to: 'h1', color: 'red' }
          ]
        },
        {
          uci: 'f1f2',
          role: 'opponent',
          title: 'King Must Move',
          explanation: 'White cannot block on the 1st rank, so the king is forced up to f2, abandoning the h1 rook.',
          arrows: [{ from: 'f1', to: 'f2', color: 'yellow' }]
        },
        {
          uci: 'a1h1',
          role: 'player',
          title: 'Win the Rook',
          explanation: 'Rxh1! Black sweeps up the free rook and is now a full rook ahead.',
          arrows: [{ from: 'a1', to: 'h1', color: 'green' }]
        }
      ]
    },

    // 5. Intermediate (1050) — Discovered Attack with Check (White)
    {
      id: 'p05-discovered-attack',
      title: 'Hidden Artillery',
      difficulty: 'Intermediate',
      rating: 1050,
      theme: 'Discovered Attack',
      playerColor: 'w',
      fen: '5k2/pp3pp1/8/3q4/3B4/8/PP3PPP/3R2K1 b - - 0 1',
      setupMove: {
        uci: 'a7a6',
        explanation: 'Black plays a quiet pawn move a6, overlooking that White’s rook on d1 is secretly lined up behind the bishop aiming at the queen on d5!'
      },
      summary: 'A discovered check lets your front piece jump away with check while unleashing a hidden attack from the slider behind it.',
      solution: [
        {
          uci: 'd4g7',
          role: 'player',
          title: 'Discovered Attack + Check',
          explanation: 'Bxg7+! The bishop clears the d-file WITH CHECK on Black’s king, unleashing the d1 rook directly onto Black’s undefended queen on d5.',
          arrows: [
            { from: 'd4', to: 'g7', color: 'green' },
            { from: 'g7', to: 'f8', color: 'red' },
            { from: 'd1', to: 'd5', color: 'red' }
          ]
        },
        {
          uci: 'f8g7',
          role: 'opponent',
          title: 'King Answers Check',
          explanation: 'Black must respond to the check first by capturing on g7, leaving the queen on d5 completely unprotected.',
          arrows: [{ from: 'f8', to: 'g7', color: 'yellow' }]
        },
        {
          uci: 'd1d5',
          role: 'player',
          title: 'Claim the Queen',
          explanation: 'Rxd5! White wins Black’s queen for just a bishop and converts easily.',
          arrows: [{ from: 'd1', to: 'd5', color: 'green' }]
        }
      ]
    },

    // 6. Intermediate (1150) — Queen Sacrifice Back-Rank Mate (White)
    {
      id: 'p06-queen-sac-backrank',
      title: 'The Queen Decoy',
      difficulty: 'Intermediate',
      rating: 1150,
      theme: 'Queen Sacrifice',
      playerColor: 'w',
      fen: '3r2k1/p1q2ppp/8/8/Q7/8/5PPP/4R1K1 b - - 0 1',
      setupMove: {
        uci: 'a7a6',
        explanation: 'Black pushes a6, confident that their rook on d8 guards the back rank — but it is their ONLY back-rank defender.'
      },
      summary: 'When a single defender holds the back rank, a bold Queen sacrifice can overwhelm it for a forced checkmate.',
      solution: [
        {
          uci: 'a4e8',
          role: 'player',
          title: 'Sacrifice the Queen!',
          explanation: 'Qe8+!! White sacrifices the queen directly on e8. Because Black’s pawns trap the king, the d8 rook is forced to capture.',
          arrows: [
            { from: 'a4', to: 'e8', color: 'green' },
            { from: 'e8', to: 'g8', color: 'red' }
          ]
        },
        {
          uci: 'd8e8',
          role: 'opponent',
          title: 'Only Legal Move',
          explanation: 'Rxe8 is completely forced — Black’s king has no escape squares on the 7th or 8th rank.',
          arrows: [{ from: 'd8', to: 'e8', color: 'yellow' }]
        },
        {
          uci: 'e1e8',
          role: 'player',
          title: 'Checkmate on e8',
          explanation: 'Rxe8#! White’s rook recaptures with checkmate. Sacrificing the queen was worth every point!',
          arrows: [
            { from: 'e1', to: 'e8', color: 'green' },
            { from: 'e8', to: 'g8', color: 'red' }
          ]
        }
      ]
    },

    // 7. Intermediate (1240) — Anastasia's Mate (White)
    {
      id: 'p07-anastasia-mate',
      title: "Anastasia's Mate",
      difficulty: 'Intermediate',
      rating: 1240,
      theme: "Anastasia's Mate",
      playerColor: 'w',
      fen: '5r1k/p3N1pp/8/7Q/8/4R3/5PPP/6K1 b - - 0 1',
      setupMove: {
        uci: 'a7a6',
        explanation: 'Black pushes a6, missing that White’s knight on e7 already seals the g8 and g6 escape squares!'
      },
      summary: "Anastasia's Mate pairs a Knight on e7 (controlling g8 & g6) with a Rook on the h-file. A Queen sacrifice rips open the h-file for mate.",
      solution: [
        {
          uci: 'h5h7',
          role: 'player',
          title: 'Open the h-File with a Sacrifice',
          explanation: 'Qxh7+!! White sacrifices the queen to open the h-file and pull the black king onto h7. Notice that g8 is covered by White’s knight on e7!',
          arrows: [
            { from: 'h5', to: 'h7', color: 'green' },
            { from: 'e7', to: 'g8', color: 'blue' }
          ]
        },
        {
          uci: 'h8h7',
          role: 'opponent',
          title: 'Forced Capture',
          explanation: 'Kxh7 is Black’s only legal move — stepping to g8 is illegal because of the e7 knight.',
          arrows: [{ from: 'h8', to: 'h7', color: 'yellow' }]
        },
        {
          uci: 'e3h3',
          role: 'player',
          title: 'Swing the Rook for Mate',
          explanation: 'Rh3#! Checkmate! The rook controls the entire h-file, the knight on e7 guards g8 and g6, and Black’s own g7 pawn blocks the last square.',
          arrows: [
            { from: 'e3', to: 'h3', color: 'green' },
            { from: 'h3', to: 'h7', color: 'red' },
            { from: 'e7', to: 'g6', color: 'blue' }
          ]
        }
      ]
    },

    // 8. Intermediate (1320) — Promotion Mate (Play as Black)
    {
      id: 'p08-promotion-mate',
      title: 'Coronation Mate',
      difficulty: 'Intermediate',
      rating: 1320,
      theme: 'Promotion Mate',
      playerColor: 'b',
      fen: '6k1/5pp1/7p/2b5/8/8/3r1pPP/4RK2 w - - 0 1',
      setupMove: {
        uci: 'e1e2',
        explanation: 'White offers a rook trade on e2, hoping to halt Black’s attack — but steps into a forced promotion checkmate!'
      },
      summary: 'A pawn one step from promotion is deadly. Look for forcing checks that pull an enemy defender onto a capture-promotion square.',
      solution: [
        {
          uci: 'd2d1',
          role: 'player',
          title: 'Drive the Rook Back',
          explanation: 'Rd1+! Because Black’s bishop on c5 covers both f2 and g1, White’s king cannot escape — the rook on e2 is forced back to e1.',
          arrows: [
            { from: 'd2', to: 'd1', color: 'green' },
            { from: 'c5', to: 'g1', color: 'blue' }
          ]
        },
        {
          uci: 'e2e1',
          role: 'opponent',
          title: 'Only Legal Block',
          explanation: 'Re1 is White’s only legal response, stepping straight into the capture path of Black’s f2 pawn!',
          arrows: [{ from: 'e2', to: 'e1', color: 'yellow' }]
        },
        {
          uci: 'f2e1q',
          role: 'player',
          title: 'Promote with Checkmate!',
          explanation: 'fxe1=Q#! Capturing the rook and promoting to a queen delivers instant checkmate, backed up by the rook on d1 and bishop on c5.',
          arrows: [
            { from: 'f2', to: 'e1', color: 'green' },
            { from: 'd1', to: 'e1', color: 'blue' }
          ]
        }
      ]
    },

    // 9. Advanced (1480) — Philidor's Legacy: Smothered Mate (White, 3 moves)
    {
      id: 'p09-smothered-mate',
      title: "Philidor's Smothered Mate",
      difficulty: 'Advanced',
      rating: 1480,
      theme: 'Smothered Mate',
      playerColor: 'w',
      fen: 'r4r1k/p4Npp/8/8/2Q5/8/5PPP/6K1 b - - 0 1',
      setupMove: {
        uci: 'h8g8',
        explanation: 'Black steps out of the corner to g8, walking straight into the immortal 3-move Smothered Mate!'
      },
      summary: "Philidor's Legacy is chess's most famous combination: Double Check forces the king into the corner, a Queen sacrifice smothers it behind its own rook, and the Knight delivers mate.",
      solution: [
        {
          uci: 'f7h6',
          role: 'player',
          title: 'Double Check!',
          explanation: 'Nh6+!! A devastating DOUBLE CHECK from both the knight on h6 and the queen on c4! Black cannot capture either piece and must move the king.',
          arrows: [
            { from: 'f7', to: 'h6', color: 'green' },
            { from: 'h6', to: 'g8', color: 'red' },
            { from: 'c4', to: 'g8', color: 'red' }
          ]
        },
        {
          uci: 'g8h8',
          role: 'opponent',
          title: 'Forced into the Corner',
          explanation: 'Kh8 is forced (Kf8 allows Qf7# immediately). Now the black king is boxed into the h8 corner.',
          arrows: [{ from: 'g8', to: 'h8', color: 'yellow' }]
        },
        {
          uci: 'c4g8',
          role: 'player',
          title: 'The Immortal Queen Sacrifice',
          explanation: 'Qg8+!! White sacrifices the queen! Black’s king CANNOT capture on g8 because the knight on h6 guards g8 — only the rook on f8 can take!',
          arrows: [
            { from: 'c4', to: 'g8', color: 'green' },
            { from: 'h6', to: 'g8', color: 'blue' }
          ]
        },
        {
          uci: 'f8g8',
          role: 'opponent',
          title: 'King Smothers Itself',
          explanation: 'Rxg8 is Black’s ONLY legal move, sealing their own king in completely behind the g8 rook and g7/h7 pawns.',
          arrows: [{ from: 'f8', to: 'g8', color: 'yellow' }]
        },
        {
          uci: 'h6f7',
          role: 'player',
          title: 'Smothered Checkmate!',
          explanation: 'Nf7#! One of the most celebrated checkmates in chess! The black king is suffocated by its own pieces and cannot escape the knight’s check.',
          arrows: [
            { from: 'h6', to: 'f7', color: 'green' },
            { from: 'f7', to: 'h8', color: 'red' }
          ]
        }
      ]
    },

    // 10. Advanced (1560) — Knight Underpromotion Fork (White)
    {
      id: 'p10-underpromotion',
      title: 'Knight Underpromotion',
      difficulty: 'Advanced',
      rating: 1560,
      theme: 'Underpromotion',
      playerColor: 'w',
      fen: '8/4P1q1/5k2/8/8/8/1r4PP/3R3K b - - 0 1',
      setupMove: {
        uci: 'b2a2',
        explanation: 'Black threatens instant checkmate on g2 (Qxg2#)! Promoting to a Queen would be too slow — you must promote WITH CHECK!'
      },
      summary: 'Never promote to a Queen on autopilot! Underpromoting to a Knight can deliver a lifesaving check and a Royal Fork at the same time.',
      solution: [
        {
          uci: 'e7e8n',
          role: 'player',
          title: 'Underpromote to a Knight!',
          explanation: 'e8=N+!! Promoting to a Queen fails immediately to Qxg2#. By underpromoting to a Knight, White gives CHECK to the king on f6 while forking the queen on g7!',
          arrows: [
            { from: 'e7', to: 'e8', color: 'green' },
            { from: 'e8', to: 'f6', color: 'red' },
            { from: 'e8', to: 'g7', color: 'red' }
          ]
        },
        {
          uci: 'f6f7',
          role: 'opponent',
          title: 'King Steps Out of Check',
          explanation: 'Black’s king is forced out of check, unable to save the queen on g7.',
          arrows: [{ from: 'f6', to: 'f7', color: 'yellow' }]
        },
        {
          uci: 'e8g7',
          role: 'player',
          title: 'Capture the Queen & Stop Mate',
          explanation: 'Nxg7! White eliminates the checkmate threat and emerges two full pawns up in a winning rook endgame!',
          arrows: [{ from: 'e8', to: 'g7', color: 'green' }]
        }
      ]
    },

    // 11. Advanced (1650) — Boden's Mate (White)
    {
      id: 'p11-bodens-mate',
      title: "Boden's Criss-Cross",
      difficulty: 'Advanced',
      rating: 1650,
      theme: "Boden's Mate",
      playerColor: 'w',
      fen: '2kr4/pp1n1ppp/2n5/8/2B2B2/5Q2/PP3PPP/6K1 b - - 0 1',
      setupMove: {
        uci: 'a7a6',
        explanation: 'Black plays a6, unaware that White’s two bishops are poised to slice the king apart in Boden’s famous criss-cross mate!'
      },
      summary: "Boden's Mate uses two crisscrossing bishops on parallel diagonals. A Queen sacrifice rips open the a6-c8 diagonal for the killing blow.",
      solution: [
        {
          uci: 'f3c6',
          role: 'player',
          title: 'Blast Open the Diagonal!',
          explanation: 'Qxc6+!! White sacrifices the queen to destroy the c6 knight and open the a6-c8 diagonal. Notice White’s bishop on f4 already seals the b8 escape square!',
          arrows: [
            { from: 'f3', to: 'c6', color: 'green' },
            { from: 'f4', to: 'b8', color: 'blue' }
          ]
        },
        {
          uci: 'b7c6',
          role: 'opponent',
          title: 'Forced Recapture',
          explanation: 'bxc6 is Black’s ONLY legal move, vacating the b7 square and opening the diagonal straight to the king.',
          arrows: [{ from: 'b7', to: 'c6', color: 'yellow' }]
        },
        {
          uci: 'c4a6',
          role: 'player',
          title: "Boden's Checkmate!",
          explanation: 'Bxa6#! Criss-cross checkmate! The bishop captures on a6 to check the king while the bishop on f4 cuts off b8 and c7.',
          arrows: [
            { from: 'c4', to: 'a6', color: 'green' },
            { from: 'a6', to: 'c8', color: 'red' },
            { from: 'f4', to: 'b8', color: 'blue' }
          ]
        }
      ]
    },

    // 12. Master (1780) — Paul Morphy's Opera Game Finale (White)
    {
      id: 'p12-opera-game',
      title: 'The Opera Game Finale',
      difficulty: 'Master',
      rating: 1780,
      theme: 'Queen Sacrifice',
      playerColor: 'w',
      fen: '4kb1r/p2n1ppp/1q6/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 1',
      setupMove: {
        uci: 'b6e6',
        explanation: 'Paris, 1858 (Paul Morphy): Black offers a queen trade on e6, desperate to relieve the pressure — walking straight into chess history!'
      },
      summary: "Paul Morphy's immortal Opera Game finish: deflect the pinned knight guarding d8 with a dazzling Queen sacrifice, then deliver Rook + Bishop checkmate.",
      solution: [
        {
          uci: 'b3b8',
          role: 'player',
          title: "Morphy's Queen Sacrifice!",
          explanation: 'Qb8+!! A legendary sacrifice! The d7 knight was the only piece stopping Rd8# — throwing the queen onto b8 forces the knight to abandon d8.',
          arrows: [
            { from: 'b3', to: 'b8', color: 'green' },
            { from: 'b8', to: 'e8', color: 'red' }
          ]
        },
        {
          uci: 'd7b8',
          role: 'opponent',
          title: 'Only Legal Move',
          explanation: 'Nxb8 is completely forced — Black’s king cannot step to d7, d8, or e7 because of White’s rook and bishop.',
          arrows: [{ from: 'd7', to: 'b8', color: 'yellow' }]
        },
        {
          uci: 'd1d8',
          role: 'player',
          title: 'Opera Game Checkmate!',
          explanation: 'Rd8#! Supported by the bishop on g5, the rook delivers one of the most iconic checkmates ever played.',
          arrows: [
            { from: 'd1', to: 'd8', color: 'green' },
            { from: 'g5', to: 'd8', color: 'blue' }
          ]
        }
      ]
    }
  ];

  root.PocketChess = root.PocketChess || {};
  root.PocketChess.PUZZLES = PUZZLES;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.PocketChess;
  }
})(typeof window !== 'undefined' ? window : globalThis);
