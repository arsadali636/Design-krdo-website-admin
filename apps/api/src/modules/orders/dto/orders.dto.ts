import { ApiProperty } from "@nestjs/swagger";
import { IsUUID } from "class-validator";

export class CreateOrderDto {
  @ApiProperty({ description: "UUID of the published architectural product" })
  @IsUUID()
  productId!: string;
}
