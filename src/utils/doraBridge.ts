import type { ServiceMiniAppId } from '../data/servicesCatalog';

export type DoraParentOutboundMessage =
  | { type: 'CLOSE_MINIAPP' }
  | { type: 'OPEN_EXTERNAL_URL'; url: string }
  | { type: 'OPEN_MODULE'; moduleId: string; path?: string }
  | { type: 'SPEAK_TEXT'; text: string }
  | { type: 'STOP_SPEAK' };

export type DoraParentInboundMessage =
  | { type: 'ANDROID_BACK' }
  | { type: 'SET_THEME'; theme?: 'light' | 'dark' | 'system' }
  | { type: 'SET_TRANSLATION'; enabled?: boolean };

export interface SpeakTextOptions {
  lang?: string;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

const VALID_SERVICE_IDS: ReadonlySet<ServiceMiniAppId> = new Set([
  'mapas',
  'saude',
  'emergencia',
  'alimentacao',
  'turismo',
  'transporte',
  'bancos',
  'servicos-publicos',
  'clima',
  'cambio',
  'feriados',
  'utilidades-rua',
]);

function getUrlSearchParams(): URLSearchParams | null {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search);
  } catch {
    return null;
  }
}

/**
 * Detecta se o módulo está sendo executado dentro de um iframe do aplicativo
 * Dora Social (Núcleo) ou explicitamente iniciado com `?modo=app`.
 */
export function isAppMode(): boolean {
  if (typeof window === 'undefined') return false;

  const params = getUrlSearchParams();
  const modo = (params?.get('modo') || '').trim().toLowerCase();
  if (modo === 'app') return true;
  if (modo === 'web' || modo === 'desktop') return false;

  try {
    return window.self !== window.top;
  } catch {
    // Em iframes cross-origin o acesso a window.top pode lançar SecurityError,
    // o que confirma que estamos embutidos dentro de um iframe pai.
    return true;
  }
}

/**
 * Lê o parâmetro `?traducao=true|false` passado pelo núcleo Dora Social.
 */
export function isTranslationEnabled(): boolean {
  const params = getUrlSearchParams();
  const raw = (params?.get('traducao') || '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'sim';
}

/**
 * Lê tema opcional passado na URL (`?tema=dark|light|system` ou `?theme=`).
 */
export function getThemeFromUrl(): 'light' | 'dark' | 'system' | null {
  const params = getUrlSearchParams();
  const raw = (params?.get('tema') || params?.get('theme') || '').trim().toLowerCase();
  if (raw === 'dark' || raw === 'escuro') return 'dark';
  if (raw === 'light' || raw === 'claro') return 'light';
  if (raw === 'system' || raw === 'sistema') return 'system';
  return null;
}

/**
 * Lê idioma opcional passado na URL (`?lang=` ou `?idioma=`).
 */
export function getLanguageFromUrl(): string | null {
  const params = getUrlSearchParams();
  const raw = (params?.get('lang') || params?.get('idioma') || '').trim();
  return raw || null;
}

/**
 * Permite abrir diretamente um sub-serviço específico via `?servico=<id>`.
 */
export function getInitialServiceFromUrl(): ServiceMiniAppId | null {
  const params = getUrlSearchParams();
  const raw = (params?.get('servico') || params?.get('service') || '').trim() as ServiceMiniAppId;
  if (raw && VALID_SERVICE_IDS.has(raw)) {
    return raw;
  }
  return null;
}

function postToParent(message: DoraParentOutboundMessage): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(message, '*');
      return true;
    }
  } catch {
    // Fallback silencioso caso o contexto pai não permita postMessage
  }
  return false;
}

/**
 * Solicita ao aplicativo pai (Dora Social Núcleo) que feche o iframe do módulo.
 */
export function closeMiniApp(): void {
  stopSpeak();
  postToParent({ type: 'CLOSE_MINIAPP' });
}

function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  // Permite protocolos seguros de navegação externa e discagem/GPS
  if (/^(https?:|mailto:|tel:|geo:)/i.test(trimmed)) {
    return trimmed;
  }

  // URLs sem esquema explícito (ex.: www.exemplo.org)
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return `https://${trimmed.replace(/^\/+/, '')}`;
  }

  // Bloqueia javascript:, data:, vbscript:, file:, etc.
  return null;
}

/**
 * Abre um link externo com segurança:
 * - Em `modo=app`: delega ao app pai via `OPEN_EXTERNAL_URL` para não prender o link no iframe.
 * - No navegador Desktop/Web: abre em nova aba (`window.open(..., '_blank', 'noopener,noreferrer')`).
 */
