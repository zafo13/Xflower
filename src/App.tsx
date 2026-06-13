/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Cloud, Droplets, Zap, Trophy, RefreshCcw, Play, ArrowRight, Flower, Maximize } from 'lucide-react';

// --- Types & Constants ---

type FlowerType = 'papatya' | 'menekşe' | 'gül';

interface FlowerConfig {
  id: FlowerType;
  name: string;
  target: number;
  thresholds: [number, number]; // [Stage 1, Stage 2]
  step: number;
  color: string;
  bgColor: string; // Background color for the level
  icon: FlowerType;
  next?: FlowerType;
}

const FLOWERS: Record<FlowerType, FlowerConfig> = {
  papatya: {
    id: 'papatya',
    name: 'Daisy',
    target: 25,
    thresholds: [10, 20],
    step: 5,
    color: '#FFF9C4',
    bgColor: '#E3F2FD', // Pastel Blue
    icon: 'papatya',
    next: 'menekşe',
  },
  menekşe: {
    id: 'menekşe',
    name: 'Violet',
    target: 25,
    thresholds: [10, 20],
    step: 5,
    color: '#E1BEE7',
    bgColor: '#FFF3E0', // Pastel Soft Orange
    icon: 'menekşe',
    next: 'gül',
  },
  gül: {
    id: 'gül',
    name: 'Rose',
    target: 25,
    thresholds: [10, 20],
    step: 5,
    color: '#FFCDD2',
    bgColor: '#F3E5F5', // Pastel Soft Purple
    icon: 'gül',
  },
};

const GROWTH_STAGES = [
  '/filiz2sf.png',
  '/filiz4sf.png'
];

const FLOWER_IMAGES: Record<FlowerType, string> = {
  papatya: '/papatyasf.png',
  menekşe: '/meneksesf.png',
  gül: '/gulsf.png'
};

// --- Utilities ---

const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

const generateQuestion = (a: number, b: number, lastCorrectIndex?: number) => {
  const result = a * b;

  const optionsSet = new Set<number>([result]);
  while (optionsSet.size < 3) {
    const offset = getRandomInt(-10, 10);
    const fake = result + offset;
    if (fake > 0 && fake !== result) {
      optionsSet.add(fake);
    }
  }

  const options = Array.from(optionsSet);
  
  // Shuffle options until the correct answer is in a different position than the last time
  let shuffledOptions: number[] = [];
  let correctIndex = -1;
  
  let attempts = 0;
  do {
    shuffledOptions = [...options].sort(() => Math.random() - 0.5);
    correctIndex = shuffledOptions.indexOf(result);
    attempts++;
  } while (correctIndex === lastCorrectIndex && attempts < 10);

  return {
    a,
    b,
    result,
    options: shuffledOptions,
    correctIndex,
  };
};

const createPool = () => {
  const newPool: { a: number; b: number }[] = [];
  for (let a = 1; a <= 9; a++) {
    for (let b = 1; b <= 9; b++) {
      newPool.push({ a, b });
    }
  }
  // Shuffle the pool
  return newPool.sort(() => Math.random() - 0.5);
};

const toggleFullScreen = () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch((err) => {
      console.error(`Error attempting to enable full-screen mode: ${err.message}`);
    });
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }
};

// --- Components ---

const FlowerRenderer = ({ type, className }: { type: FlowerType, className?: string }) => {
  return (
    <img 
      src={FLOWER_IMAGES[type]} 
      alt={type} 
      className={`${className} object-contain`} 
      referrerPolicy="no-referrer"
    />
  );
};

