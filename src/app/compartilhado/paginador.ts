import { Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

/** Textos do mat-paginator em português (o padrão do Material é inglês). */
@Injectable()
export class PaginadorEmPortugues extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Itens por página';
  override nextPageLabel = 'Próxima página';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primeira página';
  override lastPageLabel = 'Última página';
  override getRangeLabel = (pagina: number, tamanho: number, total: number) =>
    total === 0
      ? '0 de 0'
      : `${pagina * tamanho + 1}–${Math.min((pagina + 1) * tamanho, total)} de ${total}`;
}
