from rest_framework import permissions

from .models import Receita


class SomenteAdminEscreve(permissions.BasePermission):
    """Leitura pública; escrita restrita a administradores (is_staff)."""

    message = 'Apenas administradores podem realizar esta ação.'

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_staff)


class SomenteAutor(permissions.BasePermission):
    """Permite a ação apenas para o autor da receita."""

    message = 'Apenas o autor da receita pode realizar esta ação.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        return obj.autor_id == request.user.id


class PermissaoReceita(permissions.BasePermission):
    """
    Regras de permissão para receitas:
    - Leitura: pública (visibilidade controlada no get_queryset);
    - Criação: usuário autenticado;
    - Edição (PUT/PATCH): apenas o autor, e apenas em rascunho ou rejeitada;
    - Exclusão (DELETE): administrador em qualquer status, ou autor em rascunho/rejeitada.
    """

    message = 'Você não tem permissão para realizar esta ação nesta receita.'

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True

        status_editavel = obj.status in (
            Receita.Status.RASCUNHO,
            Receita.Status.REJEITADA,
        )

        if request.method in ('PUT', 'PATCH'):
            return obj.autor_id == request.user.id and status_editavel

        if request.method == 'DELETE':
            if request.user.is_staff:
                return True
            return obj.autor_id == request.user.id and status_editavel

        return False
