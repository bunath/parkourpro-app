// Notifications : nouveau circuit, sans EmailJS (abandonne le 28 dec. 2026).
//
// Le client n'envoie plus aucun e-mail. Les notifications partent cote
// SERVEUR via un webhook Discord :
//
// - Demande d'acces : le client appelle requestAccess sur l'API. Le serveur
//   enregistre la demande puis notifie le canal admin sur Discord.
// - Approbation : le client admin appelle approveRequest. Le serveur cree
//   le compte et genere le code.
//
// L'URL du webhook Discord vit dans les variables d'environnement du
// serveur. Elle n'apparait jamais dans le client.
//
// QUESTION OUVERTE : la remise du code a l'utilisateur apres validation.
// Pour l'instant, l'endpoint d'approbation renvoie le code au client admin,
// qui le communique manuellement (meme repli que dans l'application
// historique quand l'envoi du mail d'approbation echouait).
//
// Ce module ne fait que documenter le circuit et fixer la forme des
// messages : les fonctions de formatage sont la reference partagee avec
// le serveur, le client ne les appelle pas.

import { APP_URL } from "../lib/constants";
import type { AccessRequest, ApprovedAccount } from "../lib/types";

// Message Discord envoye au canal admin pour une demande d'acces.
export interface DiscordWebhookMessage {
  content: string;
}

export function formatAccessRequestDiscordMessage(request: AccessRequest): DiscordWebhookMessage {
  const lines = [
    "Nouvelle demande d'acces Parkour Pro",
    `Ref : ${request.ref}`,
    `Nom : ${request.fullname}`,
    `E-mail : ${request.email}`,
    `Utilisateur souhaite : ${request.username}`,
    `Motif : ${request.reason}`,
    `Date : ${request.date}`,
    `App : ${APP_URL}`,
  ];
  return { content: lines.join("\n") };
}

// Message Discord envoye au canal admin quand une demande est approuvee.
// Le code n'y figure pas : il est remis au client admin par l'API, qui le
// communique manuellement a l'utilisateur (question ouverte).
export function formatApprovalDiscordMessage(
  request: AccessRequest,
  account: ApprovedAccount,
): DiscordWebhookMessage {
  const lines = [
    "Demande d'acces approuvee",
    `Ref : ${request.ref}`,
    `Utilisateur : ${account.username} (${request.fullname})`,
    `E-mail : ${account.email}`,
    "Le code a ete renvoye au client admin pour remise manuelle.",
  ];
  return { content: lines.join("\n") };
}
