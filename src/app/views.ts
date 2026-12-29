// Vues de l'application. Navigation par etat simple, sans routeur : la vue
// courante vit dans le store.

export type View =
  | "landing"
  | "online-auth"
  | "local-auth"
  | "home"
  | "players"
  | "admin"
  | "chase-new"
  | "chase-arena"
  | "chase-history"
  | "speed-new"
  | "speed-arena"
  | "speed-history"
  | "account"
  | "acro";
