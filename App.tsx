
import React, { useState, useEffect, useMemo } from 'react';
import { GamePhase, GameState, Player, RoleType, Alignment } from './types';
import { MIN_PLAYERS, MAX_PLAYERS, getMafiaCount, ROLE_CONFIGS } from './constants';
import { getNarratorCommentary } from './services/geminiService';
import { Button } from './components/Button';
import { 
  Users, 
  Skull, 
  Moon, 
  Sun, 
  Stethoscope, 
  Search, 
  ChevronRight, 
  RefreshCw,
  AlertTriangle,
  Award,
  Eye,
  EyeOff,
  UserPlus,
  Trash2
} from 'lucide-react';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>({
    players: [],
    phase: GamePhase.LOBBY,
    round: 0,
    lastDeathId: null,
    mafiaTargetId: null,
    doctorTargetId: null,
    detectiveTargetId: null,
    history: [],
    winner: null,
  });

  const [newPlayerName, setNewPlayerName] = useState('');
  const [revealIndex, setRevealIndex] = useState(0);
  const [showRole, setShowRole] = useState(false);
  const [narratorText, setNarratorText] = useState('Welcome to Shadowhaven. A city of secrets and silent steps. Who among you hides a blade?');
  const [isLoading, setIsLoading] = useState(false);
  const [investigationResult, setInvestigationResult] = useState<{name: string, alignment: Alignment} | null>(null);

  const alivePlayers = useMemo(() => 
    gameState.players.filter(p => p.isAlive), 
  [gameState.players]);

  const addPlayer = () => {
    if (newPlayerName.trim() && gameState.players.length < MAX_PLAYERS) {
      const newPlayer: Player = {
        id: Math.random().toString(36).substr(2, 9),
        name: newPlayerName.trim(),
        role: RoleType.CIVILIAN,
        alignment: Alignment.GOOD,
        isAlive: true,
        isProtected: false,
      };
      setGameState(prev => ({
        ...prev,
        players: [...prev.players, newPlayer]
      }));
      setNewPlayerName('');
    }
  };

  const removePlayer = (id: string) => {
    setGameState(prev => ({
      ...prev,
      players: prev.players.filter(p => p.id !== id)
    }));
  };

  const startGame = async () => {
    if (gameState.players.length < MIN_PLAYERS) return;

    setIsLoading(true);
    const shuffled = [...gameState.players].sort(() => Math.random() - 0.5);
    const mafiaCount = getMafiaCount(shuffled.length);
    
    // Assign Roles
    for (let i = 0; i < shuffled.length; i++) {
      if (i < mafiaCount) {
        shuffled[i].role = RoleType.MAFIA;
        shuffled[i].alignment = Alignment.EVIL;
      } else if (i === mafiaCount) {
        shuffled[i].role = RoleType.DOCTOR;
        shuffled[i].alignment = Alignment.GOOD;
      } else if (i === mafiaCount + 1) {
        shuffled[i].role = RoleType.DETECTIVE;
        shuffled[i].alignment = Alignment.GOOD;
      } else {
        shuffled[i].role = RoleType.CIVILIAN;
        shuffled[i].alignment = Alignment.GOOD;
      }
    }

    setGameState(prev => ({
      ...prev,
      players: shuffled.sort((a, b) => a.name.localeCompare(b.name)),
      phase: GamePhase.ROLE_REVEAL,
      round: 1
    }));
    
    const commentary = await getNarratorCommentary("The roles are assigned. The players are looking at each other, wondering who to trust. Tell them to reveal their roles in private.");
    setNarratorText(commentary);
    setIsLoading(false);
  };

  const nextReveal = () => {
    if (revealIndex < gameState.players.length - 1) {
      setRevealIndex(prev => prev + 1);
      setShowRole(false);
    } else {
      startNight();
    }
  };

  const startNight = async () => {
    setGameState(prev => ({
      ...prev,
      phase: GamePhase.NIGHT_MAFIA,
      mafiaTargetId: null,
      doctorTargetId: null,
      detectiveTargetId: null,
    }));
    setInvestigationResult(null);
    const commentary = await getNarratorCommentary("The sun dips below the horizon. Darkness swallows the streets of Shadowhaven. The Mafia wake up to claim their first victim.");
    setNarratorText(commentary);
  };

  const handleMafiaKill = (id: string) => {
    setGameState(prev => ({ ...prev, mafiaTargetId: id, phase: GamePhase.NIGHT_DOCTOR }));
  };

  const handleDoctorProtect = (id: string) => {
    setGameState(prev => ({ ...prev, doctorTargetId: id, phase: GamePhase.NIGHT_DETECTIVE }));
  };

  const handleDetectiveInvestigate = (player: Player) => {
    setInvestigationResult({ name: player.name, alignment: player.alignment });
  };

  const resolveNight = async () => {
    const { mafiaTargetId, doctorTargetId, players } = gameState;
    let deathId = null;

    if (mafiaTargetId && mafiaTargetId !== doctorTargetId) {
      deathId = mafiaTargetId;
    }

    const updatedPlayers = players.map(p => 
      p.id === deathId ? { ...p, isAlive: false } : p
    );

    checkWinConditions(updatedPlayers, deathId);
  };

  const handleVote = async (targetId: string) => {
    const updatedPlayers = gameState.players.map(p => 
      p.id === targetId ? { ...p, isAlive: false } : p
    );
    checkWinConditions(updatedPlayers, null, targetId);
  };

  const checkWinConditions = async (updatedPlayers: Player[], nightDeathId: string | null, lynchId: string | null = null) => {
    const aliveMafia = updatedPlayers.filter(p => p.isAlive && p.role === RoleType.MAFIA).length;
    const aliveGood = updatedPlayers.filter(p => p.isAlive && p.role !== RoleType.MAFIA).length;

    let winner = null;
    if (aliveMafia === 0) winner = Alignment.GOOD;
    else if (aliveMafia >= aliveGood) winner = Alignment.EVIL;

    setGameState(prev => ({
      ...prev,
      players: updatedPlayers,
      lastDeathId: nightDeathId || lynchId,
      phase: winner ? GamePhase.GAME_OVER : (lynchId ? GamePhase.NIGHT_TRANSITION : GamePhase.DAY_DISCUSSION),
      winner
    }));

    let prompt = "";
    if (nightDeathId) {
      const p = gameState.players.find(x => x.id === nightDeathId);
      prompt = `Morning has broken. ${p?.name} was found dead. They were a ${p?.role}.`;
    } else if (lynchId) {
      const p = gameState.players.find(x => x.id === lynchId);
      prompt = `The town has made their decision. ${p?.name} was cast out. They were ${p?.alignment === Alignment.EVIL ? 'guilty' : 'innocent'}.`;
    } else {
      prompt = "Morning comes, but the shadows were empty last night. No one died.";
    }

    if (winner) {
      prompt += winner === Alignment.GOOD ? " The Mafia has been dismantled. Justice prevails." : " The Mafia has taken over Shadowhaven. Chaos reigns.";
    }

    setIsLoading(true);
    const commentary = await getNarratorCommentary(prompt);
    setNarratorText(commentary);
    setIsLoading(false);
  };

  const resetGame = () => {
    setGameState({
      players: [],
      phase: GamePhase.LOBBY,
      round: 0,
      lastDeathId: null,
      mafiaTargetId: null,
      doctorTargetId: null,
      detectiveTargetId: null,
      history: [],
      winner: null,
    });
    setRevealIndex(0);
    setShowRole(false);
    setNarratorText('Welcome to Shadowhaven. A city of secrets and silent steps. Who among you hides a blade?');
  };

  // Rendering Functions
  const renderLobby = () => (
    <div className="max-w-xl mx-auto space-y-8 p-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center space-y-2">
        <h1 className="text-6xl font-serif font-bold tracking-tighter text-white drop-shadow-2xl">SHADOWHAVEN</h1>
        <p className="text-red-500/80 italic font-medium">"A social deduction experience guided by AI"</p>
      </div>

      <div className="glass p-8 rounded-3xl space-y-6 shadow-2xl border-white/5">
        <div className="flex flex-col gap-4">
          <label className="text-sm font-semibold text-zinc-400 uppercase tracking-widest">Recruit Citizens</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Name of the suspect..."
                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-red-600 transition-all text-lg"
                onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
              />
              <UserPlus className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-600 w-5 h-5" />
            </div>
            <Button onClick={addPlayer} disabled={gameState.players.length >= MAX_PLAYERS}>
              Add
            </Button>
          </div>
        </div>

        <div className="space-y-3 max-h-80 overflow-y-auto pr-2 custom-scrollbar">
          {gameState.players.map((player) => (
            <div key={player.id} className="flex items-center justify-between bg-white/5 p-4 rounded-xl border border-white/5 hover:border-white/20 transition-all group">
              <span className="text-lg font-medium">{player.name}</span>
              <button 
                onClick={() => removePlayer(player.id)}
                className="text-zinc-600 hover:text-red-500 transition-colors p-2"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
          {gameState.players.length === 0 && (
            <div className="text-center py-8 text-zinc-600 italic">
              No souls have entered the city yet...
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-white/5 flex flex-col items-center gap-4">
          <div className="flex items-center gap-6 text-sm text-zinc-400">
            <div className="flex items-center gap-2">
              <Users size={16} /> 
              <span>{gameState.players.length}/{MAX_PLAYERS} Players</span>
            </div>
            <div className="flex items-center gap-2">
              <Skull size={16} className="text-red-500" />
              <span>{getMafiaCount(gameState.players.length)} Mafia</span>
            </div>
          </div>
          
          <Button 
            fullWidth 
            size="lg"
            onClick={startGame} 
            disabled={gameState.players.length < MIN_PLAYERS || isLoading}
          >
            {isLoading ? <RefreshCw className="animate-spin" /> : "Initiate Protocol"}
          </Button>
          
          {gameState.players.length < MIN_PLAYERS && (
            <p className="text-xs text-zinc-500 animate-pulse">Minimum 5 players required to start.</p>
          )}
        </div>
      </div>
    </div>
  );

  const renderRoleReveal = () => {
    const currentPlayer = gameState.players[revealIndex];
    return (
      <div className="max-w-md mx-auto text-center space-y-10 p-6 animate-in zoom-in-95 duration-300">
        <h2 className="text-3xl font-serif text-zinc-400">Confidential Disclosure</h2>
        
        <div className="glass p-10 rounded-3xl flex flex-col items-center space-y-8 min-h-[400px] justify-center relative overflow-hidden">
          <div className="text-4xl font-bold mb-4">{currentPlayer.name}</div>
          
          {showRole ? (
            <div className="space-y-6 animate-in fade-in slide-in-from-top-4">
              <div className={`text-5xl font-bold ${ROLE_CONFIGS[currentPlayer.role].color}`}>
                {currentPlayer.role.toUpperCase()}
              </div>
              <p className="text-zinc-400 leading-relaxed text-lg">
                {ROLE_CONFIGS[currentPlayer.role].description}
              </p>
              <div className="pt-6">
                <Button variant="secondary" onClick={nextReveal} fullWidth>
                  I Understand
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-8 w-full">
              <p className="text-zinc-500">Tap to reveal your identity. Ensure no one else is watching.</p>
              <Button onClick={() => setShowRole(true)} fullWidth variant="primary" className="h-16">
                <Eye className="mr-2" /> Reveal Identity
              </Button>
            </div>
          )}
        </div>
        
        <div className="text-zinc-600 text-sm">
          Player {revealIndex + 1} of {gameState.players.length}
        </div>
      </div>
    );
  };

  const renderNightPhase = () => {
    let title = "";
    let Icon = Moon;
    let targetAction = (id: string) => {};
    let prompt = "";
    let colorClass = "text-white";

    if (gameState.phase === GamePhase.NIGHT_MAFIA) {
      title = "Mafia: Select a Target";
      Icon = Skull;
      colorClass = "text-red-500";
      prompt = "The Mafia whispers in the dark. Who shall not see the morning sun?";
      targetAction = handleMafiaKill;
    } else if (gameState.phase === GamePhase.NIGHT_DOCTOR) {
      title = "Doctor: Choose to Protect";
      Icon = Stethoscope;
      colorClass = "text-green-400";
      prompt = "A life hangs in the balance. Who will you save?";
      targetAction = handleDoctorProtect;
    } else if (gameState.phase === GamePhase.NIGHT_DETECTIVE) {
      title = "Detective: Investigate Suspect";
      Icon = Search;
      colorClass = "text-purple-400";
      prompt = "Evidence is scarce. Whose secrets will you uncover?";
    }

    return (
      <div className="max-w-2xl mx-auto space-y-8 p-4">
        <div className="text-center space-y-2">
          <div className={`flex items-center justify-center gap-3 text-4xl font-serif font-bold ${colorClass}`}>
            <Icon size={32} />
            {title}
          </div>
          <p className="text-zinc-400 italic">{prompt}</p>
        </div>

        {investigationResult && (
          <div className="glass p-6 rounded-2xl border-purple-500/30 bg-purple-900/10 text-center animate-in zoom-in-95">
            <p className="text-lg">
              <span className="font-bold text-white">{investigationResult.name}</span> is aligned with the 
              <span className={`font-bold ml-1 ${investigationResult.alignment === Alignment.EVIL ? 'text-red-500' : 'text-green-500'}`}>
                {investigationResult.alignment.toUpperCase()}
              </span>
            </p>
            <Button onClick={resolveNight} className="mt-4" variant="secondary">Continue to Morning</Button>
          </div>
        )}

        {!investigationResult && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {alivePlayers.map(p => (
              <button
                key={p.id}
                onClick={() => {
                  if (gameState.phase === GamePhase.NIGHT_DETECTIVE) handleDetectiveInvestigate(p);
                  else targetAction(p.id);
                }}
                className="glass p-5 rounded-2xl border-white/5 hover:border-red-500/50 hover:bg-white/10 transition-all text-left group flex items-center justify-between"
              >
                <span className="text-xl font-medium">{p.name}</span>
                <ChevronRight className="text-zinc-600 group-hover:text-red-500 transition-colors" />
              </button>
            ))}
            {gameState.phase === GamePhase.NIGHT_DOCTOR && (
              <Button onClick={() => handleDoctorProtect('')} variant="ghost" className="sm:col-span-2">
                Skip Protection
              </Button>
            )}
            {gameState.phase === GamePhase.NIGHT_DETECTIVE && (
              <Button onClick={resolveNight} variant="ghost" className="sm:col-span-2">
                Skip Investigation
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderDayPhase = () => (
    <div className="max-w-2xl mx-auto space-y-8 p-4">
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-3 text-4xl font-serif font-bold text-amber-500">
          <Sun size={32} />
          Day {gameState.round}: Discussion
        </div>
        <div className="glass p-6 rounded-2xl border-white/10 italic text-lg leading-relaxed text-zinc-300">
          "{narratorText}"
        </div>
      </div>

      <div className="glass p-8 rounded-3xl space-y-6">
        <h3 className="text-xl font-bold flex items-center gap-2">
          <AlertTriangle className="text-amber-500" />
          The Town Council Meeting
        </h3>
        <p className="text-zinc-400">Discuss with everyone. When ready, cast your vote for the most suspicious citizen.</p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {alivePlayers.map(p => (
            <button
              key={p.id}
              onClick={() => handleVote(p.id)}
              className="glass p-5 rounded-2xl border-white/5 hover:border-amber-500/50 hover:bg-white/10 transition-all text-left flex items-center justify-between group"
            >
              <div>
                <div className="text-xl font-bold">{p.name}</div>
              </div>
              <ChevronRight className="text-zinc-600 group-hover:text-amber-500" />
            </button>
          ))}
          <Button variant="ghost" onClick={() => startNight()} className="sm:col-span-2">
            No one is guilty (Skip Vote)
          </Button>
        </div>
      </div>
    </div>
  );

  const renderGameOver = () => (
    <div className="max-w-2xl mx-auto text-center space-y-12 p-8 animate-in zoom-in-95">
      <div className="space-y-4">
        <Award size={80} className={`mx-auto ${gameState.winner === Alignment.GOOD ? 'text-amber-400' : 'text-red-600'}`} />
        <h2 className="text-6xl font-serif font-bold">
          {gameState.winner === Alignment.GOOD ? 'CIVILIANS WIN' : 'MAFIA WINS'}
        </h2>
        <p className="text-2xl text-zinc-400">{narratorText}</p>
      </div>

      <div className="glass p-8 rounded-3xl space-y-6">
        <h3 className="text-xl font-bold uppercase tracking-widest text-zinc-500">Post-Mortem</h3>
        <div className="grid grid-cols-1 gap-3">
          {gameState.players.map(p => (
            <div key={p.id} className="flex items-center justify-between p-4 bg-white/5 rounded-xl">
              <div className="flex items-center gap-3">
                <span className={`text-lg font-bold ${!p.isAlive ? 'line-through text-zinc-600' : ''}`}>{p.name}</span>
                <span className={`text-sm px-2 py-0.5 rounded ${ROLE_CONFIGS[p.role].color} bg-white/5`}>{p.role}</span>
              </div>
              <span className="text-zinc-500">{p.isAlive ? 'Survivor' : 'Deceased'}</span>
            </div>
          ))}
        </div>
        <Button fullWidth onClick={resetGame} size="lg" className="h-16 text-xl">
          New Game
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen mafia-gradient text-zinc-200 py-12 px-4 selection:bg-red-500/30">
      {gameState.phase === GamePhase.LOBBY && renderLobby()}
      {gameState.phase === GamePhase.ROLE_REVEAL && renderRoleReveal()}
      {(gameState.phase === GamePhase.NIGHT_MAFIA || 
        gameState.phase === GamePhase.NIGHT_DOCTOR || 
        gameState.phase === GamePhase.NIGHT_DETECTIVE) && renderNightPhase()}
      {gameState.phase === GamePhase.DAY_DISCUSSION && renderDayPhase()}
      {gameState.phase === GamePhase.GAME_OVER && renderGameOver()}

      {/* Global Narrator Footer (for atmospheric feedback) */}
      {gameState.phase !== GamePhase.LOBBY && gameState.phase !== GamePhase.GAME_OVER && gameState.phase !== GamePhase.ROLE_REVEAL && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-lg px-4">
          <div className="glass p-4 rounded-2xl flex items-start gap-4 shadow-2xl animate-in slide-in-from-bottom-8">
            <div className="w-10 h-10 rounded-full bg-red-900/30 flex items-center justify-center flex-shrink-0 border border-red-500/20">
              <Skull size={20} className="text-red-500" />
            </div>
            <p className="text-sm italic text-zinc-400 leading-relaxed">
              {narratorText}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
