from django.db import IntegrityError
from django.db.models import (
    Avg,
    BooleanField,
    Count,
    Exists,
    F,
    FloatField,
    IntegerField,
    OuterRef,
    ProtectedError,
    Q,
    Subquery,
    Value,
)
from django.db.models.functions import Coalesce
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .filters import NullsLastOrderingFilter, ReceitaFilter
from .models import Avaliacao, Categoria, Favorito, Receita
from .permissions import PermissaoReceita, SomenteAdminEscreve, SomenteAutor
from .serializers import (
    AlterarSenhaSerializer,
    AvaliacaoSerializer,
    CadastroSerializer,
    CategoriaSerializer,
    LoginSerializer,
    ReceitaSerializer,
    RejeitarReceitaSerializer,
    UsuarioSerializer,
)


@extend_schema(tags=['Autenticação'])
class CadastroView(APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary='Cadastrar novo usuário',
        request=CadastroSerializer,
        responses={201: UsuarioSerializer},
    )
    def post(self, request):
        serializer = CadastroSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UsuarioSerializer(user).data, status=status.HTTP_201_CREATED)


@extend_schema(tags=['Autenticação'])
class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer


@extend_schema(tags=['Autenticação'])
class RenovarTokenView(TokenRefreshView):
    pass


@extend_schema(tags=['Autenticação'])
class EuView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary='Dados do usuário logado',
        responses={200: UsuarioSerializer},
    )
    def get(self, request):
        serializer = UsuarioSerializer(request.user)
        return Response(serializer.data)

    @extend_schema(
        summary='Atualizar nome do usuário logado',
        request=UsuarioSerializer,
        responses={200: UsuarioSerializer},
    )
    def patch(self, request):
        serializer = UsuarioSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


