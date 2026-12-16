from django.contrib.auth.models import User
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Categoria(models.Model):
    nome = models.CharField('Nome', max_length=50, unique=True)

    class Meta:
        ordering = ['nome']
        verbose_name = 'Categoria'
        verbose_name_plural = 'Categorias'

    def __str__(self) -> str:
        return self.nome


class Receita(models.Model):
    class Dificuldade(models.TextChoices):
        FACIL = 'facil', 'Fácil'
        MEDIA = 'media', 'Média'
        DIFICIL = 'dificil', 'Difícil'

    class Status(models.TextChoices):
        RASCUNHO = 'rascunho', 'Rascunho'
        EM_ANALISE = 'em_analise', 'Em análise'
        PUBLICADA = 'publicada', 'Publicada'
        REJEITADA = 'rejeitada', 'Rejeitada'

    autor = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='receitas',
        verbose_name='Autor',
    )
    titulo = models.CharField('Título', max_length=150)
    categoria = models.ForeignKey(
        Categoria,
        on_delete=models.PROTECT,
        related_name='receitas',
        verbose_name='Categoria',
    )
    resumo = models.CharField('Resumo', max_length=300)
    ingredientes = models.TextField('Ingredientes')
    modo_preparo = models.TextField('Modo de preparo')
    tempo_preparo = models.PositiveIntegerField(
        'Tempo de preparo (min)',
        validators=[MinValueValidator(1)],
    )
    porcoes = models.PositiveIntegerField(
        'Porções',
        validators=[MinValueValidator(1)],
    )
    dificuldade = models.CharField(
        'Dificuldade',
        max_length=10,
        choices=Dificuldade.choices,
    )
    foto = models.ImageField('Foto', upload_to='receitas/', null=True, blank=True)
    status = models.CharField(
        'Status',
        max_length=15,
        choices=Status.choices,
        default=Status.RASCUNHO,
    )
    motivo_rejeicao = models.TextField('Motivo da rejeição', blank=True, default='')
    enviada_em = models.DateTimeField('Enviada em', null=True, blank=True)
    publicada_em = models.DateTimeField('Publicada em', null=True, blank=True)
    criada_em = models.DateTimeField('Criada em', auto_now_add=True)
    atualizada_em = models.DateTimeField('Atualizada em', auto_now=True)

    class Meta:
        ordering = ['-publicada_em', '-criada_em']
        verbose_name = 'Receita'
        verbose_name_plural = 'Receitas'

    def __str__(self) -> str:
        return self.titulo


class Avaliacao(models.Model):
    receita = models.ForeignKey(
        Receita,
        on_delete=models.CASCADE,
        related_name='avaliacoes',
        verbose_name='Receita',
    )
    usuario = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='avaliacoes',
        verbose_name='Usuário',
    )
    nota = models.PositiveSmallIntegerField(
        'Nota',
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    comentario = models.TextField('Comentário', blank=True, default='')
    criada_em = models.DateTimeField('Criada em', auto_now_add=True)

    class Meta:
        ordering = ['-criada_em']
        verbose_name = 'Avaliação'
        verbose_name_plural = 'Avaliações'
        constraints = [
            models.UniqueConstraint(
                fields=['receita', 'usuario'],
                name='unique_avaliacao_receita_usuario',
            ),
        ]

    def __str__(self) -> str:
        nome = self.usuario.get_full_name().strip() or self.usuario.username
        return f'{nome} - {self.receita.titulo} ({self.nota}/5)'


class Favorito(models.Model):
    receita = models.ForeignKey(
        Receita,
        on_delete=models.CASCADE,
        related_name='favoritos',
        verbose_name='Receita',
    )
    usuario = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='favoritos',
        verbose_name='Usuário',
    )
    criado_em = models.DateTimeField('Criado em', auto_now_add=True)

    class Meta:
        ordering = ['-criado_em']
        verbose_name = 'Favorito'
        verbose_name_plural = 'Favoritos'
        constraints = [
            models.UniqueConstraint(
                fields=['receita', 'usuario'],
                name='unique_favorito_receita_usuario',
            ),
        ]

    def __str__(self) -> str:
        nome = self.usuario.get_full_name().strip() or self.usuario.username
        return f'{nome} favoritou {self.receita.titulo}'
