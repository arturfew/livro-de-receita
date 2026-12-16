import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  ImageOff,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog, ErrorState } from '../components/FeedbackStates';
import { PageSkeleton } from '../components/Skeletons';
import {
  DIFICULDADE_LABELS,
  STATUS_LABELS,
  formatDataHora,
  formatPorcoes,
  formatTempo,
  getFieldError,
  parseIngredientes,
  parseParagrafos,
} from '../utils/format';

export default function RevisarReceitaPage() {
  const { id } = useParams();
  const { refreshModerationCount } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const [receita, setReceita] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showRejectBox, setShowRejectBox] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [actionBusy, setActionBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const loadReceita = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`/receitas/${id}/`);
      setReceita(data);
    } catch (err) {
      if (err.status === 404) {
        showError('Não encontrado');
        navigate('/moderacao', { replace: true });
        return;
      }
      setError(err.message || 'Não foi possível carregar a receita para revisão.');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showError]);

  useEffect(() => {
    loadReceita();
  }, [loadReceita]);

  const ingredientes = useMemo(
    () => parseIngredientes(receita?.ingredientes),
    [receita?.ingredientes],
  );
  const passos = useMemo(
    () => parseParagrafos(receita?.modo_preparo),
    [receita?.modo_preparo],
  );

  async function handlePublicar() {
    setActionError('');
    setFieldErrors({});
    setActionBusy('publish');
    try {
      await api.post(`/receitas/${id}/publicar/`);
      await refreshModerationCount(true);
      showSuccess('Receita publicada com sucesso!');
      navigate('/moderacao', { replace: true });
    } catch (err) {
      setActionError(err.message || 'Não foi possível publicar a receita.');
    } finally {
      setActionBusy('');
    }
  }

  async function handleRejeitar(event) {
    event.preventDefault();
    setActionError('');
    setFieldErrors({});

    if (!motivo.trim()) {
      setFieldErrors({ motivo: ['Informe o motivo da rejeição.'] });
      return;
    }

    setActionBusy('reject');
    try {
      await api.post(`/receitas/${id}/rejeitar/`, { motivo: motivo.trim() });
      await refreshModerationCount(true);
      showSuccess('Receita rejeitada e devolvida ao autor com o motivo.');
      navigate('/moderacao', { replace: true });
    } catch (err) {
      setFieldErrors(err.fieldErrors || {});
      setActionError(err.message || 'Não foi possível rejeitar a receita.');
    } finally {
      setActionBusy('');
    }
  }

  async function handleExcluir() {
    setActionBusy('delete');
    try {
      await api.delete(`/receitas/${id}/`);
      await refreshModerationCount(true);
      showSuccess('Receita excluída.');
      navigate('/moderacao', { replace: true });
    } catch (err) {
      showError(err.message || 'Não foi possível excluir a receita.');
      setConfirmDeleteOpen(false);
    } finally {
      setActionBusy('');
    }
  }

  if (loading) return <PageSkeleton />;
  if (error) {
    return (
      <div>
        <Link to="/moderacao" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Voltar para moderação</span>
        </Link>
        <ErrorState
          title="Erro ao carregar revisão"
          message={error}
          onRetry={loadReceita}
        />
      </div>
    );
  }
  if (!receita) return null;

  const isPending = receita.status === 'em_analise';
  const motivoErr = getFieldError(fieldErrors, 'motivo');
  const isBusy = Boolean(actionBusy);

  return (
    <div>
      <Link to="/moderacao" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Voltar para fila de moderação</span>
      </Link>

      <section className="moderation-panel" aria-label="Decisão de moderação">
        <div className="moderation-actions-row">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <h2>Revisar receita</h2>
              <span className={`badge badge-${receita.status}`}>
                {STATUS_LABELS[receita.status] || receita.status}
              </span>
            </div>
            <p className="field-hint" style={{ marginTop: '0.25rem' }}>
              Enviada por <strong>{receita.autor_nome}</strong> em{' '}
              {formatDataHora(receita.enviada_em || receita.criada_em)}
            </p>
          </div>

          <div className="moderation-buttons">
            <button
              type="button"
              className="btn btn-success"
              onClick={handlePublicar}
              disabled={isBusy || !isPending}
            >
              <Check size={16} aria-hidden="true" />
              <span>{actionBusy === 'publish' ? 'Publicando...' : 'Publicar'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setShowRejectBox((prev) => !prev);
                setActionError('');
                setFieldErrors({});
              }}
              disabled={isBusy || !isPending}
              aria-expanded={showRejectBox}
            >
              <XCircle size={16} aria-hidden="true" />
              <span>Rejeitar</span>
            </button>

            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={isBusy}
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>Excluir</span>
            </button>
          </div>
        </div>

        {!isPending && (
          <div className="alert alert-info">
            <div className="alert-content">
              Esta receita não está mais em análise (status atual:{' '}
              <strong>{STATUS_LABELS[receita.status] || receita.status}</strong>).
            </div>
          </div>
        )}

        {actionError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
            <div className="alert-content">{actionError}</div>
          </div>
        )}

        {showRejectBox && isPending && (
          <form className="form-stack" onSubmit={handleRejeitar} noValidate>
            <div className="field">
              <label htmlFor="motivo-rejeicao" className="field-label">
                Motivo da rejeição
              </label>
              <textarea
                id="motivo-rejeicao"
                rows={3}
                className={`textarea${motivoErr ? ' input-error' : ''}`}
                placeholder="Explique ao autor o que precisa ser ajustado para a receita ser aprovada..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                disabled={isBusy}
                required
              />
              {motivoErr && <span className="field-error">{motivoErr}</span>}
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="submit"
                className="btn btn-danger"
                disabled={isBusy}
              >
                <XCircle size={15} aria-hidden="true" />
                <span>
                  {actionBusy === 'reject'
                    ? 'Rejeitando...'
                    : 'Confirmar rejeição'}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowRejectBox(false)}
                disabled={isBusy}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </section>

      <article aria-label="Prévia da receita publicada">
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
                {receita.categoria_nome}
              </span>
              <span className={`badge badge-${receita.dificuldade}`}>
                {DIFICULDADE_LABELS[receita.dificuldade] || receita.dificuldade}
              </span>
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
                <span className="spec-label">Dificuldade</span>
                <span className="spec-value">
                  {DIFICULDADE_LABELS[receita.dificuldade] || receita.dificuldade}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="recipe-content-layout">
          <div className="ingredients-panel">
            <div className="section-heading-row">
              <h2>Ingredientes</h2>
              <span className="field-hint tabular">
                {ingredientes.length}{' '}
                {ingredientes.length === 1 ? 'item' : 'itens'}
              </span>
            </div>
            <ul className="checklist">
              {ingredientes.map((item, idx) => (
                <li
                  key={idx}
                  style={{
                    padding: '0.4rem 0',
                    borderBottom:
                      idx < ingredientes.length - 1
                        ? '1px solid var(--border-subtle)'
                        : 'none',
                  }}
                >
                  {item}
                </li>
              ))}
            </ul>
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
      </article>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Excluir receita"
        message={`Tem certeza que deseja excluir permanentemente "${receita.titulo}"?`}
        confirmLabel="Excluir receita"
        busy={actionBusy === 'delete'}
        onConfirm={handleExcluir}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
