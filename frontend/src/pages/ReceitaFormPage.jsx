import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ImagePlus,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { api, fetchAllCategories } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ErrorState } from '../components/FeedbackStates';
import { PageSkeleton } from '../components/Skeletons';
import { getFieldError, parseIngredientes } from '../utils/format';

export default function ReceitaFormPage() {
  const { id } = useParams();
  const isEditRoute = Boolean(id);

  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const [savedRecipeId, setSavedRecipeId] = useState(id || null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [forbiddenMessage, setForbiddenMessage] = useState('');

  // Dados da receita
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState('');
  const [resumo, setResumo] = useState('');
  const [ingredientes, setIngredientes] = useState(['']);
  const [modoPreparo, setModoPreparo] = useState('');
  const [tempoPreparo, setTempoPreparo] = useState('');
  const [porcoes, setPorcoes] = useState('');
  const [dificuldade, setDificuldade] = useState('facil');

  // Foto + preview
  const [existingFotoUrl, setExistingFotoUrl] = useState('');
  const [fotoFile, setFotoFile] = useState(null);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState('');
  const [motivoRejeicao, setMotivoRejeicao] = useState('');

  // Envio
  const [submittingAction, setSubmittingAction] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    setSavedRecipeId(id || null);
  }, [id]);

  useEffect(() => {
    if (!fotoFile) {
      setFotoPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(fotoFile);
    setFotoPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [fotoFile]);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setForbiddenMessage('');
    try {
      const cats = await fetchAllCategories();
      setCategories(cats);

      if (isEditRoute) {
        const receita = await api.get(`/receitas/${id}/`);
        const isAuthor = user && receita.autor === user.id;
        const canEditStatus =
          receita.status === 'rascunho' || receita.status === 'rejeitada';

        if (!isAuthor || !canEditStatus) {
          setForbiddenMessage('Você não tem permissão para esta ação');
          return;
        }

        setTitulo(receita.titulo || '');
        setCategoria(String(receita.categoria || ''));
        setResumo(receita.resumo || '');
        const parsed = parseIngredientes(receita.ingredientes);
        setIngredientes(parsed.length > 0 ? parsed : ['']);
        setModoPreparo(receita.modo_preparo || '');
        setTempoPreparo(String(receita.tempo_preparo || ''));
        setPorcoes(String(receita.porcoes || ''));
        setDificuldade(receita.dificuldade || 'facil');
        setExistingFotoUrl(receita.foto || '');
        setMotivoRejeicao(
          receita.status === 'rejeitada' ? receita.motivo_rejeicao || '' : '',
        );
      } else if (cats.length > 0) {
        setCategoria((prev) => prev || String(cats[0].id));
      }
    } catch (err) {
      if (err.status === 404) {
        showError('Não encontrado');
        navigate('/minhas-receitas', { replace: true });
        return;
      }
      if (err.status === 403) {
        setForbiddenMessage('Você não tem permissão para esta ação');
        return;
      }
      setLoadError(err.message || 'Não foi possível carregar o formulário.');
    } finally {
      setLoading(false);
    }
  }, [id, isEditRoute, navigate, showError, user]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  function handleIngredientChange(index, value) {
    setIngredientes((prev) =>
      prev.map((item, idx) => (idx === index ? value : item)),
    );
  }

  function handleAddIngredient() {
    setIngredientes((prev) => [...prev, '']);
  }

  function handleRemoveIngredient(index) {
    setIngredientes((prev) => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, idx) => idx !== index);
    });
  }

  function buildFormData() {
    const cleanedIngredients = ingredientes
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n');

    const formData = new FormData();
    formData.append('titulo', titulo.trim());
    formData.append('categoria', categoria);
    formData.append('resumo', resumo.trim());
    formData.append('ingredientes', cleanedIngredients);
    formData.append('modo_preparo', modoPreparo.trim());
    formData.append('tempo_preparo', tempoPreparo);
    formData.append('porcoes', porcoes);
    formData.append('dificuldade', dificuldade);

    if (fotoFile) {
      formData.append('foto', fotoFile);
    }

    return { formData, cleanedIngredients };
  }

  async function submitRecipe(shouldSend) {
    setErrorMessage('');
    setFieldErrors({});

    const { formData, cleanedIngredients } = buildFormData();
    const localErrors = {};
    if (!titulo.trim()) localErrors.titulo = ['Informe o título da receita.'];
    if (!categoria) localErrors.categoria = ['Escolha uma categoria.'];
    if (!resumo.trim()) localErrors.resumo = ['Informe um resumo curto.'];
    if (!cleanedIngredients) {
      localErrors.ingredientes = ['Adicione pelo menos um ingrediente.'];
    }
    if (!modoPreparo.trim()) {
      localErrors.modo_preparo = ['Descreva o modo de preparo.'];
    }
    if (!tempoPreparo || Number(tempoPreparo) < 1) {
      localErrors.tempo_preparo = ['Informe o tempo em minutos (mínimo 1).'];
    }
    if (!porcoes || Number(porcoes) < 1) {
      localErrors.porcoes = ['Informe o rendimento em porções (mínimo 1).'];
    }
    if (shouldSend && !fotoFile && !existingFotoUrl) {
      localErrors.foto = [
        'Envie uma foto antes de submeter a receita para análise.',
      ];
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setErrorMessage('Revise os campos destacados antes de continuar.');
      return;
    }

    setSubmittingAction(shouldSend ? 'send' : 'draft');
    try {
      const targetId = savedRecipeId;
      const saved = targetId
        ? await api.patch(`/receitas/${targetId}/`, formData)
        : await api.post('/receitas/', formData);

      setSavedRecipeId(String(saved.id));
      if (saved.foto) {
        setExistingFotoUrl(saved.foto);
        setFotoFile(null);
      }

      if (shouldSend) {
        await api.post(`/receitas/${saved.id}/enviar/`);
        showSuccess('Receita salva e enviada para análise!');
      } else {
        showSuccess('Receita salva como rascunho.');
      }

      navigate('/minhas-receitas');
    } catch (err) {
      if (err.status === 403) {
        setForbiddenMessage('Você não tem permissão para esta ação');
        return;
      }
      setFieldErrors(err.fieldErrors || {});
      setErrorMessage(
        err.message || 'Não foi possível salvar a receita. Verifique os campos.',
      );
    } finally {
      setSubmittingAction('');
    }
  }

  if (loading) return <PageSkeleton />;

  if (forbiddenMessage) {
    return (
      <div className="recipe-form-layout">
        <Link to="/minhas-receitas" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Voltar para minhas receitas</span>
        </Link>
        <ErrorState
          title={forbiddenMessage}
          message="Apenas o autor pode editar receitas nos status Rascunho ou Rejeitada."
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <ErrorState
        title="Erro ao abrir o formulário"
        message={loadError}
        onRetry={loadInitialData}
      />
    );
  }

  const activePreview = fotoPreviewUrl || existingFotoUrl;
  const isBusy = Boolean(submittingAction);

  const tituloErr = getFieldError(fieldErrors, 'titulo');
  const categoriaErr = getFieldError(fieldErrors, 'categoria');
  const resumoErr = getFieldError(fieldErrors, 'resumo');
  const ingredientesErr = getFieldError(fieldErrors, 'ingredientes');
  const modoErr = getFieldError(fieldErrors, 'modo_preparo');
  const tempoErr = getFieldError(fieldErrors, 'tempo_preparo');
  const porcoesErr = getFieldError(fieldErrors, 'porcoes');
  const dificuldadeErr = getFieldError(fieldErrors, 'dificuldade');
  const fotoErr = getFieldError(fieldErrors, 'foto');

  return (
    <div className="recipe-form-layout">
      <Link to="/minhas-receitas" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Voltar para minhas receitas</span>
      </Link>

      <div className="page-header">
        <div className="page-header-text">
          <h1>{isEditRoute || savedRecipeId ? 'Editar receita' : 'Nova receita'}</h1>
          <p className="page-subtitle">
            Você pode salvar como rascunho a qualquer momento. Para enviar à moderação, inclua uma foto do prato.
          </p>
        </div>
      </div>

      {motivoRejeicao && (
        <div
          className="alert alert-warning"
          role="note"
          style={{ marginBottom: '1.25rem' }}
        >
          <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
          <div className="alert-content">
            <strong>Motivo da rejeição anterior:</strong>
            <span>{motivoRejeicao}</span>
            <span className="field-hint">
              Ao salvar as alterações, a receita volta para o status Rascunho.
            </span>
          </div>
        </div>
      )}

      <div className="surface surface-padded">
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            submitRecipe(false);
          }}
          noValidate
        >
          {errorMessage && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">{errorMessage}</div>
            </div>
          )}

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="rec-titulo" className="field-label">
                Título
              </label>
              <input
                id="rec-titulo"
                type="text"
                maxLength={150}
                className={`input${tituloErr ? ' input-error' : ''}`}
                placeholder="Ex.: Bolo cremoso de cenoura com calda"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                disabled={isBusy}
                required
              />
              {tituloErr && <span className="field-error">{tituloErr}</span>}
            </div>

            <div className="field">
              <label htmlFor="rec-categoria" className="field-label">
                Categoria
              </label>
              <select
                id="rec-categoria"
                className={`select${categoriaErr ? ' input-error' : ''}`}
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                disabled={isBusy}
                required
              >
                <option value="">Selecione uma categoria</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nome}
                  </option>
                ))}
              </select>
              {categoriaErr && (
                <span className="field-error">{categoriaErr}</span>
              )}
            </div>
          </div>

          <div className="field">
            <div className="field-label-row">
              <label htmlFor="rec-resumo" className="field-label">
                Resumo
              </label>
              <span className="field-hint tabular">{resumo.length}/300</span>
            </div>
            <textarea
              id="rec-resumo"
              maxLength={300}
              rows={2}
              className={`textarea${resumoErr ? ' input-error' : ''}`}
              placeholder="Uma descrição curta que desperte vontade de preparar o prato..."
              value={resumo}
              onChange={(e) => setResumo(e.target.value)}
              disabled={isBusy}
              required
            />
            {resumoErr && <span className="field-error">{resumoErr}</span>}
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label htmlFor="rec-tempo" className="field-label">
                Tempo de preparo (min)
              </label>
              <input
                id="rec-tempo"
                type="number"
                min={1}
                step={1}
                className={`input tabular${tempoErr ? ' input-error' : ''}`}
                placeholder="45"
                value={tempoPreparo}
                onChange={(e) => setTempoPreparo(e.target.value)}
                disabled={isBusy}
                required
              />
              {tempoErr && <span className="field-error">{tempoErr}</span>}
            </div>

            <div className="field">
              <label htmlFor="rec-porcoes" className="field-label">
                Porções
              </label>
              <input
                id="rec-porcoes"
                type="number"
                min={1}
                step={1}
                className={`input tabular${porcoesErr ? ' input-error' : ''}`}
                placeholder="6"
                value={porcoes}
                onChange={(e) => setPorcoes(e.target.value)}
                disabled={isBusy}
                required
              />
              {porcoesErr && <span className="field-error">{porcoesErr}</span>}
            </div>

            <div className="field">
              <label htmlFor="rec-dificuldade" className="field-label">
                Dificuldade
              </label>
              <select
                id="rec-dificuldade"
                className={`select${dificuldadeErr ? ' input-error' : ''}`}
                value={dificuldade}
                onChange={(e) => setDificuldade(e.target.value)}
                disabled={isBusy}
                required
              >
                <option value="facil">Fácil</option>
                <option value="media">Média</option>
                <option value="dificil">Difícil</option>
              </select>
              {dificuldadeErr && (
                <span className="field-error">{dificuldadeErr}</span>
              )}
            </div>
          </div>

          <div className="field">
            <div className="field-label-row">
              <span className="field-label">Ingredientes</span>
              <span className="field-hint">Um ingrediente por campo</span>
            </div>

            <div className="ingredient-list-editor">
              {ingredientes.map((ing, index) => (
                <div key={index} className="ingredient-row-input">
                  <input
                    type="text"
                    className={`input${ingredientesErr ? ' input-error' : ''}`}
                    placeholder={`Ex.: ${index === 0 ? '2 xícaras de farinha de trigo' : '1 colher de sopa de manteiga'}`}
                    aria-label={`Ingrediente ${index + 1}`}
                    value={ing}
                    onChange={(e) =>
                      handleIngredientChange(index, e.target.value)
                    }
                    disabled={isBusy}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleRemoveIngredient(index)}
                    disabled={isBusy || ingredientes.length <= 1}
                    aria-label={`Remover ingrediente ${index + 1}`}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}

              <div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleAddIngredient}
                  disabled={isBusy}
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>+ ingrediente</span>
                </button>
              </div>
            </div>
            {ingredientesErr && (
              <span className="field-error">{ingredientesErr}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="rec-preparo" className="field-label">
              Modo de preparo
            </label>
            <textarea
              id="rec-preparo"
              rows={6}
              className={`textarea${modoErr ? ' input-error' : ''}`}
              placeholder="Escreva o passo a passo detalhado do preparo..."
              value={modoPreparo}
              onChange={(e) => setModoPreparo(e.target.value)}
              disabled={isBusy}
              required
            />
            {modoErr && <span className="field-error">{modoErr}</span>}
          </div>

          <div className="field">
            <label htmlFor="rec-foto" className="field-label">
              Foto do prato{' '}
              <span className="field-hint">(obrigatória para enviar à análise)</span>
            </label>

            <div className="photo-upload-box">
              {activePreview && (
                <div className="photo-preview-frame">
                  <img src={activePreview} alt="Pré-visualização da receita" />
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <label htmlFor="rec-foto" className="btn btn-secondary btn-sm">
                  <ImagePlus size={15} aria-hidden="true" />
                  <span>
                    {activePreview ? 'Trocar foto' : 'Selecionar foto'}
                  </span>
                </label>
                <input
                  id="rec-foto"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setFotoFile(file);
                  }}
                  disabled={isBusy}
                />
                <span className="field-hint">
                  {fotoFile
                    ? fotoFile.name
                    : existingFotoUrl
                      ? 'Foto atual mantida (selecione outra para substituir)'
                      : 'Formatos aceitos: JPG, PNG ou WebP'}
                </span>
              </div>
            </div>
            {fotoErr && <span className="field-error">{fotoErr}</span>}
          </div>

          <div className="form-actions-bar">
            <Link to="/minhas-receitas" className="btn btn-ghost">
              Cancelar
            </Link>
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={isBusy}
            >
              <Save size={16} aria-hidden="true" />
              <span>
                {submittingAction === 'draft'
                  ? 'Salvando...'
                  : 'Salvar rascunho'}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => submitRecipe(true)}
              disabled={isBusy}
            >
              <Send size={16} aria-hidden="true" />
              <span>
                {submittingAction === 'send'
                  ? 'Enviando...'
                  : 'Salvar e enviar'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
