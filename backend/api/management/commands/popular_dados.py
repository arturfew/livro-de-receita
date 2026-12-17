from datetime import timedelta
from io import BytesIO
from pathlib import Path

from django.contrib.auth.models import User
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.utils.text import slugify
from PIL import Image, ImageDraw

from api.models import Avaliacao, Categoria, Favorito, Receita

CORES_CATEGORIA = {
    'Massas': ((217, 119, 6), (254, 243, 199)),
    'Doces': ((190, 24, 93), (252, 231, 243)),
    'Veganas': ((21, 128, 61), (220, 252, 231)),
    'Carnes': ((153, 27, 27), (254, 226, 226)),
    'Saladas': ((15, 118, 110), (204, 251, 241)),
    'Cafés e Lanches': ((120, 53, 15), (254, 243, 199)),
}


SEED_IMAGES_DIR = Path(__file__).resolve().parent / 'seed_images'


def gerar_imagem_receita(titulo: str, categoria: str) -> ContentFile:
    primaria, secundaria = CORES_CATEGORIA.get(categoria, ((55, 65, 81), (243, 244, 246)))
    img = Image.new('RGB', (800, 600), color=secundaria)
    draw = ImageDraw.Draw(img)

    # Faixas decorativas de fallback caso a foto de seed não esteja disponível
    draw.rectangle([0, 0, 800, 140], fill=primaria)
    draw.ellipse([270, 185, 530, 445], fill=primaria, outline=(255, 255, 255), width=8)
    draw.ellipse([325, 240, 475, 390], fill=secundaria)
    draw.rectangle([0, 520, 800, 600], fill=primaria)

    buffer = BytesIO()
    img.save(buffer, format='JPEG', quality=88)
    nome_arquivo = f'{slugify(titulo)}.jpg'
    return ContentFile(buffer.getvalue(), name=nome_arquivo)


def obter_imagem_receita(titulo: str, categoria: str) -> ContentFile:
    nome_arquivo = f'{slugify(titulo)}.jpg'
    caminho_seed = SEED_IMAGES_DIR / nome_arquivo
    if caminho_seed.is_file():
        return ContentFile(caminho_seed.read_bytes(), name=nome_arquivo)
    return gerar_imagem_receita(titulo, categoria)


