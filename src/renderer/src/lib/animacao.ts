/**
 * Faz o conteúdo novo aparecer aos poucos, vindo da direita (`desvio` positivo, em pixels), da esquerda (negativo) ou
 * parado (0). Não anima para quem pediu menos movimento no aparelho. Devolve a função que interrompe a animação.
 */
export function animarEntrada(elementos: (Element | null)[], desvio: number): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const animacoes = elementos.map((el) =>
    el?.animate([{ opacity: 0, transform: `translateX(${desvio}px)` }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' })
  )
  return () => animacoes.forEach((a) => a?.cancel())
}
