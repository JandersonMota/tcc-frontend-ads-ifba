import { AbstractControl } from '@angular/forms';
import { Problema } from '../nucleo/http/problema';

/**
 * Põe os `campos` do Problem Details nos controles (erro `servidor`), aceitando os caminhos do
 * backend ("telefones[0]", "endereco.cep"). Devolve quantos campos encontrou no formulário.
 */
export function aplicarErrosNoFormulario(
  form: AbstractControl,
  campos: Problema['campos'],
): number {
  let encontrados = 0;
  for (const { campo, mensagem } of campos) {
    const controle = form.get(campo.replace(/\[(\d+)\]/g, '.$1'));
    if (!controle) continue;
    controle.setErrors({ servidor: mensagem });
    controle.markAsTouched();
    encontrados++;
  }
  return encontrados;
}