class Command(BaseCommand):
    help = 'Popula o banco com usuários, 6 categorias, 15 receitas com fotos, avaliações e favoritos.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--limpar',
            action='store_true',
            help='Remove receitas, categorias, avaliações e favoritos existentes antes de popular.',
        )
        parser.add_argument(
            '--atualizar-fotos',
            action='store_true',
            help='Substitui as fotos das receitas de exemplo pelas imagens atuais em seed_images.',
        )

    def handle(self, *args, **options):
        if options['limpar']:
            Favorito.objects.all().delete()
            Avaliacao.objects.all().delete()
            Receita.objects.all().delete()
            Categoria.objects.all().delete()
            self.stdout.write(self.style.WARNING('Dados de domínio removidos.'))

        # 1 administrador + 3 cozinheiros
        admin_user, _ = User.objects.get_or_create(
            username='admin@receitas.com',
            defaults={
                'email': 'admin@receitas.com',
                'first_name': 'Administrador',
                'is_staff': True,
                'is_superuser': True,
            },
        )
        admin_user.set_password('Admin@2026')
        admin_user.is_staff = True
        admin_user.is_superuser = True
        admin_user.save()

        autores_spec = [
            ('ana@receitas.com', 'Ana Paula Silva', 'Cozinha@2026'),
            ('bruno@receitas.com', 'Bruno Oliveira', 'Cozinha@2026'),
            ('carla@receitas.com', 'Carla Mendes', 'Cozinha@2026'),
        ]
        autores = {}
        for email, nome, senha in autores_spec:
            user, _ = User.objects.get_or_create(
                username=email,
                defaults={
                    'email': email,
                    'first_name': nome,
                    'is_staff': False,
                    'is_superuser': False,
                },
            )
            user.first_name = nome
            user.email = email
            user.set_password(senha)
            user.save()
            autores[email] = user

        # 6 categorias
        nomes_categorias = [
            'Massas',
            'Doces',
            'Veganas',
            'Carnes',
            'Saladas',
            'Cafés e Lanches',
        ]
        categorias = {}
        for nome in nomes_categorias:
            cat, _ = Categoria.objects.get_or_create(nome=nome)
            categorias[nome] = cat

        agora = timezone.now()

        # 15 receitas com fotos de 3 autores em todos os status
        receitas_spec = [
            # 10 publicadas
            {
                'autor': 'ana@receitas.com',
                'titulo': 'Bolo de Banana com Aveia e Canela',
                'categoria': 'Doces',
                'resumo': 'Bolo fofinho de banana madura, sem farinha branca e perfeito para o café da tarde.',
                'ingredientes': (
                    '4 bananas nanicas maduras\n'
                    '3 ovos\n'
                    '1/2 xícara de óleo vegetal\n'
                    '2 xícaras de aveia em flocos finos\n'
                    '1 colher de sopa de canela em pó\n'
                    '1 colher de sopa de fermento químico'
                ),
                'modo_preparo': (
                    'Bata as bananas, os ovos e o óleo no liquidificador até ficar homogêneo. '
                    'Misture a aveia e a canela em uma tigela, incorpore o fermento por último e asse a 180 °C por 35 minutos.'
                ),
                'tempo_preparo': 45,
                'porcoes': 10,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=15),
                'publicada_em': agora - timedelta(days=14),
            },
            {
                'autor': 'ana@receitas.com',
                'titulo': 'Lasanha Bolonhesa Tradicional',
                'categoria': 'Massas',
                'resumo': 'Camadas generosas de molho bolonhesa encorpado, molho branco cremoso e queijo gratinado.',
                'ingredientes': (
                    '500g de massa fresca para lasanha\n'
                    '600g de carne moída\n'
                    '2 latas de tomate pelado\n'
                    '1 cebola picada\n'
                    '3 dentes de alho\n'
                    '400g de queijo muçarela fatiado\n'
                    '500ml de molho bechamel'
                ),
                'modo_preparo': (
                    'Refogue cebola, alho e carne moída até dourar, junte o tomate pelado e cozinhe por 25 minutos. '
                    'Monte camadas alternadas de molho, massa, bechamel e queijo. Leve ao forno a 200 °C por 35 minutos.'
                ),
                'tempo_preparo': 75,
                'porcoes': 8,
                'dificuldade': Receita.Dificuldade.MEDIA,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=13),
                'publicada_em': agora - timedelta(days=12),
            },
            {
                'autor': 'ana@receitas.com',
                'titulo': 'Salada Mediterrânea com Grão-de-Bico',
                'categoria': 'Saladas',
                'resumo': 'Salada refrescante com pepino, tomate cereja, grão-de-bico cozido e azeite com limão.',
                'ingredientes': (
                    '2 xícaras de grão-de-bico cozido\n'
                    '1 pepino japonês em cubos\n'
                    '200g de tomate cereja\n'
                    '1/2 cebola roxa fatiada\n'
                    '100g de azeitonas pretas\n'
                    'Suco de 1 limão siciliano\n'
                    '3 colheres de sopa de azeite extravirgem'
                ),
                'modo_preparo': (
                    'Misture todos os legumes e o grão-de-bico em uma saladeira. '
                    'Tempere com azeite, suco de limão, sal, orégano e sirva gelada.'
                ),
                'tempo_preparo': 15,
                'porcoes': 4,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=11),
                'publicada_em': agora - timedelta(days=10),
            },
            {
                'autor': 'bruno@receitas.com',
                'titulo': 'Nhoque de Batata-Doce ao Molho Pesto',
                'categoria': 'Massas',
                'resumo': 'Nhoque artesanal leve servido com pesto fresco de manjericão e castanha-de-caju.',
                'ingredientes': (
                    '800g de batata-doce cozida e espremida\n'
                    '1 xícara de farinha de trigo\n'
                    '1 gema\n'
                    '2 xícaras de folhas de manjericão fresco\n'
                    '1/2 xícara de castanha-de-caju\n'
                    '1/2 xícara de azeite extravirgem'
                ),
                'modo_preparo': (
                    'Misture a batata-doce morna, a gema, sal e a farinha até dar ponto. '
                    'Modele os rolinhos, corte e cozinhe em água fervente até subirem. '
                    'Sirva com o pesto batido no processador.'
                ),
                'tempo_preparo': 50,
                'porcoes': 4,
                'dificuldade': Receita.Dificuldade.MEDIA,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=10),
                'publicada_em': agora - timedelta(days=9),
            },
            {
                'autor': 'bruno@receitas.com',
                'titulo': 'Costelinha Suína ao Molho Barbecue Caseiro',
                'categoria': 'Carnes',
                'resumo': 'Costelinha assada lentamente até desmanchar, finalizada com molho barbecue defumado.',
                'ingredientes': (
                    '1,2kg de costelinha suína\n'
                    '2 colheres de sopa de páprica defumada\n'
                    '1 colher de sopa de açúcar mascavo\n'
                    '1 xícara de molho barbecue caseiro\n'
                    'Sal e pimenta-do-reino a gosto'
                ),
                'modo_preparo': (
                    'Tempere a costelinha com sal, pimenta, páprica e açúcar mascavo. '
                    'Envolva em papel-alumínio e asse a 160 °C por 2 horas. '
                    'Retire o papel, pincele o barbecue e asse por mais 20 minutos.'
                ),
                'tempo_preparo': 150,
                'porcoes': 6,
                'dificuldade': Receita.Dificuldade.DIFICIL,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=9),
                'publicada_em': agora - timedelta(days=8),
            },
            {
                'autor': 'bruno@receitas.com',
                'titulo': 'Strogonoff de Carne Cremoso',
                'categoria': 'Carnes',
                'resumo': 'Clássico strogonoff de alcatra com champignon, mostarda e creme de leite.',
                'ingredientes': (
                    '600g de alcatra em tiras\n'
                    '200g de champignon fatiado\n'
                    '1 cebola picada\n'
                    '2 colheres de sopa de extrato de tomate\n'
                    '1 colher de sopa de mostarda\n'
                    '1 caixa de creme de leite'
                ),
                'modo_preparo': (
                    'Sele a carne em fogo alto em pequenas porções. Refogue a cebola e os cogumelos, '
                    'volte a carne, adicione extrato de tomate e mostarda e finalize com o creme de leite em fogo baixo.'
                ),
                'tempo_preparo': 30,
                'porcoes': 4,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=8),
                'publicada_em': agora - timedelta(days=7),
            },
            {
                'autor': 'carla@receitas.com',
                'titulo': 'Moqueca Vegana de Banana-da-Terra',
                'categoria': 'Veganas',
                'resumo': 'Moqueca aromática feita com banana-da-terra dourada, leite de coco, pimentões e dendê.',
                'ingredientes': (
                    '3 bananas-da-terra maduras mas firmes\n'
                    '400ml de leite de coco\n'
                    '1 pimentão vermelho em rodelas\n'
                    '1 pimentão amarelo em rodelas\n'
                    '2 tomates maduros\n'
                    '2 colheres de sopa de azeite de dendê\n'
                    'Coentro fresco picado'
                ),
                'modo_preparo': (
                    'Doure rapidamente as rodelas de banana-da-terra. Em panela de barro, monte camadas de pimentões, '
                    'tomate e banana, regue com leite de coco e dendê e cozinhe por 20 minutos em fogo baixo.'
                ),
                'tempo_preparo': 40,
                'porcoes': 4,
                'dificuldade': Receita.Dificuldade.MEDIA,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=7),
                'publicada_em': agora - timedelta(days=6),
            },
            {
                'autor': 'carla@receitas.com',
                'titulo': 'Curry Cremoso de Lentilha Vermelha',
                'categoria': 'Veganas',
                'resumo': 'Prato reconfortante e rico em proteína vegetal com gengibre, cúrcuma e leite de coco.',
                'ingredientes': (
                    '1 e 1/2 xícara de lentilha vermelha\n'
                    '1 cebola picada\n'
                    '1 colher de sopa de gengibre ralado\n'
                    '1 colher de sopa de curry em pó\n'
                    '200ml de leite de coco\n'
                    '400ml de caldo de legumes'
                ),
                'modo_preparo': (
                    'Refogue cebola, alho, gengibre e curry. Adicione a lentilha lavada e o caldo de legumes, '
                    'cozinhe por 18 minutos e finalize com leite de coco e suco de limão.'
                ),
                'tempo_preparo': 30,
                'porcoes': 4,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=6),
                'publicada_em': agora - timedelta(days=5),
            },
            {
                'autor': 'carla@receitas.com',
                'titulo': 'Panqueca Americana de Banana e Mel',
                'categoria': 'Cafés e Lanches',
                'resumo': 'Panquecas altas e macias prontas em 15 minutos para um café da manhã especial.',
                'ingredientes': (
                    '2 bananas maduras amassadas\n'
                    '2 ovos\n'
                    '1 xícara de farinha de trigo\n'
                    '1/2 xícara de leite\n'
                    '1 colher de chá de fermento químico\n'
                    'Mel para servir'
                ),
                'modo_preparo': (
                    'Misture todos os ingredientes até obter uma massa lisa. '
                    'Asse pequenas conchas em frigideira antiaderente untada até dourar dos dois lados.'
                ),
                'tempo_preparo': 15,
                'porcoes': 3,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=5),
                'publicada_em': agora - timedelta(days=4),
            },
            {
                'autor': 'ana@receitas.com',
                'titulo': 'Pudim de Leite Condensado Sem Furinhos',
                'categoria': 'Doces',
                'resumo': 'Sobremesa clássica brasileira com calda dourada de caramelo e textura aveludada.',
                'ingredientes': (
                    '1 lata de leite condensado\n'
                    '1 medida da lata de leite integral\n'
                    '3 ovos inteiros\n'
                    '1 xícara de açúcar para a calda\n'
                    '1/2 xícara de água quente'
                ),
                'modo_preparo': (
                    'Faça o caramelo na forma e deixe esfriar. Misture leite condensado, leite e ovos peneirados sem bater demais. '
                    'Asse em banho-maria coberto com papel-alumínio a 160 °C por 1h15 e gele por 6 horas.'
                ),
                'tempo_preparo': 90,
                'porcoes': 10,
                'dificuldade': Receita.Dificuldade.MEDIA,
                'status': Receita.Status.PUBLICADA,
                'enviada_em': agora - timedelta(days=4),
                'publicada_em': agora - timedelta(days=3),
            },
            # 2 em_analise
            {
                'autor': 'bruno@receitas.com',
                'titulo': 'Pão de Queijo Mineiro de Frigideira',
                'categoria': 'Cafés e Lanches',
                'resumo': 'Versão rápida com polvilho azedo e queijo meia-cura que fica pronta em minutos.',
                'ingredientes': (
                    '1 ovo\n'
                    '3 colheres de sopa de polvilho azedo\n'
                    '2 colheres de sopa de requeijão\n'
                    '40g de queijo meia-cura ralado\n'
                    '1 pitada de sal'
                ),
                'modo_preparo': (
                    'Misture tudo em uma tigela e despeje em frigideira pequena em fogo baixo tampada. '
                    'Vire assim que firmar e doure o outro lado.'
                ),
                'tempo_preparo': 12,
                'porcoes': 2,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.EM_ANALISE,
                'enviada_em': agora - timedelta(days=2, hours=4),
                'publicada_em': None,
            },
            {
                'autor': 'carla@receitas.com',
                'titulo': 'Salada Caesar Crocante com Tofu Grelhado',
                'categoria': 'Saladas',
                'resumo': 'Alface romana fresca, croutons caseiros de alho e cubos de tofu bem dourados.',
                'ingredientes': (
                    '1 pé de alface romana\n'
                    '250g de tofu firme em cubos\n'
                    '2 fatias de pão italiano em cubos\n'
                    '2 colheres de sopa de azeite\n'
                    '1 colher de sopa de mostarda dijon\n'
                    'Suco de 1/2 limão'
                ),
                'modo_preparo': (
                    'Asse os cubos de pão com azeite até ficarem crocantes e grelhe o tofu temperado. '
                    'Monte sobre as folhas de alface e regue com o molho.'
                ),
                'tempo_preparo': 25,
                'porcoes': 2,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.EM_ANALISE,
                'enviada_em': agora - timedelta(days=1, hours=2),
                'publicada_em': None,
            },
            # 2 rascunho
            {
                'autor': 'ana@receitas.com',
                'titulo': 'Torta Holandesa com Ganache Meio Amargo',
                'categoria': 'Doces',
                'resumo': 'Base crocante de biscoito, creme leve de baunilha e cobertura brilhante de chocolate.',
                'ingredientes': (
                    '200g de biscoito maisena\n'
                    '100g de manteiga derretida\n'
                    '200g de chocolate meio amargo\n'
                    '300ml de creme de leite fresco\n'
                    '1 pacote de biscoito calipso'
                ),
                'modo_preparo': (
                    'Forre o fundo da forma com a farofa de biscoito e manteiga, distribua o creme gelado '
                    'e finalize com a ganache de chocolate meio amargo.'
                ),
                'tempo_preparo': 55,
                'porcoes': 10,
                'dificuldade': Receita.Dificuldade.MEDIA,
                'status': Receita.Status.RASCUNHO,
                'enviada_em': None,
                'publicada_em': None,
            },
            {
                'autor': 'carla@receitas.com',
                'titulo': 'Hambúrguer Vegano de Feijão-Preto e Cogumelos',
                'categoria': 'Veganas',
                'resumo': 'Hambúrguer suculento que não desmancha na chapa, cheio de sabor umami.',
                'ingredientes': (
                    '2 xícaras de feijão-preto cozido e escorrido\n'
                    '150g de cogumelos paris picados\n'
                    '1/2 xícara de aveia em flocos\n'
                    '1 colher de sopa de shoyu\n'
                    'Páprica defumada e cominho'
                ),
                'modo_preparo': (
                    'Refogue os cogumelos, amasse o feijão grosseiramente e misture com aveia e temperos. '
                    'Modele os discos e grelhe por 4 minutos de cada lado.'
                ),
                'tempo_preparo': 35,
                'porcoes': 4,
                'dificuldade': Receita.Dificuldade.MEDIA,
                'status': Receita.Status.RASCUNHO,
                'enviada_em': None,
                'publicada_em': None,
            },
            # 1 rejeitada (com motivo)
            {
                'autor': 'bruno@receitas.com',
                'titulo': 'Espaguete Alho e Óleo Especial',
                'categoria': 'Massas',
                'resumo': 'Massa rápida com lâminas douradas de alho, pimenta calabresa e salsinha.',
                'ingredientes': (
                    'Macarrão espaguete\n'
                    'Alho fatiado\n'
                    'Azeite\n'
                    'Salsinha'
                ),
                'modo_preparo': 'Cozinhe o macarrão e misture com o alho dourado no azeite.',
                'tempo_preparo': 20,
                'porcoes': 2,
                'dificuldade': Receita.Dificuldade.FACIL,
                'status': Receita.Status.REJEITADA,
                'motivo_rejeicao': (
                    'Faltam as quantidades exatas dos ingredientes e detalhes do ponto de cozimento '
                    'no modo de preparo. Ajuste esses pontos e envie novamente.'
                ),
                'enviada_em': agora - timedelta(days=3),
                'publicada_em': None,
            },
        ]

        atualizar_fotos = options['atualizar_fotos']
        receitas_por_titulo = {}
        for item in receitas_spec:
            receita, created = Receita.objects.get_or_create(
                titulo=item['titulo'],
                defaults={
                    'autor': autores[item['autor']],
                    'categoria': categorias[item['categoria']],
                    'resumo': item['resumo'],
                    'ingredientes': item['ingredientes'],
                    'modo_preparo': item['modo_preparo'],
                    'tempo_preparo': item['tempo_preparo'],
                    'porcoes': item['porcoes'],
                    'dificuldade': item['dificuldade'],
                    'status': item['status'],
                    'motivo_rejeicao': item.get('motivo_rejeicao', ''),
                    'enviada_em': item['enviada_em'],
                    'publicada_em': item['publicada_em'],
                },
            )
            if created or not receita.foto or atualizar_fotos:
                foto = obter_imagem_receita(item['titulo'], item['categoria'])
                if receita.foto:
                    receita.foto.delete(save=False)
                receita.foto.save(foto.name, foto, save=True)
            receitas_por_titulo[item['titulo']] = receita

        # Avaliações (sempre em receitas publicadas e nunca do próprio autor)
        avaliacoes_spec = [
            ('Bolo de Banana com Aveia e Canela', 'bruno@receitas.com', 5, 'Ficou super fofinho e nada enjoativo!'),
            ('Bolo de Banana com Aveia e Canela', 'carla@receitas.com', 5, 'Faço toda semana, receita perfeita.'),
            ('Lasanha Bolonhesa Tradicional', 'bruno@receitas.com', 4, 'Muito saborosa, só coloquei um pouco menos de sal.'),
            ('Lasanha Bolonhesa Tradicional', 'carla@receitas.com', 5, 'Sucesso no almoço de domingo!'),
            ('Salada Mediterrânea com Grão-de-Bico', 'bruno@receitas.com', 4, 'Leve e muito prática para o dia a dia.'),
            ('Nhoque de Batata-Doce ao Molho Pesto', 'ana@receitas.com', 5, 'O pesto com castanha-de-caju ficou incrível.'),
            ('Nhoque de Batata-Doce ao Molho Pesto', 'carla@receitas.com', 4, 'Massa bem macia, recomendo.'),
            ('Costelinha Suína ao Molho Barbecue Caseiro', 'ana@receitas.com', 5, 'Desmanchou no garfo! Vale o tempo no forno.'),
            ('Strogonoff de Carne Cremoso', 'carla@receitas.com', 4, 'Rápido e muito cremoso.'),
            ('Moqueca Vegana de Banana-da-Terra', 'ana@receitas.com', 5, 'Surpreendente! Todo mundo repetiu.'),
            ('Moqueca Vegana de Banana-da-Terra', 'bruno@receitas.com', 5, 'Nem parece vegana de tão saborosa.'),
            ('Curry Cremoso de Lentilha Vermelha', 'ana@receitas.com', 4, 'Muito aromático e fácil de fazer.'),
            ('Panqueca Americana de Banana e Mel', 'bruno@receitas.com', 3, 'Gostosa, mas achei que precisa de menos leite.'),
            ('Pudim de Leite Condensado Sem Furinhos', 'bruno@receitas.com', 5, 'Realmente saiu lisinho, sem nenhum furinho!'),
            ('Pudim de Leite Condensado Sem Furinhos', 'carla@receitas.com', 5, 'Melhor receita de pudim que já testei.'),
        ]
        for titulo, email, nota, comentario in avaliacoes_spec:
            Avaliacao.objects.get_or_create(
                receita=receitas_por_titulo[titulo],
                usuario=autores[email],
                defaults={'nota': nota, 'comentario': comentario},
            )

        # Favoritos
        favoritos_spec = [
            ('Bolo de Banana com Aveia e Canela', 'bruno@receitas.com'),
            ('Bolo de Banana com Aveia e Canela', 'carla@receitas.com'),
            ('Lasanha Bolonhesa Tradicional', 'carla@receitas.com'),
            ('Nhoque de Batata-Doce ao Molho Pesto', 'ana@receitas.com'),
            ('Costelinha Suína ao Molho Barbecue Caseiro', 'ana@receitas.com'),
            ('Moqueca Vegana de Banana-da-Terra', 'ana@receitas.com'),
            ('Moqueca Vegana de Banana-da-Terra', 'bruno@receitas.com'),
            ('Pudim de Leite Condensado Sem Furinhos', 'bruno@receitas.com'),
            ('Pudim de Leite Condensado Sem Furinhos', 'carla@receitas.com'),
            ('Curry Cremoso de Lentilha Vermelha', 'ana@receitas.com'),
        ]
        for titulo, email in favoritos_spec:
            Favorito.objects.get_or_create(
                receita=receitas_por_titulo[titulo],
                usuario=autores[email],
            )

        self.stdout.write(
            self.style.SUCCESS(
                f'Dados populados com sucesso: '
                f'{Categoria.objects.count()} categorias, '
                f'{Receita.objects.count()} receitas, '
                f'{Avaliacao.objects.count()} avaliações, '
                f'{Favorito.objects.count()} favoritos.'
            )
        )
