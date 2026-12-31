import type { AuthMeResponse } from "@designkardo/shared-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountPurchasesClient } from "@/components/account-purchases-client";
import { ProductPurchaseCta } from "@/components/product-purchase-cta";
import * as apiClient from "@/lib/api-client";
import * as authContext from "@/lib/auth-context";
import * as razorpayCheckout from "@/lib/razorpay-checkout";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/account/purchases",
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const CUSTOMER_USER: AuthMeResponse = {
  id: "u1",
  email: "cust@example.com",
  name: "Aarav",
  role: "CUSTOMER",
  permissions: ["orders:create", "purchases:read", "downloads:execute"],
};

const ORDER_FIXTURE = {
  id: "ord-1",
  orderNumber: "DK-20261229-ABC123",
  status: "CREATED" as const,
  subtotalPaise: 499900,
  taxPaise: 0,
  totalPaise: 499900,
  currency: "INR",
  createdAt: new Date("2026-12-29T10:00:00Z").toISOString(),
  items: [
    {
      id: "item-1",
      productId: "prod-1",
      productTitleSnapshot: "30x40 Modern Villa",
      unitPricePaise: 499900,
      quantity: 1,
    },
  ],
};

const INITIATE_FIXTURE = {
  orderId: "ord-1",
  orderNumber: "DK-20261229-ABC123",
  paymentAttemptId: "att-1",
  provider: "RAZORPAY" as const,
  providerOrderId: "order_rzp_123",
  amountPaise: 499900,
  currency: "INR",
  keyId: "rzp_test_publicOnly123",
  customerName: "Aarav",
  customerEmail: "cust@example.com",
};

