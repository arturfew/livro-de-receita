from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Avg, Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Avaliacao, Categoria, Favorito, Receita


def nome_usuario(user: User) -> str:
    return user.get_full_name().strip() or user.username


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        username = attrs.get(self.username_field, '')
        if username and not User.objects.filter(username=username).exists():
            match = User.objects.filter(username__iexact=username.strip()).first()
            if match:
                attrs[self.username_field] = match.username
        return super().validate(attrs)


class CadastroSerializer(serializers.Serializer):
    nome = serializers.CharField(max_length=150, allow_blank=False, trim_whitespace=True)
    email = serializers.EmailField()
    senha = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if User.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exists():
            raise serializers.ValidationError('Já existe um usuário cadastrado com este e-mail.')
        return email

    def validate(self, attrs):
        temp_user = User(
            username=attrs['email'],
            email=attrs['email'],
            first_name=attrs['nome'],
        )
        try:
            validate_password(attrs['senha'], user=temp_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'senha': list(exc.messages)})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data['email'],
            email=validated_data['email'],
            password=validated_data['senha'],
            first_name=validated_data['nome'],
            is_staff=False,
            is_superuser=False,
        )


class UsuarioSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(
        source='first_name',
        max_length=150,
        allow_blank=False,
        trim_whitespace=True,
    )

    class Meta:
        model = User
        fields = ['id', 'nome', 'email', 'is_staff']
        read_only_fields = ['id', 'email', 'is_staff']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['nome'] = nome_usuario(instance)
        return data

    def update(self, instance, validated_data):
        if 'first_name' in validated_data:
            instance.first_name = validated_data['first_name']
            instance.last_name = ''
            instance.save(update_fields=['first_name', 'last_name'])
        return instance


class AlterarSenhaSerializer(serializers.Serializer):
    senha_atual = serializers.CharField(write_only=True, style={'input_type': 'password'})
    nova_senha = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate_senha_atual(self, value: str) -> str:
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Senha atual incorreta.')
        return value

    def validate_nova_senha(self, value: str) -> str:
        user = self.context['request'].user
        try:
            validate_password(value, user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value


class CategoriaSerializer(serializers.ModelSerializer):
    total_receitas_publicadas = serializers.SerializerMethodField()

    class Meta:
        model = Categoria
        fields = ['id', 'nome', 'total_receitas_publicadas']
        read_only_fields = ['id', 'total_receitas_publicadas']

    def validate_nome(self, value: str) -> str:
        nome = value.strip()
        if not nome:
            raise serializers.ValidationError('O nome da categoria não pode ser vazio.')
        qs = Categoria.objects.filter(nome__iexact=nome)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('Já existe uma categoria com este nome.')
        return nome

    @extend_schema_field(OpenApiTypes.INT)
    def get_total_receitas_publicadas(self, obj: Categoria) -> int:
        if hasattr(obj, 'total_receitas_publicadas'):
            return int(obj.total_receitas_publicadas)
        return obj.receitas.filter(status=Receita.Status.PUBLICADA).count()


class ReceitaSerializer(serializers.ModelSerializer):
    autor_nome = serializers.SerializerMethodField()
    categoria_nome = serializers.CharField(source='categoria.nome', read_only=True)
    nota_media = serializers.SerializerMethodField()
    total_avaliacoes = serializers.SerializerMethodField()
    total_favoritos = serializers.SerializerMethodField()
    favoritada = serializers.SerializerMethodField()

    class Meta:
        model = Receita
        fields = [
            'id',
            'autor',
            'autor_nome',
            'titulo',
            'categoria',
            'categoria_nome',
            'resumo',
            'ingredientes',
            'modo_preparo',
            'tempo_preparo',
            'porcoes',
            'dificuldade',
            'foto',
            'status',
            'motivo_rejeicao',
            'enviada_em',
            'publicada_em',
            'criada_em',
            'atualizada_em',
            'nota_media',
            'total_avaliacoes',
            'total_favoritos',
            'favoritada',
        ]
        read_only_fields = [
            'id',
            'autor',
            'autor_nome',
            'categoria_nome',
            'status',
            'motivo_rejeicao',
            'enviada_em',
            'publicada_em',
            'criada_em',
            'atualizada_em',
            'nota_media',
            'total_avaliacoes',
            'total_favoritos',
            'favoritada',
        ]

    @extend_schema_field(OpenApiTypes.STR)
    def get_autor_nome(self, obj: Receita) -> str:
        return nome_usuario(obj.autor)

    @extend_schema_field(OpenApiTypes.FLOAT)
    def get_nota_media(self, obj: Receita) -> float | None:
        if hasattr(obj, 'nota_media'):
            val = obj.nota_media
        else:
            val = obj.avaliacoes.aggregate(avg=Avg('nota'))['avg']
        return round(float(val), 2) if val is not None else None

    @extend_schema_field(OpenApiTypes.INT)
    def get_total_avaliacoes(self, obj: Receita) -> int:
        if hasattr(obj, 'total_avaliacoes'):
            return int(obj.total_avaliacoes or 0)
        return obj.avaliacoes.count()

    @extend_schema_field(OpenApiTypes.INT)
    def get_total_favoritos(self, obj: Receita) -> int:
        if hasattr(obj, 'total_favoritos'):
            return int(obj.total_favoritos or 0)
        return obj.favoritos.count()

    @extend_schema_field(OpenApiTypes.BOOL)
    def get_favoritada(self, obj: Receita) -> bool:
        if hasattr(obj, 'favoritada'):
            return bool(obj.favoritada)
        request = self.context.get('request')
        if request is None or not request.user.is_authenticated:
            return False
        return Favorito.objects.filter(receita=obj, usuario=request.user).exists()

    def update(self, instance: Receita, validated_data):
        if instance.status == Receita.Status.REJEITADA:
            instance.status = Receita.Status.RASCUNHO
            instance.motivo_rejeicao = ''
        return super().update(instance, validated_data)


class RejeitarReceitaSerializer(serializers.Serializer):
    motivo = serializers.CharField(
        allow_blank=False,
        trim_whitespace=True,
        error_messages={
            'blank': 'Informe o motivo da rejeição.',
            'required': 'Informe o motivo da rejeição.',
        },
    )


class AvaliacaoSerializer(serializers.ModelSerializer):
    usuario_nome = serializers.SerializerMethodField()
    nota = serializers.IntegerField(min_value=1, max_value=5)
    comentario = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta:
        model = Avaliacao
        fields = [
            'id',
            'receita',
            'usuario',
            'usuario_nome',
            'nota',
            'comentario',
            'criada_em',
        ]
        read_only_fields = ['id', 'receita', 'usuario', 'usuario_nome', 'criada_em']

    @extend_schema_field(OpenApiTypes.STR)
    def get_usuario_nome(self, obj: Avaliacao) -> str:
        return nome_usuario(obj.usuario)
