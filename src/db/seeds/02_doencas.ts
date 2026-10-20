import type { Knex } from 'knex';

/**
 * Só a soja tem doenças cadastradas porque só ela tem modelo treinado hoje.
 * `chave_modelo` precisa bater exatamente com a classe devolvida pela CNN
 * (ver "Classes carregadas" no boot da API).
 *
 * A classe "saudavel" do modelo não vira linha aqui: quando a inferência
 * classifica a folha como saudável, o registro é salvo com id_doenca nulo.
 */
const DOENCAS_POR_CULTURA: Record<string, { nome: string; chave_modelo: string }[]> = {
  soja: [
    { nome: 'Ferrugem Asiática', chave_modelo: 'ferrugem' },
    { nome: 'Mancha-alvo', chave_modelo: 'mancha_alvo' },
    { nome: 'Mosaico', chave_modelo: 'mosaico' },
    { nome: 'Septoria', chave_modelo: 'septoria' },
  ],
};

export async function seed(knex: Knex): Promise<void> {
  for (const [nomeCultura, doencas] of Object.entries(DOENCAS_POR_CULTURA)) {
    const cultura = await knex('cultura')
      .select('id_cultura')
      .where({ nome: nomeCultura })
      .first<{ id_cultura: string } | undefined>();

    if (!cultura) {
      throw new Error(
        `Cultura "${nomeCultura}" não encontrada — rode o seed 01_culturas antes.`,
      );
    }

    await knex('doenca')
      .insert(
        doencas.map((doenca) => ({
          id_cultura: cultura.id_cultura,
          nome: doenca.nome,
          chave_modelo: doenca.chave_modelo,
        })),
      )
      .onConflict(['id_cultura', 'chave_modelo'])
      .merge(['nome']);
  }
}
