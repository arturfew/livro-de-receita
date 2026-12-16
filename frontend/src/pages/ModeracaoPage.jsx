import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ImageOff,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ListRowsSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/FeedbackStates';
import { formatDataHora } from '../utils/format';

export default function ModeracaoPage() {
  const { setPendingModerationCount } = useAuth();
  const { showError } = useToast();

  const [receitas, setReceitas] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const loadFila = useCallback(
    async ({ pageToLoad = 1, append = false } = {}) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
      }

      try {
        const data = await api.get('/receitas/', {
          params: { status: 'em_analise', page: pageToLoad },
        });
        const items = data?.results || [];
        setReceitas((prev) => (append ? [...prev, ...items] : items));
        setCount(Number(data?.count || items.length));
        setHasNext(Boolean(data?.next));
        setPage(pageToLoad);
        setPendingModerationCount(Number(data?.count || items.length));
      } catch (err) {
        if (append) {
          showError(err.message || 'Não foi possível carregar mais receitas.');
        } else {
          setError(err.message || 'Não foi possível carregar a fila de moderação.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [setPendingModerationCount, showError],
  );

  useEffect(() => {
    loadFila({ pageToLoad: 1, append: false });
  }, [loadFila]);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-text">
          <h1>Moderação</h1>
          <p className="page-subtitle">
            Receitas enviadas aguardando revisão, ordenadas das mais antigas para as mais novas.
          </p>
        </div>
        {!loading && !error && (
          <span className="badge badge-em_analise tabular">
            {count === 1 ? '1 aguardando' : `${count} aguardando`}
          </span>
        )}
      </div>

      {loading ? (
        <ListRowsSkeleton count={4} />
      ) : error ? (
        <ErrorState
          title="Erro ao carregar fila de moderação"
          message={error}
          onRetry={() => loadFila({ pageToLoad: 1, append: false })}
        />
      ) : receitas.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Nenhuma receita aguardando"
          description="Todas as receitas enviadas já foram revisadas."
        />
      ) : (
        <>
          <div className="list-stack">
            {receitas.map((receita) => (
              <article key={receita.id} className="recipe-row">
                <Link
                  to={`/moderacao/${receita.id}`}
                  className="recipe-row-thumb"
                  aria-label={`Revisar ${receita.titulo}`}
                >
                  {receita.foto ? (
                    <img src={receita.foto} alt={receita.titulo} loading="lazy" />
                  ) : (
                    <div className="recipe-photo-placeholder">
                      <ImageOff size={18} aria-hidden="true" />
                      <span>Sem foto</span>
                    </div>
                  )}
                </Link>

                <div className="recipe-row-main">
                  <div className="recipe-row-title-line">
                    <Link
                      to={`/moderacao/${receita.id}`}
                      className="recipe-row-title"
                    >
                      {receita.titulo}
                    </Link>
                    <span className="badge badge-category">
                      {receita.categoria_nome}
                    </span>
                  </div>

                  <div className="recipe-row-meta">
                    <span className="meta-inline">
                      <User size={14} aria-hidden="true" />
                      <span>{receita.autor_nome}</span>
                    </span>
                    <span className="meta-inline">
                      <Calendar size={14} aria-hidden="true" />
                      <span>
                        Enviada em{' '}
                        {formatDataHora(receita.enviada_em || receita.criada_em)}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="recipe-row-actions">
                  <Link
                    to={`/moderacao/${receita.id}`}
                    className="btn btn-primary btn-sm"
                  >
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>Revisar</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {hasNext && (
            <div className="load-more-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  loadFila({ pageToLoad: page + 1, append: true })
                }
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
