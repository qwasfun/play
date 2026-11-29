export const LEAF_PARACHUTE = {
  descents: 6,
  gatesPerDescent: 2,
  landingScore: 200,
  limit: 70,
  startX: 300,
  startY: 82,
  gateYs: [176, 276],
  landingY: 392,
  fallSpeed: 100,
  restDelay: 0.55,
  moveStep: 30,
  minX: 72,
  maxX: 528,
  gateHalf: 58,
  landingHalf: 72,
};

export const X_POSITIONS = [120, 210, 300, 390, 480];

function hashSeed(seed) {
  let value = 2166136261;
  for (const character of String(seed)) {
    value ^= character.codePointAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function random(seed) {
  let value = hashSeed(seed) || 1;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function generateCourse(seed) {
  const next = random(seed);
  const course = [];
  let previous = '';
  for (let descent = 0; descent < LEAF_PARACHUTE.descents; descent++) {
    const route = [0, 1, 2].map(() => X_POSITIONS[Math.floor(next() * X_POSITIONS.length)]);
    let signature = route.join(',');
    if (signature === previous) {
      route[2] = X_POSITIONS[(X_POSITIONS.indexOf(route[2]) + 1) % X_POSITIONS.length];
      signature = route.join(',');
    }
    previous = signature;
    course.push({ gates: route.slice(0, 2), landing: route[2] });
  }
  return course;
}
