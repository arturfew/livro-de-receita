from datetime import timedelta
from io import BytesIO
import shutil
import tempfile

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Avaliacao, Categoria, Favorito, Receita


def criar_imagem_teste(nome: str = 'foto.jpg') -> SimpleUploadedFile:
    buffer = BytesIO()
    img = Image.new('RGB', (100, 100), color=(200, 100, 50))
    img.save(buffer, format='JPEG')
    return SimpleUploadedFile(nome, buffer.getvalue(), content_type='image/jpeg')


class BaseAPITestCase(APITestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._temp_media = tempfile.mkdtemp(prefix='receitas_test_media_')
        cls._media_override = override_settings(MEDIA_ROOT=cls._temp_media)
        cls._media_override.enable()

    @classmethod
    def tearDownClass(cls):
        cls._media_override.disable()
        shutil.rmtree(cls._temp_media, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin@teste.com',
            email='admin@teste.com',
            password='SenhaForte@2026',
            first_name='Admin Chefe',
            is_staff=True,
            is_superuser=True,
        )
        self.ana = User.objects.create_user(
            username='ana@teste.com',
            email='ana@teste.com',
            password='SenhaForte@2026',
            first_name='Ana Silva',
        )
        self.bruno = User.objects.create_user(
            username='bruno@teste.com',
            email='bruno@teste.com',
            password='SenhaForte@2026',
            first_name='Bruno Souza',
        )
        self.carla = User.objects.create_user(
            username='carla@teste.com',
            email='carla@teste.com',
            password='SenhaForte@2026',
            first_name='Carla Dias',
        )
        self.cat_doces = Categoria.objects.create(nome='Doces')
        self.cat_massas = Categoria.objects.create(nome='Massas')

    def autenticar(self, user: User):
        self.client.force_authenticate(user=user)

    def desautenticar(self):
        self.client.force_authenticate(user=None)

    def criar_receita(self, autor=None, categoria=None, com_foto=True, **kwargs) -> Receita:
        dados = {
            'autor': autor or self.ana,
            'categoria': categoria or self.cat_doces,
            'titulo': 'Bolo Simples',
            'resumo': 'Um bolo delicioso e rápido.',
            'ingredientes': '3 ovos\n2 xícaras de farinha\n1 xícara de açúcar',
            'modo_preparo': 'Misture tudo e asse por 35 minutos.',
            'tempo_preparo': 40,
            'porcoes': 8,
            'dificuldade': Receita.Dificuldade.FACIL,
            'status': Receita.Status.RASCUNHO,
        }
        dados.update(kwargs)
        receita = Receita.objects.create(**dados)
        if com_foto and not receita.foto:
            receita.foto.save('receita.jpg', criar_imagem_teste('receita.jpg'), save=True)
        return receita


class AutenticacaoTests(BaseAPITestCase):
    def test_cadastro_login_renovar_perfil_alterar_senha(self):
        # Cadastro (tenta enviar is_staff=True, deve ser ignorado)
        resp = self.client.post(
            '/api/auth/cadastro/',
            {
                'nome': 'Diego Costa',
                'email': 'Diego@Teste.com',
                'senha': 'SenhaSegura@2026',
                'is_staff': True,
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['nome'], 'Diego Costa')
        self.assertEqual(resp.data['email'], 'diego@teste.com')
        self.assertFalse(resp.data['is_staff'])

        user = User.objects.get(username='diego@teste.com')
        self.assertFalse(user.is_staff)

        # E-mail repetido (case-insensitive)
        resp_dup = self.client.post(
            '/api/auth/cadastro/',
            {
                'nome': 'Outro Diego',
                'email': 'DIEGO@TESTE.COM',
                'senha': 'SenhaSegura@2026',
            },
            format='json',
        )
        self.assertEqual(resp_dup.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', resp_dup.data)

        # Senha fraca rejeitada pelos validadores do Django
        resp_fraca = self.client.post(
            '/api/auth/cadastro/',
            {
                'nome': 'Eva',
                'email': 'eva@teste.com',
                'senha': '123',
            },
            format='json',
        )
        self.assertEqual(resp_fraca.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('senha', resp_fraca.data)

        # Login (aceitando mesma variação de caixa)
        resp_login = self.client.post(
            '/api/auth/login/',
            {'username': 'Diego@Teste.com', 'password': 'SenhaSegura@2026'},
            format='json',
        )
        self.assertEqual(resp_login.status_code, status.HTTP_200_OK)
        self.assertIn('access', resp_login.data)
        self.assertIn('refresh', resp_login.data)

        # Renovar token
        resp_renovar = self.client.post(
            '/api/auth/renovar/',
            {'refresh': resp_login.data['refresh']},
            format='json',
        )
        self.assertEqual(resp_renovar.status_code, status.HTTP_200_OK)
        self.assertIn('access', resp_renovar.data)

        # GET /auth/eu/ sem token -> 401
        self.assertEqual(self.client.get('/api/auth/eu/').status_code, status.HTTP_401_UNAUTHORIZED)

        # GET /auth/eu/ com Bearer token
        headers = {'HTTP_AUTHORIZATION': f'Bearer {resp_renovar.data["access"]}'}
        resp_eu = self.client.get('/api/auth/eu/', **headers)
        self.assertEqual(resp_eu.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_eu.data['nome'], 'Diego Costa')
        self.assertEqual(resp_eu.data['email'], 'diego@teste.com')
        self.assertFalse(resp_eu.data['is_staff'])

        # PATCH /auth/eu/ altera apenas nome (ignora is_staff e email)
        resp_patch = self.client.patch(
            '/api/auth/eu/',
            {'nome': 'Diego Atualizado', 'is_staff': True, 'email': 'hacker@x.com'},
            format='json',
            **headers,
        )
        self.assertEqual(resp_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_patch.data['nome'], 'Diego Atualizado')
        self.assertEqual(resp_patch.data['email'], 'diego@teste.com')
        self.assertFalse(resp_patch.data['is_staff'])

        # Alterar senha com senha atual incorreta -> 400
        resp_err = self.client.post(
            '/api/auth/alterar-senha/',
            {'senha_atual': 'Errada@2026', 'nova_senha': 'NovaSenha@2026'},
            format='json',
            **headers,
        )
        self.assertEqual(resp_err.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('senha_atual', resp_err.data)

        # Alterar senha corretamente -> 204
        resp_ok = self.client.post(
            '/api/auth/alterar-senha/',
            {'senha_atual': 'SenhaSegura@2026', 'nova_senha': 'NovaSenha@2026'},
            format='json',
            **headers,
        )
        self.assertEqual(resp_ok.status_code, status.HTTP_204_NO_CONTENT)

        # Login com senha antiga falha e com nova funciona
        self.assertEqual(
            self.client.post(
                '/api/auth/login/',
                {'username': 'diego@teste.com', 'password': 'SenhaSegura@2026'},
                format='json',
            ).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(
                '/api/auth/login/',
                {'username': 'diego@teste.com', 'password': 'NovaSenha@2026'},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )


class CategoriaTests(BaseAPITestCase):
    def test_permissoes_e_contagem_publicadas_e_exclusao(self):
        self.criar_receita(categoria=self.cat_doces, status=Receita.Status.PUBLICADA)
        self.criar_receita(categoria=self.cat_doces, status=Receita.Status.RASCUNHO, titulo='Rascunho')

        # Leitura pública com total_receitas_publicadas
        resp = self.client.get('/api/categorias/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['count'], 2)
        por_nome = {c['nome']: c for c in resp.data['results']}
        self.assertEqual(por_nome['Doces']['total_receitas_publicadas'], 1)
        self.assertEqual(por_nome['Massas']['total_receitas_publicadas'], 0)

        # Escrita anônima -> 401
        self.assertEqual(
            self.client.post('/api/categorias/', {'nome': 'Veganas'}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Escrita por usuário comum -> 403
        self.autenticar(self.ana)
        self.assertEqual(
            self.client.post('/api/categorias/', {'nome': 'Veganas'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(
                f'/api/categorias/{self.cat_massas.id}/',
                {'nome': 'Massas Artesanais'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/categorias/{self.cat_massas.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Escrita por admin
        self.autenticar(self.admin)
        resp_create = self.client.post('/api/categorias/', {'nome': 'Veganas'}, format='json')
        self.assertEqual(resp_create.status_code, status.HTTP_201_CREATED)

        # Nome duplicado (case-insensitive) -> 400
        resp_dup = self.client.post('/api/categorias/', {'nome': 'veganas'}, format='json')
        self.assertEqual(resp_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Renomear categoria
        resp_patch = self.client.patch(
            f'/api/categorias/{self.cat_massas.id}/',
            {'nome': 'Massas Frescas'},
            format='json',
        )
        self.assertEqual(resp_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_patch.data['nome'], 'Massas Frescas')

        # Excluir categoria com receitas -> 400
        resp_del_com_receita = self.client.delete(f'/api/categorias/{self.cat_doces.id}/')
        self.assertEqual(resp_del_com_receita.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('detail', resp_del_com_receita.data)

        # Excluir categoria sem receitas -> 204
        resp_del_vazia = self.client.delete(f'/api/categorias/{self.cat_massas.id}/')
        self.assertEqual(resp_del_vazia.status_code, status.HTTP_204_NO_CONTENT)


class ReceitaVisibilidadePermissaoModeracaoTests(BaseAPITestCase):
    def test_visibilidade_por_perfil(self):
        r_pub = self.criar_receita(autor=self.ana, titulo='Publicada', status=Receita.Status.PUBLICADA)
        r_rasc = self.criar_receita(autor=self.ana, titulo='Rascunho', status=Receita.Status.RASCUNHO)
        r_analise = self.criar_receita(autor=self.ana, titulo='Analise', status=Receita.Status.EM_ANALISE)
        r_rej = self.criar_receita(autor=self.bruno, titulo='Rejeitada', status=Receita.Status.REJEITADA)

        # Visitante só vê publicada
        resp_anon = self.client.get('/api/receitas/')
        self.assertEqual([r['id'] for r in resp_anon.data['results']], [r_pub.id])
        self.assertEqual(self.client.get(f'/api/receitas/{r_rasc.id}/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get(f'/api/receitas/{r_analise.id}/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get(f'/api/receitas/{r_rej.id}/').status_code, status.HTTP_404_NOT_FOUND)

        # Ana vê publicadas + as próprias em qualquer status, mas não a rejeitada de Bruno
        self.autenticar(self.ana)
        resp_ana = self.client.get('/api/receitas/')
        ids_ana = {r['id'] for r in resp_ana.data['results']}
        self.assertEqual(ids_ana, {r_pub.id, r_rasc.id, r_analise.id})
        self.assertEqual(self.client.get(f'/api/receitas/{r_rej.id}/').status_code, status.HTTP_404_NOT_FOUND)

        # Admin vê todas
        self.autenticar(self.admin)
        resp_admin = self.client.get('/api/receitas/')
        ids_admin = {r['id'] for r in resp_admin.data['results']}
        self.assertEqual(ids_admin, {r_pub.id, r_rasc.id, r_analise.id, r_rej.id})

    def test_ciclo_de_vida_completo_e_upload_multipart(self):
        self.autenticar(self.ana)

        # Cria rascunho SEM foto (tentando forçar status=publicada e autor=bruno)
        resp = self.client.post(
            '/api/receitas/',
            {
                'titulo': 'Bolo de Cenoura',
                'categoria': self.cat_doces.id,
                'resumo': 'Bolo clássico com cobertura de chocolate.',
                'ingredientes': '3 cenouras\n3 ovos\n2 xícaras de farinha',
                'modo_preparo': 'Bata tudo e asse por 40 minutos.',
                'tempo_preparo': 50,
                'porcoes': 10,
                'dificuldade': 'facil',
                'status': 'publicada',
                'autor': self.bruno.id,
            },
            format='multipart',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        receita_id = resp.data['id']
        self.assertEqual(resp.data['autor'], self.ana.id)
        self.assertEqual(resp.data['autor_nome'], 'Ana Silva')
        self.assertEqual(resp.data['status'], 'rascunho')
        self.assertIsNone(resp.data['foto'])

        # Tentar enviar sem foto -> 400
        resp_sem_foto = self.client.post(f'/api/receitas/{receita_id}/enviar/')
        self.assertEqual(resp_sem_foto.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('detail', resp_sem_foto.data)

        # Enviar foto via PATCH multipart -> retorna URL completa
        resp_foto = self.client.patch(
            f'/api/receitas/{receita_id}/',
            {'foto': criar_imagem_teste('cenoura.jpg'), 'status': 'publicada'},
            format='multipart',
        )
        self.assertEqual(resp_foto.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_foto.data['status'], 'rascunho')
        self.assertTrue(resp_foto.data['foto'].startswith('http://testserver/media/receitas/'))

        # Admin não pode chamar enviar na receita da Ana -> 403
        self.autenticar(self.admin)
        self.assertEqual(
            self.client.post(f'/api/receitas/{receita_id}/enviar/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Admin não pode editar receita da Ana -> 403
        self.assertEqual(
            self.client.patch(
                f'/api/receitas/{receita_id}/',
                {'titulo': 'Alterado pelo admin'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Admin não pode publicar rascunho direto -> 400
        self.assertEqual(
            self.client.post(f'/api/receitas/{receita_id}/publicar/').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Ana envia para análise -> 200
        self.autenticar(self.ana)
        resp_enviar = self.client.post(f'/api/receitas/{receita_id}/enviar/')
        self.assertEqual(resp_enviar.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_enviar.data['status'], 'em_analise')
        self.assertIsNotNone(resp_enviar.data['enviada_em'])

        # Em análise: Ana NÃO pode editar nem excluir -> 403
        self.assertEqual(
            self.client.patch(f'/api/receitas/{receita_id}/', {'titulo': 'X'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/receitas/{receita_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Ana não pode publicar nem rejeitar -> 403
        self.assertEqual(
            self.client.post(f'/api/receitas/{receita_id}/publicar/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(f'/api/receitas/{receita_id}/rejeitar/', {'motivo': 'x'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin tenta rejeitar sem motivo -> 400
        self.autenticar(self.admin)
        self.assertEqual(
            self.client.post(f'/api/receitas/{receita_id}/rejeitar/', {'motivo': '   '}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Admin rejeita com motivo -> 200
        resp_rej = self.client.post(
            f'/api/receitas/{receita_id}/rejeitar/',
            {'motivo': 'Falta informar o tamanho da forma.'},
            format='json',
        )
        self.assertEqual(resp_rej.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_rej.data['status'], 'rejeitada')
        self.assertEqual(resp_rej.data['motivo_rejeicao'], 'Falta informar o tamanho da forma.')

        # Ana não pode enviar direto de rejeitada -> 400 (precisa editar primeiro)
        self.autenticar(self.ana)
        self.assertEqual(
            self.client.post(f'/api/receitas/{receita_id}/enviar/').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Ana edita receita rejeitada -> status volta a rascunho e motivo é limpo
        resp_edit = self.client.patch(
            f'/api/receitas/{receita_id}/',
            {'modo_preparo': 'Bata tudo e asse em forma de 24cm por 40 minutos.'},
            format='json',
        )
        self.assertEqual(resp_edit.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_edit.data['status'], 'rascunho')
        self.assertEqual(resp_edit.data['motivo_rejeicao'], '')

        # Ana envia novamente e Admin publica
        self.assertEqual(
            self.client.post(f'/api/receitas/{receita_id}/enviar/').status_code,
            status.HTTP_200_OK,
        )
        self.autenticar(self.admin)
        resp_pub = self.client.post(f'/api/receitas/{receita_id}/publicar/')
        self.assertEqual(resp_pub.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_pub.data['status'], 'publicada')
        self.assertIsNotNone(resp_pub.data['publicada_em'])

        # Publicada: Ana não pode editar nem excluir -> 403; Bruno não pode editar nem excluir -> 403
        self.autenticar(self.ana)
        self.assertEqual(
            self.client.patch(f'/api/receitas/{receita_id}/', {'titulo': 'Y'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/receitas/{receita_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.autenticar(self.bruno)
        self.assertEqual(
            self.client.patch(f'/api/receitas/{receita_id}/', {'titulo': 'Y'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/receitas/{receita_id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin pode excluir receita publicada -> 204
        self.autenticar(self.admin)
        self.assertEqual(
            self.client.delete(f'/api/receitas/{receita_id}/').status_code,
            status.HTTP_204_NO_CONTENT,
        )

    def test_autor_pode_excluir_rascunho_e_rejeitada(self):
        r_rasc = self.criar_receita(autor=self.ana, status=Receita.Status.RASCUNHO)
        r_rej = self.criar_receita(autor=self.ana, status=Receita.Status.REJEITADA)

        self.autenticar(self.ana)
        self.assertEqual(self.client.delete(f'/api/receitas/{r_rasc.id}/').status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(self.client.delete(f'/api/receitas/{r_rej.id}/').status_code, status.HTTP_204_NO_CONTENT)


class FavoritosEAvaliacoesTests(BaseAPITestCase):
    def test_favoritar_desfavoritar_e_listar_favoritas(self):
        r_pub = self.criar_receita(autor=self.ana, status=Receita.Status.PUBLICADA, titulo='Receita Pub')
        r_rasc = self.criar_receita(autor=self.ana, status=Receita.Status.RASCUNHO, titulo='Receita Rasc')

        # Anônimo -> 401
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/favoritar/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(self.client.get('/api/receitas/favoritas/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Não pode favoritar rascunho -> 400
        self.autenticar(self.ana)
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_rasc.id}/favoritar/').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Bruno favorita (idempotente: duas chamadas retornam 204)
        self.autenticar(self.bruno)
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/favoritar/').status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/favoritar/').status_code,
            status.HTTP_204_NO_CONTENT,
        )

        # Detalhe mostra favoritada=True para Bruno e total_favoritos=1
        resp_bruno = self.client.get(f'/api/receitas/{r_pub.id}/')
        self.assertTrue(resp_bruno.data['favoritada'])
        self.assertEqual(resp_bruno.data['total_favoritos'], 1)

        # Lista /receitas/favoritas/ de Bruno contém r_pub
        resp_favs = self.client.get('/api/receitas/favoritas/')
        self.assertEqual(resp_favs.status_code, status.HTTP_200_OK)
        self.assertEqual([r['id'] for r in resp_favs.data['results']], [r_pub.id])

        # Para Carla, favoritada=False
        self.autenticar(self.carla)
        resp_carla = self.client.get(f'/api/receitas/{r_pub.id}/')
        self.assertFalse(resp_carla.data['favoritada'])
        self.assertEqual(resp_carla.data['total_favoritos'], 1)

        # Bruno desfavorita -> 204
        self.autenticar(self.bruno)
        self.assertEqual(
            self.client.delete(f'/api/receitas/{r_pub.id}/favoritar/').status_code,
            status.HTTP_204_NO_CONTENT,
        )
        resp_bruno_apos = self.client.get(f'/api/receitas/{r_pub.id}/')
        self.assertFalse(resp_bruno_apos.data['favoritada'])
        self.assertEqual(resp_bruno_apos.data['total_favoritos'], 0)

    def test_avaliacoes_regras_e_nota_media_sem_duplicacao_com_favoritos(self):
        r_pub = self.criar_receita(autor=self.ana, status=Receita.Status.PUBLICADA)
        r_rasc = self.criar_receita(autor=self.ana, status=Receita.Status.RASCUNHO)

        # Adiciona 3 favoritos para garantir que não distorcem nota_media nem total_avaliacoes
        Favorito.objects.create(receita=r_pub, usuario=self.ana)
        Favorito.objects.create(receita=r_pub, usuario=self.bruno)
        Favorito.objects.create(receita=r_pub, usuario=self.carla)

        # Anônimo lê avaliações (paginado) -> 200; tenta postar -> 401
        resp_list = self.client.get(f'/api/receitas/{r_pub.id}/avaliacoes/')
        self.assertEqual(resp_list.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_list.data['count'], 0)
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/avaliacoes/', {'nota': 5}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Autor não pode avaliar própria receita -> 400
        self.autenticar(self.ana)
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/avaliacoes/', {'nota': 5}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        # Não pode avaliar receita não publicada -> 400
        self.autenticar(self.admin)
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_rasc.id}/avaliacoes/', {'nota': 5}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Bruno avalia com nota inválida -> 400
        self.autenticar(self.bruno)
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/avaliacoes/', {'nota': 6}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/avaliacoes/', {'nota': 0}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Bruno avalia com nota 5
        resp_av1 = self.client.post(
            f'/api/receitas/{r_pub.id}/avaliacoes/',
            {'nota': 5, 'comentario': 'Excelente!'},
            format='json',
        )
        self.assertEqual(resp_av1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp_av1.data['usuario'], self.bruno.id)
        self.assertEqual(resp_av1.data['usuario_nome'], 'Bruno Souza')

        # Bruno tenta avaliar de novo -> 400
        self.assertEqual(
            self.client.post(f'/api/receitas/{r_pub.id}/avaliacoes/', {'nota': 4}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Carla avalia com nota 4 sem comentário
        self.autenticar(self.carla)
        resp_av2 = self.client.post(
            f'/api/receitas/{r_pub.id}/avaliacoes/',
            {'nota': 4},
            format='json',
        )
        self.assertEqual(resp_av2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp_av2.data['comentario'], '')

        # Verifica nota_media=4.5, total_avaliacoes=2, total_favoritos=3
        self.desautenticar()
        resp_detalhe = self.client.get(f'/api/receitas/{r_pub.id}/')
        self.assertEqual(resp_detalhe.data['nota_media'], 4.5)
        self.assertEqual(resp_detalhe.data['total_avaliacoes'], 2)
        self.assertEqual(resp_detalhe.data['total_favoritos'], 3)


class FiltrosBuscaOrdenacaoPaginacaoTests(BaseAPITestCase):
    def test_filtros_busca_ordenacao_e_minhas(self):
        agora = timezone.now()
        r1 = self.criar_receita(
            autor=self.ana,
            categoria=self.cat_doces,
            titulo='Torta de Morango',
            ingredientes='morango\nbanana\nleite condensado',
            tempo_preparo=60,
            dificuldade=Receita.Dificuldade.DIFICIL,
            status=Receita.Status.PUBLICADA,
            publicada_em=agora - timedelta(days=3),
        )
        r2 = self.criar_receita(
            autor=self.bruno,
            categoria=self.cat_massas,
            titulo='Penne Rápido',
            ingredientes='macarrão\ntomate\nmanjericão',
            tempo_preparo=20,
            dificuldade=Receita.Dificuldade.FACIL,
            status=Receita.Status.PUBLICADA,
            publicada_em=agora - timedelta(days=1),
        )
        r3 = self.criar_receita(
            autor=self.ana,
            categoria=self.cat_doces,
            titulo='Mousse Sem Avaliacao',
            ingredientes='maracujá\ncreme de leite',
            tempo_preparo=15,
            dificuldade=Receita.Dificuldade.FACIL,
            status=Receita.Status.PUBLICADA,
            publicada_em=agora - timedelta(days=2),
        )
        r_ana_rasc = self.criar_receita(
            autor=self.ana,
            titulo='Rascunho Ana',
            status=Receita.Status.RASCUNHO,
        )
        r_analise_antiga = self.criar_receita(
            autor=self.ana,
            titulo='Analise Antiga',
            status=Receita.Status.EM_ANALISE,
            enviada_em=agora - timedelta(hours=5),
        )
        r_analise_nova = self.criar_receita(
            autor=self.bruno,
            titulo='Analise Nova',
            status=Receita.Status.EM_ANALISE,
            enviada_em=agora - timedelta(hours=1),
        )

        Avaliacao.objects.create(receita=r1, usuario=self.bruno, nota=5)
        Avaliacao.objects.create(receita=r2, usuario=self.ana, nota=3)

        # Busca por ingrediente (?search=banana)
        resp_busca = self.client.get('/api/receitas/?search=banana')
        self.assertEqual([r['id'] for r in resp_busca.data['results']], [r1.id])

        # Filtro tempo_max + dificuldade + categoria
        resp_filt = self.client.get(
            f'/api/receitas/?categoria={self.cat_massas.id}&dificuldade=facil&tempo_max=25'
        )
        self.assertEqual([r['id'] for r in resp_filt.data['results']], [r2.id])

        # Filtro por autor (visitante só vê publicadas do autor)
        resp_autor = self.client.get(f'/api/receitas/?autor={self.ana.id}')
        self.assertEqual({r['id'] for r in resp_autor.data['results']}, {r1.id, r3.id})

        # Ordenação por nota_media DESC (r3 sem avaliação deve vir por último!)
        resp_nota = self.client.get('/api/receitas/?ordering=-nota_media')
        self.assertEqual([r['id'] for r in resp_nota.data['results']], [r1.id, r2.id, r3.id])

        # Ordenação por tempo_preparo ASC
        resp_tempo = self.client.get('/api/receitas/?ordering=tempo_preparo')
        self.assertEqual([r['id'] for r in resp_tempo.data['results']], [r3.id, r2.id, r1.id])

        # Ordenação por publicada_em DESC
        resp_pub = self.client.get('/api/receitas/?ordering=-publicada_em')
        self.assertEqual([r['id'] for r in resp_pub.data['results']], [r2.id, r3.id, r1.id])

        # Admin fila de moderação (?status=em_analise) -> mais antigas para mais novas
        self.autenticar(self.admin)
        resp_mod = self.client.get('/api/receitas/?status=em_analise')
        self.assertEqual(
            [r['id'] for r in resp_mod.data['results']],
            [r_analise_antiga.id, r_analise_nova.id],
        )

        # /receitas/minhas/ com e sem filtro de status
        self.autenticar(self.ana)
        resp_minhas = self.client.get('/api/receitas/minhas/')
        self.assertEqual(
            {r['id'] for r in resp_minhas.data['results']},
            {r1.id, r3.id, r_ana_rasc.id, r_analise_antiga.id},
        )
        resp_minhas_rasc = self.client.get('/api/receitas/minhas/?status=rascunho')
        self.assertEqual([r['id'] for r in resp_minhas_rasc.data['results']], [r_ana_rasc.id])

    def test_paginacao_padrao_10_itens(self):
        for i in range(12):
            self.criar_receita(
                autor=self.ana,
                titulo=f'Receita {i}',
                status=Receita.Status.PUBLICADA,
                publicada_em=timezone.now(),
            )
        resp_p1 = self.client.get('/api/receitas/')
        self.assertEqual(resp_p1.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_p1.data['count'], 12)
        self.assertEqual(len(resp_p1.data['results']), 10)
        self.assertIsNotNone(resp_p1.data['next'])
        self.assertIsNone(resp_p1.data['previous'])

        resp_p2 = self.client.get('/api/receitas/?page=2')
        self.assertEqual(resp_p2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp_p2.data['results']), 2)
        self.assertIsNone(resp_p2.data['next'])
        self.assertIsNotNone(resp_p2.data['previous'])


class DocumentacaoESeedTests(BaseAPITestCase):
    def test_swagger_e_schema_disponiveis(self):
        self.assertEqual(self.client.get('/api/schema/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/docs/').status_code, status.HTTP_200_OK)

    def test_comando_popular_dados_completo_e_idempotente(self):
        call_command('popular_dados', '--limpar', verbosity=0)
        call_command('popular_dados', verbosity=0)
        call_command('popular_dados', '--atualizar-fotos', verbosity=0)

        self.assertEqual(Categoria.objects.count(), 6)
        self.assertEqual(Receita.objects.count(), 15)
        self.assertGreaterEqual(Receita.objects.values('autor').distinct().count(), 3)
        self.assertEqual(
            set(Receita.objects.values_list('status', flat=True).distinct()),
            {
                Receita.Status.RASCUNHO,
                Receita.Status.EM_ANALISE,
                Receita.Status.PUBLICADA,
                Receita.Status.REJEITADA,
            },
        )
        rejeitada = Receita.objects.filter(status=Receita.Status.REJEITADA).first()
        self.assertTrue(bool(rejeitada.motivo_rejeicao))
        self.assertTrue(all(bool(r.foto) for r in Receita.objects.all()))
        for receita in Receita.objects.all():
            with Image.open(receita.foto.path) as img:
                self.assertEqual(img.size, (960, 720))
        self.assertGreater(Avaliacao.objects.count(), 0)
        self.assertGreater(Favorito.objects.count(), 0)
