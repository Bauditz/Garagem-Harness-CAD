let counter = 0;

/** Identificador único mesmo quando vários itens nascem no mesmo milissegundo. */
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

/** Próximo código livre: C1, C2... sem repetir depois que um componente é apagado. */
export function nextCode(prefix: string, usedCodes: string[]): string {
  const numbers = usedCodes
    .filter((code) => code.startsWith(prefix))
    .map((code) => Number(code.slice(prefix.length)))
    .filter((n) => Number.isInteger(n));
  return `${prefix}${Math.max(0, ...numbers) + 1}`;
}
