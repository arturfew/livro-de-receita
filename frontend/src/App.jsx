import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import {
  RotaAdmin,
  RotaAutenticada,
  RotaVisitante,
} from './components/RouteGuards';

import ReceitasPage from './pages/ReceitasPage';
import ReceitaDetalhePage from './pages/ReceitaDetalhePage';
import AutorReceitasPage from './pages/AutorReceitasPage';
import LoginPage from './pages/LoginPage';
import CadastroPage from './pages/CadastroPage';
import PerfilPage from './pages/PerfilPage';
import AlterarSenhaPage from './pages/AlterarSenhaPage';
import MinhasReceitasPage from './pages/MinhasReceitasPage';
import ReceitaFormPage from './pages/ReceitaFormPage';
import FavoritasPage from './pages/FavoritasPage';
import ModeracaoPage from './pages/ModeracaoPage';
import RevisarReceitaPage from './pages/RevisarReceitaPage';
import CategoriasPage from './pages/CategoriasPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<Layout />}>
              {/* Telas públicas (V1, V2, V3) */}
              <Route path="/" element={<ReceitasPage />} />
              <Route path="/receitas/:id" element={<ReceitaDetalhePage />} />
              <Route path="/autores/:id" element={<AutorReceitasPage />} />

              {/* Autenticação para visitantes (E1, E2) */}
              <Route element={<RotaVisitante />}>
                <Route path="/entrar" element={<LoginPage />} />
                <Route path="/cadastro" element={<CadastroPage />} />
              </Route>

              {/* Rotas protegidas para usuários logados (E3, E4, U1, U2, U3) */}
              <Route element={<RotaAutenticada />}>
                <Route path="/perfil" element={<PerfilPage />} />
                <Route path="/alterar-senha" element={<AlterarSenhaPage />} />
                <Route path="/minhas-receitas" element={<MinhasReceitasPage />} />
                <Route path="/receitas/nova" element={<ReceitaFormPage />} />
                <Route path="/receitas/:id/editar" element={<ReceitaFormPage />} />
                <Route path="/favoritas" element={<FavoritasPage />} />
              </Route>

              {/* Rotas exclusivas do administrador (A1, A2, A3) */}
              <Route element={<RotaAdmin />}>
                <Route path="/moderacao" element={<ModeracaoPage />} />
                <Route path="/moderacao/:id" element={<RevisarReceitaPage />} />
                <Route path="/categorias" element={<CategoriasPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
