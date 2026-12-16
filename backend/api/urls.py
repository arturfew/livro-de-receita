from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AlterarSenhaView,
    CadastroView,
    CategoriaViewSet,
    EuView,
    LoginView,
    ReceitaViewSet,
    RenovarTokenView,
)

router = DefaultRouter()
router.register('categorias', CategoriaViewSet, basename='categoria')
router.register('receitas', ReceitaViewSet, basename='receita')

urlpatterns = [
    path('auth/cadastro/', CadastroView.as_view(), name='auth-cadastro'),
    path('auth/login/', LoginView.as_view(), name='auth-login'),
    path('auth/renovar/', RenovarTokenView.as_view(), name='auth-renovar'),
    path('auth/eu/', EuView.as_view(), name='auth-eu'),
    path('auth/alterar-senha/', AlterarSenhaView.as_view(), name='auth-alterar-senha'),
    path('', include(router.urls)),
]
