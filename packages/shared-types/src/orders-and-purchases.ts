import type { AssetCategoryType } from "./catalog.js";

export type OrderStatusType =
  | "CREATED"
  | "PENDING_PAYMENT"
  | "PAID"
  | "CANCELLED"
  | "EXPIRED"
  | "REFUND_REQUESTED"
  | "REFUNDED";

export type PaymentAttemptStatusType =
  | "INITIATED"
  | "AUTHORIZED"
  | "CAPTURED"
  | "FAILED"
  | "REFUNDED";

export type EntitlementStatusType = "ACTIVE" | "REVOKED" | "EXPIRED";

export type EntitlementGrantSourceType =
  | "PAYMENT_VERIFIED"
  | "DEV_TEST_GRANT"
  | "TEST_ACCESS";

export type TestAccessRequestStatusType =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "REVOKED";

export interface OrderItemDto {
  id: string;
  productId: string;
  productTitleSnapshot: string;
  unitPricePaise: number;
  quantity: number;
}

export interface OrderSummaryDto {
  id: string;
  orderNumber: string;
  status: OrderStatusType;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  currency: string;
  createdAt: string;
  latestPaymentStatus?: PaymentAttemptStatusType | null;
  refundedAmountPaise?: number;
  items: OrderItemDto[];
}

export interface PurchasedProductSummaryDto {
  entitlementId: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  shortSummary: string;
  primaryElevationUrl: string | null;
  grantSource: EntitlementGrantSourceType;
  grantedAt: string;
  expiresAt: string | null;
  orderId: string | null;
}

export interface PurchasedAssetDto {
  id: string;
  category: AssetCategoryType;
  title: string;
  description: string | null;
  displayOrder: number;
  originalFileName: string;
  fileExtension: string;
  mimeType: string;
  fileSizeBytes: string;
  downloadAvailable: boolean;
}

export interface PurchasedDeliverableCategoryGroupDto {
  category: AssetCategoryType;
  assets: PurchasedAssetDto[];
}

export interface PurchasedProductLibraryDto {
  entitlementId: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  shortSummary: string;
  grantedAt: string;
  expiresAt: string | null;
  deliverableCategories: PurchasedDeliverableCategoryGroupDto[];
}

export interface SignedDownloadResponseDto {
  assetId: string;
  fileName: string;
  downloadUrl: string;
  expiresAt: string;
}

export interface DownloadHistoryItemDto {
  id: string;
  productId: string;
  productTitle: string;
  assetId: string;
  assetTitle: string;
  originalFileName: string;
  fileExtension: string;
  downloadedAt: string;
  signedUrlExpiresAt: string;
}

export interface CreatePaymentOrderInput {
  orderId: string;
  orderNumber: string;
  amountPaise: number;
  currency: string;
  customerEmail: string;
  customerName: string;
}

export interface CreatePaymentOrderResult {
  provider: "RAZORPAY";
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
}

export interface VerifyCheckoutSignatureInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface ProviderPaymentDetails {
  id: string;
  orderId: string | null;
  amountPaise: number;
  currency: string;
  status: string;
  method?: string | null;
  errorDescription?: string | null;
}

export interface InitiatePaymentResponseDto {
  orderId: string;
  orderNumber: string;
  paymentAttemptId: string;
  provider: "RAZORPAY";
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  customerName: string;
  customerEmail: string;
}

export interface VerifyPaymentResponseDto {
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatusType;
  paymentAttemptId: string;
  paymentStatus: "INITIATED" | "AUTHORIZED" | "CAPTURED" | "FAILED" | "REFUNDED";
  entitlementGranted: boolean;
}

export interface PaymentProvider {
  readonly providerName: "RAZORPAY";
  createPaymentOrder(
    input: CreatePaymentOrderInput,
  ): Promise<CreatePaymentOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  verifyCheckoutSignature(input: VerifyCheckoutSignatureInput): boolean;
  fetchPayment(paymentId: string): Promise<ProviderPaymentDetails>;
}

export interface CustomerTestAccessRequestDto {
  id: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatusType;
  paymentStatus: "UNPAID" | "PAID";
  productId: string;
  productSlug: string;
  productTitle: string;
  status: TestAccessRequestStatusType;
  customerNote: string | null;
  decisionReason: string | null;
  entitlementStatus: EntitlementStatusType | null;
  grantSource: EntitlementGrantSourceType | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface AdminTestAccessRequestDto extends CustomerTestAccessRequestDto {
  userId: string;
  customerName: string;
  customerEmail: string;
  entitlementId: string | null;
  reviewedByEmail: string | null;
}

export interface TestAccessAuditHistoryItemDto {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  actorEmail: string | null;
  metadataJson: unknown;
  createdAt: string;
}

export interface AdminTestAccessOverviewDto {
  requests: AdminTestAccessRequestDto[];
  history: TestAccessAuditHistoryItemDto[];
}
