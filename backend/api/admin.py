from django.contrib import admin

from .models import Avaliacao, Categoria, Favorito, Receita


@admin.register(Categoria)
class CategoriaAdmin(admin.ModelAdmin):
    list_display = ('id', 'nome')
    search_fields = ('nome',)
    ordering = ('nome',)


@admin.register(Receita)
class ReceitaAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'titulo',
        'categoria',
        'autor',
        'dificuldade',
        'tempo_preparo',
        'status',
        'publicada_em',
    )
    list_filter = ('status', 'dificuldade', 'categoria')
    search_fields = ('titulo', 'resumo', 'ingredientes', 'autor__first_name', 'autor__email')
    readonly_fields = ('criada_em', 'atualizada_em')
    autocomplete_fields = ('categoria',)


@admin.register(Avaliacao)
class AvaliacaoAdmin(admin.ModelAdmin):
    list_display = ('id', 'receita', 'usuario', 'nota', 'criada_em')
    list_filter = ('nota',)
    search_fields = ('receita__titulo', 'usuario__first_name', 'usuario__email', 'comentario')
    readonly_fields = ('criada_em',)


@admin.register(Favorito)
class FavoritoAdmin(admin.ModelAdmin):
    list_display = ('id', 'receita', 'usuario', 'criado_em')
    search_fields = ('receita__titulo', 'usuario__first_name', 'usuario__email')
    readonly_fields = ('criado_em',)
