import { motion } from 'framer-motion';

/* Floating water droplets and bubbles that animate across the background */

const DROPLETS = [
  { x: '8%', delay: 0, duration: 7, size: 18, opacity: 0.10 },
  { x: '22%', delay: 2, duration: 9, size: 12, opacity: 0.08 },
  { x: '38%', delay: 4, duration: 8, size: 22, opacity: 0.07 },
  { x: '55%', delay: 1, duration: 10, size: 14, opacity: 0.09 },
  { x: '72%', delay: 3, duration: 7.5, size: 16, opacity: 0.08 },
  { x: '88%', delay: 5, duration: 9, size: 20, opacity: 0.06 },
  { x: '15%', delay: 6, duration: 11, size: 10, opacity: 0.10 },
  { x: '65%', delay: 2.5, duration: 8.5, size: 24, opacity: 0.05 },
  { x: '45%', delay: 7, duration: 10, size: 11, opacity: 0.09 },
  { x: '80%', delay: 1.5, duration: 7, size: 15, opacity: 0.07 },
];

const BUBBLES = [
  { x: '12%', delay: 0.5, duration: 6, size: 8 },
  { x: '30%', delay: 3, duration: 8, size: 6 },
  { x: '50%', delay: 1, duration: 7, size: 10 },
  { x: '70%', delay: 4, duration: 9, size: 7 },
  { x: '90%', delay: 2, duration: 6.5, size: 5 },
  { x: '25%', delay: 5.5, duration: 8, size: 9 },
  { x: '60%', delay: 6, duration: 7.5, size: 6 },
];

function DropletSvg({ size }: { size: number }) {
  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 20 26" fill="none">
      <path
        d="M10 0C10 0 0 12 0 18a10 10 0 0 0 20 0C20 12 10 0 10 0z"
        className="fill-primary"
      />
    </svg>
  );
}

function BubbleSvg({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="9" className="stroke-primary" strokeWidth="1.5" opacity="0.5" />
      <circle cx="7" cy="7" r="2" className="fill-primary" opacity="0.3" />
    </svg>
  );
}

export default function AnimatedBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {/* Floating droplets rising */}
      {DROPLETS.map((d, i) => (
        <motion.div
          key={`drop-${i}`}
          className="absolute"
          style={{ left: d.x, opacity: d.opacity }}
          initial={{ bottom: '-5%', rotate: -10 }}
          animate={{
            bottom: '105%',
            rotate: [-10, 10, -10],
            x: [0, 15, -15, 0],
          }}
          transition={{
            duration: d.duration,
            delay: d.delay,
            repeat: Infinity,
            ease: 'linear',
            rotate: { duration: d.duration / 2, repeat: Infinity, ease: 'easeInOut' },
            x: { duration: d.duration / 1.5, repeat: Infinity, ease: 'easeInOut' },
          }}
        >
          <DropletSvg size={d.size} />
        </motion.div>
      ))}

      {/* Small bubbles floating up */}
      {BUBBLES.map((b, i) => (
        <motion.div
          key={`bubble-${i}`}
          className="absolute"
          style={{ left: b.x, opacity: 0.12 }}
          initial={{ bottom: '-3%' }}
          animate={{
            bottom: '103%',
            x: [0, 10, -10, 0],
            scale: [1, 1.2, 0.9, 1],
          }}
          transition={{
            duration: b.duration,
            delay: b.delay,
            repeat: Infinity,
            ease: 'linear',
            x: { duration: b.duration / 2, repeat: Infinity, ease: 'easeInOut' },
            scale: { duration: b.duration / 3, repeat: Infinity, ease: 'easeInOut' },
          }}
        >
          <BubbleSvg size={b.size} />
        </motion.div>
      ))}

      {/* Subtle wave at the bottom */}
      <motion.div
        className="absolute bottom-0 left-0 w-full"
        animate={{ x: [0, -40, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg viewBox="0 0 1440 100" className="w-[200%]" preserveAspectRatio="none">
          <path
            d="M0,60 C240,20 480,90 720,50 C960,10 1200,80 1440,40 L1440,100 L0,100 Z"
            className="fill-primary"
            opacity="0.04"
          />
        </svg>
      </motion.div>
    </div>
  );
}
