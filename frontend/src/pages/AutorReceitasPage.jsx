import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChefHat } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import RecipeCard from '../components/RecipeCard';
import { RecipeGridSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/FeedbackStates';

export default function AutorReceitasPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { showError, showSuccess } = useToast();

  const [autorNome, setAutorNome] = useState(location.state?.autorNome || '');
  const [receitas, setReceitas] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [favoriteBusyIds, setFavoriteBusyIds] = useState(() => new Set());

  const loadAutorReceitas = useCallback(
    async ({ pageToLoad = 1, append = false } = {}) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
      }

      try {
        const data = await api.get('/receitas/', {
          params: {
            autor: id,
            status: 'publicada',
            page: pageToLoad,
          },
        });
        const items = data?.results || [];
        setReceitas((prev) => (append ? [...prev, ...items] : items));
        setCount(Number(data?.count || items.length));
        setHasNext(Boolean(data?.next));
        setPage(pageToLoad);
        if (items[0]?.autor_nome) {
          setAutorNome(items[0].autor_nome);
        }
      } catch (err) {
        if (append) {
          showError(err.message || 'Não foi possível carregar mais receitas.');
        } else {
          setError(err.message || 'Não foi possível carregar as receitas do autor.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [id, showError],
  );

  useEffect(() => {
    loadAutorReceitas({ pageToLoad: 1, append: false });
  }, [loadAutorReceitas]);

  async function handleToggleFavorite(receita) {
    if (!isAuthenticated) {
      navigate('/entrar', { state: { from: location } });
      return;
    }

    setFavoriteBusyIds((prev) => new Set(prev).add(receita.id));
    try {
      if (receita.favoritada) {
        await api.delete(`/receitas/${receita.id}/favoritar/`);
        setReceitas((prev) =>
          prev.map((item) =>
            item.id === receita.id ? { ...item, favoritada: false } : item,
          ),
        );
        showSuccess('Removida das favoritas.');
      } else {
        await api.post(`/receitas/${receita.id}/favoritar/`);
        setReceitas((prev) =>
          prev.map((item) =>
            item.id === receita.id ? { ...item, favoritada: true } : item,
          ),
        );
        showSuccess('Adicionada às favoritas.');
      }
    } catch (err) {
      showError(err.message || 'Não foi possível atualizar favorita.');
    } finally {
      setFavoriteBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(receita.id);
        return next;
      });
    }
  }

  return (
    <div>
      <Link to="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Voltar para receitas</span>
      </Link>

      <div className="page-header">
        <div className="page-header-text">
          <h1>{autorNome ? `Receitas de ${autorNome}` : 'Receitas do autor'}</h1>
          {!loading && !error && (
            <p className="page-subtitle tabular">
              {count === 1
                ? '1 receita publicada'
                : `${count} receitas publicadas`}
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <RecipeGridSkeleton count={6} />
      ) : error ? (
        <ErrorState
          title="Erro ao carregar receitas do autor"
          message={error}
          onRetry={() => loadAutorReceitas({ pageToLoad: 1, append: false })}
        />
      ) : receitas.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="Nenhuma receita publicada"
          description="Este autor ainda não tem receitas publicadas no catálogo."
          action={
            <Link to="/" className="btn btn-secondary">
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
                receita={receita}
                showFavoriteButton={isAuthenticated}
                onToggleFavorite={handleToggleFavorite}
                favoriteBusy={favoriteBusyIds.has(receita.id)}
              />
            ))}
          </div>

          {hasNext && (
            <div className="load-more-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  loadAutorReceitas({ pageToLoad: page + 1, append: true })
                }
                disabled={loadingMore}
              >
                {loadingMore ? 'Carregando...' : 'Carregar mais'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
