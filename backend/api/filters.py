from django.db.models import F
import django_filters
from rest_framework.filters import OrderingFilter

from .models import Receita


class ReceitaFilter(django_filters.FilterSet):
    categoria = django_filters.NumberFilter(field_name='categoria_id')
    dificuldade = django_filters.ChoiceFilter(choices=Receita.Dificuldade.choices)
    tempo_max = django_filters.NumberFilter(
        field_name='tempo_preparo',
        lookup_expr='lte',
    )
    status = django_filters.ChoiceFilter(choices=Receita.Status.choices)
    autor = django_filters.NumberFilter(field_name='autor_id')

    class Meta:
        model = Receita
        fields = ['categoria', 'dificuldade', 'tempo_max', 'status', 'autor']


class NullsLastOrderingFilter(OrderingFilter):
    """OrderingFilter que mantém valores nulos por último e garante desempate determinístico."""

    nullable_fields = {'nota_media', 'publicada_em', 'enviada_em'}

    def filter_queryset(self, request, queryset, view):
        ordering = self.get_ordering(request, queryset, view)
        if not ordering:
            return queryset

        expressions = []
        for field in ordering:
            if isinstance(field, str):
                desc = field.startswith('-')
                raw_name = field[1:] if desc else field
                if raw_name in self.nullable_fields:
                    expr = (
                        F(raw_name).desc(nulls_last=True)
                        if desc
                        else F(raw_name).asc(nulls_last=True)
                    )
                    expressions.append(expr)
                    continue
            expressions.append(field)

        expressions.append('-id')
        return queryset.order_by(*expressions)
