import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Edit3,
  Heart,
  ImageOff,
  MessageSquare,
  Send,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState } from '../components/FeedbackStates';
import { PageSkeleton } from '../components/Skeletons';
import {
  DIFICULDADE_LABELS,
  STATUS_LABELS,
  formatData,
  formatNota,
  formatPorcoes,
  formatTempo,
  getFieldError,
  parseIngredientes,
  parseParagrafos,
} from '../utils/format';

export default function ReceitaDetalhePage() {
  const { id } = useParams();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { showError, showSuccess, showInfo } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [receita, setReceita] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Lista de marcar ingredientes (apenas no app)
  const [checkedItems, setCheckedItems] = useState(() => new Set());

  // Favoritar
  const [favBusy, setFavBusy] = useState(false);

  // Avaliações
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [avaliacoesCount, setAvaliacoesCount] = useState(0);
  const [avaliacoesPage, setAvaliacoesPage] = useState(1);
  const [avaliacoesHasNext, setAvaliacoesHasNext] = useState(false);
  const [loadingAvaliacoes, setLoadingAvaliacoes] = useState(false);
  const [loadingMoreAvaliacoes, setLoadingMoreAvaliacoes] = useState(false);
  const [avaliacoesError, setAvaliacoesError] = useState('');

  // Formulário de avaliação
  const [nota, setNota] = useState(5);
  const [comentario, setComentario] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewFieldErrors, setReviewFieldErrors] = useState({});
  const [justReviewed, setJustReviewed] = useState(false);

  const loadReceita = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`/receitas/${id}/`);
      setReceita(data);
    } catch (err) {
      if (err.status === 404) {
        showError('Não encontrado');
        navigate('/', { replace: true });
        return;
      }
      if (err.status === 403) {
        setError('Você não tem permissão para esta ação');
        return;
      }
      setError(err.message || 'Não foi possível carregar a receita.');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showError]);

  const loadAvaliacoes = useCallback(
    async ({ pageToLoad = 1, append = false } = {}) => {
      if (append) {
        setLoadingMoreAvaliacoes(true);
      } else {
        setLoadingAvaliacoes(true);
        setAvaliacoesError('');
      }

      try {
        const data = await api.get(`/receitas/${id}/avaliacoes/`, {
          params: { page: pageToLoad },
        });
        const items = data?.results || [];
        setAvaliacoes((prev) => (append ? [...prev, ...items] : items));
        setAvaliacoesCount(Number(data?.count || items.length));
        setAvaliacoesHasNext(Boolean(data?.next));
        setAvaliacoesPage(pageToLoad);
      } catch (err) {
        if (append) {
          showError(err.message || 'Não foi possível carregar mais avaliações.');
        } else {
          setAvaliacoesError(err.message || 'Não foi possível carregar as avaliações.');
        }
      } finally {
        setLoadingAvaliacoes(false);
        setLoadingMoreAvaliacoes(false);
      }
    },
    [id, showError],
  );

  useEffect(() => {
    setCheckedItems(new Set());
    setJustReviewed(false);
    loadReceita();
  }, [loadReceita]);

  useEffect(() => {
    if (receita?.status === 'publicada') {
      loadAvaliacoes({ pageToLoad: 1, append: false });
    }
  }, [receita?.id, receita?.status, loadAvaliacoes]);

  const ingredientes = useMemo(
    () => parseIngredientes(receita?.ingredientes),
    [receita?.ingredientes],
  );
  const passos = useMemo(
    () => parseParagrafos(receita?.modo_preparo),
    [receita?.modo_preparo],
  );

  const isAuthor = Boolean(user && receita && user.id === receita.autor);
  const canEdit =
    isAuthor &&
    (receita?.status === 'rascunho' || receita?.status === 'rejeitada');
  const alreadyReviewed = useMemo(() => {
    if (justReviewed) return true;
    if (!user) return false;
    return avaliacoes.some((av) => av.usuario === user.id);
  }, [justReviewed, user, avaliacoes]);

  function toggleIngredient(index) {
    setCheckedItems((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  async function handleToggleFavorite() {
    if (!isAuthenticated) {
      showInfo('Entre na sua conta para favoritar receitas.');
      navigate('/entrar', { state: { from: location } });
      return;
    }
    if (!receita || receita.status !== 'publicada') return;

    setFavBusy(true);
    try {
      if (receita.favoritada) {
        await api.delete(`/receitas/${receita.id}/favoritar/`);
        setReceita((prev) => ({
          ...prev,
          favoritada: false,
          total_favoritos: Math.max(0, (prev.total_favoritos || 1) - 1),
        }));
        showSuccess('Removida das favoritas.');
      } else {
        await api.post(`/receitas/${receita.id}/favoritar/`);
        setReceita((prev) => ({
          ...prev,
          favoritada: true,
          total_favoritos: (prev.total_favoritos || 0) + 1,
        }));
        showSuccess('Salva nas suas favoritas.');
      }
    } catch (err) {
      showError(err.message || 'Não foi possível atualizar favorita.');
    } finally {
      setFavBusy(false);
    }
  }

  async function handleSubmitReview(event) {
    event.preventDefault();
    setReviewError('');
    setReviewFieldErrors({});

    if (nota < 1 || nota > 5) {
      setReviewFieldErrors({ nota: ['Escolha uma nota entre 1 e 5.'] });
      return;
    }

    setSubmittingReview(true);
    try {
      const created = await api.post(`/receitas/${id}/avaliacoes/`, {
        nota,
        comentario: comentario.trim(),
      });
      setAvaliacoes((prev) => [created, ...prev]);
      setAvaliacoesCount((prev) => prev + 1);
      setComentario('');
      setJustReviewed(true);
      showSuccess('Avaliação publicada! Obrigado por compartilhar.');

      // Recarrega a receita para atualizar nota_media e total_avaliacoes
      try {
        const refreshed = await api.get(`/receitas/${id}/`);
        setReceita(refreshed);
      } catch {
        // mantém estado atual se falhar atualização silenciosa
      }
    } catch (err) {
      setReviewFieldErrors(err.fieldErrors || {});
      setReviewError(err.message || 'Não foi possível enviar sua avaliação.');
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) return <PageSkeleton />;
  if (error) {
    return (
      <div>
        <Link to="/" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Voltar para receitas</span>
        </Link>
        <ErrorState
          title="Não foi possível abrir a receita"
          message={error}
          onRetry={loadReceita}
        />
      </div>
    );
  }
  if (!receita) return null;

  const notaFormatada = formatNota(receita.nota_media);
  const dificuldadeLabel =
    DIFICULDADE_LABELS[receita.dificuldade] || receita.dificuldade;
  const notaErr = getFieldError(reviewFieldErrors, 'nota');
  const comentarioErr = getFieldError(reviewFieldErrors, 'comentario');

  return (
    <article>
      <Link to="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Voltar para receitas</span>
      </Link>

      {receita.status === 'rejeitada' && receita.motivo_rejeicao && (
        <div
          className="alert alert-error"
          role="alert"
          style={{ marginBottom: '1.5rem' }}
        >
          <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
          <div className="alert-content">
            <strong>Receita rejeitada na moderação</strong>
            <span>Motivo: {receita.motivo_rejeicao}</span>
          </div>
        </div>
      )}

      <section className="recipe-hero">
        <div className="recipe-hero-media">
          {receita.foto ? (
            <img src={receita.foto} alt={receita.titulo} />
          ) : (
            <div className="recipe-photo-placeholder">
              <ImageOff size={28} aria-hidden="true" />
              <span>Sem foto enviada</span>
            </div>
          )}
        </div>

        <div className="recipe-hero-info">
          <div className="recipe-hero-badges">
            <span className="badge badge-category">
              {receita.categoria_nome || 'Sem categoria'}
            </span>
            <span className={`badge badge-${receita.dificuldade}`}>
              {dificuldadeLabel}
            </span>
            {receita.status !== 'publicada' && (
              <span className={`badge badge-${receita.status}`}>
                {STATUS_LABELS[receita.status] || receita.status}
              </span>
            )}
          </div>

          <h1>{receita.titulo}</h1>

          <p className="recipe-hero-summary">{receita.resumo}</p>

          <div className="recipe-author-line">
            <span>Por</span>
            <Link
              to={`/autores/${receita.autor}`}
              state={{ autorNome: receita.autor_nome }}
              className="recipe-author-link"
            >
              {receita.autor_nome}
            </Link>
            {receita.publicada_em && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular">
                  Publicada em {formatData(receita.publicada_em)}
                </span>
              </>
            )}
          </div>

          <div className="recipe-specs">
            <div className="spec-cell">
              <span className="spec-label">Preparo</span>
              <span className="spec-value">
                <Clock size={15} aria-hidden="true" />
                <span>{formatTempo(receita.tempo_preparo)}</span>
              </span>
            </div>

            <div className="spec-cell">
              <span className="spec-label">Rendimento</span>
              <span className="spec-value">
                <Users size={15} aria-hidden="true" />
                <span>{formatPorcoes(receita.porcoes)}</span>
              </span>
            </div>

            <div className="spec-cell">
              <span className="spec-label">Avaliação</span>
              <span className="spec-value">
                <Star
                  size={15}
                  className={notaFormatada ? 'star-filled' : 'star-empty'}
                  aria-hidden="true"
                />
                <span>
                  {notaFormatada
                    ? `${notaFormatada} (${receita.total_avaliacoes})`
                    : 'Sem notas'}
                </span>
              </span>
            </div>
          </div>

          <div className="recipe-hero-actions">
            {receita.status === 'publicada' && (
              <button
                type="button"
                className={`btn btn-secondary btn-favorite${receita.favoritada ? ' active' : ''}`}
                onClick={handleToggleFavorite}
                disabled={favBusy}
                aria-pressed={Boolean(receita.favoritada)}
              >
                <Heart
                  size={17}
                  fill={receita.favoritada ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span>
                  {receita.favoritada ? 'Favoritada' : 'Favoritar'} (
                  <span className="tabular">{receita.total_favoritos || 0}</span>)
                </span>
              </button>
            )}

            {canEdit && (
              <Link
                to={`/receitas/${receita.id}/editar`}
                className="btn btn-primary"
              >
                <Edit3 size={16} aria-hidden="true" />
                <span>Editar</span>
              </Link>
            )}

            {isAdmin && receita.status === 'em_analise' && (
              <Link
                to={`/moderacao/${receita.id}`}
                className="btn btn-primary"
              >
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Revisar na moderação</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="recipe-content-layout">
        <div className="ingredients-panel">
          <div className="section-heading-row">
            <h2>Ingredientes</h2>
            {ingredientes.length > 0 && (
              <span className="field-hint tabular">
                {checkedItems.size} de {ingredientes.length}
              </span>
            )}
          </div>

          {ingredientes.length > 0 ? (
            <>
              <ul className="checklist">
                {ingredientes.map((item, idx) => {
                  const checked = checkedItems.has(idx);
                  return (
                    <li
                      key={idx}
                      className={`checklist-item${checked ? ' checked' : ''}`}
                    >
                      <label>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleIngredient(idx)}
                        />
                        <span>{item}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {checkedItems.size > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: '0.75rem' }}
                  onClick={() => setCheckedItems(new Set())}
                >
                  Desmarcar todos
                </button>
              )}
            </>
          ) : (
            <p className="field-hint">Nenhum ingrediente informado.</p>
          )}
        </div>

        <div>
          <div className="section-heading-row">
            <h2>Modo de preparo</h2>
          </div>
          <div className="steps-prose">
            {passos.map((paragrafo, idx) => (
              <p key={idx}>{paragrafo}</p>
            ))}
          </div>
        </div>
      </section>

      {receita.status === 'publicada' && (
        <section className="reviews-section" aria-labelledby="avaliacoes-heading">
          <div className="section-heading-row">
            <h2 id="avaliacoes-heading">
              Avaliações{' '}
              <span className="tabular" style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
                ({avaliacoesCount})
              </span>
            </h2>
          </div>

          {!isAuthenticated ? (
            <div className="alert alert-info" style={{ maxWidth: 680 }}>
              <div className="alert-content">
                <span>
                  Quer contar como ficou essa receita?{' '}
                  <Link to="/entrar" state={{ from: location }}>
                    Entre na sua conta
                  </Link>{' '}
                  para avaliar.
                </span>
              </div>
            </div>
          ) : !isAuthor && !alreadyReviewed ? (
            <div className="review-form-box">
              <form className="form-stack" onSubmit={handleSubmitReview} noValidate>
                <h3>Avaliar esta receita</h3>

                {reviewError && (
                  <div className="alert alert-error" role="alert">
                    <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
                    <div className="alert-content">{reviewError}</div>
                  </div>
                )}

                <div className="field">
                  <span className="field-label">Sua nota</span>
                  <div
                    className="star-picker"
                    role="radiogroup"
                    aria-label="Escolha uma nota de 1 a 5"
                  >
                    {[1, 2, 3, 4, 5].map((value) => {
                      const active = value <= nota;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={value === nota}
                          aria-label={`${value} ${value === 1 ? 'estrela' : 'estrelas'}`}
                          className="star-picker-btn"
                          onClick={() => setNota(value)}
                          disabled={submittingReview}
                        >
                          <Star
                            size={24}
                            className={active ? 'star-filled' : 'star-empty'}
                          />
                        </button>
                      );
                    })}
                    <span
                      className="field-hint tabular"
                      style={{ marginLeft: '0.4rem', fontWeight: 600 }}
                    >
                      {nota} / 5
                    </span>
                  </div>
                  {notaErr && <span className="field-error">{notaErr}</span>}
                </div>

                <div className="field">
                  <label htmlFor="review-comentario" className="field-label">
                    Comentário <span className="field-hint">(opcional)</span>
                  </label>
                  <textarea
                    id="review-comentario"
                    className={`textarea${comentarioErr ? ' input-error' : ''}`}
                    placeholder="Conte o que achou do sabor, textura ou alguma dica de preparo..."
                    value={comentario}
                    onChange={(e) => setComentario(e.target.value)}
                    disabled={submittingReview}
                    rows={3}
                  />
                  {comentarioErr && (
                    <span className="field-error">{comentarioErr}</span>
                  )}
                </div>

                <div>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submittingReview}
                  >
                    <Send size={15} aria-hidden="true" />
                    <span>
                      {submittingReview ? 'Enviando...' : 'Publicar avaliação'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {loadingAvaliacoes ? (
            <div className="reviews-list">
              <div className="skeleton" style={{ height: 88 }} />
              <div className="skeleton" style={{ height: 88 }} />
            </div>
          ) : avaliacoesError ? (
            <ErrorState
              title="Erro ao carregar avaliações"
              message={avaliacoesError}
              onRetry={() => loadAvaliacoes({ pageToLoad: 1, append: false })}
            />
          ) : avaliacoes.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="Ainda não há avaliações"
              description="Seja a primeira pessoa a preparar e avaliar esta receita."
            />
          ) : (
            <>
              <div className="reviews-list">
                {avaliacoes.map((av) => (
                  <div key={av.id} className="review-item">
                    <div className="review-item-header">
                      <span className="review-author">{av.usuario_nome}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span
                          className="star-picker"
                          aria-label={`Nota ${av.nota} de 5`}
                        >
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              size={15}
                              className={
                                star <= av.nota ? 'star-filled' : 'star-empty'
                              }
                              aria-hidden="true"
                            />
                          ))}
                        </span>
                        <span className="review-date">
                          {formatData(av.criada_em)}
                        </span>
                      </div>
                    </div>
                    {av.comentario && (
                      <p className="review-comment">{av.comentario}</p>
                    )}
                  </div>
                ))}
              </div>

              {avaliacoesHasNext && (
                <div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      loadAvaliacoes({
                        pageToLoad: avaliacoesPage + 1,
                        append: true,
                      })
                    }
                    disabled={loadingMoreAvaliacoes}
                  >
                    {loadingMoreAvaliacoes
                      ? 'Carregando...'
                      : 'Carregar mais avaliações'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </article>
  );
}
