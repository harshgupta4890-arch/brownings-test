import { useEffect, useState } from 'react';
import { Award, CheckCircle2, RotateCcw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthUser, ViewRoute } from '../types';

interface GamesViewProps {
  authUser: AuthUser | null;
  authToken: string | null;
  onPointsUpdated: (points: number, tier: string) => void;
  onNavigate: (route: ViewRoute) => void;
}

type GameTab = 'CAKE_DECORATING' | 'CATCH_CUPCAKES' | 'MEMORY_MATCH' | 'GUESS_CAKE' | 'DAILY_SPIN';

const GAME_TABS: { id: GameTab; label: string }[] = [
  { id: 'CAKE_DECORATING', label: 'Cake Decorating' },
  { id: 'CATCH_CUPCAKES', label: 'Catch Cupcakes' },
  { id: 'MEMORY_MATCH', label: 'Memory Match' },
  { id: 'GUESS_CAKE', label: 'Guess the Cake' },
  { id: 'DAILY_SPIN', label: 'Daily Sweet Spin' },
];

export function GamesView({ authUser, authToken, onPointsUpdated, onNavigate }: GamesViewProps) {
  const [activeGame, setActiveGame] = useState<GameTab>('CAKE_DECORATING');
  const [claimStatus, setClaimStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [claiming, setClaiming] = useState(false);

  // 1. Cake Decorating Challenge state
  const [decoOrder] = useState(['Cocoa Sponge', 'Salted Caramel', 'Gold Leaf']);
  const [decoPicked, setDecoPicked] = useState<string[]>([]);

  // 2. Catch the Cupcakes state
  const [catchRunning, setCatchRunning] = useState(false);
  const [catchScore, setCatchScore] = useState(0);
  const [catchTimeLeft, setCatchTimeLeft] = useState(15);
  const [cupcakeSlot, setCupcakeSlot] = useState(2);

  // 3. Memory Match state
  const PAIRS = ['Truffle', 'Brownie', 'Croissant', 'Macaron'];
  const [cards, setCards] = useState(() =>
    [...PAIRS, ...PAIRS]
      .sort(() => Math.random() - 0.5)
      .map((label, idx) => ({ id: idx, label, flipped: false, matched: false }))
  );
  const [flippedIds, setFlippedIds] = useState<number[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);

  // 4. Guess the Cake quiz state
  const CLUES = [
    {
      clue: 'Winter Bengal palm jaggery folded with toasted almond praline in a 350g bento.',
      options: ['Kolkata Nolen Gur Bento', 'Belgian 54% Truffle', 'Red Velvet Classic'],
      answer: 'Kolkata Nolen Gur Bento',
    },
    {
      clue: '72-hour cold-fermented dough with 82% Normandy-style butter forming 27 honeycomb layers.',
      options: ['Fudge Brownie', 'Laminated Butter Croissant', 'Vanilla Cupcake'],
      answer: 'Laminated Butter Croissant',
    },
  ];
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // 5. Daily Sweet Spin state
  const [spinning, setSpinning] = useState(false);
  const [spinAngle, setSpinAngle] = useState(0);
  const [spinSlice, setSpinSlice] = useState<number | null>(null);

  useEffect(() => {
    if (!catchRunning) return;
    if (catchTimeLeft <= 0) {
      setCatchRunning(false);
      return;
    }
    const timer = setInterval(() => {
      setCatchTimeLeft((t) => t - 1);
      setCupcakeSlot(Math.floor(Math.random() * 6));
    }, 850);
    return () => clearInterval(timer);
  }, [catchRunning, catchTimeLeft]);

  async function submitGameReward(gameType: GameTab, score: number) {
    if (!authToken || authUser?.role !== 'CUSTOMER') {
      setClaimStatus({
        type: 'error',
        text: 'Sign in with a customer account in Rewards to save earned points to your wallet.',
      });
      return;
    }
    setClaiming(true);
    setClaimStatus(null);
    try {
      const res = await apiFetch<{
        session: { pointsAwarded: number };
        rewardPoints: number;
        loyaltyTier: string;
      }>(
        '/api/games/claim',
        {
          method: 'POST',
          body: JSON.stringify({ gameType, score }),
        },
        authToken
      );
      onPointsUpdated(res.rewardPoints, res.loyaltyTier);
      setClaimStatus({
        type: 'success',
        text: `Awarded +${res.session.pointsAwarded} Brownings Reward points! New balance: ${res.rewardPoints} pts.`,
      });
    } catch (err) {
      setClaimStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to claim points.',
      });
    } finally {
      setClaiming(false);
    }
  }

  function handleCardFlip(id: number) {
    if (flippedIds.length >= 2) return;
    const target = cards.find((c) => c.id === id);
    if (!target || target.flipped || target.matched) return;

    const updated = cards.map((c) => (c.id === id ? { ...c, flipped: true } : c));
    setCards(updated);
    const nextFlipped = [...flippedIds, id];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      setMemoryMoves((m) => m + 1);
      const [aId, bId] = nextFlipped;
      const cardA = updated.find((c) => c.id === aId);
      const cardB = updated.find((c) => c.id === bId);
      if (cardA && cardB && cardA.label === cardB.label) {
        setCards((prev) => prev.map((c) => (c.id === aId || c.id === bId ? { ...c, matched: true } : c)));
        setFlippedIds([]);
      } else {
        setTimeout(() => {
          setCards((prev) => prev.map((c) => (c.id === aId || c.id === bId ? { ...c, flipped: false } : c)));
          setFlippedIds([]);
        }, 550);
      }
    }
  }

  const allMatched = cards.every((c) => c.matched);

  function resetMemory() {
    setCards(
      [...PAIRS, ...PAIRS]
        .sort(() => Math.random() - 0.5)
        .map((label, idx) => ({ id: idx, label, flipped: false, matched: false }))
    );
    setFlippedIds([]);
    setMemoryMoves(0);
  }

  function triggerSpin() {
    if (spinning) return;
    setSpinning(true);
    const slice = Math.floor(Math.random() * 5);
    setSpinSlice(slice);
    setSpinAngle((prev) => prev + 1080 + slice * 72);
    setTimeout(() => {
      setSpinning(false);
    }, 1200);
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-caramel">Brownings Bakery Arcade</div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-espresso">
            Play & Earn Sweet Rewards
          </h1>
          <p className="text-sm text-cocoa max-w-xl">
            Complete daily pastry challenges to earn server-verified points toward your Brownings Rewards wallet (1 claim per game each day).
          </p>
        </div>

        <div className="rounded-xl border border-sand bg-beige/50 px-4 py-3 text-xs">
          {authUser?.role === 'CUSTOMER' ? (
            <div className="flex items-center gap-2 text-espresso font-medium">
              <Award className="w-4 h-4 text-caramel" />
              <span>
                {authUser.name} · <span className="font-mono">{authUser.rewardPoints ?? 0} pts</span>
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="text-caramel font-medium hover:underline cursor-pointer"
            >
              Sign in as Customer to save points →
            </button>
          )}
        </div>
      </div>

      {/* Game Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2" role="tablist">
        {GAME_TABS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={activeGame === g.id}
            onClick={() => {
              setActiveGame(g.id);
              setClaimStatus(null);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeGame === g.id
                ? 'bg-espresso text-cream'
                : 'bg-beige text-cocoa hover:text-espresso'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {claimStatus && (
        <div
          className={`rounded-xl p-4 text-xs border flex items-center gap-2 ${
            claimStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{claimStatus.text}</span>
        </div>
      )}

      {/* Active Game Surface */}
      <section className="rounded-2xl border border-sand bg-cream p-6 sm:p-8">
        {activeGame === 'CAKE_DECORATING' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-espresso">Cake Decorating Challenge</h2>
              <p className="text-xs text-cocoa mt-1">
                Assemble the Ariadaha celebration order in exact sequence: <span className="font-semibold">{decoOrder.join(' → ')}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {['Salted Caramel', 'Gold Leaf', 'Cocoa Sponge'].map((layer) => (
                <button
                  key={layer}
                  type="button"
                  onClick={() => setDecoPicked((prev) => (prev.length < 3 ? [...prev, layer] : prev))}
                  className="px-4 py-2.5 rounded-xl border border-sand bg-beige hover:border-caramel text-xs font-medium text-espresso cursor-pointer"
                >
                  + Add {layer}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDecoPicked([])}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs text-muted-cocoa hover:text-espresso cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
            <div className="p-4 rounded-xl bg-beige/50 border border-sand text-xs space-y-2">
              <div className="font-semibold text-espresso">Your Stack:</div>
              <div>{decoPicked.length > 0 ? decoPicked.join(' → ') : 'No layers placed yet'}</div>
            </div>
            {decoPicked.length === 3 && (
              <button
                type="button"
                disabled={claiming}
                onClick={() => {
                  const exactMatch = decoPicked.every((v, i) => v === decoOrder[i]);
                  submitGameReward('CAKE_DECORATING', exactMatch ? 450 : 180);
                }}
                className="px-5 py-2.5 rounded-lg bg-caramel text-cream text-xs font-medium cursor-pointer"
              >
                {claiming ? 'Claiming...' : 'Serve Cake & Claim Points'}
              </button>
            )}
          </div>
        )}

        {activeGame === 'CATCH_CUPCAKES' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-espresso">Catch the Cupcakes</h2>
                <p className="text-xs text-cocoa mt-1">Click the freshly glazed cupcake tray as it appears for 15 seconds.</p>
              </div>
              <div className="font-mono text-sm text-espresso tabular-nums">
                Score: {catchScore} · {catchTimeLeft}s
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-md">
              {Array.from({ length: 6 }).map((_, idx) => {
                const active = catchRunning && idx === cupcakeSlot;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!active}
                    onClick={() => setCatchScore((s) => s + 50)}
                    className={`h-24 rounded-xl border text-xs font-medium transition-colors ${
                      active
                        ? 'border-caramel bg-caramel text-cream cursor-pointer'
                        : 'border-sand bg-beige/40 text-muted-cocoa'
                    }`}
                  >
                    {active ? 'Catch Cupcake!' : 'Oven Tray'}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setCatchScore(0);
                  setCatchTimeLeft(15);
                  setCatchRunning(true);
                }}
                className="px-5 py-2.5 rounded-lg bg-espresso text-cream text-xs font-medium cursor-pointer"
              >
                {catchRunning ? 'Baking...' : 'Start 15s Round'}
              </button>
              {!catchRunning && catchScore > 0 && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => submitGameReward('CATCH_CUPCAKES', catchScore)}
                  className="px-5 py-2.5 rounded-lg bg-caramel text-cream text-xs font-medium cursor-pointer"
                >
                  Claim Points ({catchScore} pts score)
                </button>
              )}
            </div>
          </div>
        )}

        {activeGame === 'MEMORY_MATCH' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-espresso">Bakery Memory Match</h2>
                <p className="text-xs text-cocoa mt-1">Match all 4 signature patisserie pairs in as few moves as possible.</p>
              </div>
              <div className="font-mono text-xs text-espresso tabular-nums">Moves: {memoryMoves}</div>
            </div>

            <div className="grid grid-cols-4 gap-3 max-w-lg">
              {cards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleCardFlip(card.id)}
                  className={`h-20 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    card.flipped || card.matched
                      ? 'border-caramel bg-beige text-espresso'
                      : 'border-sand bg-espresso text-cream'
                  }`}
                >
                  {card.flipped || card.matched ? card.label : 'Brownings'}
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={resetMemory}
                className="px-4 py-2 rounded-lg border border-sand text-xs text-espresso cursor-pointer"
              >
                Shuffle Board
              </button>
              {allMatched && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => submitGameReward('MEMORY_MATCH', Math.max(120, 600 - memoryMoves * 30))}
                  className="px-5 py-2 rounded-lg bg-caramel text-cream text-xs font-medium cursor-pointer"
                >
                  Claim Match Reward
                </button>
              )}
            </div>
          </div>
        )}

        {activeGame === 'GUESS_CAKE' && (
          <div className="space-y-6 max-w-xl">
            <h2 className="font-display text-2xl font-semibold text-espresso">Guess the Cake</h2>
            {!quizDone ? (
              <div className="space-y-4">
                <p className="text-sm text-espresso bg-beige/50 p-4 rounded-xl border border-sand">
                  Clue {quizIdx + 1}: {CLUES[quizIdx].clue}
                </p>
                <div className="grid grid-cols-1 gap-2.5">
                  {CLUES[quizIdx].options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        const correct = opt === CLUES[quizIdx].answer;
                        const nextScore = quizScore + (correct ? 250 : 50);
                        setQuizScore(nextScore);
                        if (quizIdx + 1 < CLUES.length) {
                          setQuizIdx((i) => i + 1);
                        } else {
                          setQuizDone(true);
                        }
                      }}
                      className="p-3 rounded-xl border border-sand bg-cream hover:border-caramel text-left text-xs font-medium text-espresso cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-espresso">Quiz complete! Score: {quizScore}</p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => submitGameReward('GUESS_CAKE', quizScore)}
                    className="px-5 py-2.5 rounded-lg bg-caramel text-cream text-xs font-medium cursor-pointer"
                  >
                    Claim Quiz Points
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizIdx(0);
                      setQuizScore(0);
                      setQuizDone(false);
                    }}
                    className="px-4 py-2.5 rounded-lg border border-sand text-xs text-espresso cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeGame === 'DAILY_SPIN' && (
          <div className="space-y-6 flex flex-col items-start">
            <div>
              <h2 className="font-display text-2xl font-semibold text-espresso">Daily Sweet Spin</h2>
              <p className="text-xs text-cocoa mt-1">
                Spin the patisserie wheel once per day for 15 to 75 verified Brownings Reward points.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-8">
              <div
                className="w-44 h-44 rounded-full border-4 border-espresso bg-gradient-to-br from-beige via-cream to-sand flex items-center justify-center transition-transform duration-1000 ease-out"
                style={{ transform: `rotate(${spinAngle}deg)` }}
              >
                <div className="text-center px-3">
                  <div className="font-display text-lg font-semibold text-espresso">Brownings</div>
                  <div className="text-[11px] text-caramel">15 · 25 · 35 · 50 · 75</div>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={triggerSpin}
                  disabled={spinning}
                  className="px-5 py-2.5 rounded-lg bg-espresso text-cream text-xs font-medium cursor-pointer"
                >
                  {spinning ? 'Spinning...' : 'Spin Patisserie Wheel'}
                </button>
                {spinSlice !== null && !spinning && (
                  <div>
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => submitGameReward('DAILY_SPIN', spinSlice)}
                      className="px-5 py-2.5 rounded-lg bg-caramel text-cream text-xs font-medium cursor-pointer"
                    >
                      Claim Daily Spin Points
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
