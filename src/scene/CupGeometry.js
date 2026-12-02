import * as THREE from 'three';

function getPolygonFactor(angle, sides, roundness) {
  if (!sides || sides <= 0) return 1.0;
  const sector = (Math.PI * 2) / sides;
  const halfSector = sector * 0.5;
  const local = Math.abs((((angle % sector) + sector) % sector) - halfSector);
  const poly = Math.cos(halfSector) / Math.max(0.45, Math.cos(local));
  return THREE.MathUtils.lerp(poly, 1.0, roundness);
}

function createProfileSpec(cupType) {
  if (cupType === 'deli') {
    const height = 1.18;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.08) {
        const b = t / 0.08;
        return 0.54 + 0.09 * Math.sin(b * Math.PI * 0.5);
      }
      const wall = (t - 0.08) / 0.92;
      return THREE.MathUtils.lerp(0.63, 0.94, Math.pow(wall, 0.92));
    };
    const getPolygonScale = (angle, yNorm) => {
      // Smooth cylindrical deli cup with ultra-gentle organic variation
      return 1.0 + 0.008 * Math.cos(angle * 3.0 + yNorm);
    };
    return {
      cupType,
      height,
      minY: 0.02,
      maxY: height - 0.03,
      outerRadiusTop: 1.03,
      wallThickness: 0.022,
      liquidBaseFrac: 0.024,
      liquidFloorY: 0.028,
      wallOpticalWeight: 1.0,
      baseGlow: 0.0,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'jar') {
    // Chubby rounded cafe milk-pudding jar with chunky heavy glass walls & base
    const height = 1.44;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.12) {
        const b = t / 0.12;
        return 0.56 + 0.16 * Math.sin(b * Math.PI * 0.5);
      }
      const w = (t - 0.12) / 0.88;
      const shoulder = THREE.MathUtils.lerp(0.72, 0.59, THREE.MathUtils.smoothstep(w, 0.28, 0.85));
      const belly = Math.sin(Math.pow(Math.max(w, 1e-4), 0.75) * Math.PI) * 0.14;
      const lip = Math.pow(Math.max(0, (w - 0.80) / 0.20), 2.0) * 0.075;
      return shoulder + belly + lip;
    };
    const getPolygonScale = (angle) => {
      return 1.0 + 0.006 * Math.cos(angle * 4.0);
    };
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 0.800,
      wallThickness: 0.060,
      liquidBaseFrac: 0.076,
      liquidFloorY: 0.109,
      wallOpticalWeight: 1.50,
      baseGlow: 0.46,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'tulip') {
    // Tall slender fluted crystal tulip parfait glass with delicate thin wall & foot ring
    const height = 1.72;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.10) {
        const b = t / 0.10;
        return 0.36 + 0.06 * Math.sin(b * Math.PI * 0.5);
      }
      const w = (t - 0.10) / 0.90;
      const base = THREE.MathUtils.lerp(0.42, 0.64, Math.pow(w, 0.65));
      const belly = Math.sin(Math.pow(w, 0.85) * Math.PI) * 0.19;
      const tuck = -Math.sin(Math.max(0, (w - 0.55) / 0.45) * Math.PI) * 0.065;
      const lipFlare = Math.pow(Math.max(0, w - 0.78) / 0.22, 2.0) * 0.075;
      return base + belly + tuck + lipFlare;
    };
    const getPolygonScale = (angle, yNorm = 0.5) => {
      const yn = THREE.MathUtils.clamp(yNorm, 0, 1);
      const fluteMask = THREE.MathUtils.smoothstep(yn, 0.08, 0.24)
        * (1.0 - THREE.MathUtils.smoothstep(yn, 0.84, 0.98));
      return 1.0 + 0.028 * fluteMask * Math.cos(angle * 12.0);
    };
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 0.760,
      wallThickness: 0.018,
      liquidBaseFrac: 0.028,
      liquidFloorY: 0.048,
      wallOpticalWeight: 0.80,
      baseGlow: 0.0,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'coupe') {
    const height = 1.36;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.14) {
        const b = t / 0.14;
        return 0.40 + 0.08 * Math.sin(b * Math.PI * 0.5);
      }
      const w = (t - 0.14) / 0.86;
      return 0.48 + 0.54 * Math.pow(Math.max(w, 1e-4), 0.62) + Math.sin(w * Math.PI) * 0.055;
    };
    const getPolygonScale = (angle, yNorm = 0.5) => {
      const yn = THREE.MathUtils.clamp(yNorm, 0, 1);
      const waveMask = THREE.MathUtils.smoothstep(yn, 0.30, 0.90);
      return 1.0 + 0.024 * waveMask * Math.cos(angle * 10.0);
    };
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 1.055,
      wallThickness: 0.013,
      liquidBaseFrac: 0.022,
      liquidFloorY: 0.030,
      wallOpticalWeight: 0.68,
      baseGlow: 0.0,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'ribbed') {
    const height = 1.66;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.08) {
        const b = t / 0.08;
        return 0.50 + 0.07 * Math.sin(b * Math.PI * 0.5);
      }
      if (t < 0.28) {
        const w1 = (t - 0.08) / 0.20;
        return THREE.MathUtils.lerp(0.57, 0.71, THREE.MathUtils.smoothstep(w1, 0.0, 1.0));
      }
      const w2 = (t - 0.28) / 0.72;
      return THREE.MathUtils.lerp(0.71, 0.77, w2);
    };
    const getPolygonScale = (angle, yNorm = 0.5) => {
      const yn = THREE.MathUtils.clamp(yNorm, 0, 1);
      const ribMask = THREE.MathUtils.smoothstep(yn, 0.24, 0.34)
        * (1.0 - THREE.MathUtils.smoothstep(yn, 0.90, 0.99));
      return 1.0 + 0.026 * ribMask * Math.cos(angle * 16.0);
    };
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 0.875,
      wallThickness: 0.054,
      liquidBaseFrac: 0.072,
      liquidFloorY: 0.120,
      wallOpticalWeight: 1.42,
      baseGlow: 0.42,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'goblet') {
    const height = 1.78;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.09) {
        const b = t / 0.09;
        return 0.42 + 0.08 * Math.sin(b * Math.PI * 0.5);
      }
      if (t < 0.30) {
        const w1 = (t - 0.09) / 0.21;
        return THREE.MathUtils.lerp(0.50, 0.42, w1) - Math.sin(w1 * Math.PI) * 0.09;
      }
      const w2 = (t - 0.30) / 0.70;
      return 0.42 + 0.52 * Math.pow(Math.max(w2, 1e-4), 0.72) + Math.sin(w2 * Math.PI) * 0.07;
    };
    const getPolygonScale = (angle, yNorm = 0.5) => {
      const roundness = THREE.MathUtils.lerp(0.56, 0.22, THREE.MathUtils.clamp(yNorm, 0, 1));
      return getPolygonFactor(angle + 0.15, 6, roundness);
    };
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 1.025,
      wallThickness: 0.038,
      liquidBaseFrac: 0.048,
      liquidFloorY: 0.085,
      wallOpticalWeight: 1.22,
      baseGlow: 0.26,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'bubble') {
    const height = 1.54;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.10) {
        const b = t / 0.10;
        return 0.50 + 0.18 * Math.sin(b * Math.PI * 0.5);
      }
      const w = (t - 0.10) / 0.90;
      return THREE.MathUtils.lerp(0.68, 0.74, w)
        + Math.sin(w * Math.PI * 3.0) * 0.145
        + Math.pow(Math.max(0, (w - 0.88) / 0.12), 2.0) * 0.06;
    };
    const getPolygonScale = (angle) => 1.0 + 0.010 * Math.cos(angle * 8.0);
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 0.870,
      wallThickness: 0.030,
      liquidBaseFrac: 0.038,
      liquidFloorY: 0.059,
      wallOpticalWeight: 1.08,
      baseGlow: 0.14,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'chalice') {
    const height = 1.16;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.14) {
        const b = t / 0.14;
        return 0.36 + 0.08 * Math.sin(b * Math.PI * 0.5);
      }
      const w = (t - 0.14) / 0.86;
      return 0.44 + 0.72 * Math.pow(Math.max(w, 1e-4), 0.78);
    };
    const getPolygonScale = (angle, yNorm = 0.5) => {
      const petalMask = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(yNorm, 0, 1), 0.20, 0.95);
      return 1.0 + 0.055 * petalMask * Math.cos(angle * 8.0);
    };
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 1.200,
      wallThickness: 0.015,
      liquidBaseFrac: 0.024,
      liquidFloorY: 0.028,
      wallOpticalWeight: 0.72,
      baseGlow: 0.0,
      getInnerRadius,
      getPolygonScale
    };
  }

  if (cupType === 'square') {
    // Sleek 4-sided rounded-square crystal ice-block glass with heavy sham base
    const height = 1.58;
    const getInnerRadius = (y) => {
      const t = THREE.MathUtils.clamp(y / height, 0, 1);
      if (t < 0.09) {
        const b = t / 0.09;
        return 0.62 + 0.14 * Math.sin(b * Math.PI * 0.5);
      }
      const w = (t - 0.09) / 0.91;
      return THREE.MathUtils.lerp(0.76, 0.85, Math.pow(Math.max(w, 1e-4), 0.95));
    };
    const getPolygonScale = (angle, yNorm = 0.5) => {
      const roundness = THREE.MathUtils.lerp(0.42, 0.24, THREE.MathUtils.clamp(yNorm, 0, 1));
      return getPolygonFactor(angle + 0.52, 4, roundness);
    };
    return {
      cupType,
      height,
      minY: 0.025,
      maxY: height - 0.03,
      outerRadiusTop: 0.930,
      wallThickness: 0.042,
      liquidBaseFrac: 0.064,
      liquidFloorY: 0.101,
      wallOpticalWeight: 1.30,
      baseGlow: 0.34,
      getInnerRadius,
      getPolygonScale
    };
  }

  // Flagship 'bulky' rounded-octagonal clear dessert cup
  const height = 1.52;
  const getInnerRadius = (y) => {
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    if (t < 0.09) {
      const b = t / 0.09;
      return 0.46 + 0.10 * Math.sin(b * Math.PI * 0.5);
    }
    const wall = (t - 0.09) / 0.91;
    // Slight gentle flare at the upper third
    return THREE.MathUtils.lerp(0.56, 0.87, Math.pow(wall, 0.94));
  };

  const getPolygonScale = (angle, yNorm = 0.5) => {
    // Stronger rounded-octagon facets toward the upper rim & lid
    const roundness = THREE.MathUtils.lerp(0.68, 0.44, THREE.MathUtils.clamp(yNorm, 0, 1));
    return getPolygonFactor(angle + 0.22, 8, roundness);
  };

  return {
    cupType: 'bulky',
    height,
    minY: 0.025,
    maxY: height - 0.04,
    outerRadiusTop: 1.06,
    wallThickness: 0.024,
    liquidBaseFrac: 0.024,
    liquidFloorY: 0.036,
    wallOpticalWeight: 1.0,
    baseGlow: 0.0,
    getInnerRadius,
    getPolygonScale
  };
}

