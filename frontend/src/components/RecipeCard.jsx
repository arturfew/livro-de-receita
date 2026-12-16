import { Link } from 'react-router-dom';
import { Clock, Heart, ImageOff, Star } from 'lucide-react';
import {
  DIFICULDADE_LABELS,
  formatNota,
  formatTempo,
} from '../utils/format';

export default function RecipeCard({
  receita,
  showFavoriteButton = false,
  onToggleFavorite,
  favoriteBusy = false,
}) {
  const notaFormatada = formatNota(receita.nota_media);
  const dificuldadeLabel =
    DIFICULDADE_LABELS[receita.dificuldade] || receita.dificuldade;

  return (
    <article className="recipe-card">
      {showFavoriteButton && (
        <button
          type="button"
          className={`card-fav-btn${receita.favoritada ? ' active' : ''}`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onToggleFavorite?.(receita);
          }}
          disabled={favoriteBusy}
          aria-label={
            receita.favoritada
              ? `Remover ${receita.titulo} das favoritas`
              : `Favoritar ${receita.titulo}`
          }
          aria-pressed={Boolean(receita.favoritada)}
        >
          <Heart
            size={18}
            fill={receita.favoritada ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
      )}

      <Link to={`/receitas/${receita.id}`} className="recipe-card-link">
        <div className="recipe-card-media">
          {receita.foto ? (
            <img
              src={receita.foto}
              alt={receita.titulo}
              loading="lazy"
            />
          ) : (
            <div className="recipe-photo-placeholder">
              <ImageOff size={22} aria-hidden="true" />
              <span>Sem foto</span>
            </div>
          )}
        </div>

        <div className="recipe-card-body">
          <div className="recipe-card-top">
            <span className="badge badge-category">
              {receita.categoria_nome || 'Sem categoria'}
            </span>
            <span className={`badge badge-${receita.dificuldade}`}>
              {dificuldadeLabel}
            </span>
          </div>

          <h3 className="recipe-card-title">{receita.titulo}</h3>

          <div className="recipe-card-meta">
            <span className="meta-inline">
              <Clock size={14} aria-hidden="true" />
              <span>{formatTempo(receita.tempo_preparo)}</span>
            </span>

            <span className="rating-value">
              <Star
                size={14}
                className={notaFormatada ? 'star-filled' : 'star-empty'}
                aria-hidden="true"
              />
              {notaFormatada ? (
                <span>
                  {notaFormatada} ({receita.total_avaliacoes})
                </span>
              ) : (
                <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>
                  Sem notas
                </span>
              )}
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
