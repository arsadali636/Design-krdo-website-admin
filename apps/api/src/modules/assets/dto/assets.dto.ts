import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { AssetCategory, AssetVisibilityPolicy } from "@designkardo/db";
import { Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

export class InitiateAssetUploadDto {
  @ApiProperty({ enum: AssetCategory })
  @IsEnum(AssetCategory)
  category!: AssetCategory;

  @ApiProperty({ example: "Front 3D Exterior Elevation" })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: AssetVisibilityPolicy, default: AssetVisibilityPolicy.PURCHASE_ONLY })
  @IsOptional()
  @IsEnum(AssetVisibilityPolicy)
  visibilityPolicy?: AssetVisibilityPolicy;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiProperty({ example: "front-elevation.png" })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  originalFileName!: string;

  @ApiProperty({ example: "image/png" })
  @IsString()
  @MinLength(3)
  @MaxLength(127)
  mimeType!: string;

  @ApiProperty({ example: "png" })
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  fileExtension!: string;

  @ApiProperty({ example: 2048000 })
  @IsInt()
  @Min(1)
  fileSizeBytes!: number;
}

export class CompleteAssetUploadDto {
  @ApiPropertyOptional({ description: "Expected SHA-256 hex checksum" })
  @IsOptional()
  @IsString()
  @Matches(/^[a-fA-F0-9]{64}$/, {
    message: "checksumSha256 must be a 64-character hex string",
  })
  checksumSha256?: string;
}

export class UpdateAssetDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ enum: AssetCategory })
  @IsOptional()
  @IsEnum(AssetCategory)
  category?: AssetCategory;

  @ApiPropertyOptional({ enum: AssetVisibilityPolicy })
  @IsOptional()
  @IsEnum(AssetVisibilityPolicy)
  visibilityPolicy?: AssetVisibilityPolicy;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class RejectAssetDto {
  @ApiProperty({ example: "Corrupted drawing or incorrect resolution" })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class AssetOrderItemDto {
  @ApiProperty()
  @IsUUID()
  assetId!: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  displayOrder!: number;
}

export class ReorderAssetsDto {
  @ApiProperty({ type: [AssetOrderItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AssetOrderItemDto)
  items!: AssetOrderItemDto[];
}
