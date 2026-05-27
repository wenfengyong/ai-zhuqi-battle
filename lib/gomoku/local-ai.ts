import {
  applyMove,
  checkWin,
  cloneBoard,
  generateCandidateMoves,
  isBoardFull,
  isWinningMove,
  opponent,
  type Board,
  type Player,
} from "../game";

const SEARCH_DEPTH = 2;
const ROOT_CANDIDATE_LIMIT = 10;
const NODE_CANDIDATE_LIMIT = 6;
const WIN_SCORE = 100_000_000;
const LOSE_SCORE = -100_000_000;

function evaluateBoard(board: Board, aiPlayer: Player): number {
  const enemy = opponent(aiPlayer);
  const aiCandidates = generateCandidateMoves(board, aiPlayer, 6);
  const enemyCandidates = generateCandidateMoves(board, enemy, 6);

  let aiScore = 0;
  for (const c of aiCandidates) {
    aiScore += c.score;
  }

  let enemyScore = 0;
  for (const c of enemyCandidates) {
    enemyScore += c.score;
  }

  return aiScore - enemyScore * 1.15;
}

function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  currentPlayer: Player,
  aiPlayer: Player,
  lastRow: number,
  lastCol: number,
  lastPlayer: Player,
): number {
  if (checkWin(board, lastRow, lastCol, lastPlayer)) {
    return lastPlayer === aiPlayer ? WIN_SCORE + depth : LOSE_SCORE - depth;
  }

  if (isBoardFull(board)) {
    return 0;
  }

  if (depth <= 0) {
    return evaluateBoard(board, aiPlayer);
  }

  const candidates = generateCandidateMoves(
    board,
    currentPlayer,
    depth >= 2 ? NODE_CANDIDATE_LIMIT : 4,
  );

  if (candidates.length === 0) {
    return evaluateBoard(board, aiPlayer);
  }

  const isMaximizing = currentPlayer === aiPlayer;

  if (isMaximizing) {
    let maxEval = LOSE_SCORE - 100;
    for (const move of candidates) {
      const nextBoard = applyMove(board, move.row, move.col, currentPlayer);
      if (!nextBoard) continue;

      const evalScore = minimax(
        nextBoard,
        depth - 1,
        alpha,
        beta,
        opponent(currentPlayer),
        aiPlayer,
        move.row,
        move.col,
        currentPlayer,
      );

      if (evalScore > maxEval) {
        maxEval = evalScore;
      }
      if (evalScore > alpha) {
        alpha = evalScore;
      }
      if (beta <= alpha) {
        break;
      }
    }
    return maxEval;
  } else {
    let minEval = WIN_SCORE + 100;
    for (const move of candidates) {
      const nextBoard = applyMove(board, move.row, move.col, currentPlayer);
      if (!nextBoard) continue;

      const evalScore = minimax(
        nextBoard,
        depth - 1,
        alpha,
        beta,
        opponent(currentPlayer),
        aiPlayer,
        move.row,
        move.col,
        currentPlayer,
      );

      if (evalScore < minEval) {
        minEval = evalScore;
      }
      if (evalScore < beta) {
        beta = evalScore;
      }
      if (beta <= alpha) {
        break;
      }
    }
    return minEval;
  }
}

export interface LocalAIMoveResult {
  row: number;
  col: number;
  reason: string;
  thinking: string;
}

export function computeLocalAIMove(
  board: Board,
  player: Player,
): LocalAIMoveResult {
  const enemy = opponent(player);

  const candidates = generateCandidateMoves(board, player, ROOT_CANDIDATE_LIMIT);
  if (candidates.length === 0) {
    const fallback = generateCandidateMoves(board, player, 1);
    if (fallback.length === 0) {
      return { row: 7, col: 7, reason: "无候选点", thinking: "" };
    }
    return {
      row: fallback[0].row,
      col: fallback[0].col,
      reason: "唯一落子点",
      thinking: "",
    };
  }

  for (const move of candidates) {
    if (isWinningMove(board, move.row, move.col, player)) {
      return {
        row: move.row,
        col: move.col,
        reason: "必胜点",
        thinking: "检测到可连成五子的落子点，直接获胜",
      };
    }
  }

  for (const move of candidates) {
    if (isWinningMove(board, move.row, move.col, enemy)) {
      return {
        row: move.row,
        col: move.col,
        reason: "防守必胜点",
        thinking: "对方存在必胜点，进行封堵",
      };
    }
  }

  let bestMove = candidates[0];
  let bestScore = LOSE_SCORE - 100;
  const thinkingSteps: string[] = [];

  for (const move of candidates) {
    const nextBoard = applyMove(board, move.row, move.col, player);
    if (!nextBoard) continue;

    const score = minimax(
      nextBoard,
      SEARCH_DEPTH - 1,
      LOSE_SCORE - 100,
      WIN_SCORE + 100,
      enemy,
      player,
      move.row,
      move.col,
      player,
    );

    thinkingSteps.push(`(${move.row},${move.col})评分:${Math.round(score)}`);

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  const topThinking = thinkingSteps.slice(0, 5).join("；");

  return {
    row: bestMove.row,
    col: bestMove.col,
    reason: `Minimax深度${SEARCH_DEPTH}，最佳评分${Math.round(bestScore)}`,
    thinking: topThinking,
  };
}
