/** "1 token", "20 tokens": an amount with the word DESIGN.md asks for. */
export function tokens(n: number): string {
  return `${n} ${n === 1 ? "token" : "tokens"}`;
}
