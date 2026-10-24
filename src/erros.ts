/**
 * Erro com status HTTP. Qualquer camada pode lançá-lo; o tratador de erros
 * (`middlewares/error.middleware.ts`) transforma em resposta com esse status.
 */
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

/**
 * 400 ligado a um campo, para regras que o schema Zod não consegue checar
 * sozinho (ex: "não pode ser no futuro" depende de que dia é hoje). Sai no
 * mesmo formato de `detalhes` da validação, e o app mostra a mensagem no campo.
 */
export class ErroDeCampo extends ErroHttp {
  constructor(
    public readonly campo: string,
    mensagem: string,
  ) {
    super(400, mensagem);
  }
}
