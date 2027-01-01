// TEMPORARY dev-only preview of the bank-transfer (Wise) panel, so it can be
// seen without a student login. Delete this file and its route in App.tsx.
import { BankTransferPanel } from "./StudentDashboard";

const MOCK = [
  { id: "1", slug: "single", name: "Single lesson", description: "1 lesson", price_cents: 2000, is_free: false, is_recommended: false, credits: 1, sort_order: 1 },
  { id: "2", slug: "pack5", name: "5 lessons", description: "5 lessons", price_cents: 9500, is_free: false, is_recommended: false, credits: 5, sort_order: 2 },
  { id: "3", slug: "pack10", name: "10 lessons", description: "10 lessons", price_cents: 18800, is_free: false, is_recommended: true, credits: 10, sort_order: 3 },
  { id: "4", slug: "pack20", name: "20 lessons", description: "20 lessons", price_cents: 36400, is_free: false, is_recommended: false, credits: 20, sort_order: 4 },
];

export default function PreviewBank() {
  return (
    <div className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-lg font-semibold text-muted-foreground">Preview · Bank transfer panel</h1>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <BankTransferPanel packages={MOCK as any} reference="student@example.com" onRequested={() => {}} />
    </div>
  );
}