export function openExternalUrl(rawUrl: string): void {
  const safeUrl = sanitizeExternalUrl(rawUrl);
  if (!safeUrl || typeof window === 'undefined') return;

  if (isAppMode()) {
    const sent = postToParent({ type: 'OPEN_EXTERNAL_URL', url: safeUrl });
    if (sent) return;
  }

  if (/^(tel:|mailto:|geo:)/i.test(safeUrl)) {
    window.location.href = safeUrl;
    return;
  }

  window.open(safeUrl, '_blank', 'noopener,noreferrer');
}

/**
 * Solicita ao aplicativo pai a abertura de outro módulo do Dora Social.
 */
export function openModule(moduleId: string, path?: string): void {
  const cleanId = (moduleId || '').trim();
  if (!cleanId) return;
  postToParent({ type: 'OPEN_MODULE', moduleId: cleanId, path });
}

let activeSpeakSeq = 0;

function splitSpeechIntoChunks(text: string, maxLen = 220): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
    } else {
      const words = sentence.split(' ');
      let current = '';
      for (const word of words) {
        if ((current + ' ' + word).trim().length > maxLen) {
          if (current.trim()) chunks.push(current.trim());
          current = word;
        } else {
          current = (current + ' ' + word).trim();
        }
      }
      if (current.trim()) chunks.push(current.trim());
    }
  }
  return chunks.length > 0 ? chunks : [cleaned];
}

/**
 * Interrompe qualquer leitura em voz alta ativa (no núcleo pai ou no SpeechSynthesis do navegador).
 */
export function stopSpeak(): void {
  activeSpeakSeq += 1;

  if (isAppMode()) {
    postToParent({ type: 'STOP_SPEAK' });
    return;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignora erros do sintetizador do navegador
    }
  }
}

/**
 * Reproduz texto em voz alta:
 * - Em `modo=app`: delega para o TTS nativo do Dora Social via `SPEAK_TEXT`.
 * - No navegador Desktop/Web: usa `window.speechSynthesis`.
 */
export function speakText(text: string, options?: SpeakTextOptions): void {
  const cleaned = (text || '').trim();
  if (!cleaned) {
    options?.onEnd?.();
    return;
  }

  const seq = ++activeSpeakSeq;

  if (isAppMode()) {
    const sent = postToParent({ type: 'SPEAK_TEXT', text: cleaned });
    if (sent) {
      options?.onStart?.();
      return;
    }
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onError?.('Leitura em voz alta indisponível neste navegador.');
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const chunks = splitSpeechIntoChunks(cleaned);
    const lang = options?.lang || (typeof navigator !== 'undefined' ? navigator.language : 'pt-BR') || 'pt-BR';
    const rate = options?.rate ?? 1.02;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = lang.toLowerCase().split('-')[0];
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
      null;

    let idx = 0;
    const speakNext = () => {
      if (seq !== activeSpeakSeq) return;
      if (idx >= chunks.length) {
        options?.onEnd?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[idx]);
      utterance.lang = preferredVoice?.lang || lang;
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.rate = rate;

      if (idx === 0) {
        utterance.onstart = () => {
          if (seq === activeSpeakSeq) options?.onStart?.();
        };
      }
      utterance.onend = () => {
        if (seq !== activeSpeakSeq) return;
        idx += 1;
        speakNext();
      };
      utterance.onerror = () => {
        if (seq !== activeSpeakSeq) return;
        options?.onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
    };

    speakNext();
  } catch {
    options?.onError?.('Não foi possível iniciar a leitura em voz alta.');
  }
}

/**
 * Escuta comandos `{ type: 'ANDROID_BACK' }` enviados pelo app pai (Dora Social Núcleo).
 */
export function subscribeAndroidBack(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const listener = (event: MessageEvent) => {
    const data = event.data as DoraParentInboundMessage | null | undefined;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'ANDROID_BACK') {
      handler();
    }
  };

  window.addEventListener('message', listener);
  return () => {
    window.removeEventListener('message', listener);
  };
}

/**
 * Escuta comandos opcionais de tema/tradução enviados dinamicamente pelo app pai.
 */
export function subscribeParentConfig(callbacks: {
  onThemeChange?: (theme: 'light' | 'dark' | 'system') => void;
  onTranslationChange?: (enabled: boolean) => void;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  const listener = (event: MessageEvent) => {
    const data = event.data as DoraParentInboundMessage | null | undefined;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'SET_THEME' && data.theme && callbacks.onThemeChange) {
      callbacks.onThemeChange(data.theme);
    } else if (
      data.type === 'SET_TRANSLATION' &&
      typeof data.enabled === 'boolean' &&
      callbacks.onTranslationChange
    ) {
      callbacks.onTranslationChange(data.enabled);
    }
  };

  window.addEventListener('message', listener);
  return () => {
    window.removeEventListener('message', listener);
  };
}
