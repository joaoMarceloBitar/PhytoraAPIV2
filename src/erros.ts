export class ErroHttp extends Error {
  constructor(
    public readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroHttp';
  }
}

export class ErroNaoAutorizado extends ErroHttp {
  constructor(mensagem = 'Não autorizado.') {
    super(401, mensagem);
  }
}

export class ErroNaoEncontrado extends ErroHttp {
  constructor(mensagem = 'Recurso não encontrado.') {
    super(404, mensagem);
  }
}

export class ErroConflito extends ErroHttp {
  constructor(mensagem: string) {
    super(409, mensagem);
  }
}

export class ErroDeCampo extends ErroHttp {
  constructor(
    public readonly campo: string,
    mensagem: string,
  ) {
    super(400, mensagem);
  }
}