@extend_schema(tags=['Autenticação'])
class AlterarSenhaView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary='Alterar senha do usuário logado',
        request=AlterarSenhaSerializer,
        responses={204: None},
    )
    def post(self, request):
        serializer = AlterarSenhaSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['nova_senha'])
        request.user.save(update_fields=['password'])
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema_view(
    list=extend_schema(tags=['Categorias']),
    retrieve=extend_schema(tags=['Categorias']),
    create=extend_schema(tags=['Categorias']),
    update=extend_schema(tags=['Categorias']),
    partial_update=extend_schema(tags=['Categorias']),
    destroy=extend_schema(tags=['Categorias']),
)
class CategoriaViewSet(viewsets.ModelViewSet):
    serializer_class = CategoriaSerializer
    permission_classes = [SomenteAdminEscreve]
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ['nome']
    ordering_fields = ['nome', 'total_receitas_publicadas']

    def get_queryset(self):
        return Categoria.objects.annotate(
            total_receitas_publicadas=Count(
                'receitas',
                filter=Q(receitas__status=Receita.Status.PUBLICADA),
            )
        ).order_by('nome')

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.receitas.exists():
            return Response(
                {'detail': 'Não é possível excluir uma categoria que possui receitas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {'detail': 'Não é possível excluir uma categoria que possui receitas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema_view(
    list=extend_schema(tags=['Receitas']),
    retrieve=extend_schema(tags=['Receitas']),
    create=extend_schema(tags=['Receitas']),
    update=extend_schema(tags=['Receitas']),
    partial_update=extend_schema(tags=['Receitas']),
    destroy=extend_schema(tags=['Receitas']),
)
class ReceitaViewSet(viewsets.ModelViewSet):
    serializer_class = ReceitaSerializer
    permission_classes = [PermissaoReceita]
    filter_backends = [DjangoFilterBackend, SearchFilter, NullsLastOrderingFilter]
    filterset_class = ReceitaFilter
    search_fields = ['titulo', 'ingredientes']
    ordering_fields = [
        'publicada_em',
        'nota_media',
        'tempo_preparo',
        'enviada_em',
        'criada_em',
    ]

    def get_annotated_queryset(self):
        nota_media_sq = (
            Avaliacao.objects.filter(receita=OuterRef('pk'))
            .values('receita')
            .annotate(media=Avg('nota'))
            .values('media')[:1]
        )
        total_avaliacoes_sq = (
            Avaliacao.objects.filter(receita=OuterRef('pk'))
            .values('receita')
            .annotate(total=Count('id'))
            .values('total')[:1]
        )
        total_favoritos_sq = (
            Favorito.objects.filter(receita=OuterRef('pk'))
            .values('receita')
            .annotate(total=Count('id'))
            .values('total')[:1]
        )

        user = self.request.user
        if user and user.is_authenticated:
            favoritada_expr = Exists(
                Favorito.objects.filter(receita=OuterRef('pk'), usuario=user)
            )
        else:
            favoritada_expr = Value(False, output_field=BooleanField())

        return Receita.objects.select_related('autor', 'categoria').annotate(
            nota_media=Subquery(nota_media_sq, output_field=FloatField()),
            total_avaliacoes=Coalesce(
                Subquery(total_avaliacoes_sq, output_field=IntegerField()),
                Value(0),
            ),
            total_favoritos=Coalesce(
                Subquery(total_favoritos_sq, output_field=IntegerField()),
                Value(0),
            ),
            favoritada=favoritada_expr,
        )

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Receita.objects.none()

        qs = self.get_annotated_queryset()
        user = self.request.user

        if not user or not user.is_authenticated:
            qs = qs.filter(status=Receita.Status.PUBLICADA)
        elif not user.is_staff:
            qs = qs.filter(Q(status=Receita.Status.PUBLICADA) | Q(autor=user))

        if self.request.query_params.get('status') == Receita.Status.EM_ANALISE:
            return qs.order_by(F('enviada_em').asc(nulls_last=True), 'criada_em', 'id')

        return qs.order_by(F('publicada_em').desc(nulls_last=True), '-criada_em', '-id')

    def perform_create(self, serializer):
        serializer.save(autor=self.request.user, status=Receita.Status.RASCUNHO)

    @extend_schema(
        tags=['Moderação'],
        summary='Enviar receita em rascunho para análise',
        request=None,
        responses={200: ReceitaSerializer},
    )
    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAuthenticated, SomenteAutor],
    )
    def enviar(self, request, pk=None):
        receita = self.get_object()
        if receita.status != Receita.Status.RASCUNHO:
            return Response(
                {'detail': 'Apenas receitas em rascunho podem ser enviadas para análise.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not receita.foto:
            return Response(
                {'detail': 'É obrigatório enviar uma foto antes de submeter a receita para análise.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        receita.status = Receita.Status.EM_ANALISE
        receita.enviada_em = timezone.now()
        receita.motivo_rejeicao = ''
        receita.save(update_fields=['status', 'enviada_em', 'motivo_rejeicao', 'atualizada_em'])
        serializer = self.get_serializer(receita)
        return Response(serializer.data)

    @extend_schema(
        tags=['Moderação'],
        summary='Publicar receita em análise (administrador)',
        request=None,
        responses={200: ReceitaSerializer},
    )
    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAdminUser],
    )
    def publicar(self, request, pk=None):
        receita = self.get_object()
        if receita.status != Receita.Status.EM_ANALISE:
            return Response(
                {'detail': 'Apenas receitas em análise podem ser publicadas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        receita.status = Receita.Status.PUBLICADA
        receita.publicada_em = timezone.now()
        receita.motivo_rejeicao = ''
        receita.save(update_fields=['status', 'publicada_em', 'motivo_rejeicao', 'atualizada_em'])
        serializer = self.get_serializer(receita)
        return Response(serializer.data)

    @extend_schema(
        tags=['Moderação'],
        summary='Rejeitar receita em análise com motivo (administrador)',
        request=RejeitarReceitaSerializer,
        responses={200: ReceitaSerializer},
    )
    @action(
        detail=True,
        methods=['post'],
        permission_classes=[permissions.IsAdminUser],
    )
    def rejeitar(self, request, pk=None):
        receita = self.get_object()
        if receita.status != Receita.Status.EM_ANALISE:
            return Response(
                {'detail': 'Apenas receitas em análise podem ser rejeitadas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payload_serializer = RejeitarReceitaSerializer(data=request.data)
        payload_serializer.is_valid(raise_exception=True)

        receita.status = Receita.Status.REJEITADA
        receita.motivo_rejeicao = payload_serializer.validated_data['motivo']
        receita.save(update_fields=['status', 'motivo_rejeicao', 'atualizada_em'])
        serializer = self.get_serializer(receita)
        return Response(serializer.data)

    @extend_schema(
        methods=['POST'],
        tags=['Favoritos'],
        summary='Adicionar receita aos favoritos',
        request=None,
        responses={204: None},
    )
    @extend_schema(
        methods=['DELETE'],
        tags=['Favoritos'],
        summary='Remover receita dos favoritos',
        request=None,
        responses={204: None},
    )
    @action(
        detail=True,
        methods=['post', 'delete'],
        permission_classes=[permissions.IsAuthenticated],
    )
    def favoritar(self, request, pk=None):
        receita = self.get_object()
        if request.method == 'POST':
            if receita.status != Receita.Status.PUBLICADA:
                return Response(
                    {'detail': 'Só é possível favoritar receitas publicadas.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            Favorito.objects.get_or_create(receita=receita, usuario=request.user)
            return Response(status=status.HTTP_204_NO_CONTENT)

        Favorito.objects.filter(receita=receita, usuario=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(
        methods=['GET'],
        tags=['Avaliações'],
        summary='Listar avaliações da receita',
        responses={200: AvaliacaoSerializer(many=True)},
    )
    @extend_schema(
        methods=['POST'],
        tags=['Avaliações'],
        summary='Avaliar receita publicada',
        request=AvaliacaoSerializer,
        responses={201: AvaliacaoSerializer},
    )
    @action(
        detail=True,
        methods=['get', 'post'],
        permission_classes=[permissions.IsAuthenticatedOrReadOnly],
    )
    def avaliacoes(self, request, pk=None):
        receita = self.get_object()
        if request.method == 'GET':
            qs = receita.avaliacoes.select_related('usuario').order_by('-criada_em', '-id')
            page = self.paginate_queryset(qs)
            if page is not None:
                serializer = AvaliacaoSerializer(
                    page,
                    many=True,
                    context=self.get_serializer_context(),
                )
                return self.get_paginated_response(serializer.data)
            serializer = AvaliacaoSerializer(
                qs,
                many=True,
                context=self.get_serializer_context(),
            )
            return Response(serializer.data)

        if receita.status != Receita.Status.PUBLICADA:
            return Response(
                {'detail': 'Só é possível avaliar receitas publicadas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if receita.autor_id == request.user.id:
            return Response(
                {'detail': 'Você não pode avaliar a própria receita.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if Avaliacao.objects.filter(receita=receita, usuario=request.user).exists():
            return Response(
                {'detail': 'Você já avaliou esta receita.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AvaliacaoSerializer(
            data=request.data,
            context=self.get_serializer_context(),
        )
        serializer.is_valid(raise_exception=True)
        try:
            serializer.save(receita=receita, usuario=request.user)
        except IntegrityError:
            return Response(
                {'detail': 'Você já avaliou esta receita.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @extend_schema(
        tags=['Receitas'],
        summary='Listar receitas do usuário logado em todos os status',
        responses={200: ReceitaSerializer(many=True)},
    )
    @action(
        detail=False,
        methods=['get'],
        permission_classes=[permissions.IsAuthenticated],
    )
    def minhas(self, request):
        qs = self.get_annotated_queryset().filter(autor=request.user).order_by('-criada_em', '-id')
        qs = self.filter_queryset(qs)
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @extend_schema(
        tags=['Favoritos'],
        summary='Listar receitas favoritadas pelo usuário logado',
        responses={200: ReceitaSerializer(many=True)},
    )
    @action(
        detail=False,
        methods=['get'],
        permission_classes=[permissions.IsAuthenticated],
    )
    def favoritas(self, request):
        qs = (
            self.get_queryset()
            .filter(favoritos__usuario=request.user)
            .order_by('-favoritos__criado_em', '-id')
        )
        qs = self.filter_queryset(qs)
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)
