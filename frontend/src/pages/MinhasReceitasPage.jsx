import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChefHat,
  Clock,
  Edit3,
  Eye,
  ImageOff,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ListRowsSkeleton } from '../components/Skeletons';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
} from '../components/FeedbackStates';
import {
  STATUS_LABELS,
  formatData,
  formatTempo,
} from '../utils/format';

const STATUS_TABS = [
  { value: '', label: 'Todas' },
  { value: 'rascunho', label: 'Rascunho' },
  { value: 'em_analise', label: 'Em análise' },
  { value: 'publicada', label: 'Publicadas' },
  { value: 'rejeitada', label: 'Rejeitadas' },
];

export default function MinhasReceitasPage() {
  const { showSuccess, showError } = useToast();

  const [activeStatus, setActiveStatus] = useState('');
  const [receitas, setReceitas] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [sendingId, setSendingId] = useState(null);
  const [rowErrors, setRowErrors] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMinhas = useCallback(
    async ({ pageToLoad = 1, append = false } = {}) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
      }

      try {
        const data = await api.get('/receitas/minhas/', {
          params: {
            status: activeStatus || undefined,
            page: pageToLoad,
          },
        });
        const items = data?.results || [];
        setReceitas((prev) => (append ? [...prev, ...items] : items));
        setCount(Number(data?.count || items.length));
        setHasNext(Boolean(data?.next));
        setPage(pageToLoad);
      } catch (err) {
        if (append) {
          showError(err.message || 'Não foi possível carregar mais receitas.');
        } else {
          setError(err.message || 'Não foi possível carregar suas receitas.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [activeStatus, showError],
  );

  useEffect(() => {
    setRowErrors({});
    loadMinhas({ pageToLoad: 1, append: false });
  }, [loadMinhas]);

  async function handleEnviar(receita) {
    setSendingId(receita.id);
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[receita.id];
      return next;
    });

    try {
      const updated = await api.post(`/receitas/${receita.id}/enviar/`);
      showSuccess('Receita enviada para análise!');
      if (activeStatus && activeStatus !== updated.status) {
        setReceitas((prev) => prev.filter((item) => item.id !== receita.id));
        setCount((prev) => Math.max(0, prev - 1));
      } else {
        setReceitas((prev) =>
          prev.map((item) => (item.id === receita.id ? updated : item)),
        );
      }
    } catch (err) {
      const msg = err.message || 'Não foi possível enviar a receita para análise.';
      setRowErrors((prev) => ({ ...prev, [receita.id]: msg }));
      showError(msg);
    } finally {
      setSendingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/receitas/${deleteTarget.id}/`);
      setReceitas((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setCount((prev) => Math.max(0, prev - 1));
      showSuccess('Receita excluída.');
      setDeleteTarget(null);
    } catch (err) {
      showError(err.message || 'Não foi possível excluir a receita.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-text">
          <h1>Minhas receitas</h1>
          <p className="page-subtitle">
            Acompanhe seus rascunhos, envios em moderação e receitas publicadas.
          </p>
        </div>

        <Link to="/receitas/nova" className="btn btn-primary">
          <Plus size={17} aria-hidden="true" />
          <span>Nova receita</span>
        </Link>
      </div>

      <div className="tabs-bar" role="tablist" aria-label="Filtrar por status">
        {STATUS_TABS.map((tab) => {
          const active = tab.value === activeStatus;
          return (
            <button
              key={tab.value || 'todas'}
              type="button"
              role="tab"
              aria-selected={active}
              className={`tab-btn${active ? ' active' : ''}`}
              onClick={() => setActiveStatus(tab.value)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <ListRowsSkeleton count={4} />
      ) : error ? (
        <ErrorState
          title="Erro ao carregar suas receitas"
          message={error}
          onRetry={() => loadMinhas({ pageToLoad: 1, append: false })}
        />
      ) : receitas.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title={
            activeStatus
              ? `Nenhuma receita em "${STATUS_LABELS[activeStatus]}"`
              : 'Você ainda não escreveu receitas'
          }
          description={
            activeStatus
              ? 'Tente outra aba ou escreva uma nova receita para compartilhar.'
              : 'Comece escrevendo sua primeira receita e envie para publicação.'
          }
          action={
            activeStatus ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setActiveStatus('')}
              >
                Ver todas
              </button>
            ) : (
              <Link to="/receitas/nova" className="btn btn-primary">
                <Plus size={16} aria-hidden="true" />
                <span>Nova receita</span>
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="list-stack">
            {receitas.map((receita) => {
              const canEdit =
                receita.status === 'rascunho' || receita.status === 'rejeitada';
              const canSend = receita.status === 'rascunho';
              const canDelete =
                receita.status === 'rascunho' || receita.status === 'rejeitada';
              const rowErr = rowErrors[receita.id];

              return (
                <article key={receita.id} className="recipe-row">
                  <Link
                    to={`/receitas/${receita.id}`}
                    className="recipe-row-thumb"
                    aria-label={receita.titulo}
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
                        to={`/receitas/${receita.id}`}
                        className="recipe-row-title"
                      >
                        {receita.titulo}
                      </Link>
                      <span className={`badge badge-${receita.status}`}>
                        {STATUS_LABELS[receita.status] || receita.status}
                      </span>
                    </div>

                    <div className="recipe-row-meta">
                      <span>{receita.categoria_nome}</span>
                      <span className="meta-inline">
                        <Clock size={14} aria-hidden="true" />
                        <span>{formatTempo(receita.tempo_preparo)}</span>
                      </span>
                      <span>Criada em {formatData(receita.criada_em)}</span>
                    </div>

                    {receita.status === 'rejeitada' && receita.motivo_rejeicao && (
                      <div className="rejection-box" role="note">
                        <strong>Motivo da rejeição:</strong>{' '}
                        {receita.motivo_rejeicao}
                      </div>
                    )}

                    {rowErr && (
                      <div className="rejection-box" role="alert">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <AlertCircle size={15} aria-hidden="true" />
                          <span>{rowErr}</span>
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="recipe-row-actions">
                    {canSend && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleEnviar(receita)}
                        disabled={sendingId === receita.id}
                      >
                        <Send size={14} aria-hidden="true" />
                        <span>
                          {sendingId === receita.id
                            ? 'Enviando...'
                            : 'Enviar para análise'}
                        </span>
                      </button>
                    )}

                    {canEdit && (
                      <Link
                        to={`/receitas/${receita.id}/editar`}
                        className="btn btn-secondary btn-sm"
                      >
                        <Edit3 size={14} aria-hidden="true" />
                        <span>Editar</span>
                      </Link>
                    )}

                    {!canEdit && (
                      <Link
                        to={`/receitas/${receita.id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        <Eye size={14} aria-hidden="true" />
                        <span>Ver</span>
                      </Link>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => setDeleteTarget(receita)}
                        aria-label={`Excluir ${receita.titulo}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Excluir</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {hasNext && (
            <div className="load-more-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  loadMinhas({ pageToLoad: page + 1, append: true })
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir receita"
        message={
          deleteTarget
            ? `Tem certeza que deseja excluir "${deleteTarget.titulo}"? Essa ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir receita"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
