import bcrypt from 'bcrypt';

import type {
  AtualizarPerfilInput,
  AuthOutput,
  LoginInput,
  RefreshOutput,
  RegistrarInput,
  UsuarioOutput,
} from '../dtos/auth.dto';
import { ErroConflito, ErroNaoAutorizado } from '../erros';
import {
  apagarSessao,
  apagarSessaoPorHash,
  apagarSessoesExpiradas,
  buscarSessaoPorHash,
  buscarSessaoPorHashAnterior,
  rotacionarToken,
  salvarSessaoDoDispositivo,
} from '../repositories/sessao.repository';
import {
  atualizarModoAnonimo,
  buscarUsuarioPorEmail,
  buscarUsuarioPorId,
  criarUsuario,
} from '../repositories/usuario.repository';
import type { Usuario } from '../types/auth.types';
import {
  calcularExpiracaoRefresh,
  gerarAccessToken,
  gerarRefreshToken,
  hashRefreshToken,
} from './token.service';

const CUSTO_BCRYPT = 12;

const HASH_FICTICIO = bcrypt.hashSync('senha-que-nao-existe', CUSTO_BCRYPT);

const CREDENCIAIS_INVALIDAS = 'Email ou senha inválidos.';
const SESSAO_INVALIDA = 'Sessão inválida ou expirada. Faça login novamente.';

function paraUsuarioOutput(usuario: Usuario): UsuarioOutput {
  return {
    id_user: usuario.id_user,
    nome: usuario.nome,
    email: usuario.email,
    modo_anonimo: usuario.modo_anonimo,
  };
}

async function abrirSessao(usuario: Usuario, deviceId: string): Promise<AuthOutput> {
  const refreshToken = gerarRefreshToken();

  await apagarSessoesExpiradas(usuario.id_user);
  await salvarSessaoDoDispositivo({
    id_user: usuario.id_user,
    device_id: deviceId,
    refresh_token_hash: hashRefreshToken(refreshToken),
    expira_em: calcularExpiracaoRefresh(),
  });

  return {
    access_token: gerarAccessToken(usuario.id_user),
    refresh_token: refreshToken,
    usuario: paraUsuarioOutput(usuario),
  };
}

export async function registrar(dados: RegistrarInput): Promise<AuthOutput> {
  if (await buscarUsuarioPorEmail(dados.email)) {
    throw new ErroConflito('Já existe uma conta com este email.');
  }

  const senhaHash = await bcrypt.hash(dados.senha, CUSTO_BCRYPT);

  let usuario: Usuario;
  try {
    usuario = await criarUsuario({
      nome: dados.nome,
      email: dados.email,
      senha_hash: senhaHash,
      modo_anonimo: dados.modo_anonimo,
    });
  } catch (erro) {
    if ((erro as { code?: string }).code === '23505') {
      throw new ErroConflito('Já existe uma conta com este email.');
    }
    throw erro;
  }

  return abrirSessao(usuario, dados.device_id);
}

export async function login(dados: LoginInput): Promise<AuthOutput> {
  const usuario = await buscarUsuarioPorEmail(dados.email);
  const senhaConfere = await bcrypt.compare(
    dados.senha,
    usuario?.senha_hash ?? HASH_FICTICIO,
  );

  if (!usuario || !senhaConfere) {
    throw new ErroNaoAutorizado(CREDENCIAIS_INVALIDAS);
  }

  return abrirSessao(usuario, dados.device_id);
}

export async function renovar(refreshToken: string): Promise<RefreshOutput> {
  const hash = hashRefreshToken(refreshToken);
  const sessao = await buscarSessaoPorHash(hash);

  if (!sessao) {
    const sessaoComprometida = await buscarSessaoPorHashAnterior(hash);
    if (sessaoComprometida) {
      await apagarSessao(sessaoComprometida.id_sessao);
    }
    throw new ErroNaoAutorizado(SESSAO_INVALIDA);
  }

  if (sessao.expira_em.getTime() <= Date.now()) {
    await apagarSessao(sessao.id_sessao);
    throw new ErroNaoAutorizado(SESSAO_INVALIDA);
  }

  const novoRefreshToken = gerarRefreshToken();
  const rotacionou = await rotacionarToken({
    id_sessao: sessao.id_sessao,
    hash_atual: hash,
    hash_novo: hashRefreshToken(novoRefreshToken),
    expira_em: calcularExpiracaoRefresh(),
  });

  if (!rotacionou) {
    throw new ErroNaoAutorizado(SESSAO_INVALIDA);
  }

  return {
    access_token: gerarAccessToken(sessao.id_user),
    refresh_token: novoRefreshToken,
  };
}

export async function logout(refreshToken: string): Promise<void> {
  await apagarSessaoPorHash(hashRefreshToken(refreshToken));
}

export async function buscarPerfil(idUser: string): Promise<UsuarioOutput> {
  const usuario = await buscarUsuarioPorId(idUser);
  if (!usuario) {
    throw new ErroNaoAutorizado('Usuário não encontrado.');
  }
  return paraUsuarioOutput(usuario);
}

export async function atualizarPerfil(
  idUser: string,
  dados: AtualizarPerfilInput,
): Promise<UsuarioOutput> {
  await atualizarModoAnonimo(idUser, dados.modo_anonimo);
  return buscarPerfil(idUser);
}
