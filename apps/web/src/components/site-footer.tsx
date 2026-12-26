import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              DesignKardo
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              India-focused architectural studio and digital marketplace for ready-made house plans, 3D elevations, and execution-ready drawing packages.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Marketplace
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-stone-600">
              <li>
                <Link href="/house-plans" className="hover:text-stone-900">
                  All House Plans
                </Link>
              </li>
              <li>
                <Link href="/custom-design" className="hover:text-stone-900">
                  Custom Architecture &amp; Interiors
                </Link>
              </li>
              <li>
                <Link href="/account/purchases" className="hover:text-stone-900">
                  My Purchases
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Studio
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-stone-600">
              <li>
                <Link href="/about" className="hover:text-stone-900">
                  About DesignKardo
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-stone-900">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-stone-900">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Legal
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-stone-600">
              <li>
                <Link href="/privacy-policy" className="hover:text-stone-900">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms-and-conditions" className="hover:text-stone-900">
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-stone-200 pt-6 text-xs text-stone-500">
          © {new Date().getFullYear()} DesignKardo. All architectural drawings and 3D renders are intellectual property of DesignKardo.
        </div>
      </div>
    </footer>
  );
}