describe("Phase 3: Website Razorpay Checkout & Account Purchases UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authContext, "useWebAuth").mockReturnValue({
      user: CUSTOMER_USER,
      isLoading: false,
      logout: vi.fn(),
      logoutAll: vi.fn(),
      setSessionUser: vi.fn(),
    });
  });

  it("1. completes successful payment verification and unlocks download library", async () => {
    const createOrderSpy = vi
      .spyOn(apiClient.webApi.orders, "create")
      .mockResolvedValue(ORDER_FIXTURE);
    const initiateSpy = vi
      .spyOn(apiClient.webApi.payments, "initiate")
      .mockResolvedValue(INITIATE_FIXTURE);
    vi.spyOn(razorpayCheckout, "openRazorpayCheckout").mockResolvedValue({
      status: "completed",
      razorpayOrderId: "order_rzp_123",
      razorpayPaymentId: "pay_rzp_123",
      razorpaySignature: "valid_sig_123",
    });
    const verifySpy = vi
      .spyOn(apiClient.webApi.payments, "verify")
      .mockResolvedValue({
        orderId: "ord-1",
        orderNumber: "DK-20261229-ABC123",
        orderStatus: "PAID",
        paymentAttemptId: "att-1",
        paymentStatus: "CAPTURED",
        entitlementGranted: true,
      });

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        productTitle="30x40 Modern Villa"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Buy Now/i }));

    await waitFor(() => {
      expect(screen.getByText(/Payment Verified & Unlocked/i)).toBeInTheDocument();
    });
    expect(createOrderSpy).toHaveBeenCalledWith("prod-1");
    expect(initiateSpy).toHaveBeenCalledWith("ord-1");
    expect(verifySpy).toHaveBeenCalledWith("ord-1", {
      razorpayOrderId: "order_rzp_123",
      razorpayPaymentId: "pay_rzp_123",
      razorpaySignature: "valid_sig_123",
    });
    expect(
      screen.getByRole("link", { name: /Open Download Library/i }),
    ).toHaveAttribute("href", "/account/purchases/prod-1");
  });

  it("2. handles failed payment from Razorpay Checkout and offers Retry Payment", async () => {
    vi.spyOn(apiClient.webApi.orders, "create").mockResolvedValue(ORDER_FIXTURE);
    vi.spyOn(apiClient.webApi.payments, "initiate").mockResolvedValue(
      INITIATE_FIXTURE,
    );
    vi.spyOn(razorpayCheckout, "openRazorpayCheckout").mockResolvedValue({
      status: "failed",
      reason: "Card declined by issuing bank",
    });
    const verifySpy = vi.spyOn(apiClient.webApi.payments, "verify");

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Buy Now/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Card declined by issuing bank",
      );
    });
    expect(verifySpy).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /Retry Payment/i }),
    ).toBeInTheDocument();
  });

  it("3. handles cancelled Razorpay Checkout without verifying or granting access", async () => {
    vi.spyOn(apiClient.webApi.orders, "create").mockResolvedValue(ORDER_FIXTURE);
    vi.spyOn(apiClient.webApi.payments, "initiate").mockResolvedValue(
      INITIATE_FIXTURE,
    );
    vi.spyOn(razorpayCheckout, "openRazorpayCheckout").mockResolvedValue({
      status: "cancelled",
    });
    const verifySpy = vi.spyOn(apiClient.webApi.payments, "verify");

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Buy Now/i }));

    await waitFor(() => {
      expect(screen.getByText(/Checkout Cancelled/i)).toBeInTheDocument();
    });
    expect(verifySpy).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /Retry Payment/i }),
    ).toBeInTheDocument();
  });

  it("4. handles payment initiation failure safely", async () => {
    vi.spyOn(apiClient.webApi.orders, "create").mockResolvedValue(ORDER_FIXTURE);
    vi.spyOn(apiClient.webApi.payments, "initiate").mockRejectedValue(
      new apiClient.WebApiError(503, "Payment gateway integration is not configured"),
    );

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Buy Now/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Payment gateway integration is not configured",
      );
    });
    expect(
      screen.getByRole("button", { name: /Retry Payment/i }),
    ).toBeInTheDocument();
  });

  it("5. rejects signature verification failure and never shows success screen", async () => {
    vi.spyOn(apiClient.webApi.orders, "create").mockResolvedValue(ORDER_FIXTURE);
    vi.spyOn(apiClient.webApi.payments, "initiate").mockResolvedValue(
      INITIATE_FIXTURE,
    );
    vi.spyOn(razorpayCheckout, "openRazorpayCheckout").mockResolvedValue({
      status: "completed",
      razorpayOrderId: "order_rzp_123",
      razorpayPaymentId: "pay_rzp_123",
      razorpaySignature: "tampered_sig",
    });
    vi.spyOn(apiClient.webApi.payments, "verify").mockRejectedValue(
      new apiClient.WebApiError(400, "Invalid Razorpay payment signature"),
    );

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Buy Now/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid Razorpay payment signature",
      );
    });
    expect(
      screen.queryByText(/Payment Verified & Unlocked/i),
    ).not.toBeInTheDocument();
  });

  it("6. handles retry after failed verification without creating duplicate order", async () => {
    const createOrderSpy = vi
      .spyOn(apiClient.webApi.orders, "create")
      .mockResolvedValue(ORDER_FIXTURE);
    vi.spyOn(apiClient.webApi.payments, "initiate").mockResolvedValue(
      INITIATE_FIXTURE,
    );
    vi.spyOn(razorpayCheckout, "openRazorpayCheckout").mockResolvedValue({
      status: "completed",
      razorpayOrderId: "order_rzp_123",
      razorpayPaymentId: "pay_rzp_123",
      razorpaySignature: "valid_sig_123",
    });
    const verifySpy = vi
      .spyOn(apiClient.webApi.payments, "verify")
      .mockRejectedValueOnce(new apiClient.WebApiError(500, "Temporary error"))
      .mockResolvedValueOnce({
        orderId: "ord-1",
        orderNumber: "DK-20261229-ABC123",
        orderStatus: "PAID",
        paymentAttemptId: "att-1",
        paymentStatus: "CAPTURED",
        entitlementGranted: true,
      });

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Buy Now/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Temporary error");
    });

    fireEvent.click(screen.getByRole("button", { name: /Retry Payment/i }));
    await waitFor(() => {
      expect(screen.getByText(/Payment Verified & Unlocked/i)).toBeInTheDocument();
    });

    expect(createOrderSpy).toHaveBeenCalledTimes(1);
    expect(verifySpy).toHaveBeenCalledTimes(2);
  });

  it("7. shows Payment Authorized — Pending Capture when not yet captured", async () => {
    vi.spyOn(apiClient.webApi.orders, "create").mockResolvedValue(ORDER_FIXTURE);
    vi.spyOn(apiClient.webApi.payments, "initiate").mockResolvedValue(
      INITIATE_FIXTURE,
    );
    vi.spyOn(razorpayCheckout, "openRazorpayCheckout").mockResolvedValue({
      status: "completed",
      razorpayOrderId: "order_rzp_123",
      razorpayPaymentId: "pay_rzp_auth",
      razorpaySignature: "valid_sig_123",
    });
    vi.spyOn(apiClient.webApi.payments, "verify").mockResolvedValue({
      orderId: "ord-1",
      orderNumber: "DK-20261229-ABC123",
      orderStatus: "PENDING_PAYMENT",
      paymentAttemptId: "att-1",
      paymentStatus: "AUTHORIZED",
      entitlementGranted: false,
    });

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Buy Now/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Payment Authorized — Pending Capture/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText(/Payment Verified & Unlocked/i),
    ).not.toBeInTheDocument();
  });

  it("8. preserves Test Access request workflow from ProductPurchaseCta", async () => {
    vi.spyOn(apiClient.webApi.orders, "create").mockResolvedValue(ORDER_FIXTURE);
    const reqSpy = vi
      .spyOn(apiClient.webApi.testAccess, "request")
      .mockResolvedValue({
        id: "req-1",
        orderId: "ord-1",
        orderNumber: "DK-20261229-ABC123",
        orderStatus: "CREATED",
        paymentStatus: "UNPAID",
        productId: "prod-1",
        productSlug: "30x40-villa",
        productTitle: "30x40 Modern Villa",
        status: "PENDING",
        customerNote: null,
        decisionReason: null,
        entitlementStatus: null,
        grantSource: null,
        createdAt: new Date().toISOString(),
        reviewedAt: null,
      });

    renderWithQuery(
      <ProductPurchaseCta
        productId="prod-1"
        pricePaise={499900}
        inventoryAvailable={true}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Request Test Access/i }));

    await waitFor(() => {
      expect(screen.getByText(/Test Access Request: PENDING/i)).toBeInTheDocument();
    });
    expect(reqSpy).toHaveBeenCalledWith("ord-1", "prod-1");
  });

  it("9 & 10. displays Verified Purchase, Test Access (Unpaid), Payment Pending, Payment Failed, and Refunded orders in My Purchases", async () => {
    vi.spyOn(apiClient.webApi.purchases, "list").mockResolvedValue([
      {
        entitlementId: "ent-paid",
        productId: "prod-paid",
        productSlug: "paid-villa",
        productTitle: "Paid Villa Plan",
        shortSummary: "Paid",
        primaryElevationUrl: null,
        grantSource: "PAYMENT_VERIFIED",
        grantedAt: new Date().toISOString(),
        expiresAt: null,
        orderId: "ord-paid",
      },
      {
        entitlementId: "ent-test",
        productId: "prod-test",
        productSlug: "test-villa",
        productTitle: "Test Access Plan",
        shortSummary: "Test",
        primaryElevationUrl: null,
        grantSource: "TEST_ACCESS",
        grantedAt: new Date().toISOString(),
        expiresAt: null,
        orderId: "ord-test",
      },
    ]);

    vi.spyOn(apiClient.webApi.orders, "listMine").mockResolvedValue([
      {
        ...ORDER_FIXTURE,
        id: "ord-paid",
        orderNumber: "DK-PAID-1",
        status: "PAID",
        latestPaymentStatus: "CAPTURED",
        items: [
          {
            id: "i1",
            productId: "prod-paid",
            productTitleSnapshot: "Paid Villa Plan",
            unitPricePaise: 499900,
            quantity: 1,
          },
        ],
      },
      {
        ...ORDER_FIXTURE,
        id: "ord-test",
        orderNumber: "DK-TEST-1",
        status: "CREATED",
        latestPaymentStatus: null,
        items: [
          {
            id: "i2",
            productId: "prod-test",
            productTitleSnapshot: "Test Access Plan",
            unitPricePaise: 499900,
            quantity: 1,
          },
        ],
      },
      {
        ...ORDER_FIXTURE,
        id: "ord-pend",
        orderNumber: "DK-PEND-1",
        status: "PENDING_PAYMENT",
        latestPaymentStatus: "INITIATED",
        items: [
          {
            id: "i3",
            productId: "prod-pend",
            productTitleSnapshot: "Pending Plan",
            unitPricePaise: 499900,
            quantity: 1,
          },
        ],
      },
      {
        ...ORDER_FIXTURE,
        id: "ord-fail",
        orderNumber: "DK-FAIL-1",
        status: "PENDING_PAYMENT",
        latestPaymentStatus: "FAILED",
        items: [
          {
            id: "i4",
            productId: "prod-fail",
            productTitleSnapshot: "Failed Plan",
            unitPricePaise: 499900,
            quantity: 1,
          },
        ],
      },
      {
        ...ORDER_FIXTURE,
        id: "ord-rfnd",
        orderNumber: "DK-RFND-1",
        status: "REFUNDED",
        latestPaymentStatus: "REFUNDED",
        items: [
          {
            id: "i5",
            productId: "prod-rfnd",
            productTitleSnapshot: "Refunded Plan",
            unitPricePaise: 499900,
            quantity: 1,
          },
        ],
      },
    ]);

    vi.spyOn(apiClient.webApi.testAccess, "listMine").mockResolvedValue([
      {
        id: "req-test-1",
        orderId: "ord-test",
        orderNumber: "DK-TEST-1",
        orderStatus: "CREATED",
        paymentStatus: "UNPAID",
        productId: "prod-test",
        productSlug: "test-villa",
        productTitle: "Test Access Plan",
        status: "APPROVED",
        customerNote: null,
        decisionReason: "Approved for staging",
        entitlementStatus: "ACTIVE",
        grantSource: "TEST_ACCESS",
        createdAt: new Date().toISOString(),
        reviewedAt: new Date().toISOString(),
      },
    ]);

    renderWithQuery(<AccountPurchasesClient />);

    await waitFor(() => {
      expect(screen.getAllByText("Verified Purchase").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText("Test Access (Unpaid)").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Payment Pending")).toBeInTheDocument();
    expect(screen.getByText("Payment Failed")).toBeInTheDocument();
    expect(screen.getByText("Refunded")).toBeInTheDocument();
    expect(screen.getByText("Revoked (Refunded)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay Now" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Retry Payment" }),
    ).toBeInTheDocument();
  });

  it("10. keeps Razorpay Checkout open after payment.failed so in-modal retry succeeds", async () => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    document.body.appendChild(script);

    let capturedOptions: any;
    let failedHandler: ((e: any) => void) | undefined;
    (window as any).Razorpay = class {
      constructor(opts: any) {
        capturedOptions = opts;
      }
      on(event: string, fn: (e: any) => void) {
        if (event === "payment.failed") failedHandler = fn;
      }
      open() {
        // Simulate failed card attempt, then successful retry inside the same modal
        failedHandler?.({ error: { description: "International cards not supported" } });
        capturedOptions.handler({
          razorpay_order_id: "order_rzp_1",
          razorpay_payment_id: "pay_rzp_retry_ok",
          razorpay_signature: "sig_retry_ok",
        });
      }
    };

    const outcome = await razorpayCheckout.openRazorpayCheckout({
      initiation: INITIATE_FIXTURE,
      description: "Retry Test",
    });

    expect(outcome).toEqual({
      status: "completed",
      razorpayOrderId: "order_rzp_1",
      razorpayPaymentId: "pay_rzp_retry_ok",
      razorpaySignature: "sig_retry_ok",
    });

    delete (window as any).Razorpay;
    script.remove();
  });
});
