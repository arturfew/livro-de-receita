import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import RecipeCard from '../components/RecipeCard';
import { RecipeGridSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/FeedbackStates';

export default function FavoritasPage() {
  const { showSuccess, showError } = useToast();

  const [receitas, setReceitas] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [busyIds, setBusyIds] = useState(() => new Set());

  const loadFavoritas = useCallback(
    async ({ pageToLoad = 1, append = false } = {}) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
      }

      try {
        const data = await api.get('/receitas/favoritas/', {
          params: { page: pageToLoad },
        });
        const items = data?.results || [];
        setReceitas((prev) => (append ? [...prev, ...items] : items));
        setCount(Number(data?.count || items.length));
        setHasNext(Boolean(data?.next));
        setPage(pageToLoad);
      } catch (err) {
        if (append) {
          showError(err.message || 'Não foi possível carregar mais favoritas.');
        } else {
          setError(err.message || 'Não foi possível carregar suas receitas favoritas.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [showError],
  );

  useEffect(() => {
    loadFavoritas({ pageToLoad: 1, append: false });
  }, [loadFavoritas]);

  async function handleUnfavorite(receita) {
    setBusyIds((prev) => new Set(prev).add(receita.id));
    try {
      await api.delete(`/receitas/${receita.id}/favoritar/`);
      setReceitas((prev) => prev.filter((item) => item.id !== receita.id));
      setCount((prev) => Math.max(0, prev - 1));
      showSuccess('Receita removida das favoritas.');
    } catch (err) {
      showError(err.message || 'Não foi possível desfavoritar.');
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(receita.id);
        return next;
      });
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-text">
          <h1>Favoritas</h1>
          <p className="page-subtitle">
            Suas receitas salvas para consultar rapidamente na cozinha.
          </p>
        </div>
      </div>

      {loading ? (
        <RecipeGridSkeleton count={6} />
      ) : error ? (
        <ErrorState
          title="Erro ao carregar favoritas"
          message={error}
          onRetry={() => loadFavoritas({ pageToLoad: 1, append: false })}
        />
      ) : receitas.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Toque no coração de uma receita para salvá-la aqui"
          description="As receitas que você marcar como favoritas ficam reunidas nesta página."
          action={
            <Link to="/" className="btn btn-primary">
              Explorar receitas
            </Link>
          }
        />
      ) : (
        <>
          <div className="recipe-grid">
            {receitas.map((receita) => (
              <RecipeCard
                key={receita.id}
                receita={{ ...receita, favoritada: true }}
                showFavoriteButton
                onToggleFavorite={handleUnfavorite}
                favoriteBusy={busyIds.has(receita.id)}
              />
            ))}
          </div>

          {hasNext && (
            <div className="load-more-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  loadFavoritas({ pageToLoad: page + 1, append: true })
                }
                disabled={loadingMore}
              >
                {loadingMore ? 'Carregando...' : 'Carregar mais'}
              </button>
              <span className="results-meta">
                Mostrando {receitas.length} de {count} favoritas
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
