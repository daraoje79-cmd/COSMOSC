import { requireUser } from "@/lib/auth/guards";
import { PaymentReturnClient } from "@/components/payments/payment-return";

type Props = {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
};

export default async function PayReturnPage({ searchParams }: Props) {
  await requireUser();
  const params = await searchParams;
  const reference = params.reference ?? params.trxref ?? "";

  return (
    <div className="mx-auto max-w-md py-8">
      <PaymentReturnClient reference={reference} />
    </div>
  );
}
