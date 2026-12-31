import { db } from "./store";
export type CardData = {
  signature: string;
  signatureAt?: number;
  signatureHistory?: { text: string; publishedAt?: number }[];
  gender: string;
  location: string;
  tags: string;
  cover: string;
  photos: string[];
  liked: boolean;
};
export function cardFor(id: number): CardData {
  return (
    db.cards[id] ?? {
      signature: "",
      gender: "",
      location: "",
      tags: "",
      liked: false,
      cover: "",
      photos: [],
    }
  );
}
// Both the signature page and the profile form publish through this path.
export function updateCard(id: number, changes: Partial<CardData>) {
  const old = cardFor(id);
  const { signature, signatureAt, signatureHistory, ...rest } = changes;
  const next = { ...old, ...rest };
  if (signature !== undefined && signature.trim() !== old.signature.trim()) {
    if (old.signature.trim()) {
      next.signatureHistory = [
        { text: old.signature, publishedAt: old.signatureAt },
        ...(old.signatureHistory ?? []),
      ];
    }
    next.signature = signature.trim();
    next.signatureAt = next.signature ? Date.now() : undefined;
  }
  db.cards[id] = next;
}

export const ownerOf = (id: number) => (id === -1 ? db.me : db.people[id]);