const BeeIcon = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <svg 
    viewBox="0 0 24 24" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg" 
    className={className}
    style={style}
  >
    {/* Bee Body */}
    <ellipse cx="12" cy="12" rx="7" ry="5" fill="#FFD600" stroke="#000" strokeWidth="1.5"/>
    {/* Stripes */}
    <path d="M10 7.5V16.5" stroke="#000" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M14 7.5V16.5" stroke="#000" strokeWidth="1.5" strokeLinecap="round"/>
    {/* Wings */}
    <path d="M12 7C12 7 10 3 13 2C16 1 15 7 15 7" fill="#E3F2FD" stroke="#000" strokeWidth="1" strokeLinecap="round"/>
    <path d="M10 7C10 7 8 3 11 2C14 1 13 7 13 7" fill="#E3F2FD" stroke="#000" strokeWidth="1" strokeLinecap="round" opacity="0.6"/>
    {/* Eyes/Face (Facing Right by default) */}
    <circle cx="17" cy="11" r="0.8" fill="#000"/>
    <path d="M18 13C18 13 19 12.5 19.5 13" stroke="#000" strokeWidth="1" strokeLinecap="round"/>
    {/* Antennae */}
    <path d="M17 9L18.5 7" stroke="#000" strokeWidth="1" strokeLinecap="round"/>
  </svg>
);

const SOUNDS = {
  correct: 'https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3',
  wrong: 'https://assets.mixkit.co/active_storage/sfx/2573/2573-preview.mp3',
  bloom: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
  click: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3'
};

const playSound = (type: keyof typeof SOUNDS) => {
  try {
    const audio = new Audio(SOUNDS[type]);
    audio.volume = 0.5;
    audio.play().catch(e => {
      // Fallback for blocked audio - silent fail is better than crash
      console.warn('Audio play blocked or failed:', e);
    });
  } catch (e) {
    console.error('Audio initialization failed:', e);
  }
};

const BackgroundBee = React.memo(() => {
  const [beeKey, setBeeKey] = useState(0);
  const [config, setConfig] = useState({
    fromX: '-20%',
    toX: '120%',
    top: '40%',
    duration: 15,
    delay: 5,
    isLeftToRight: true
  });

    const randomizeBee = useCallback(() => {
      const isLeftToRight = Math.random() > 0.5;
      const randomY = `${20 + Math.random() * 40}%`;
      const randomDuration = 10 + Math.random() * 5;
      const randomDelay = 2 + Math.random() * 4; 

      setConfig({
        fromX: isLeftToRight ? '-20%' : '120%',
        toX: isLeftToRight ? '120%' : '-20%',
        top: randomY,
        duration: randomDuration,
        delay: randomDelay,
        isLeftToRight
      });
      setBeeKey(prev => prev + 1);
    }, []);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
      <motion.div
        key={beeKey}
        initial={{ left: config.fromX, top: config.top, opacity: 0, scaleX: config.isLeftToRight ? 1 : -1 }}
        animate={{ 
          left: config.toX,
          opacity: 1,
          scaleX: config.isLeftToRight ? 1 : -1
        }}
        transition={{ 
          left: { duration: config.duration, delay: config.delay, ease: "linear" },
          opacity: { duration: 0.5, delay: config.delay },
          scaleX: { duration: 0 }
        }}
        onAnimationComplete={randomizeBee}
        className="absolute w-12 h-12 filter drop-shadow-sm will-change-transform"
      >
        <motion.div
          animate={{ y: [0, 15, -15, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <BeeIcon className="w-full h-full" />
        </motion.div>
      </motion.div>
    </div>
  );
});

const Confetti = React.memo(({ active }: { active: boolean }) => {
  if (!active) return null;
  
  // Standardized count for cross-platform consistency
  const count = 60;
  
  return (
    <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ x: 0, y: 0, scale: 0, rotate: 0 }}
          animate={{ 
            x: (Math.random() - 0.5) * 500,
            y: (Math.random() - 0.5) * 500 - 150,
            scale: [0, 1, 0.5],
            rotate: Math.random() * 720
          }}
          transition={{ 
            duration: 2.5, 
            repeat: Infinity,
            delay: Math.random() * 0.8
          }}
          className="absolute left-1/2 top-1/2 w-3 h-3 rounded-sm will-change-transform"
          style={{ 
            backgroundColor: ['#FFD700', '#FF69B4', '#00BFFF', '#32CD32', '#FF4500', '#FF8C00', '#9370DB'][i % 7]
          }}
        />
      ))}
    </div>
  );
});

