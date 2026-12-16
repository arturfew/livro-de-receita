import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  Plus,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { api, fetchAllCategories } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
} from '../components/FeedbackStates';
import { PageSkeleton } from '../components/Skeletons';
import { getFieldError } from '../utils/format';

export default function CategoriasPage() {
  const { showSuccess, showError } = useToast();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Criar nova categoria
  const [novoNome, setNovoNome] = useState('');
  const [creating, setCreating] = useState(false);
  const [createFieldErrors, setCreateFieldErrors] = useState({});
  const [createError, setCreateError] = useState('');

  // Renomear categoria
  const [editingId, setEditingId] = useState(null);
  const [editingNome, setEditingNome] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Excluir categoria
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchAllCategories();
      setCategories(list);
    } catch (err) {
      setError(err.message || 'Não foi possível carregar as categorias.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  async function handleCreate(event) {
    event.preventDefault();
    setCreateError('');
    setCreateFieldErrors({});
    setDeleteError('');

    if (!novoNome.trim()) {
      setCreateFieldErrors({ nome: ['Informe o nome da categoria.'] });
      return;
    }

    setCreating(true);
    try {
      const created = await api.post('/categorias/', { nome: novoNome.trim() });
      setCategories((prev) =>
        [...prev, created].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      );
      setNovoNome('');
      showSuccess(`Categoria "${created.nome}" criada.`);
    } catch (err) {
      setCreateFieldErrors(err.fieldErrors || {});
      if (!err.fieldErrors || Object.keys(err.fieldErrors).length === 0) {
        setCreateError(err.message || 'Não foi possível criar a categoria.');
      }
    } finally {
      setCreating(false);
    }
  }

  function startEdit(cat) {
    setEditingId(cat.id);
    setEditingNome(cat.nome);
    setEditError('');
    setDeleteError('');
  }

  async function handleSaveEdit(catId) {
    setEditError('');
    if (!editingNome.trim()) {
      setEditError('O nome não pode ficar vazio.');
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await api.patch(`/categorias/${catId}/`, {
        nome: editingNome.trim(),
      });
      setCategories((prev) =>
        prev
          .map((item) => (item.id === catId ? updated : item))
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      );
      setEditingId(null);
      showSuccess('Categoria renomeada.');
    } catch (err) {
      setEditError(
        getFieldError(err.fieldErrors, 'nome') ||
          err.message ||
          'Não foi possível renomear a categoria.',
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.delete(`/categorias/${deleteTarget.id}/`);
      setCategories((prev) =>
        prev.filter((item) => item.id !== deleteTarget.id),
      );
      showSuccess(`Categoria "${deleteTarget.nome}" excluída.`);
      setDeleteTarget(null);
    } catch (err) {
      const msg =
        err.message || 'Não foi possível excluir a categoria.';
      setDeleteError(msg);
      showError(msg);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const novoNomeErr = getFieldError(createFieldErrors, 'nome');

  return (
    <div>
      <div className="page-header">
        <div className="page-header-text">
          <h1>Categorias</h1>
          <p className="page-subtitle">
            Crie, renomeie e organize as categorias disponíveis para as receitas.
          </p>
        </div>
      </div>

      <form
        className="categories-toolbar"
        onSubmit={handleCreate}
        noValidate
      >
        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="nova-categoria" className="sr-only">
            Nome da nova categoria
          </label>
          <input
            id="nova-categoria"
            type="text"
            maxLength={50}
            className={`input${novoNomeErr ? ' input-error' : ''}`}
            placeholder="Nova categoria (ex.: Massas, Doces, Veganas)"
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            disabled={creating}
          />
          {novoNomeErr && <span className="field-error">{novoNomeErr}</span>}
          {createError && <span className="field-error">{createError}</span>}
        </div>
        <button type="submit" className="btn btn-primary" disabled={creating}>
          <Plus size={16} aria-hidden="true" />
          <span>{creating ? 'Criando...' : 'Criar'}</span>
        </button>
      </form>

      {deleteError && (
        <div
          className="alert alert-error"
          role="alert"
          style={{ marginBottom: '1.25rem', maxWidth: 680 }}
        >
          <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
          <div className="alert-content">{deleteError}</div>
        </div>
      )}

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState
          title="Erro ao carregar categorias"
          message={error}
          onRetry={loadCategories}
        />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="Nenhuma categoria cadastrada"
          description="Crie a primeira categoria acima para organizar as receitas."
        />
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Receitas publicadas</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => {
                const isEditing = editingId === cat.id;

                return (
                  <tr key={cat.id}>
                    <td>
                      {isEditing ? (
                        <div className="field" style={{ maxWidth: 320 }}>
                          <input
                            type="text"
                            maxLength={50}
                            className={`input${editError ? ' input-error' : ''}`}
                            aria-label="Novo nome da categoria"
                            value={editingNome}
                            onChange={(e) => setEditingNome(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveEdit(cat.id);
                              } else if (e.key === 'Escape') {
                                setEditingId(null);
                              }
                            }}
                            disabled={savingEdit}
                            autoFocus
                          />
                          {editError && (
                            <span className="field-error">{editError}</span>
                          )}
                        </div>
                      ) : (
                        <strong>{cat.nome}</strong>
                      )}
                    </td>
                    <td className="tabular">{cat.total_receitas_publicadas}</td>
                    <td>
                      <div className="table-actions">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSaveEdit(cat.id)}
                              disabled={savingEdit}
                            >
                              <Check size={14} aria-hidden="true" />
                              <span>{savingEdit ? 'Salvando...' : 'Salvar'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditingId(null)}
                              disabled={savingEdit}
                            >
                              <X size={14} aria-hidden="true" />
                              <span>Cancelar</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => startEdit(cat)}
                            >
                              <Edit3 size={14} aria-hidden="true" />
                              <span>Renomear</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => {
                                setDeleteError('');
                                setDeleteTarget(cat);
                              }}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              <span>Excluir</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir categoria"
        message={
          deleteTarget
            ? `Tem certeza que deseja excluir a categoria "${deleteTarget.nome}"?`
            : ''
        }
        confirmLabel="Excluir"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
