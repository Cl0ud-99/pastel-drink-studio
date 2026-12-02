import * as THREE from 'three';

export function pastelColor(hex) {
  return new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
}

export const DEFAULT_POSTFX = {
  styleStrength: 0.72,
  strokeLength: 8.5,
  colorSigma: 0.14,
  impastoStrength: 0.024,
  paperStrength: 0.095,
  speckleStrength: 0.056,
  deckleRoughness: 1.0,
  rawSplit: 0.0
};

export const PRESETS = {
  kiwi: {
    id: 'kiwi',
    label: '奇异果薄荷冻',
    cupType: 'bulky',
    primaryBaseId: 'mojito',
    initialLayers: [
      { liquidId: 'custard', amount: 0.36 },
      { liquidId: 'kiwi_jelly', amount: 0.46 }
    ],
    paperColor: '#f8f6f0',
    lightDir: [-0.62, 0.88, 0.42],
    table: {
      baseColor: '#4cc4b7',
      deepColor: '#3bb4a9',
      sunColor: '#e0e69a',
      topMistColor: '#cbd7c2',
      shadowColor: '#4295b2',
      causticColor: '#c9e89b'
    },
    pudding: {
      fillBottom: 0.025,
      fillTop: 0.38,
      colorBottom: '#eed878',
      colorTop: '#faf094',
      shadowTint: '#d8be64'
    },
    jelly: {
      fillBottom: 0.36,
      fillTop: 0.84,
      tintColor: '#7ae067',
      absorbColor: '#4ab652',
      opacity: 0.48,
      meniscusHeight: 0.05,
      iorOffset: 0.028,
      blurMip: 1.25
    },
    glass: {
      tint: '#e9f9f7',
      rimHighlight: '#ffffff',
      iorOffset: 0.024,
      blurMip: 1.15
    },
    fruits: [
      {
        type: 'citrus',
        position: [-0.41, 0.72, 0.14],
        rotation: [0.22, -0.58, 1.32],
        scale: [0.98, 0.94, 0.96],
        lagOffset: 0.15
      },
      {
        type: 'kiwi',
        position: [0.06, 0.70, 0.16],
        rotation: [-0.52, 0.25, -0.25],
        scale: [0.94, 0.94, 0.94],
        lagOffset: 0.0
      },
      {
        type: 'kiwi',
        position: [0.18, 0.89, -0.10],
        rotation: [-0.88, -0.45, 0.36],
        scale: [0.76, 0.76, 0.76],
        lagOffset: 0.35
      },
      {
        type: 'pineapple',
        position: [0.12, 0.92, 0.06],
        rotation: [0.35, 0.48, -0.24],
        scale: [0.80, 0.80, 0.80],
        lagOffset: 0.55
      },
      {
        type: 'pineapple',
        position: [-0.15, 0.74, -0.05],
        rotation: [-0.28, -0.35, 0.42],
        scale: [0.74, 0.74, 0.74],
        lagOffset: 0.8
      }
    ],
    sparkleColor: '#fafdf5'
  },

  cherry: {
    id: 'cherry',
    label: '樱桃云朵奶冻',
    cupType: 'deli',
    primaryBaseId: 'strawberry_milk',
    initialLayers: [
      { liquidId: 'strawberry_milk', amount: 0.33 },
      { liquidId: 'peach_oolong', amount: 0.45 }
    ],
    paperColor: '#f8f6f0',
    lightDir: [-0.58, 0.9, 0.44],
    table: {
      baseColor: '#a6d0f0',
      deepColor: '#8ebde8',
      sunColor: '#e3ecfc',
      topMistColor: '#cfe1f7',
      shadowColor: '#8d96ce',
      causticColor: '#f8cadb'
    },
    pudding: {
      fillBottom: 0.025,
      fillTop: 0.36,
      colorBottom: '#f5cfd6',
      colorTop: '#fce4e8',
      shadowTint: '#dfb2bd'
    },
    jelly: {
      fillBottom: 0.34,
      fillTop: 0.82,
      tintColor: '#f48aa8',
      absorbColor: '#cf5279',
      opacity: 0.58,
      meniscusHeight: 0.045,
      iorOffset: 0.026,
      blurMip: 1.25
    },
    glass: {
      tint: '#eef5fc',
      rimHighlight: '#ffffff',
      iorOffset: 0.025,
      blurMip: 1.2
    },
    fruits: [
      {
        type: 'cherry',
        position: [-0.26, 0.68, 0.16],
        rotation: [0.18, 0.25, -0.15],
        scale: [1.05, 1.05, 1.05],
        lagOffset: 0.1
      },
      {
        type: 'cherry',
        position: [0.19, 0.72, -0.09],
        rotation: [-0.25, -0.4, 0.1],
        scale: [0.96, 0.96, 0.96],
        lagOffset: 0.4
      },
      {
        type: 'shiratama',
        position: [-0.02, 0.62, 0.22],
        rotation: [0.1, 0.5, 0.1],
        scale: [1.04, 0.92, 1.04],
        lagOffset: 0.22
      },
      {
        type: 'shiratama',
        position: [-0.14, 0.76, -0.16],
        rotation: [-0.15, -0.2, 0.2],
        scale: [0.95, 0.84, 0.95],
        lagOffset: 0.62
      },
      {
        type: 'citrus',
        position: [0.34, 0.62, 0.08],
        rotation: [0.18, 0.9, -1.1],
        scale: [0.85, 0.85, 0.85],
        lagOffset: 0.78
      }
    ],
    sparkleColor: '#fff9fb'
  }
};

export const PRESET_ORDER = ['cherry', 'kiwi'];
