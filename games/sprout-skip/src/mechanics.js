export const SPROUT_SKIP = Object.freeze({
  total: 24,
  perStage: 8,
  score: 50,
  lives: 3,
  limit: 75,
  jumpDuration: 0.72,
  safeJumpStart: 0.12,
  safeJumpEnd: 0.62,
  warningPhase: 0.68,
  startPhase: 0.12,
  speeds: Object.freeze([0.55, 0.68, 0.82]),
});

export const stageFor = (skips) =>
  Math.min(SPROUT_SKIP.speeds.length - 1, Math.floor(skips / SPROUT_SKIP.perStage));

export const jumpHeight = (jumpAge) => {
  if (!Number.isFinite(jumpAge) || jumpAge < 0 || jumpAge > SPROUT_SKIP.jumpDuration) return 0;
  return Math.sin((Math.PI * jumpAge) / SPROUT_SKIP.jumpDuration) * 86;
};

export const isSafeJump = (jumpAge) =>
  Number.isFinite(jumpAge) &&
  jumpAge >= SPROUT_SKIP.safeJumpStart &&
  jumpAge <= SPROUT_SKIP.safeJumpEnd;
