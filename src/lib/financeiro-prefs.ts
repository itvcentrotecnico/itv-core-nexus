const STORAGE_KEY = "itv-financeiro-ultimos-campos";

export interface PreferenciasLancamento {
  categoriaId: string;
  centroCustoId: string;
  formaId: string;
  contaBancariaId: string;
}

const VAZIAS: PreferenciasLancamento = {
  categoriaId: "",
  centroCustoId: "",
  formaId: "",
  contaBancariaId: "",
};

/** Deve ser chamado apenas após a abertura do formulário, no navegador. */
export function lerPreferenciasLancamento(): PreferenciasLancamento {
  try {
    const salvo = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<PreferenciasLancamento> | null;
    return {
      categoriaId: salvo?.categoriaId ?? "",
      centroCustoId: salvo?.centroCustoId ?? "",
      formaId: salvo?.formaId ?? "",
      contaBancariaId: salvo?.contaBancariaId ?? "",
    };
  } catch {
    return VAZIAS;
  }
}

export function salvarPreferenciasLancamento(preferencias: Partial<PreferenciasLancamento>): void {
  try {
    const atuais = lerPreferenciasLancamento();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...atuais, ...preferencias }));
  } catch {
    // A preferência é apenas uma conveniência; o lançamento não depende dela.
  }
}
