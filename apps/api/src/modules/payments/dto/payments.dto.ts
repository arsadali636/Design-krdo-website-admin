import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class VerifyPaymentDto {
  @ApiProperty({ example: "order_Q1234567890" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  razorpayOrderId!: string;

  @ApiProperty({ example: "pay_Q1234567890" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  razorpayPaymentId!: string;

  @ApiProperty({ example: "hmac_sha256_hex_signature" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  razorpaySignature!: string;
}
