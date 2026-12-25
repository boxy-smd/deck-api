/** Monta links para páginas do front (ex.: recuperação de senha). */
export abstract class AppLinks {
  abstract passwordReset(token: string): string
}
