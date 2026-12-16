export const DIFICULDADE_LABELS = {
  facil: 'Fácil',
  media: 'Média',
  dificil: 'Difícil',
};

export const STATUS_LABELS = {
  rascunho: 'Rascunho',
  em_analise: 'Em análise',
  publicada: 'Publicada',
  rejeitada: 'Rejeitada',
};

export function formatTempo(minutos) {
  const total = Number(minutos);
  if (!Number.isFinite(total) || total <= 0) return '—';
  if (total < 60) return `${total} min`;
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  return resto ? `${horas}h ${resto}min` : `${horas}h`;
}

export function formatPorcoes(porcoes) {
  const total = Number(porcoes);
  if (!Number.isFinite(total) || total <= 0) return '—';
  return total === 1 ? '1 porção' : `${total} porções`;
}

export function formatNota(nota) {
  if (nota === null || nota === undefined || Number.isNaN(Number(nota))) {
    return null;
  }
  return Number(nota).toFixed(1).replace('.', ',');
}

export function formatData(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDataHora(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function parseIngredientes(texto) {
  if (!texto) return [];
  return texto
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function parseParagrafos(texto) {
  if (!texto) return [];
  return texto
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function getFieldError(fieldErrors, field) {
  const msgs = fieldErrors?.[field];
  if (!msgs) return '';
  return Array.isArray(msgs) ? msgs.join(' ') : String(msgs);
}
