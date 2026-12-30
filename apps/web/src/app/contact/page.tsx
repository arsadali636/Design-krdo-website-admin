import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact DesignKardo",
  description: "Contact information and support scope for DesignKardo.",
  alternates: { canonical: "/contact" },
};

interface ContactSearchParams {
  city?: string;
  package?: string;
  plot?: string;
  floors?: string;
  bedrooms?: string;
  area?: string;
  rate?: string;
  total?: string;
}

const INR_WHOLE = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<ContactSearchParams>;
}) {
  const sp = await searchParams;
  const hasEstimate = Boolean(sp.city && sp.package && sp.total);
  const totalNumber = sp.total ? Number(sp.total) : NaN;
  const rateNumber = sp.rate ? Number(sp.rate) : NaN;

  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B99A62]">
        DesignKardo Studio Support
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#202622]">
        Contact DesignKardo
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-[#737B75]">
        For questions about an existing architectural package purchase or
        account access, please sign in to your{" "}
        <Link href="/account" className="font-semibold text-[#153C32] underline">
          customer account
        </Link>
        .
      </p>

      {hasEstimate && (
        <section className="mt-6 rounded-2xl border border-[#8FA99A] bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#153C32]">
            Carried-Over Construction Estimate Summary
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[#737B75]">City</dt>
              <dd className="mt-0.5 font-semibold text-[#202622]">{sp.city}</dd>
            </div>
            <div>
              <dt className="text-[#737B75]">Package</dt>
              <dd className="mt-0.5 font-semibold text-[#202622]">
                {sp.package}
              </dd>
            </div>
            {sp.plot && (
              <div>
                <dt className="text-[#737B75]">Plot</dt>
                <dd className="mt-0.5 font-semibold text-[#202622]">
                  {sp.plot}
                </dd>
              </div>
            )}
            {sp.floors && (
              <div>
                <dt className="text-[#737B75]">Floors / Bedrooms</dt>
                <dd className="mt-0.5 font-semibold text-[#202622]">
                  {sp.floors}
                  {sp.bedrooms ? ` · ${sp.bedrooms} BHK` : ""}
                </dd>
              </div>
            )}
            {sp.area && (
              <div>
                <dt className="text-[#737B75]">Est. Area</dt>
                <dd className="mt-0.5 font-semibold text-[#202622]">
                  {Number(sp.area).toLocaleString("en-IN")} sq ft
                </dd>
              </div>
            )}
            {Number.isFinite(totalNumber) && (
              <div>
                <dt className="text-[#737B75]">Indicative Total</dt>
                <dd className="mt-0.5 font-semibold text-[#153C32]">
                  {INR_WHOLE.format(totalNumber)}
                  {Number.isFinite(rateNumber)
                    ? ` (${INR_WHOLE.format(rateNumber)}/sq ft)`
                    : ""}
                </dd>
              </div>
            )}
          </dl>
          <p className="mt-3 text-[11px] text-[#737B75]">
            This indicative summary is attached for your custom inquiry.{" "}
            <Link
              href="/cost-estimator"
              className="font-medium text-[#153C32] underline"
            >
              Adjust estimate
            </Link>
          </p>
        </section>
      )}

      <div className="mt-6 rounded-xl border border-[#E7EAE5] bg-white p-6 text-sm text-[#737B75]">
        Online inquiry and support ticketing forms are planned for a future
        release. In the meantime, explore our ready-made{" "}
        <Link
          href="/house-plans"
          className="font-semibold text-[#153C32] underline"
        >
          architectural packages
        </Link>{" "}
        or{" "}
        <Link
          href="/custom-design"
          className="font-semibold text-[#153C32] underline"
        >
          custom design services
        </Link>
        .
      </div>
    </main>
  );
}
