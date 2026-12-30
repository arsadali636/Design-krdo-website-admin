import { Building2 } from "lucide-react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[#102E26] bg-[#153C32] text-[#F7F8F5]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-white"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/10 text-[#B99A62]">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>DesignKardo</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-[#D7E2DC]">
              India-focused architectural studio and digital marketplace for ready-made house plans, 3D elevations, and execution-ready drawing packages.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              Marketplace
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#D7E2DC]">
              <li>
                <Link href="/house-plans" className="transition hover:text-white">
                  Floor Plans &amp; Packages
                </Link>
              </li>
              <li>
                <Link href="/3d-elevations" className="transition hover:text-white">
                  3D Elevations
                </Link>
              </li>
              <li>
                <Link href="/3d-walkthroughs" className="transition hover:text-white">
                  3D Walk Throughs
                </Link>
              </li>
              <li>
                <Link href="/3d-models" className="transition hover:text-white">
                  3D Models &amp; CAD
                </Link>
              </li>
              <li>
                <Link href="/cost-estimator" className="transition hover:text-white">
                  Construction Cost Estimator
                </Link>
              </li>
              <li>
                <Link href="/custom-design" className="transition hover:text-white">
                  Custom Architecture &amp; Interiors
                </Link>
              </li>
              <li>
                <Link href="/account/purchases" className="transition hover:text-white">
                  My Purchases
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              Studio
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#D7E2DC]">
              <li>
                <Link href="/about" className="transition hover:text-white">
                  About DesignKardo
                </Link>
              </li>
              <li>
                <Link href="/faq" className="transition hover:text-white">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-white">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              Legal
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#D7E2DC]">
              <li>
                <Link href="/privacy-policy" className="transition hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms-and-conditions"
                  className="transition hover:text-white"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-white/15 pt-6 text-xs text-[#8FA99A] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} DesignKardo. All architectural drawings and 3D renders are intellectual property of DesignKardo.
          </p>
          <p>Designed for Indian residential plots &amp; site execution.</p>
        </div>
      </div>
    </footer>
  );
}
