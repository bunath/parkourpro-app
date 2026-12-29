// Vues de l'application. Navigation par etat simple, sans routeur : la vue
// courante vit dans le store.

export type View =
  | "landing"
  | "local-auth"
  | "home"
  | "players"
  | "chase-new"
  | "chase-arena"
  | "chase-history"
  | "speed-new"
  | "speed-arena"
  | "speed-history"
  | "account"
  | "acro";
