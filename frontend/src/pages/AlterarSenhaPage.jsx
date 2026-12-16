import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getFieldError } from '../utils/format';

export default function AlterarSenhaPage() {
  const { showSuccess } = useToast();

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setFieldErrors({});
    setSuccess(false);

    const nextErrors = {};
    if (!senhaAtual) nextErrors.senha_atual = ['Informe sua senha atual.'];
    if (!novaSenha) nextErrors.nova_senha = ['Informe a nova senha.'];
    if (novaSenha !== confirmarNovaSenha) {
      nextErrors.confirmar_nova_senha = ['A confirmação não confere com a nova senha.'];
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/alterar-senha/', {
        senha_atual: senhaAtual,
        nova_senha: novaSenha,
      });
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmarNovaSenha('');
      setSuccess(true);
      showSuccess('Senha alterada com sucesso.');
    } catch (err) {
      setFieldErrors(err.fieldErrors || {});
      if (!err.fieldErrors || Object.keys(err.fieldErrors).length === 0) {
        setErrorMessage(err.message || 'Não foi possível alterar a senha.');
      } else if (err.data?.detail || err.data?.non_field_errors) {
        setErrorMessage(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const atualErr = getFieldError(fieldErrors, 'senha_atual');
  const novaErr = getFieldError(fieldErrors, 'nova_senha');
  const confirmErr = getFieldError(fieldErrors, 'confirmar_nova_senha');

  return (
    <div className="profile-layout">
      <div>
        <Link to="/perfil" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Voltar para meu perfil</span>
        </Link>

        <div className="page-header" style={{ marginBottom: 0 }}>
          <div className="page-header-text">
            <h1>Alterar senha</h1>
            <p className="page-subtitle">
              Escolha uma senha forte e diferente da anterior.
            </p>
          </div>
        </div>
      </div>

      <section className="surface surface-padded">
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {errorMessage && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">{errorMessage}</div>
            </div>
          )}

          {success && (
            <div className="alert alert-success" role="status">
              <CheckCircle2 size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">
                Sua senha foi atualizada com sucesso.
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="senha-atual" className="field-label">
              Senha atual
            </label>
            <input
              id="senha-atual"
              type="password"
              autoComplete="current-password"
              className={`input${atualErr ? ' input-error' : ''}`}
              value={senhaAtual}
              onChange={(e) => setSenhaAtual(e.target.value)}
              disabled={submitting}
              required
            />
            {atualErr && <span className="field-error">{atualErr}</span>}
          </div>

          <div className="field">
            <label htmlFor="nova-senha" className="field-label">
              Nova senha
            </label>
            <input
              id="nova-senha"
              type="password"
              autoComplete="new-password"
              className={`input${novaErr ? ' input-error' : ''}`}
              placeholder="Mínimo de 8 caracteres"
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              disabled={submitting}
              required
            />
            {novaErr && <span className="field-error">{novaErr}</span>}
          </div>

          <div className="field">
            <label htmlFor="confirmar-nova-senha" className="field-label">
              Confirmar nova senha
            </label>
            <input
              id="confirmar-nova-senha"
              type="password"
              autoComplete="new-password"
              className={`input${confirmErr ? ' input-error' : ''}`}
              value={confirmarNovaSenha}
              onChange={(e) => setConfirmarNovaSenha(e.target.value)}
              disabled={submitting}
              required
            />
            {confirmErr && <span className="field-error">{confirmErr}</span>}
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <KeyRound size={16} aria-hidden="true" />
              <span>{submitting ? 'Alterando...' : 'Atualizar senha'}</span>
            </button>
            <Link to="/perfil" className="btn btn-secondary">
              Cancelar
            </Link>
          </div>
        </form>
      </section>
    </div>
  );
}
