import { animate, type MotionValue } from "motion/react";
import { useLayoutEffect } from "react";

// The keypad and printer sit back-to-back on a common horizontal axle.
// The orthographic camera needs a little foreshortening to show the recess.
export function modulePose(turn: number) {
  const angle = -Math.PI * turn;
  const depth = Math.sin(angle) ** 2;
  return { angle, scale: 1 - 0.085 * depth };
}

export function useModuleTurn(
  turn: MotionValue<number>,
  showPrinter: boolean,
  instant: boolean,
) {
  useLayoutEffect(() => {
    const target = showPrinter ? 1 : 0;
    const distance = Math.abs(turn.get() - target);
    if (instant || !distance) {
      turn.jump(target);
      return;
    }
    // A second tap reverses from the current angle. Ease through the edge
    // quickly and allow a small overtravel as the other face locks in.
    const animation = animate(turn, target, {
      duration: 0.58 * Math.sqrt(distance),
      ease: [0.42, 0, 0.26, 1.045],
    });
    return () => animation.stop();
  }, [instant, showPrinter, turn]);
}
