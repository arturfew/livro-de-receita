import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, RotateCcw, Search, UtensilsCrossed, X } from 'lucide-react';
import { api, fetchAllCategories } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import RecipeCard from '../components/RecipeCard';
import { RecipeGridSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/FeedbackStates';

const ORDER_OPTIONS = [
  { value: '-publicada_em', label: 'Mais recentes' },
  { value: '-nota_media', label: 'Mais bem avaliadas' },
  { value: 'tempo_preparo', label: 'Mais rápidas' },
];

const TEMPO_OPTIONS = [
  { value: '', label: 'Qualquer tempo' },
  { value: '15', label: 'Até 15 min' },
  { value: '30', label: 'Até 30 min' },
  { value: '45', label: 'Até 45 min' },
  { value: '60', label: 'Até 1 hora' },
  { value: '90', label: 'Até 1h 30min' },
  { value: '120', label: 'Até 2 horas' },
];

export default function ReceitasPage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const { showError, showSuccess } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const categoria = searchParams.get('categoria') || '';
  const dificuldade = searchParams.get('dificuldade') || '';
  const tempoMax = searchParams.get('tempo_max') || '';
  const ordering = searchParams.get('ordering') || '-publicada_em';

  const [searchInput, setSearchInput] = useState(search);
  const [categories, setCategories] = useState([]);
  const [receitas, setReceitas] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [favoriteBusyIds, setFavoriteBusyIds] = useState(() => new Set());
  const abortRef = useRef(null);

  useEffect(() => {
    if (location.state?.errorMessage) {
      showError(location.state.errorMessage);
      navigate(location.pathname + location.search, { replace: true, state: {} });
    }
  }, [location, navigate, showError]);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAllCategories({ signal: controller.signal })
      .then((list) => setCategories(list))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const updateParam = useCallback(
    (key, value) => {
      const next = new URLSearchParams(searchParams);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  // Debounce na busca digitada
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      updateParam('search', trimmed);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, search, updateParam]);

  const loadReceitas = useCallback(
    async ({ pageToLoad = 1, append = false } = {}) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
      }

      try {
        const data = await api.get('/receitas/', {
          params: {
            status: 'publicada',
            search: search || undefined,
            categoria: categoria || undefined,
            dificuldade: dificuldade || undefined,
            tempo_max: tempoMax || undefined,
            ordering: ordering || undefined,
            page: pageToLoad,
          },
          signal: controller.signal,
        });

        const items = data?.results || [];
        setReceitas((prev) => (append ? [...prev, ...items] : items));
        setCount(Number(data?.count || items.length));
        setHasNext(Boolean(data?.next));
        setPage(pageToLoad);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (append) {
          showError(err.message || 'Não foi possível carregar mais receitas.');
        } else {
          setError(err.message || 'Não foi possível carregar as receitas.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [search, categoria, dificuldade, tempoMax, ordering, showError],
  );

  useEffect(() => {
    loadReceitas({ pageToLoad: 1, append: false });
    return () => abortRef.current?.abort();
  }, [loadReceitas]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    updateParam('search', searchInput.trim());
  }

  function handleClearFilters() {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  }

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
            item.id === receita.id
              ? {
                  ...item,
                  favoritada: false,
                  total_favoritos: Math.max(0, (item.total_favoritos || 1) - 1),
                }
              : item,
          ),
        );
        showSuccess('Removida das favoritas.');
      } else {
        await api.post(`/receitas/${receita.id}/favoritar/`);
        setReceitas((prev) =>
          prev.map((item) =>
            item.id === receita.id
              ? {
                  ...item,
                  favoritada: true,
                  total_favoritos: (item.total_favoritos || 0) + 1,
                }
              : item,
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

  const hasActiveFilters = Boolean(
    search || categoria || dificuldade || tempoMax || ordering !== '-publicada_em',
  );

  return (
    <div>
      <div className="page-header">
        <div className="page-header-text">
          <h1>Receitas</h1>
          <p className="page-subtitle">
            Explore receitas publicadas pela comunidade por nome, ingrediente, categoria ou tempo de preparo.
          </p>
        </div>

        {isAuthenticated && !isAdmin && (
          <Link to="/receitas/nova" className="btn btn-primary">
            <Plus size={17} aria-hidden="true" />
            <span>Nova receita</span>
          </Link>
        )}
      </div>

      <section className="discovery-controls" aria-label="Busca e filtros de receitas">
        <form className="search-bar" onSubmit={handleSearchSubmit} role="search">
          <div className="search-input-wrap">
            <Search size={17} className="search-input-icon" aria-hidden="true" />
            <label htmlFor="busca-receitas" className="sr-only">
              Buscar por nome ou ingrediente
            </label>
            <input
              id="busca-receitas"
              type="search"
              className="input search-input"
              placeholder="Buscar por nome ou ingrediente (ex.: banana, chocolate, alho)..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchInput('');
                  updateParam('search', '');
                }}
                aria-label="Limpar busca"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <button type="submit" className="btn btn-primary">
            Buscar
          </button>
        </form>

        {categories.length > 0 && (
          <div className="chips-row" role="group" aria-label="Filtrar por categoria">
            <button
              type="button"
              className={`chip${!categoria ? ' active' : ''}`}
              aria-pressed={!categoria}
              onClick={() => updateParam('categoria', '')}
            >
              Todas
            </button>
            {categories.map((cat) => {
              const active = String(cat.id) === String(categoria);
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip${active ? ' active' : ''}`}
                  aria-pressed={active}
                  onClick={() =>
                    updateParam('categoria', active ? '' : String(cat.id))
                  }
                >
                  {cat.nome}
                </button>
              );
            })}
          </div>
        )}

        <div className="filters-bar">
          <div className="filters-group">
            <label className="filter-item">
              <span>Dificuldade</span>
              <select
                className="select filter-select"
                value={dificuldade}
                onChange={(e) => updateParam('dificuldade', e.target.value)}
              >
                <option value="">Todas</option>
                <option value="facil">Fácil</option>
                <option value="media">Média</option>
                <option value="dificil">Difícil</option>
              </select>
            </label>

            <label className="filter-item">
              <span>Tempo</span>
              <select
                className="select filter-select"
                value={tempoMax}
                onChange={(e) => updateParam('tempo_max', e.target.value)}
              >
                {TEMPO_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="filter-item">
              <span>Ordenar</span>
              <select
                className="select filter-select"
                value={ordering}
                onChange={(e) => updateParam('ordering', e.target.value)}
              >
                {ORDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleClearFilters}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Limpar</span>
              </button>
            )}
          </div>

          {!loading && !error && (
            <span className="results-meta">
              {count === 1 ? '1 receita' : `${count} receitas`}
            </span>
          )}
        </div>
      </section>

      {loading ? (
        <RecipeGridSkeleton count={6} />
      ) : error ? (
        <ErrorState
          title="Erro ao carregar receitas"
          message={error}
          onRetry={() => loadReceitas({ pageToLoad: 1, append: false })}
        />
      ) : receitas.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="Nenhuma receita encontrada"
          description={
            hasActiveFilters
              ? 'Tente ajustar a busca ou remover alguns filtros para ver mais resultados.'
              : 'Ainda não há receitas publicadas por aqui.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleClearFilters}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Limpar filtros</span>
              </button>
            ) : null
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
                onClick={() => loadReceitas({ pageToLoad: page + 1, append: true })}
                disabled={loadingMore}
              >
                {loadingMore ? 'Carregando...' : 'Carregar mais'}
              </button>
              <span className="results-meta">
                Mostrando {receitas.length} de {count} receitas
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