const BackgroundFlowers = React.memo(() => {
  // Standardized count for cross-platform consistency
  const count = 30;
  const flowerColors = ['#FFB74D', '#81C784', '#F06292', '#BA68C8', '#4FC3F7'];
  
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: count }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ 
            x: Math.random() * 100 - 50, 
            y: '110%',
            scale: Math.random() * 0.5 + 0.5, 
            rotate: 0 
          }}
          animate={{ 
            y: '-20%',
            rotate: 360,
            x: (Math.random() * 100 - 50) + (Math.sin(i) * 20)
          }}
          transition={{ 
            duration: 5 + Math.random() * 5, 
            repeat: Infinity, 
            ease: "linear",
            delay: Math.random() * 5
          }}
          className="absolute opacity-20 will-change-transform"
          style={{ left: `${Math.random() * 100}%` }}
        >
          <Flower 
            className="w-10 h-10" 
            style={{ color: flowerColors[i % flowerColors.length] }} 
          />
        </motion.div>
      ))}
    </div>
  );
});

export default function App() {
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'dancing' | 'finished'>('menu');
  const [currentLevel, setCurrentLevel] = useState<FlowerType>('papatya');
  const [score, setScore] = useState(0);
  const [pool, setPool] = useState<{ a: number; b: number }[]>([]);
  const [question, setQuestion] = useState(() => generateQuestion(2, 2)); // Better initial question
  const [lastCorrectIndex, setLastCorrectIndex] = useState<number | undefined>(undefined);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [showDrop, setShowDrop] = useState(false);
  const [showZap, setShowZap] = useState(false);

  const flowerConfig = FLOWERS[currentLevel];

  const getNextQuestion = (currentPool: { a: number; b: number }[], lastIdx?: number) => {
    let workingPool = [...currentPool];
    if (workingPool.length === 0) {
      workingPool = createPool();
    }
    const nextQ = workingPool.pop()!;
    setPool(workingPool);
    return generateQuestion(nextQ.a, nextQ.b, lastIdx);
  };

  const handleAnswer = (answer: number) => {
    if (feedback || gameState !== 'playing') return;

    if (answer === question.result) {
      console.log('Correct answer, playing correct sound');
      playSound('correct');
      setFeedback('correct');
      setShowDrop(true);
      
      // Store the current correct index to avoid it in the next question
      const currentCorrectIdx = question.options.indexOf(question.result);
      setLastCorrectIndex(currentCorrectIdx);

      // Slower transition for the drop
      setTimeout(() => {
        const newScore = score + 1;
        setScore(newScore);
        setShowDrop(false);
        setFeedback(null);
        
        if (newScore >= flowerConfig.target) {
          playSound('bloom');
          setGameState('dancing');
          setTimeout(() => {
            setGameState('finished');
          }, 6000); // Extended celebration to 6 seconds
        } else {
          setQuestion(getNextQuestion(pool, currentCorrectIdx));
        }
      }, 1500); // Slower drop time
    } else {
      console.log('Wrong answer, playing wrong sound');
      playSound('wrong');
      setFeedback('wrong');
      setTimeout(() => {
        setFeedback(null);
      }, 1200); // Slower feedback time
    }
  };

  const startGame = () => {
    playSound('click');
    // Initialize pool only if empty or starting fresh game
    const newPool = createPool();
    const firstQ = newPool.pop()!;
    setPool(newPool);
    setQuestion(generateQuestion(firstQ.a, firstQ.b));
    setLastCorrectIndex(undefined);
    setGameState('playing');
    setScore(0);
  };

  const nextLevel = () => {
    playSound('click');
    if (flowerConfig.next) {
      const nextLvl = flowerConfig.next;
      
      // Keep existing pool to avoid repetition across levels
      let currentPool = [...pool];
      if (currentPool.length === 0) {
        currentPool = createPool();
      }
      const firstQ = currentPool.pop()!;
      
      setCurrentLevel(nextLvl);
      setPool(currentPool);
      setQuestion(generateQuestion(firstQ.a, firstQ.b));
      setLastCorrectIndex(undefined);
      setGameState('playing');
      setScore(0);
    } else {
      setGameState('menu');
      setCurrentLevel('papatya');
    }
  };

  const resetToMenu = () => {
    playSound('click');
    setGameState('menu');
    setCurrentLevel('papatya');
    setScore(0);
  };

  // Growth logic: maps score to stage images and current stage index
  const growthData = useMemo(() => {
    if (gameState === 'dancing' || gameState === 'finished') {
      return { image: FLOWER_IMAGES[currentLevel], stageIdx: 2 };
    }
    
    if (score >= flowerConfig.target) {
      return { image: FLOWER_IMAGES[currentLevel], stageIdx: 2 };
    } else if (score >= flowerConfig.thresholds[1]) {
      return { image: "/filiz4sf.png", stageIdx: 1 };
    } else if (score >= flowerConfig.thresholds[0]) {
      return { image: "/filiz2sf.png", stageIdx: 0 };
    }
    
    return { image: null, stageIdx: -1 };
  }, [score, flowerConfig, gameState, currentLevel]);

  if (gameState === 'menu') {
    return (
      <div className="h-[100dvh] w-full bg-[#FDFCF0] flex items-center justify-center overflow-hidden">
        <div 
          className="h-full aspect-[9/16] max-w-full flex flex-col items-center justify-center p-6 relative border-x border-gray-100 shadow-2xl overflow-hidden bg-[size:100%_100%] bg-no-repeat bg-center"
          style={{ backgroundImage: 'url("/X%20FLOWER.png")' }}
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center mt-auto mb-12 will-change-transform"
          >
            <div className="flex flex-col gap-3 items-center">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={startGame}
                className="bg-[#81C784] text-white px-10 py-3 rounded-full text-xl font-black shadow-[0_4px_0_#66BB6A] active:shadow-none active:translate-y-1 transition-all flex items-center gap-2 w-56 justify-center"
              >
                <Play size={20} fill="currentColor" /> START
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleFullScreen}
                className="bg-white text-[#5D4037] px-6 py-2 rounded-full text-sm font-black border-2 border-[#5D4037] flex items-center gap-2 w-56 justify-center"
              >
                <Maximize className="w-4 h-4" /> FULLSCREEN
              </motion.button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }


  if (gameState === 'finished') {
    return (
      <div className="h-[100dvh] w-full bg-gradient-to-b from-[#FFF9C4] to-[#FFF176] flex items-center justify-center overflow-hidden">
        <div className="h-full aspect-[9/16] max-w-full bg-gradient-to-b from-[#FFF9C4] to-[#FFF176] flex flex-col items-center justify-center p-4 overflow-hidden relative shadow-2xl">
          <BackgroundFlowers />

          <motion.div 
            initial={{ scale: 0.5, opacity: 0, y: 100 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: "spring", damping: 15 }}
            className="z-10 bg-white/95 backdrop-blur-md p-6 sm:p-8 rounded-[40px] sm:rounded-[60px] shadow-[0_20px_50px_rgba(0,0,0,0.1)] text-center border-[8px] sm:border-[12px] border-white w-[90%] relative will-change-transform"
          >
            <div className="absolute -top-12 sm:-top-16 left-1/2 -translate-x-1/2">
              <motion.div
                animate={{ 
                  scale: [1, 1.1, 1],
                  rotate: [0, 5, -5, 0]
                }}
                transition={{ duration: 3, repeat: Infinity }}
                className="bg-yellow-400 p-3 sm:p-4 rounded-full shadow-lg border-4 border-white will-change-transform"
              >
                <div className="w-12 h-12 sm:w-16 sm:h-16 drop-shadow-md object-contain">
                  <FlowerRenderer type={flowerConfig.icon} />
                </div>
              </motion.div>
            </div>
            
            <h1 className="text-3xl sm:text-4xl font-black mt-8 mb-2 text-[#5D4037] tracking-tighter uppercase italic">
              AWESOME!
            </h1>
            <div className="w-16 h-1 bg-[#81C784] mx-auto mb-4 rounded-full" />
            
            <p className="text-xl sm:text-2xl mb-8 text-[#795548] font-bold leading-tight">
              Your {flowerConfig.name} <br/>
              has bloomed <span className="text-[#4CAF50]">BEAUTIFULLY</span>!
            </p>
            
            <div className="flex flex-col gap-3">
              {flowerConfig.next ? (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={nextLevel}
                  className="bg-[#81C784] text-white px-4 py-4 rounded-2xl text-xl font-black shadow-[0_6px_0_#66BB6A] flex items-center justify-center gap-2 active:shadow-none active:translate-y-1.5 transition-all will-change-transform"
                >
                  NEXT FLOWER <ArrowRight className="w-6 h-6 object-contain" />
                </motion.button>
              ) : (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={resetToMenu}
                  className="bg-[#FFB74D] text-white px-4 py-4 rounded-2xl text-xl font-black shadow-[0_6px_0_#FFA726] flex items-center justify-center gap-2 active:shadow-none active:translate-y-1.5 transition-all will-change-transform"
                >
                  PLAY AGAIN <RefreshCcw className="w-6 h-6 object-contain" />
                </motion.button>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="h-[100dvh] w-full flex items-center justify-center overflow-hidden font-fredoka transition-colors duration-1000"
      style={{ backgroundColor: flowerConfig.bgColor }}
    >
      <div 
        className="h-full aspect-[9/16] max-w-full flex flex-col items-center justify-between p-4 overflow-hidden relative select-none shadow-2xl border-x border-gray-100 will-change-transform transition-colors duration-1000"
        style={{ backgroundColor: flowerConfig.bgColor }}
      >
        <BackgroundBee />
        {/* Header */}
        <div className="w-full flex justify-between items-center z-40 pt-1 h-12">
          <button 
            onClick={resetToMenu} 
            className="p-2 bg-white/60 rounded-xl hover:bg-white/90 transition-colors shadow-sm"
          >
            <RefreshCcw className="w-5 h-5 text-[#5D4037]" />
          </button>
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-[#1976D2] uppercase tracking-widest">{flowerConfig.name.toUpperCase()} STAGE</span>
            <div className="bg-white/60 px-3 py-1 rounded-lg font-black text-base text-[#5D4037] border-2 border-white shadow-sm">
              {score} / {flowerConfig.target} 💧
            </div>
          </div>
        </div>

        {/* Feedback Text - Positioned just below header, styled to not overlap */}
        <div className="absolute top-[4.2rem] z-50 h-12 pointer-events-none w-full flex justify-center items-center">
          <AnimatePresence mode="wait">
            {feedback === 'correct' && (
              <motion.div
                key="correct"
                initial={{ opacity: 0, scale: 0.5, y: 10 }}
                animate={{ opacity: 1, scale: 1.1, y: 0 }}
                exit={{ opacity: 0, scale: 1.3 }}
                className="bg-[#A5D6A7] text-[#1B5E20] px-5 py-1.5 rounded-full text-base sm:text-lg font-black shadow-md border-2 border-white tracking-wider flex items-center justify-center gap-1 select-none whitespace-nowrap"
              >
                🎉 AWESOME!
              </motion.div>
            )}
            {feedback === 'wrong' && (
              <motion.div
                key="wrong"
                initial={{ opacity: 0, scale: 0.5, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 1.1 }}
                className="bg-[#FFCDD2] text-[#B71C1C] px-5 py-1.5 rounded-full text-base sm:text-lg font-black shadow-md border-2 border-white tracking-wider flex items-center justify-center gap-1 select-none whitespace-nowrap"
              >
                💭 TRY AGAIN
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Main Game Area - Centered Vertically */}
        <div className="flex-1 w-full flex flex-col items-center justify-center z-10 gap-1">
          {/* Cloud & Question Section */}
          <div className="relative w-full flex flex-col items-center justify-center">
            {/* Question Text - Above the Cloud */}
            <motion.div
              key={question.a + '-' + question.b}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-1 z-20"
            >
              <span className="text-[clamp(2rem,10vw,3rem)] font-black text-[#1976D2] tracking-tighter drop-shadow-[0_2px_0_white]">
                {question.a} × {question.b}
              </span>
            </motion.div>

            {/* Animations: Drop - Moved BEFORE cloud to be behind it */}
            <AnimatePresence>
              {showDrop && (
                <motion.div
                  initial={{ y: 0, opacity: 1, scale: 0.6 }}
                  animate={{ y: '25vh', opacity: [1, 1, 0], scale: 1 }}
                  transition={{ 
                    duration: 1.0, 
                    ease: "easeIn",
                    times: [0, 0.8, 1]
                  }}
                  className="absolute top-[65%] z-0"
                >
                  <img 
                    src="/damla.png" 
                    alt="Drop" 
                    className="w-8 h-8 drop-shadow-md object-contain"
                    referrerPolicy="no-referrer"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div 
              animate={{ x: [-5, 5, -5], y: [-2, 2, -2] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="relative z-10 w-full flex justify-center"
            >
              {/* Cloud Image */}
              <div className="relative w-[75%] max-w-[240px] h-auto flex justify-center">
                <img 
                  src={
                    feedback === 'correct' ? '/bulutdogru.png' :
                    feedback === 'wrong' ? '/bulutyanlis.png' :
                    '/bulutidle.png'
                  }
                  alt="Cloud"
                  className="w-full h-auto drop-shadow-lg transition-all duration-300 object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
            </motion.div>
          </div>

          {/* Pot & Flower Section */}
          <div className="relative flex flex-col items-center justify-center z-10 w-full -mt-2">
            <Confetti active={gameState === 'dancing'} />

            <div className="relative flex flex-col items-center justify-center w-full">
              {/* Static Pot - Always visible */}
              <div className="relative z-10 w-[40%] max-w-[140px] h-auto flex flex-col items-center">
                {/* Sprout/Flower Overlay - Moved BEFORE the pot to be behind it */}
                <div className="absolute bottom-[35%] left-[51.5%] -translate-x-1/2 w-full flex justify-center pointer-events-none z-0">
                  <AnimatePresence mode="wait">
                    {growthData.image && (
                      <motion.img
                        key={growthData.image}
                        src={growthData.image}
                        alt="Growth Stage"
                        initial={{ opacity: 0, y: 50, scale: 0.3 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.1 }}
                        transition={{ 
                          type: "spring", 
                          stiffness: 260, 
                          damping: 20 
                        }}
                        className={`${
                          growthData.stageIdx === 0 ? 'w-[50%]' : 
                          growthData.stageIdx === 1 ? 'w-[70%]' : 
                          'w-[90%]' // Final flower
                        } h-auto drop-shadow-lg origin-bottom object-contain will-change-transform`}
                        referrerPolicy="no-referrer"
                      />
                    )}
                  </AnimatePresence>
                </div>

                <img 
                  src="/bossaksisf.png" 
                  alt="Pot" 
                  className="w-full h-auto drop-shadow-md object-contain relative z-10"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Options - Colorful Circles */}
        <div className="w-full grid grid-cols-3 gap-2 pb-2 px-2 z-30 h-[22%]">
          {question.options.map((opt, idx) => {
            const colors = [
              'bg-[#FFCDD2] shadow-[#EF9A9A]', // Pastel Red
              'bg-[#C8E6C9] shadow-[#A5D6A7]', // Pastel Green
              'bg-[#BBDEFB] shadow-[#90CAF9]', // Pastel Blue
              'bg-[#FFF9C4] shadow-[#FFF59D]', // Pastel Yellow
              'bg-[#F3E5F5] shadow-[#E1BEE7]', // Pastel Purple
              'bg-[#FFE0B2] shadow-[#FFCC80]', // Pastel Orange
            ];
            const colorClass = colors[idx % colors.length];
            
            return (
              <motion.button
                key={`${question.a}-${question.b}-${opt}-${idx}`}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => handleAnswer(opt)}
                disabled={!!feedback || gameState !== 'playing'}
                className="relative flex items-center justify-center transition-all will-change-transform group"
              >
                <div className={`w-14 h-14 sm:w-20 sm:h-20 rounded-full ${colorClass.split(' ')[0]} border-2 sm:border-4 border-white shadow-[0_4px_0_0] sm:shadow-[0_6px_0_0] ${colorClass.split(' ')[1]} flex items-center justify-center transition-transform active:translate-y-1 active:shadow-none`}>
                  <span className="text-2xl sm:text-4xl font-black text-[#5D4037] drop-shadow-sm">
                    {opt}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Artistic Overlay */}
        <div className="fixed inset-0 pointer-events-none opacity-5 mix-blend-multiply bg-[url('https://www.transparenttextures.com/patterns/paper.png')]" />
      </div>
    </div>
  );
}
