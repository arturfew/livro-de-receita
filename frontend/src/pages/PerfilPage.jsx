import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogOut,
  Save,
  Shield,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { ErrorState } from '../components/FeedbackStates';
import { PageSkeleton } from '../components/Skeletons';
import { getFieldError } from '../utils/format';

export default function PerfilPage() {
  const { user, logout, updateUserState } = useAuth();
  const { showSuccess } = useToast();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(user);
  const [nome, setNome] = useState(user?.nome || '');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [savedNotice, setSavedNotice] = useState(false);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await api.get('/auth/eu/');
      setProfile(data);
      setNome(data.nome || '');
      updateUserState(data);
    } catch (err) {
      setLoadError(err.message || 'Não foi possível carregar seu perfil.');
    } finally {
      setLoading(false);
    }
  }, [updateUserState]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');
    setFieldErrors({});
    setSavedNotice(false);

    if (!nome.trim()) {
      setFieldErrors({ nome: ['O nome não pode ficar em branco.'] });
      return;
    }

    setSaving(true);
    try {
      const updated = await api.patch('/auth/eu/', { nome: nome.trim() });
      setProfile(updated);
      setNome(updated.nome || '');
      updateUserState(updated);
      setSavedNotice(true);
      showSuccess('Nome atualizado com sucesso.');
    } catch (err) {
      setFieldErrors(err.fieldErrors || {});
      if (!err.fieldErrors || Object.keys(err.fieldErrors).length === 0) {
        setFormError(err.message || 'Não foi possível salvar as alterações.');
      }
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    logout();
    showSuccess('Você saiu da sua conta.');
    navigate('/', { replace: true });
  }

  if (loading) return <PageSkeleton />;
  if (loadError) {
    return (
      <ErrorState
        title="Erro ao carregar perfil"
        message={loadError}
        onRetry={fetchProfile}
      />
    );
  }

  const nomeErr = getFieldError(fieldErrors, 'nome');

  return (
    <div className="profile-layout">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div className="page-header-text">
          <h1>Meu perfil</h1>
          <p className="page-subtitle">
            Gerencie seu nome de exibição, senha e sessão.
          </p>
        </div>
      </div>

      <section className="surface surface-padded form-stack">
        <div className="profile-meta-row">
          <div>
            <h3>{profile?.nome}</h3>
            <p className="field-hint">{profile?.email}</p>
          </div>
          <span
            className={`badge ${profile?.is_staff ? 'badge-em_analise' : 'badge-publicada'}`}
          >
            {profile?.is_staff ? (
              <>
                <Shield size={13} aria-hidden="true" />
                <span>Administrador</span>
              </>
            ) : (
              <>
                <User size={13} aria-hidden="true" />
                <span>Cozinheiro</span>
              </>
            )}
          </span>
        </div>

        <form className="form-stack" onSubmit={handleSave} noValidate>
          {formError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">{formError}</div>
            </div>
          )}

          {savedNotice && (
            <div className="alert alert-success" role="status">
              <CheckCircle2 size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">Perfil atualizado com sucesso.</div>
            </div>
          )}

          <div className="field">
            <label htmlFor="perfil-nome" className="field-label">
              Nome
            </label>
            <input
              id="perfil-nome"
              type="text"
              maxLength={150}
              className={`input${nomeErr ? ' input-error' : ''}`}
              value={nome}
              onChange={(e) => {
                setNome(e.target.value);
                setSavedNotice(false);
              }}
              disabled={saving}
              required
            />
            {nomeErr && <span className="field-error">{nomeErr}</span>}
          </div>

          <div className="field">
            <label htmlFor="perfil-email" className="field-label">
              E-mail
            </label>
            <input
              id="perfil-email"
              type="email"
              className="input"
              value={profile?.email || ''}
              disabled
              readOnly
            />
            <span className="field-hint">O e-mail de acesso não pode ser alterado.</span>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} aria-hidden="true" />
              <span>{saving ? 'Salvando...' : 'Salvar alterações'}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="surface surface-padded profile-actions-row">
        <div>
          <h3>Segurança e sessão</h3>
          <p className="field-hint">Altere sua senha ou encerre sua sessão neste navegador.</p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to="/alterar-senha" className="btn btn-secondary">
            <KeyRound size={16} aria-hidden="true" />
            <span>Alterar senha</span>
          </Link>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={handleLogout}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </section>
    </div>
  );
}
