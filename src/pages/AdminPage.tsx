// Administration (visible si isAdmin) : liste des demandes d'acces, filtre
// En attente / Toutes, approbation (le code genere revient au client admin,
// affiche pour communication manuelle) ou refus.

import { useState } from "react";
import type { AccessRequest } from "../lib/types";
import { useAppStore } from "../store/appStore";
import { Button, Card, Modal, PageTitle } from "../components/ui";

export function AdminPage() {
  const requests = useAppStore((state) => state.requests);
  const refreshRequests = useAppStore((state) => state.refreshRequests);
  const approveRequest = useAppStore((state) => state.approveRequest);
  const rejectRequest = useAppStore((state) => state.rejectRequest);
  const setError = useAppStore((state) => state.setError);
  const setNotice = useAppStore((state) => state.setNotice);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [approved, setApproved] = useState<{
    username: string;
    email: string;
    code: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const pending = requests.filter((request) => request.status === "pending");
  const shown = filter === "pending" ? pending : requests;

  const approve = async (request: AccessRequest): Promise<void> => {
    if (!window.confirm(`Approuver la demande ${request.ref} (${request.username}) ?`)) {
      return;
    }
    setBusy(true);
    try {
      const account = await approveRequest(request.ref);
      setApproved(account);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approbation impossible.");
    } finally {
      setBusy(false);
    }
  };

  const reject = async (request: AccessRequest): Promise<void> => {
    if (!window.confirm(`Refuser la demande ${request.ref} (${request.username}) ?`)) {
      return;
    }
    setBusy(true);
    try {
      await rejectRequest(request.ref);
      setNotice(`Demande ${request.ref} refusee.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refus impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageTitle title="Administration" subtitle="Demandes d'acces a Parkour Pro." />
      <div className="mb-4 flex items-center gap-2">
        <Button
          variant={filter === "pending" ? "primary" : "secondary"}
          onClick={() => setFilter("pending")}
        >
          En attente ({pending.length})
        </Button>
        <Button
          variant={filter === "all" ? "primary" : "secondary"}
          onClick={() => setFilter("all")}
        >
          Toutes ({requests.length})
        </Button>
        <Button variant="ghost" onClick={() => void refreshRequests()}>
          Actualiser
        </Button>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-zinc-400">
          {filter === "pending" ? "Aucune demande en attente." : "Aucune demande."}
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((request) => (
            <Card key={request.ref}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-semibold">
                    {request.fullname}{" "}
                    <span className="font-mono text-sm text-zinc-400">{request.ref}</span>
                  </p>
                  <p className="text-sm text-zinc-400">
                    {request.email} - utilisateur souhaite : {request.username}
                  </p>
                  <p className="mt-1 text-sm text-zinc-300">Motif : {request.reason}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {request.date} - Statut : {request.status}
                  </p>
                </div>
                {request.status === "pending" && (
                  <div className="flex gap-2">
                    <Button disabled={busy} onClick={() => void approve(request)}>
                      Approuver
                    </Button>
                    <Button variant="danger" disabled={busy} onClick={() => void reject(request)}>
                      Refuser
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      {approved !== null && (
        <Modal title="Compte cree" onClose={() => setApproved(null)}>
          <div className="space-y-3">
            <p className="text-sm text-zinc-300">
              La demande est approuvee. Communiquez ces identifiants manuellement a l'utilisateur,
              la remise du code n'est pas automatisee pour l'instant.
            </p>
            <p className="text-sm">
              Utilisateur : <span className="font-semibold">{approved.username}</span>
            </p>
            <p className="text-sm">
              E-mail : <span className="font-semibold">{approved.email}</span>
            </p>
            <p className="text-sm">
              Code :{" "}
              <span className="font-mono text-xl font-bold text-amber-400">{approved.code}</span>
            </p>
            <Button className="w-full" onClick={() => setApproved(null)}>
              Ferme
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
