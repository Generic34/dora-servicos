export type FontScaleLevel = number;

export interface FontScaleSpec {
  level: FontScaleLevel;
  px: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const FONT_SCALE_STORAGE_KEY = 'dora_font_scale';
export const MIN_FONT_SCALE_LEVEL = 1;
export const MAX_FONT_SCALE_LEVEL = 6;
export const FONT_SCALE_STEP = 0.1;
export const DEFAULT_FONT_SCALE_LEVEL: FontScaleLevel = 2;

export const FONT_SCALE_LEVELS: readonly FontScaleSpec[] = [
  {
    level: 1,
    px: 14.5,
    label: 'Compacto',
    shortLabel: 'Compacto',
    description: 'Tamanho menor para exibir mais itens na tela',
  },
  {
    level: 2,
    px: 16,
    label: 'Normal (Padrão)',
    shortLabel: 'Padrão',
    description: 'Tamanho equilibrado e nítido para leitura no celular',
  },
  {
    level: 3,
    px: 17.5,
    label: 'Médio-Grande',
    shortLabel: 'Médio-Grande',
    description: 'Maior conforto visual em textos e mensagens',
  },
  {
    level: 4,
    px: 19,
    label: 'Grande',
    shortLabel: 'Grande',
    description: 'Leitura ampla e descansada em todas as telas',
  },
  {
    level: 5,
    px: 20.5,
    label: 'Extragrande',
    shortLabel: 'Extragrande',
    description: 'Destaque reforçado para textos e botões principais',
  },
  {
    level: 6,
    px: 22,
    label: 'Máximo · Acessibilidade',
    shortLabel: 'Máximo',
    description: 'Escala máxima de acessibilidade para leitura facilitada',
  },
] as const;

export function clampFontScaleLevel(level: number): FontScaleLevel {
  if (!Number.isFinite(level)) return DEFAULT_FONT_SCALE_LEVEL;
  const clamped = Math.min(MAX_FONT_SCALE_LEVEL, Math.max(MIN_FONT_SCALE_LEVEL, level));
  return Math.round(clamped * 10) / 10;
}

export function getFontScaleSpec(level: FontScaleLevel): FontScaleSpec {
  const clamped = clampFontScaleLevel(level);
  const px = Math.round((13 + clamped * 1.5) * 10) / 10;
  const nearestIdx = Math.min(
    FONT_SCALE_LEVELS.length - 1,
    Math.max(0, Math.round(clamped) - 1)
  );
  const baseSpec = FONT_SCALE_LEVELS[nearestIdx];
  const isExactDefault = Math.abs(clamped - DEFAULT_FONT_SCALE_LEVEL) < 0.05;

  return {
    level: clamped,
    px,
    label: isExactDefault
      ? FONT_SCALE_LEVELS[DEFAULT_FONT_SCALE_LEVEL - 1].label
      : baseSpec.level === DEFAULT_FONT_SCALE_LEVEL
        ? 'Normal'
        : baseSpec.label,
    shortLabel: isExactDefault ? 'Padrão' : baseSpec.shortLabel,
    description: baseSpec.description,
  };
}

export function loadFontScaleLevel(): FontScaleLevel {
  try {
    const raw = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    if (!raw) return DEFAULT_FONT_SCALE_LEVEL;
    const parsed = Number(raw);
    if (
      Number.isFinite(parsed) &&
      parsed >= MIN_FONT_SCALE_LEVEL &&
      parsed <= MAX_FONT_SCALE_LEVEL
    ) {
      return clampFontScaleLevel(parsed);
    }
    return DEFAULT_FONT_SCALE_LEVEL;
  } catch {
    return DEFAULT_FONT_SCALE_LEVEL;
  }
}

export function applyFontScaleLevel(level: FontScaleLevel): void {
  const spec = getFontScaleSpec(level);
  if (typeof document !== 'undefined') {
    document.documentElement.style.fontSize = `${spec.px}px`;
  }
}

export function saveAndApplyFontScaleLevel(level: FontScaleLevel): FontScaleSpec {
  const spec = getFontScaleSpec(level);
  applyFontScaleLevel(spec.level);
  try {
    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(spec.level));
  } catch {
    // Ignore storage quota or private mode errors
  }
  return spec;
}
