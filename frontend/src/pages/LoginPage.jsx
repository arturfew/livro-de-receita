import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BrandLogo } from '../components/BrandLogo';
import { getFieldError } from '../utils/format';

export default function LoginPage() {
  const { login } = useAuth();
  const { showSuccess } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const fromPath = location.state?.from?.pathname;

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setFieldErrors({});

    const nextFieldErrors = {};
    if (!email.trim()) nextFieldErrors.username = ['Informe seu e-mail.'];
    if (!password) nextFieldErrors.password = ['Informe sua senha.'];
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const me = await login({ email, password });
      showSuccess(`Bem-vindo(a), ${me.nome}!`);
      if (fromPath && fromPath !== '/entrar' && fromPath !== '/cadastro') {
        navigate(fromPath, { replace: true });
      } else {
        navigate(me.is_staff ? '/moderacao' : '/', { replace: true });
      }
    } catch (err) {
      setFieldErrors(err.fieldErrors || {});
      setErrorMessage(
        err.status === 401
          ? err.message || 'E-mail ou senha inválidos.'
          : err.message || 'Não foi possível entrar. Tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const emailErr = getFieldError(fieldErrors, 'username') || getFieldError(fieldErrors, 'email');
  const passErr = getFieldError(fieldErrors, 'password');

  return (
    <div className="auth-wrapper">
      <div className="surface surface-padded">
        <div className="auth-header">
          <div className="auth-brand">
            <BrandLogo size={46} className="brand-logo-svg" />
          </div>
          <h1>Entrar</h1>
          <p className="page-subtitle">
            Acesse sua conta para escrever receitas, salvar favoritas e avaliar pratos.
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
            <label htmlFor="login-email" className="field-label">
              E-mail
            </label>
            <input
              id="login-email"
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
            <label htmlFor="login-password" className="field-label">
              Senha
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className={`input${passErr ? ' input-error' : ''}`}
              placeholder="Sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              required
            />
            {passErr && <span className="field-error">{passErr}</span>}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={submitting}
          >
            <LogIn size={18} aria-hidden="true" />
            <span>{submitting ? 'Entrando...' : 'Entrar'}</span>
          </button>
        </form>

        <div className="auth-footer">
          Ainda não tem conta? <Link to="/cadastro">Criar conta</Link>
        </div>
      </div>
    </div>
  );
}
