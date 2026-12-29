// Validation des saisies et generation d'identifiants.

export function generateId(): string {
  return crypto.randomUUID();
}

// Code secret : exactement 6 chiffres.
export function isValidAccessCode(code: string): boolean {
  return /^\d{6}$/.test(code);
}

// Nom non vide (espaces autour ignores).
export function isValidName(name: string): boolean {
  return name.trim().length > 0;
}

export interface PlayerInput {
  name: string;
  pseudo: string;
}

// Erreurs de validation, une par champ fautif. Liste vide = saisie valide.
export function validatePlayerInput(input: PlayerInput): string[] {
  const errors: string[] = [];
  if (!isValidName(input.name)) {
    errors.push("Le nom du joueur est obligatoire.");
  }
  if (typeof input.pseudo !== "string") {
    errors.push("Le pseudo doit etre une chaine de caracteres.");
  }
  return errors;
}

export function validateTeamInput(name: string): string[] {
  const errors: string[] = [];
  if (!isValidName(name)) {
    errors.push("Le nom de l'equipe est obligatoire.");
  }
  return errors;
}