function buildRevolvedGeometry({
  radialSegments,
  profilePoints,
  getPolygonScale,
  cupHeight
}) {
  const ringCount = profilePoints.length;
  const cols = radialSegments + 1;
  const positions = [];
  const uvs = [];
  const heightNorms = [];
  const rimWeights = [];
  const indices = [];

  for (let i = 0; i < ringCount; i++) {
    const pt = profilePoints[i];
    const v = i / (ringCount - 1);
    const yNorm = THREE.MathUtils.clamp(pt.y / cupHeight, 0, 1.2);
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const angle = u * Math.PI * 2;
      const polyScale = getPolygonScale(angle, yNorm);
      const r = pt.r * polyScale;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      positions.push(x, pt.y, z);
      uvs.push(u, v);
      heightNorms.push(yNorm);
      rimWeights.push(pt.rimWeight ?? 0.0);
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aHeightNorm', new THREE.Float32BufferAttribute(heightNorms, 1));
  geom.setAttribute('aRimWeight', new THREE.Float32BufferAttribute(rimWeights, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function generateCupBodyProfile(cavity) {
  const points = [];
  const h = cavity.height;
  const steps = 44;

  // Flat slightly recessed bottom disc up to fillet
  points.push({ r: 0.001, y: 0.006, rimWeight: 0.0 });
  points.push({
    r: cavity.getInnerRadius(0.01) * 0.82,
    y: 0.006,
    rimWeight: Math.max(0.1, (cavity.baseGlow ?? 0) * 0.85)
  });

  let startStep = 0;
  if (cavity.cupType === 'tulip') {
    // Flared crystal foot ring tapering cleanly into lower stem waist
    points.push({ r: 0.48, y: 0.006, rimWeight: 0.36 });
    points.push({ r: 0.49, y: 0.017, rimWeight: 0.48 });
    points.push({ r: 0.376, y: 0.052, rimWeight: 0.14 });
    startStep = 2;
  } else if (cavity.cupType === 'coupe') {
    points.push({ r: 0.55, y: 0.006, rimWeight: 0.34 });
    points.push({ r: 0.565, y: 0.016, rimWeight: 0.46 });
    points.push({ r: 0.422, y: 0.054, rimWeight: 0.14 });
    startStep = 2;
  } else if (cavity.cupType === 'goblet') {
    points.push({ r: 0.59, y: 0.006, rimWeight: 0.40 });
    points.push({ r: 0.61, y: 0.022, rimWeight: 0.55 });
    points.push({ r: 0.466, y: 0.062, rimWeight: 0.20 });
    startStep = 2;
  } else if (cavity.cupType === 'chalice') {
    points.push({ r: 0.56, y: 0.006, rimWeight: 0.34 });
    points.push({ r: 0.575, y: 0.018, rimWeight: 0.46 });
    points.push({ r: 0.388, y: 0.046, rimWeight: 0.14 });
    startStep = 2;
  }

  for (let i = startStep; i <= steps; i++) {
    const t = i / steps;
    const y = t * h;
    const r = cavity.getInnerRadius(y) + cavity.wallThickness;
    const rimBoost = THREE.MathUtils.smoothstep(t, 0.86, 1.0) * 0.45;
    const baseBoost = cavity.baseGlow
      ? (1.0 - THREE.MathUtils.smoothstep(t, 0.0, cavity.liquidBaseFrac * 1.25)) * cavity.baseGlow
      : 0.0;
    points.push({ r, y, rimWeight: Math.min(0.62, rimBoost + baseBoost) });
  }

  // Lip profile per silhouette & thickness tier
  const topR = cavity.getInnerRadius(h) + cavity.wallThickness;
  if (cavity.cupType === 'bulky') {
    points.push({ r: topR + 0.038, y: h + 0.010, rimWeight: 0.85 });
    points.push({ r: topR + 0.086, y: h + 0.012, rimWeight: 1.0 });
    points.push({ r: topR + 0.098, y: h - 0.004, rimWeight: 0.88 });
    points.push({ r: topR + 0.082, y: h - 0.020, rimWeight: 0.6 });
  } else if (cavity.cupType === 'coupe') {
    points.push({ r: topR + 0.015, y: h + 0.010, rimWeight: 0.92 });
    points.push({ r: topR + 0.019, y: h + 0.001, rimWeight: 0.98 });
    points.push({ r: topR + 0.008, y: h - 0.009, rimWeight: 0.58 });
  } else if (cavity.cupType === 'chalice') {
    points.push({ r: topR + 0.017, y: h + 0.011, rimWeight: 0.92 });
    points.push({ r: topR + 0.021, y: h + 0.001, rimWeight: 0.98 });
    points.push({ r: topR + 0.009, y: h - 0.010, rimWeight: 0.58 });
  } else if (cavity.cupType === 'tulip') {
    points.push({ r: topR + 0.019, y: h + 0.012, rimWeight: 0.94 });
    points.push({ r: topR + 0.024, y: h + 0.002, rimWeight: 1.0 });
    points.push({ r: topR + 0.011, y: h - 0.010, rimWeight: 0.60 });
  } else if (cavity.cupType === 'bubble') {
    points.push({ r: topR + 0.028, y: h + 0.014, rimWeight: 0.95 });
    points.push({ r: topR + 0.036, y: h + 0.002, rimWeight: 1.0 });
    points.push({ r: topR + 0.016, y: h - 0.013, rimWeight: 0.65 });
  } else if (cavity.cupType === 'goblet') {
    points.push({ r: topR + 0.034, y: h + 0.016, rimWeight: 0.96 });
    points.push({ r: topR + 0.044, y: h + 0.002, rimWeight: 1.0 });
    points.push({ r: topR + 0.020, y: h - 0.015, rimWeight: 0.66 });
  } else if (cavity.cupType === 'ribbed') {
    points.push({ r: topR + 0.038, y: h + 0.018, rimWeight: 0.96 });
    points.push({ r: topR + 0.048, y: h + 0.002, rimWeight: 1.0 });
    points.push({ r: topR + 0.022, y: h - 0.018, rimWeight: 0.68 });
  } else if (cavity.cupType === 'jar') {
    points.push({ r: topR + 0.052, y: h + 0.022, rimWeight: 0.94 });
    points.push({ r: topR + 0.068, y: h - 0.006, rimWeight: 1.0 });
    points.push({ r: topR + 0.036, y: h - 0.034, rimWeight: 0.66 });
  } else if (cavity.cupType === 'square') {
    points.push({ r: topR + 0.028, y: h + 0.015, rimWeight: 0.95 });
    points.push({ r: topR + 0.036, y: h + 0.002, rimWeight: 1.0 });
    points.push({ r: topR + 0.016, y: h - 0.014, rimWeight: 0.65 });
  } else {
    points.push({ r: topR + 0.038, y: h + 0.010, rimWeight: 0.85 });
    points.push({ r: topR + 0.062, y: h - 0.004, rimWeight: 0.95 });
    points.push({ r: topR + 0.040, y: h - 0.020, rimWeight: 0.55 });
  }

  return points;
}

function generateLidCollarProfile(cavity) {
  const h = cavity.height;
  const topR = cavity.getInnerRadius(h) + cavity.wallThickness;

  if (cavity.cupType === 'jar') {
    // Thickest rounded glass jar mouth collar
    return [
      { r: topR + 0.070, y: h - 0.026, rimWeight: 0.66 },
      { r: topR + 0.074, y: h + 0.026, rimWeight: 0.96 },
      { r: topR + 0.036, y: h + 0.056, rimWeight: 1.0 },
      { r: topR - 0.018, y: h + 0.052, rimWeight: 0.90 },
      { r: topR - 0.048, y: h + 0.016, rimWeight: 0.60 }
    ];
  }

  const COLLAR_SPECS = {
    ribbed: [
      { dr: 0.046, dy: -0.014, rimWeight: 0.68 },
      { dr: 0.050, dy: 0.020, rimWeight: 0.98 },
      { dr: 0.024, dy: 0.040, rimWeight: 1.0 },
      { dr: -0.014, dy: 0.036, rimWeight: 0.90 },
      { dr: -0.040, dy: 0.010, rimWeight: 0.58 }
    ],
    square: [
      { dr: 0.036, dy: -0.012, rimWeight: 0.66 },
      { dr: 0.039, dy: 0.017, rimWeight: 0.97 },
      { dr: 0.020, dy: 0.034, rimWeight: 1.0 },
      { dr: -0.010, dy: 0.030, rimWeight: 0.89 },
      { dr: -0.032, dy: 0.009, rimWeight: 0.56 }
    ],
    goblet: [
      { dr: 0.036, dy: -0.011, rimWeight: 0.66 },
      { dr: 0.039, dy: 0.017, rimWeight: 0.97 },
      { dr: 0.020, dy: 0.035, rimWeight: 1.0 },
      { dr: -0.008, dy: 0.031, rimWeight: 0.89 },
      { dr: -0.030, dy: 0.009, rimWeight: 0.56 }
    ],
    bubble: [
      { dr: 0.030, dy: -0.010, rimWeight: 0.65 },
      { dr: 0.032, dy: 0.015, rimWeight: 0.96 },
      { dr: 0.016, dy: 0.029, rimWeight: 1.0 },
      { dr: -0.006, dy: 0.026, rimWeight: 0.88 },
      { dr: -0.024, dy: 0.008, rimWeight: 0.55 }
    ],
    tulip: [
      { dr: 0.021, dy: -0.008, rimWeight: 0.62 },
      { dr: 0.023, dy: 0.011, rimWeight: 0.95 },
      { dr: 0.012, dy: 0.022, rimWeight: 1.0 },
      { dr: -0.004, dy: 0.019, rimWeight: 0.86 },
      { dr: -0.016, dy: 0.006, rimWeight: 0.52 }
    ],
    chalice: [
      { dr: 0.018, dy: -0.007, rimWeight: 0.60 },
      { dr: 0.020, dy: 0.009, rimWeight: 0.94 },
      { dr: 0.010, dy: 0.019, rimWeight: 0.98 },
      { dr: -0.003, dy: 0.016, rimWeight: 0.84 },
      { dr: -0.014, dy: 0.005, rimWeight: 0.50 }
    ],
    coupe: [
      { dr: 0.016, dy: -0.006, rimWeight: 0.58 },
      { dr: 0.018, dy: 0.008, rimWeight: 0.92 },
      { dr: 0.009, dy: 0.017, rimWeight: 0.96 },
      { dr: -0.003, dy: 0.014, rimWeight: 0.82 },
      { dr: -0.012, dy: 0.004, rimWeight: 0.48 }
    ]
  };
  if (COLLAR_SPECS[cavity.cupType]) {
    return COLLAR_SPECS[cavity.cupType].map(({ dr, dy, rimWeight }) => ({
      r: topR + dr,
      y: h + dy,
      rimWeight
    }));
  }

  if (cavity.cupType === 'deli') {
    return [
      { r: topR + 0.072, y: h - 0.012, rimWeight: 0.55 },
      { r: topR + 0.076, y: h + 0.036, rimWeight: 0.92 },
      { r: topR + 0.036, y: h + 0.058, rimWeight: 1.0 },
      { r: topR - 0.018, y: h + 0.062, rimWeight: 0.85 },
      { r: topR - 0.048, y: h + 0.028, rimWeight: 0.72 },
      { r: topR - 0.095, y: h + 0.018, rimWeight: 0.5 }
    ];
  }

  // Stepped polygonal snap-on rim & inner lid shelf (delicate thin translucent edge rings)
  return [
    { r: topR + 0.102, y: h - 0.018, rimWeight: 0.62 },
    { r: topR + 0.106, y: h + 0.032, rimWeight: 0.96 },
    { r: topR + 0.070, y: h + 0.068, rimWeight: 1.0 },
    { r: topR + 0.022, y: h + 0.080, rimWeight: 0.94 },
    { r: topR + 0.008, y: h + 0.120, rimWeight: 1.0 },
    { r: topR - 0.048, y: h + 0.132, rimWeight: 0.92 },
    { r: topR - 0.086, y: h + 0.092, rimWeight: 0.85 },
    { r: topR - 0.160, y: h + 0.082, rimWeight: 0.45 }
  ];
}

const CUP_GEO_CACHE = new Map();

export function createCupRig(cupType = 'bulky') {
  let cached = CUP_GEO_CACHE.get(cupType);
  if (!cached) {
    const cavity = createProfileSpec(cupType);
    const bodyGeometry = buildRevolvedGeometry({
      radialSegments: 96,
      profilePoints: generateCupBodyProfile(cavity),
      getPolygonScale: cavity.getPolygonScale,
      cupHeight: cavity.height
    });
    const lidGeometry = buildRevolvedGeometry({
      radialSegments: 96,
      profilePoints: generateLidCollarProfile(cavity),
      getPolygonScale: cavity.getPolygonScale,
      cupHeight: cavity.height
    });
    cached = { bodyGeometry, lidGeometry, cavity };
    CUP_GEO_CACHE.set(cupType, cached);
  }

  const { bodyGeometry, lidGeometry, cavity } = cached;
  const group = new THREE.Group();
  group.name = `CupRig_${cupType}`;

  const cupBackMesh = new THREE.Mesh(bodyGeometry, new THREE.MeshBasicMaterial());
  cupBackMesh.name = 'CupBack';
  cupBackMesh.layers.set(1);

  const cupFrontMesh = new THREE.Mesh(bodyGeometry, new THREE.MeshBasicMaterial());
  cupFrontMesh.name = 'CupFront';
  cupFrontMesh.layers.set(3);

  const lidRimMesh = new THREE.Mesh(lidGeometry, new THREE.MeshBasicMaterial());
  lidRimMesh.name = 'LidRim';
  lidRimMesh.layers.set(3);

  group.add(cupBackMesh, cupFrontMesh, lidRimMesh);

  return {
    group,
    cupBackMesh,
    cupFrontMesh,
    lidRimMesh,
    cavity,
    dispose() {
      // Geometries are shared in CUP_GEO_CACHE so cup swaps never re-upload GPU buffers
    }
  };
}
