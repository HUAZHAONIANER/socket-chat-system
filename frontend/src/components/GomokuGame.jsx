import React, { useState, useEffect, useCallback } from 'react';
import { getSocket, gomokuMove, quitGomoku } from '../services/socket';

const GomokuGame = ({ gameData, onClose }) => {
  const [board, setBoard] = useState(gameData.board);
  const [isYourTurn, setIsYourTurn] = useState(gameData.isYourTurn);
  const [playerSymbol] = useState(gameData.playerSymbol);
  const [gameEnded, setGameEnded] = useState(false);
  const [winner, setWinner] = useState(null);
  const [isDraw, setIsDraw] = useState(false);
  const [isQuit, setIsQuit] = useState(false);
  const [lastMove, setLastMove] = useState(null);

  const handleCellClick = useCallback((row, col) => {
    if (!isYourTurn || gameEnded || board[row][col] !== null) return;

    gomokuMove({
      gameId: gameData.gameId,
      playerId: gameData.playerId,
      challengerId: gameData.playerSymbol === 'black' ? gameData.playerId : gameData.opponentId,
      acceptorId: gameData.playerSymbol === 'white' ? gameData.playerId : gameData.opponentId,
      row,
      col
    });
  }, [isYourTurn, gameEnded, board, gameData.gameId, gameData.playerId, gameData.playerSymbol, gameData.opponentId]);

  useEffect(() => {
    const socket = getSocket();

    socket.on('gomokuMoveMade', (data) => {
      if (data.gameId === gameData.gameId) {
        setBoard(data.board);
        setIsYourTurn(data.isYourTurn);
        setLastMove({ row: data.row, col: data.col });
      }
    });

    socket.on('gomokuGameEnded', (data) => {
      if (data.gameId === gameData.gameId) {
        setBoard(data.board);
        setGameEnded(true);
        setWinner(data.winner);
        setIsDraw(data.isDraw);
        setIsQuit(data.isQuit);
      }
    });

    return () => {
      socket.off('gomokuMoveMade');
      socket.off('gomokuGameEnded');
    };
  }, [gameData.gameId]);

  const handleQuit = () => {
    quitGomoku({
      gameId: gameData.gameId,
      playerId: gameData.playerId,
      challengerId: gameData.playerSymbol === 'black' ? gameData.playerId : gameData.opponentId,
      acceptorId: gameData.playerSymbol === 'white' ? gameData.playerId : gameData.opponentId
    });
    onClose();
  };

  const isLastMove = (row, col) => {
    return lastMove && lastMove.row === row && lastMove.col === col;
  };

  return (
    <div className="gomoku-container">
      <div className="gomoku-card">
        <div className="gomoku-header">
          <h2 className="gomoku-title">
            ♟️ 五子棋对战
          </h2>
          <button className="btn btn-danger btn-sm quit-btn" onClick={handleQuit}>
            退出游戏
          </button>
        </div>

        <div className="gomoku-info">
          <div className="player-info">
            <span className="info-label">你执：</span>
            <div className={`stone-preview ${playerSymbol}`}>
              {playerSymbol === 'black' ? '黑' : '白'}
            </div>
          </div>
          
          <div className={`turn-indicator ${isYourTurn ? 'your-turn' : 'opponent-turn'}`}>
            <span className="turn-dot"></span>
            <span className="turn-text">{isYourTurn ? '你的回合' : '对方回合'}</span>
          </div>
        </div>

        <div className="board-container">
          <div className="board">
            {board.map((row, rowIndex) =>
              row.map((cell, colIndex) => (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  onClick={() => handleCellClick(rowIndex, colIndex)}
                  className={`cell ${isYourTurn && !cell && !gameEnded ? 'clickable' : ''}`}
                >
                  <div className="grid-lines">
                    <div className="h-line"></div>
                    <div className="v-line"></div>
                    {(rowIndex % 3 === 0 && colIndex % 3 === 0) && (
                      <div className="star-point"></div>
                    )}
                  </div>
                  
                  {cell && (
                    <div 
                      className={`stone ${cell} ${isLastMove(rowIndex, colIndex) ? 'last-move' : ''}`}
                    >
                      {isLastMove(rowIndex, colIndex) && (
                        <div className="last-move-indicator"></div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {gameEnded && (
          <div className={`game-result ${winner === gameData.playerId ? 'win' : isDraw ? 'draw' : 'lose'}`}>
            <div className="result-icon">
              {winner === gameData.playerId ? '🎉' : isDraw ? '🤝' : '😢'}
            </div>
            <p className="result-text">
              {isQuit ? '对方已退出游戏' : isDraw ? '平局！' : winner === gameData.playerId ? '恭喜你赢了！' : '很遗憾，你输了'}
            </p>
          </div>
        )}
      </div>

      <style>{`
        .gomoku-container {
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 500px;
          padding: 20px;
        }

        .gomoku-card {
          background: white;
          border-radius: 24px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
          padding: 24px;
          max-width: 500px;
          width: 100%;
          animation: fadeIn 0.3s ease;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .gomoku-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          padding-bottom: 16px;
          border-bottom: 1px solid #e2e8f0;
        }

        .gomoku-title {
          margin: 0;
          font-size: 20px;
          font-weight: 700;
          color: #1e293b;
        }

        .btn {
          padding: 8px 16px;
          border: none;
          border-radius: 12px;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .btn-danger {
          background-color: #ef4444;
          color: white;
        }

        .btn-danger:hover {
          background-color: #dc2626;
          transform: translateY(-1px);
        }

        .btn-sm {
          padding: 6px 12px;
          font-size: 12px;
        }

        .gomoku-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          padding: 12px 16px;
          background-color: #f8fafc;
          border-radius: 12px;
        }

        .player-info {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .info-label {
          font-size: 14px;
          color: #64748b;
        }

        .stone-preview {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 600;
        }

        .stone-preview.black {
          background: linear-gradient(145deg, #1a1a1a, #000);
          color: white;
          box-shadow: 2px 2px 4px rgba(0, 0, 0, 0.4);
        }

        .stone-preview.white {
          background: linear-gradient(145deg, #fff, #e0e0e0);
          color: #1e293b;
          box-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
          border: 1px solid #ccc;
        }

        .turn-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 20px;
          font-size: 14px;
          font-weight: 500;
        }

        .turn-indicator.your-turn {
          background-color: #dcfce7;
          color: #166534;
        }

        .turn-indicator.opponent-turn {
          background-color: #fee2e2;
          color: #991b1b;
        }

        .turn-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background-color: currentColor;
          animation: pulse 1.5s infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        .board-container {
          display: flex;
          justify-content: center;
          padding: 16px;
          background: linear-gradient(145deg, #d4a574, #c4956a);
          border-radius: 16px;
          box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.1);
        }

        .board {
          display: grid;
          grid-template-columns: repeat(15, 1fr);
          gap: 0;
          position: relative;
        }

        .cell {
          width: 28px;
          height: 28px;
          position: relative;
          cursor: default;
        }

        .cell.clickable {
          cursor: pointer;
        }

        .cell.clickable:hover .grid-lines::before {
          content: '';
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background-color: rgba(99, 102, 241, 0.3);
        }

        .grid-lines {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
        }

        .h-line {
          position: absolute;
          top: 50%;
          left: 0;
          right: 0;
          height: 1px;
          background-color: #5d4e37;
        }

        .v-line {
          position: absolute;
          left: 50%;
          top: 0;
          bottom: 0;
          width: 1px;
          background-color: #5d4e37;
        }

        .star-point {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background-color: #5d4e37;
        }

        .stone {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 24px;
          height: 24px;
          border-radius: 50%;
          animation: placeStone 0.2s ease;
        }

        @keyframes placeStone {
          0% { transform: translate(-50%, -50%) scale(0); }
          50% { transform: translate(-50%, -50%) scale(1.1); }
          100% { transform: translate(-50%, -50%) scale(1); }
        }

        .stone.black {
          background: radial-gradient(circle at 30% 30%, #4a4a4a, #000);
          box-shadow: 2px 2px 4px rgba(0, 0, 0, 0.5), inset -2px -2px 4px rgba(255, 255, 255, 0.05);
        }

        .stone.white {
          background: radial-gradient(circle at 30% 30%, #fff, #ccc);
          box-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3), inset -2px -2px 4px rgba(0, 0, 0, 0.05);
          border: 1px solid #ddd;
        }

        .stone.last-move {
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.5);
        }

        .last-move-indicator {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background-color: #ef4444;
        }

        .stone.black .last-move-indicator {
          background-color: #ef4444;
        }

        .stone.white .last-move-indicator {
          background-color: #ef4444;
        }

        .game-result {
          margin-top: 20px;
          padding: 20px;
          border-radius: 16px;
          text-align: center;
          animation: fadeIn 0.3s ease;
        }

        .game-result.win {
          background: linear-gradient(135deg, #dcfce7, #bbf7d0);
        }

        .game-result.draw {
          background: linear-gradient(135deg, #fef3c7, #fde68a);
        }

        .game-result.lose {
          background: linear-gradient(135deg, #fee2e2, #fecaca);
        }

        .result-icon {
          font-size: 48px;
          margin-bottom: 12px;
        }

        .result-text {
          margin: 0;
          font-size: 16px;
          font-weight: 600;
          color: #1e293b;
        }

        @media (max-width: 480px) {
          .gomoku-card {
            padding: 16px;
          }

          .cell {
            width: 22px;
            height: 22px;
          }

          .stone {
            width: 18px;
            height: 18px;
          }

          .gomoku-title {
            font-size: 18px;
          }
        }
      `}</style>
    </div>
  );
};

export default GomokuGame;
