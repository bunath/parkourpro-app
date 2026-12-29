// Melange uniforme de Fisher-Yates. Remplace le tri aleatoire biaise
// sort(() => Math.random() - 0.5) utilise dans l'application historique.
// Retourne un nouveau tableau, l'entree n'est pas modifiee.
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}
