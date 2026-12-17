import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BrandLogo } from '../components/BrandLogo';
import { getFieldError } from '../utils/format';

export default function CadastroPage() {
  const { register } = useAuth();
  const { showSuccess } = useToast();
  const navigate = useNavigate();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setFieldErrors({});

    const nextErrors = {};
    if (!nome.trim()) nextErrors.nome = ['Informe seu nome.'];
    if (!email.trim()) nextErrors.email = ['Informe seu e-mail.'];
    if (!senha) nextErrors.senha = ['Informe uma senha.'];
    if (senha !== confirmarSenha) {
      nextErrors.confirmarSenha = ['As senhas não conferem.'];
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const me = await register({ nome, email, senha });
      showSuccess(`Conta criada! Bem-vindo(a), ${me.nome}.`);
      navigate('/', { replace: true });
    } catch (err) {
      setFieldErrors(err.fieldErrors || {});
      if (!err.fieldErrors || Object.keys(err.fieldErrors).length === 0) {
        setErrorMessage(err.message || 'Não foi possível criar sua conta.');
      } else if (err.data?.detail || err.data?.non_field_errors) {
        setErrorMessage(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const nomeErr = getFieldError(fieldErrors, 'nome');
  const emailErr = getFieldError(fieldErrors, 'email');
  const senhaErr = getFieldError(fieldErrors, 'senha');
  const confirmErr = getFieldError(fieldErrors, 'confirmarSenha');

  return (
    <div className="auth-wrapper">
      <div className="surface surface-padded">
        <div className="auth-header">
          <div className="auth-brand">
            <BrandLogo size={56} className="brand-logo-svg" />
          </div>
          <h1>Criar conta</h1>
          <p className="page-subtitle">
            Cadastre-se gratuitamente para publicar suas receitas e salvar as favoritas.
          </p>
        </div>

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {errorMessage && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">{errorMessage}</div>
            </div>
          )}

          <div className="field">
            <label htmlFor="cad-nome" className="field-label">
              Nome
            </label>
            <input
              id="cad-nome"
              type="text"
              autoComplete="name"
              maxLength={150}
              className={`input${nomeErr ? ' input-error' : ''}`}
              placeholder="Como você quer aparecer nas receitas"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              disabled={submitting}
              required
            />
            {nomeErr && <span className="field-error">{nomeErr}</span>}
          </div>

          <div className="field">
            <label htmlFor="cad-email" className="field-label">
              E-mail
            </label>
            <input
              id="cad-email"
              type="email"
              autoComplete="email"
              className={`input${emailErr ? ' input-error' : ''}`}
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
            />
            {emailErr && <span className="field-error">{emailErr}</span>}
          </div>

          <div className="field">
            <label htmlFor="cad-senha" className="field-label">
              Senha
            </label>
            <input
              id="cad-senha"
              type="password"
              autoComplete="new-password"
              className={`input${senhaErr ? ' input-error' : ''}`}
              placeholder="Mínimo de 8 caracteres"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              disabled={submitting}
              required
            />
            {senhaErr && <span className="field-error">{senhaErr}</span>}
          </div>

          <div className="field">
            <label htmlFor="cad-confirmar" className="field-label">
              Confirmar senha
            </label>
            <input
              id="cad-confirmar"
              type="password"
              autoComplete="new-password"
              className={`input${confirmErr ? ' input-error' : ''}`}
              placeholder="Repita sua senha"
              value={confirmarSenha}
              onChange={(e) => setConfirmarSenha(e.target.value)}
              disabled={submitting}
              required
            />
            {confirmErr && <span className="field-error">{confirmErr}</span>}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={submitting}
          >
            <UserPlus size={18} aria-hidden="true" />
            <span>{submitting ? 'Criando conta...' : 'Criar conta'}</span>
          </button>
        </form>

        <div className="auth-footer">
          Já tem conta? <Link to="/entrar">Entrar</Link>
        </div>
      </div>
    </div>
  );
}
